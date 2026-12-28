import { readTissXml } from './tissPackedXml.ts'
import { HttpError } from './auth.ts'
import { normalizeTissReturnXml } from './tiss-return.ts'
import { resolveResourceEvidence } from './tissResourceEvidence.mjs'

const trim = (value: unknown) => String(value ?? '').trim()
const asObject = (value: unknown): Record<string, any> => (
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, any> : {}
)
const unique = (values: unknown[]) => [...new Set(values.map(trim).filter(Boolean))]

const originalLotFrom = (conciliation: any, resource: any, glosa: any, guide: any) => {
  const conciliationMetadata = asObject(conciliation?.metadata)
  const xmlProcessed = asObject(conciliationMetadata?.xml_processado)
  const resourceMetadata = asObject(resource?.metadata)
  const glosaMetadata = asObject(glosa?.metadata)

  const explicit = trim(
    guide?.numero_lote_prestador ||
    guide?.numero_lote ||
    resourceMetadata?.numero_lote_origem ||
    resourceMetadata?.numero_lote_cobranca ||
    glosaMetadata?.numero_lote ||
    xmlProcessed?.numero_lote,
  )
  if (explicit) return explicit

  // Último fallback para conciliações históricas: o MedSync usa PS/250,
  // AMB/250 etc. como identidade interna tipada. Para a referência externa,
  // preservamos apenas a parte após o prefixo quando não há XML/guia original.
  const internal = trim(conciliation?.numero_lote)
  const typed = internal.match(/^(?:PS|AMB|INT|EXA|SADT)\s*[/:_-]\s*(.+)$/i)
  return trim(typed?.[1] || internal)
}

const glosaProtocolFrom = (conciliation: any, resource: any, glosa: any, guide: any) => {
  const resourceMetadata = asObject(resource?.metadata)
  const glosaMetadata = asObject(glosa?.metadata)
  return trim(
    glosaMetadata?.numero_protocolo ||
    glosaMetadata?.protocolo ||
    trim(resource?.numero_protocolo_origem) ||
    resourceMetadata?.numero_protocolo_origem ||
    resourceMetadata?.protocolo_glosa ||
    guide?.numero_protocolo ||
    conciliation?.protocolo,
  )
}

const guideIdentityFrom = (resource: any, glosa: any, guide: any) => {
  const resourceMetadata = asObject(resource?.metadata)
  const glosaMetadata = asObject(glosa?.metadata)
  return {
    provider: trim(
      resourceMetadata?.numero_guia_origem ||
      glosaMetadata?.numero_guia_prestador ||
      glosaMetadata?.numero_guia ||
      guide?.numero_guia_prestador,
    ),
    operator: trim(
      resourceMetadata?.numero_guia_operadora ||
      glosaMetadata?.numero_guia_operadora ||
      guide?.numero_guia_operadora,
    ),
  }
}

const providerCodeFrom = (conciliation: any, resource: any, glosa: any, guide: any) => {
  const resourceMetadata = asObject(resource?.metadata)
  const glosaMetadata = asObject(glosa?.metadata)
  return trim(
    resource?.codigo_prestador_operadora ||
    resourceMetadata?.codigo_prestador_operadora ||
    resourceMetadata?.codigo_prestador ||
    glosaMetadata?.codigo_prestador_operadora ||
    glosaMetadata?.codigo_prestador ||
    guide?.codigo_prestador_operadora ||
    conciliation?.codigo_prestador_operadora,
  )
}

