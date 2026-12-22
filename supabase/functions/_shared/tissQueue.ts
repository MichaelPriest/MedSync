import { restoreArchivedTissByHash } from './tissArchiveRecovery.ts'
import { detectTissMessageType, detectTissVersion, extractXmlTag, sha256Hex } from './tiss.ts'
import { canonicalScheduledObservation, isScheduledObservationCandidate } from './tissObservationRetention.ts'

const EXPECTED_DEMONSTRATIVE_TYPES = new Set([
  'DEMONSTRATIVO_ANALISE_CONTA',
  'DEMONSTRATIVO_PAGAMENTO',
  'DEMONSTRATIVO_PAGAMENTO_ODONTOLOGICO',
])

const RESOURCE_RETURN_TYPES = new Set(['RETORNO_RECURSO_GLOSA'])

const TECHNICAL_RETURN_TYPES = new Set([
  'STATUS_PROTOCOLO', 'SITUACAO_DEMONSTRATIVO_RETORNO', 'STATUS_RECURSO_GLOSA',
  'RETORNO_TECNICO_INFORMATIVO',
])

export const TISS_RETURN_CLASSIFICATION = Object.freeze({
  FINANCEIRO_VALIDO: 'financeiro_valido',
  TECNICO_INFORMATIVO: 'tecnico_informativo',
  SEM_DADOS: 'sem_dados',
  ERRO_OPERADORA: 'erro_operadora',
  REVISAO: 'revisao',
  TESTE_IGNORADO: 'teste_ignorado',
})

export const classifyDemonstrativeResponse = (xml: string, detectedType: string, expectedType: string) => {
  const source = String(xml || '').toLowerCase()
  if (source.includes('demonstrativopagamentoodonto')) return 'DEMONSTRATIVO_PAGAMENTO_ODONTOLOGICO'
  if (source.includes('situacaodemonstrativoretorno')) return 'SITUACAO_DEMONSTRATIVO_RETORNO'
  if (detectedType === 'DESCONHECIDO' || detectedType === 'DEMONSTRATIVOS_RETORNO') return detectedType
  return detectedType
}

