import { HttpError } from './auth.ts'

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
    trim(resource?.numero_protocolo_origem) ||
    resourceMetadata?.numero_protocolo_origem ||
    resourceMetadata?.protocolo_glosa ||
    glosaMetadata?.numero_protocolo ||
    glosaMetadata?.protocolo ||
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

  const normalized = (resources || []).map((resource: any, index: number) => {
    const glosa = glosaById.get(String(resource.glosa_id || '')) || null
    const guideId = resource.guia_tiss_id || glosa?.guia_tiss_id
    const guide = guideById.get(String(guideId || '')) || null
    const metadata = asObject(resource.metadata)
    const glosaMetadata = asObject(glosa?.metadata)
    const identity = guideIdentityFrom(resource, glosa, guide)

    return {
      resourceId: resource.id,
      providerCode: providerCodeFrom(conciliation, resource, glosa, guide),
      protocol: glosaProtocolFrom(conciliation, resource, glosa, guide),
      item: {
        numeroGuiaOrigem: identity.provider,
        numeroGuiaOperadora: identity.operator,
        senha: trim(metadata?.senha || guide?.senha),
        sequencialItem: trim(metadata?.sequencial_item || glosaMetadata?.sequencial_item || String(index + 1)),
        dataInicio: trim(metadata?.data_realizacao || glosaMetadata?.data_realizacao || glosa?.data_identificacao || guide?.data_inicio_fat),
        dataFim: trim(metadata?.data_fim || glosaMetadata?.data_fim),
        codigoTabela: trim(metadata?.codigo_tabela || glosaMetadata?.codigo_tabela || '00'),
        codigoProcedimento: trim(metadata?.codigo_procedimento || glosaMetadata?.codigo_procedimento),
        descricaoProcedimento: trim(metadata?.descricao_procedimento || glosaMetadata?.descricao_procedimento || glosa?.descricao),
        grauParticipacao: trim(metadata?.grau_participacao || glosaMetadata?.grau_participacao),
        codigoGlosa: trim(resource?.codigo_glosa || metadata?.cod_glosa || metadata?.codigo_glosa || glosa?.codigo_glosa),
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
    resourceIds: normalized.map((item: any) => item.resourceId),
    input: {
      nomeOperadora: trim(operatorName),
      numeroProtocoloGlosa: protocols[0],
      itens: normalized.map((item: any) => item.item),
    },
  }
}