export const loadResourceGlosaInput = async ({
  admin,
  tenantId,
  convenioId,
  conciliation,
  resourceIds,
  operatorName,
}: any) => {
  const ids = unique(Array.isArray(resourceIds) ? resourceIds : [])
  if (!ids.length) throw new HttpError(400, 'Informe ao menos um recurso para envio TISS.')
  if (ids.length > 100) throw new HttpError(400, 'Selecione no máximo 100 recursos por lote TISS.')

  const { data: resources, error: resourcesError } = await admin
    .from('recursos')
    .select('id, tenant_id, conciliacao_id, glosa_id, guia_tiss_id, numero_protocolo, numero_protocolo_origem, status, valor_solicitado, justificativa, metadata, codigo_prestador_operadora')
    .eq('tenant_id', tenantId)
    .eq('conciliacao_id', conciliation.id)
    .in('id', ids)
  if (resourcesError) throw resourcesError
  if ((resources || []).length !== ids.length) throw new HttpError(404, 'Um ou mais recursos não pertencem à conciliação/organização informada.')

  const blocked = (resources || []).filter((resource: any) => {
    const status = trim(resource?.status).toLowerCase()
    return Boolean(trim(resource?.numero_protocolo)) || ['protocolado', 'deferido', 'indeferido', 'parcialmente_deferido', 'finalizado', 'encerrado', 'cancelado'].includes(status)
  })
  if (blocked.length) {
    throw new HttpError(409, `${blocked.length} recurso(s) já possuem protocolo ou status terminal e não podem ser enviados novamente automaticamente.`)
  }

  const glosaIds = unique((resources || []).map((resource: any) => resource.glosa_id))
  const { data: glosas, error: glosasError } = glosaIds.length
    ? await admin.from('glosas')
      .select('id, guia_tiss_id, codigo_glosa, descricao, valor, data_identificacao, metadata')
      .eq('tenant_id', tenantId)
      .in('id', glosaIds)
    : { data: [], error: null }
  if (glosasError) throw glosasError
  const glosaById = new Map((glosas || []).map((item: any) => [String(item.id), item]))

  const guideIds = unique((resources || []).map((resource: any) => {
    const glosa = glosaById.get(String(resource.glosa_id || ''))
    return resource.guia_tiss_id || glosa?.guia_tiss_id
  }))
  const { data: guides, error: guidesError } = guideIds.length
    ? await admin.from('guias_tiss')
      .select('id, numero_lote, numero_lote_prestador, numero_protocolo, numero_guia_prestador, numero_guia_operadora, senha, data_inicio_fat, codigo_prestador_operadora, metadata')
      .eq('tenant_id', tenantId)
      .in('id', guideIds)
    : { data: [], error: null }
  if (guidesError) throw guidesError
  const guideById = new Map((guides || []).map((item: any) => [String(item.id), item]))

  // Releitura somente consultiva e vinculada ao tenant/convênio/lote. Não
  // reprocessa nem altera a conciliação ou os recursos existentes.
  const messageIds = unique((glosas || []).map((glosa: any) => glosa.metadata?.tiss_mensagem_id))
  const originals = new Map<string, any>()
  if (messageIds.length) {
    const { data: messages, error: messageError } = await admin.from('tiss_mensagens_recebidas')
      .select('id, tenant_id, hash_sha256, storage_path, tipo_mensagem, versao_tiss, numero_demonstrativo')
      .eq('tenant_id', tenantId).eq('convenio_id', convenioId)
      .eq('conciliacao_id', conciliation.id).in('id', messageIds)
    if (messageError) throw messageError
    for (const message of messages || []) {
      if (message.tipo_mensagem !== 'DEMONSTRATIVO_ANALISE_CONTA' || !message.storage_path) continue
      const { blob } = await readTissXml(admin,message).catch(()=>{
        throw new HttpError(422, 'Não foi possível verificar o demonstrativo original vinculado à glosa.')
      })
      if (blob.size > 25 * 1024 * 1024) throw new HttpError(413, 'Demonstrativo original excede o limite de leitura.')
      // A Caixa de Retornos persiste a string XML em UTF-8 (Blob), inclusive quando a declaração original é Latin-1.
      const xml = await blob.text()
      if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new HttpError(400, 'DTD e entidades XML não são permitidas.')
      const result = normalizeTissReturnXml(xml, { version: message.versao_tiss || undefined, type: 'DEMONSTRATIVO_ANALISE_CONTA' })
      if (result.tipo_mensagem !== 'DEMONSTRATIVO_ANALISE_CONTA' || !result.payload) throw new HttpError(422, 'O XML vinculado não corresponde ao demonstrativo de análise.')
      originals.set(String(message.id), result)
    }
  }

  const normalized = (resources || []).map((resource: any) => {
    const glosa = glosaById.get(String(resource.glosa_id || '')) || null
    const guideId = resource.guia_tiss_id || glosa?.guia_tiss_id
    const guide = guideById.get(String(guideId || '')) || null
    const metadata = asObject(resource.metadata)
    const glosaMetadata = asObject(glosa?.metadata)
    const identity = guideIdentityFrom(resource, glosa, guide)
    if (glosaMetadata.numero_guia_prestador && trim(glosaMetadata.numero_guia_prestador) !== identity.provider) throw new HttpError(422, 'Guia do prestador diverge da glosa original.')
    if (glosaMetadata.numero_guia_operadora && trim(glosaMetadata.numero_guia_operadora) !== identity.operator) throw new HttpError(422, 'Guia da operadora diverge da glosa original.')
    const protocol = glosaProtocolFrom(conciliation, resource, glosa, guide)
    const originalId = trim(glosaMetadata.tiss_mensagem_id)
    const original = originals.get(originalId)
    if (originalId && !original) throw new HttpError(422, 'Demonstrativo original da glosa não disponível nesta conciliação. Revise a Caixa de Retornos antes de gerar.')
    const evidence = original ? resolveResourceEvidence(original.payload, protocol, identity, glosa, resource.valor_solicitado) : null
    const item = evidence?.item
    const value = Number(resource.valor_solicitado)
    if (!glosa || !Number.isFinite(value) || value <= 0 || !Number.isFinite(Number(glosa.valor)) || Math.round(value * 100) > Math.round(Number(glosa.valor) * 100)) {
      throw new HttpError(422, 'Valor recursado inválido ou superior à glosa registrada.')
    }
    const explicitScope = trim(glosaMetadata.escopo_recurso)
    const guideMeta = asObject(guide?.metadata)
    const savedReasons = Array.isArray(guideMeta.motivos_glosa_guia) ? guideMeta.motivos_glosa_guia.map((r: any) => r.codigo_glosa) : []
    const scope = evidence?.mode || (explicitScope === 'guia' || savedReasons.length ? 'guia' : 'item')
    // Se não houver XML vinculado, os valores de data e sequência devem ter sido
    // explicitamente informados. Não se usa data de identificação/emissão ou posição no array.
    const seq = trim(item?.sequencial_item || glosaMetadata.sequencial_item || metadata.sequencial_item)
    const date = trim(item?.data_realizacao || glosaMetadata.data_realizacao || metadata.data_realizacao)
    if (scope === 'item' && (!/^\d{1,4}$/.test(seq) || Number(seq) <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(date))) {
      throw new HttpError(422, 'Item sem data real ou sequencial do demonstrativo. Confira o XML original antes de gerar.')
    }

    return {
      resourceId: resource.id,
      providerCode: providerCodeFrom(conciliation, resource, glosa, guide),
      protocol,
      sourceVersion: original?.versao_tiss || glosaMetadata.versao_tiss || null,
      item: {
        numeroGuiaOrigem: identity.provider,
        numeroGuiaOperadora: identity.operator,
        senha: trim(metadata?.senha || guide?.senha),
        sequencialItem: seq,
        dataInicio: date,
        dataFim: evidence ? trim(item?.data_fim) : trim(glosaMetadata?.data_fim || metadata?.data_fim),
        codigoTabela: trim(item?.codigo_tabela || glosaMetadata?.codigo_tabela || metadata?.codigo_tabela),
        codigoProcedimento: trim(item?.codigo_procedimento || glosaMetadata?.codigo_procedimento || metadata?.codigo_procedimento),
        descricaoProcedimento: trim(item?.descricao_procedimento || glosaMetadata?.descricao_procedimento || metadata?.descricao_procedimento),
        grauParticipacao: evidence ? trim(item?.grau_participacao) : trim(glosaMetadata?.grau_participacao || metadata?.grau_participacao).replace(/^00$/, ''),
        codigoGlosa: trim(item?.codigo_glosa || glosa?.codigo_glosa || metadata?.cod_glosa || metadata?.codigo_glosa),
        escopoRecurso: scope,
        codigosGlosaGuia: evidence?.reasons || savedReasons,
        valorGlosaGuia: evidence?.guideTotal ?? guideMeta.valor_glosa_guia_original ?? glosaMetadata.valor_glosa_guia,
        sourceKey: evidence?.sourceKey,
        valorRecursado: Number(resource?.valor_solicitado || 0),
        justificativa: trim(resource?.justificativa),
        loteCobrancaOrigem: originalLotFrom(conciliation, resource, glosa, guide),
      },
    }
  })

  const protocols = unique(normalized.map((item: any) => item.protocol))
  if (protocols.length !== 1) {
    throw new HttpError(400, protocols.length === 0
      ? 'Não foi possível identificar o protocolo de glosa original.'
      : 'Os recursos selecionados pertencem a protocolos de glosa diferentes.')
  }

  const providerCodes = unique(normalized.map((item: any) => item.providerCode))
  if (providerCodes.length > 1) throw new HttpError(400, 'Os recursos selecionados usam códigos de prestador diferentes.')

  return {
    providerCode: providerCodes[0] || '',
    sourceVersions: unique(normalized.map((item: any) => item.sourceVersion)),
    resourceIds: normalized.map((item: any) => item.resourceId),
    input: {
      nomeOperadora: trim(operatorName),
      numeroProtocoloGlosa: protocols[0],
      itens: normalized.map((item: any) => item.item),
    },
  }
}