export const classifyIncomingTissResponse = ({
  xml,
  httpStatus,
  messageType,
  requestProtocol,
  responseProtocol,
  demonstrative,
  metadataExtra = {},
}: any) => {
  const source = String(xml || '')
  // O tipo detectado no XML de resposta prevalece sobre o tipo da solicitação enviada.
  // A operadora pode responder com recibo, status ou erro em vez do demonstrativo esperado.
  const normalizedType = String(messageType || 'DESCONHECIDO')

  if (metadataExtra?.registro_teste === true) {
    return {
      code: TISS_RETURN_CLASSIFICATION.TESTE_IGNORADO,
      queueStatus: 'ignorado',
      actionRequired: false,
      reason: 'Resposta recebida em modo de teste seguro; preservada para diagnóstico sem processamento financeiro automático.',
    }
  }

  const operatorError = Number(httpStatus || 0) >= 400 ||
    /<(?:[A-Za-z0-9_-]+:)?Fault\b/i.test(source) ||
    /<(?:[A-Za-z0-9_-]+:)?(?:codigoErro|mensagemErro|codigoFalha)\b/i.test(source)

  if (operatorError) {
    return {
      code: TISS_RETURN_CLASSIFICATION.ERRO_OPERADORA,
      queueStatus: 'pendente',
      actionRequired: true,
      reason: `Erro técnico/de negócio da operadora (HTTP ${Number(httpStatus || 0) || 'desconhecido'}); preservado para revisão, sem aplicação financeira.`,
    }
  }

  if (normalizedType === 'ERRO_NEGOCIO' || messageType === 'ERRO_NEGOCIO') {
    return {
      code: TISS_RETURN_CLASSIFICATION.ERRO_OPERADORA,
      queueStatus: 'pendente',
      actionRequired: true,
      reason: 'A operadora retornou mensagemErro/erro SOAP. O conteúdo deve ser revisado e não altera valores financeiros.',
    }
  }

  if (TECHNICAL_RETURN_TYPES.has(normalizedType)) {
    return {
      code: TISS_RETURN_CLASSIFICATION.TECNICO_INFORMATIVO,
      queueStatus: 'pendente',
      actionRequired: false,
      reason: 'Retorno operacional TISS: protocolo/status/recibo registrado sem alteração financeira.',
    }
  }

  if (!EXPECTED_DEMONSTRATIVE_TYPES.has(normalizedType) && !RESOURCE_RETURN_TYPES.has(normalizedType)) {
    return {
      code: TISS_RETURN_CLASSIFICATION.REVISAO,
      queueStatus: 'pendente',
      actionRequired: true,
      reason: 'Tipo de mensagem TISS não reconhecido como retorno financeiro suportado; exige revisão sem aplicação automática.',
    }
  }

  const responseLot = extractXmlTag(source, 'numeroLote') || extractXmlTag(source, 'numeroLotePrestador')
  const hasFinancialValue = /<(?:[A-Za-z0-9_-]+:)?(?:valorInformado|valorProcessado|valorLiberado|valorGlosa|valorPago|valorTotal|valorRecursado|valorDeferido|valorIndeferido)\b/i.test(source)
  const hasResponseIdentity = Boolean(responseProtocol || demonstrative || responseLot)
  const hasBusinessPayload = hasResponseIdentity || hasFinancialValue
  const autoReview = Array.isArray(metadataExtra?.auto_conciliacao?.revisao) && metadataExtra.auto_conciliacao.revisao.length > 0
  const resourceType = RESOURCE_RETURN_TYPES.has(normalizedType)


  if (EXPECTED_DEMONSTRATIVE_TYPES.has(normalizedType) && !hasBusinessPayload) {
    return {
      code: TISS_RETURN_CLASSIFICATION.SEM_DADOS,
      queueStatus: 'ignorado',
      actionRequired: false,
      reason: 'A operadora respondeu, mas não enviou demonstrativo, protocolo, lote ou valor financeiro aplicável.',
    }
  }

  if (resourceType && !requestProtocol && !responseProtocol && !hasBusinessPayload) {
    return {
      code: TISS_RETURN_CLASSIFICATION.SEM_DADOS,
      queueStatus: 'ignorado',
      actionRequired: false,
      reason: 'Retorno de recurso sem protocolo ou conteúdo de negócio aplicável.',
    }
  }

  if (autoReview && (hasBusinessPayload || (resourceType && Boolean(requestProtocol || responseProtocol)))) {
    return {
      code: TISS_RETURN_CLASSIFICATION.REVISAO,
      queueStatus: 'pendente',
      actionRequired: true,
      reason: String(metadataExtra?.auto_conciliacao?.revisao?.[0]?.motivo || 'O retorno exige vínculo ou conferência humana.').slice(0, 500),
    }
  }

  if (hasBusinessPayload || (resourceType && Boolean(requestProtocol || responseProtocol))) {
    return {
      code: TISS_RETURN_CLASSIFICATION.FINANCEIRO_VALIDO,
      queueStatus: 'pendente',
      actionRequired: false,
      reason: 'Retorno com conteúdo de negócio suficiente para processamento automático.',
    }
  }

  return {
    code: TISS_RETURN_CLASSIFICATION.TECNICO_INFORMATIVO,
    queueStatus: 'ignorado',
    actionRequired: false,
    reason: 'Resposta técnica registrada apenas para auditoria.',
  }
}

const responseDiagnostics = (xml: string) => {
  const source = String(xml || '')
  const body = source.match(/<(?:[A-Za-z0-9_.-]+:)?Body\b[^>]*>([\s\S]*?)<\/(?:[A-Za-z0-9_.-]+:)?Body>/i)?.[1] || source
  const tags: string[] = []
  const seen = new Set<string>()
  for (const match of body.matchAll(/<(?:[A-Za-z0-9_.-]+:)?([A-Za-z_][A-Za-z0-9_.-]*)\b/g)) {
    const tag = String(match[1] || '')
    const key = tag.toLowerCase()
    if (!tag || seen.has(key) || ['body', 'envelope'].includes(key)) continue
    seen.add(key)
    tags.push(tag)
    if (tags.length >= 24) break
  }

  const countTag = (tag: string) => {
    const pattern = new RegExp(`<(?:[A-Za-z0-9_.-]+:)?${tag}\\b`, 'gi')
    return [...source.matchAll(pattern)].length
  }

  return {
    raiz: tags[0] || null,
    tags,
    contagens: {
      situacao_do_protocolo: countTag('situacaoDoProtocolo'),
      detalhe_lote: countTag('detalheLote'),
      numero_protocolo: countTag('numeroProtocolo'),
      numero_lote: countTag('numeroLote'),
      guias: countTag('guias'),
      procedimentos_realizados: countTag('procedimentoRealizado'),
    },
    tipo_transacao: extractXmlTag(source, 'tipoTransacao') || null,
    situacao_demonstrativo: extractXmlTag(source, 'situacaoDemonstrativo') || null,
    status_protocolo: extractXmlTag(source, 'statusProtocolo') || extractXmlTag(source, 'situacaoProtocolo') || null,
    protocolo_solicitacao_demonstrativo: extractXmlTag(source, 'protocoloSolicitacaoDemonstrativo') || null,
    codigo_glosa: extractXmlTag(source, 'codigoGlosa') || null,
  }
}

export async function persistIncomingXml({
  admin,
  userId = null,
  tenantId,
  convenioId,
  conciliacaoId = null,
  requestProtocol = '',
  expectedType = '',
  endpoint,
  httpStatus,
  requestedVersion,
  xml,
  origem = 'webservice',
  metadataExtra = {},
  observationScope = null,
}: any) {
  // A coluna origem aceita apenas os valores canônicos do banco.
  // Preserve o canal específico no metadata, sem criar categorias incompatíveis.
  const origemRegistrada = origem === 'upload_manual' || origem === 'portal_xml' ? 'upload' : origem
  if (!['webservice', 'upload', 'reprocessamento'].includes(origemRegistrada)) {
    throw new Error('Origem do retorno TISS inválida.')
  }
  const importacaoManual = origemRegistrada === 'upload'
  const hash = await sha256Hex(xml)
  const { data: existing, error: existingError } = await admin
    .from('tiss_mensagens_recebidas')
    .select('id, tenant_id, convenio_id, conciliacao_id, status_processamento, storage_path, tipo_mensagem, versao_tiss, numero_protocolo, numero_demonstrativo, metadata')
    .eq('tenant_id', tenantId)
    .eq('hash_sha256', hash)
    .maybeSingle()
  if (existingError) throw existingError
  if (existing) return { ...existing, duplicate: true, hash_sha256: hash }
  const historical = await restoreArchivedTissByHash(admin, tenantId, hash)
  if (historical) return historical

  const dateFolder = new Date().toISOString().slice(0, 10)
  const storageFolder = importacaoManual ? 'tiss-manual' : 'tiss-auto'
  const storagePath = `${tenantId}/${storageFolder}/${dateFolder}/${hash}.xml`
  const fileName = `tiss_${importacaoManual ? 'manual' : (expectedType || 'retorno')}_${hash.slice(0, 12)}.xml`
  const version = detectTissVersion(xml) || requestedVersion || null
  const detectedType = detectTissMessageType(xml)
  const messageType = classifyDemonstrativeResponse(xml, detectedType, expectedType)
  const responseProtocol = extractXmlTag(xml, 'numeroProtocolo') || extractXmlTag(xml, 'numeroProtocoloRecurso')
  const protocol = requestProtocol || responseProtocol
  const demonstrative = extractXmlTag(xml, 'numeroDemonstrativo')
  const classification = classifyIncomingTissResponse({
    xml,
    httpStatus,
    messageType,
    expectedType,
    requestProtocol,
    responseProtocol,
    demonstrative,
    metadataExtra,
  })

  // Only a scheduled automatic observation may reuse the latest completed snapshot
  // from the exact tenant/operator/unit/provider/request scope. An older equal
  // snapshot never suppresses a subsequent business-state transition.
  let observationMetadata: Record<string, string> = {}
  if (isScheduledObservationCandidate({
    scope: observationScope, origin: origemRegistrada, httpStatus, type: messageType,
    classification: classification.code, expectedType, manualTest: metadataExtra?.registro_teste === true,
  })) {
    const canonical = canonicalScheduledObservation(xml)
    if (canonical !== null) {
      const scopeHash = await sha256Hex(JSON.stringify([tenantId, convenioId, endpoint, requestedVersion, version, messageType, observationScope]))
      const semanticHash = await sha256Hex(canonical)
      observationMetadata = { observacao_escopo_v1: scopeHash, observacao_hash_v1: semanticHash }
      const { data: latest, error: latestError } = await admin.from('tiss_mensagens_recebidas')
        .select('id, tenant_id, convenio_id, conciliacao_id, status_processamento, storage_path, tipo_mensagem, versao_tiss, numero_protocolo, numero_demonstrativo, hash_sha256, metadata')
        .eq('tenant_id', tenantId)
        .eq('convenio_id', convenioId)
        .eq('tipo_mensagem', messageType)
        // Bound the lookup to the existing (tenant_id, convenio_id, recebido_em) index.
        // A new daily snapshot is intentionally retained even without a state change.
        .gte('recebido_em', new Date(Date.now() - 24 * 60 * 60_000).toISOString())
        .eq('metadata->>observacao_escopo_v1', scopeHash)
        .order('recebido_em', { ascending: false }).order('id', { ascending: false })
        .limit(1).maybeSingle()
      // Fail open on lookup failure: the existing persistence path preserves the XML.
      if (!latestError && latest?.storage_path && latest.tipo_mensagem === messageType &&
          latest.metadata?.observacao_hash_v1 === semanticHash && latest.metadata?.requer_acao_humana !== true &&
          latest.metadata?.aplicacao?.requer_revisao !== true &&
          ((classification.queueStatus === 'ignorado' && latest.status_processamento === 'ignorado') ||
           (classification.queueStatus === 'pendente' && latest.status_processamento === 'processado'))) {
        return { ...latest, duplicate: true, duplicate_semantic: true, observed_hash_sha256: hash }
      }
    }
  }

  // O caminho contém o hash e o tenant. Reutilize somente conteúdo idêntico.
  const bucket = admin.storage.from('anexos')
  const { error: uploadError } = await bucket.upload(
    storagePath,
    new Blob([xml], { type: 'application/xml;charset=utf-8' }),
    { contentType: 'application/xml', upsert: false, cacheControl: '3600' },
  )
  if (uploadError) {
    const { data: stored, error: readError } = await bucket.download(storagePath)
    if (readError || !stored || await sha256Hex(await stored.text()) !== hash) throw uploadError
  }

  const { data: priorAttachment, error: lookupError } = await admin.from('anexos')
    .select('id').eq('tenant_id', tenantId).eq('storage_path', storagePath)
    .limit(1).maybeSingle()
  if (lookupError) throw lookupError
  let attachment = priorAttachment
  if (!attachment) {
    const { data: created, error: attachmentError } = await admin.from('anexos').insert({
      tenant_id: tenantId,
      conciliacao_id: conciliacaoId || null,
      categoria: 'xml_tiss_webservice',
      nome: fileName,
      descricao: importacaoManual
        ? `XML TISS importado manualmente (${messageType}).`
        : `XML TISS recebido automaticamente da operadora (${messageType}).`,
      url: null,
      storage_path: storagePath,
      tipo: 'application/xml',
      tamanho: new TextEncoder().encode(xml).byteLength,
      created_by: userId || null,
    }).select('id').single()
    if (attachmentError) throw attachmentError
    attachment = created
  }

  const { data: queued, error: queueError } = await admin.from('tiss_mensagens_recebidas').insert({
    tenant_id: tenantId,
    convenio_id: convenioId,
    conciliacao_id: conciliacaoId || null,
    origem: origemRegistrada,
    tipo_mensagem: messageType,
    versao_tiss: version,
    numero_protocolo: protocol || null,
    numero_demonstrativo: demonstrative || null,
    hash_sha256: hash,
    storage_path: storagePath,
    status_processamento: classification.queueStatus,
    processado_em: classification.queueStatus === 'ignorado' ? new Date().toISOString() : null,
    metadata: {
      anexo_id: attachment.id,
      endpoint,
      http_status: httpStatus,
      versao_solicitada: requestedVersion,
      tipo_esperado: expectedType,
      classificacao_retorno: classification.code,
      requer_acao_humana: classification.actionRequired,
      motivo_classificacao: classification.reason,
      protocolo_origem: responseProtocol ? 'resposta' : (requestProtocol ? 'solicitacao' : null),
      diagnostico_retorno: responseDiagnostics(xml),
      ...metadataExtra,
      ...observationMetadata,
      origem_recebimento: origem,
    },
  }).select('id, tenant_id, convenio_id, conciliacao_id, status_processamento, storage_path, tipo_mensagem, versao_tiss, numero_protocolo, numero_demonstrativo, metadata').single()

  if (queueError) {
    // Preserve o arquivo e o anexo para nova tentativa, inclusive em concorrência.
    throw queueError
  }
  return { ...queued, duplicate: false, hash_sha256: hash }
}
