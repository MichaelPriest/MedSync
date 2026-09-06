import { detectTissMessageType, detectTissVersion, extractXmlTag, sha256Hex } from './tiss.ts'

const EXPECTED_DEMONSTRATIVE_TYPES = new Set([
  'DEMONSTRATIVO_ANALISE_CONTA',
  'DEMONSTRATIVO_PAGAMENTO',
  'DEMONSTRATIVO_PAGAMENTO_ODONTOLOGICO',
])

export const classifyDemonstrativeResponse = (xml: string, detectedType: string, expectedType: string) => {
  const source = String(xml || '').toLowerCase()
  if (source.includes('demonstrativopagamentoodonto')) return 'DEMONSTRATIVO_PAGAMENTO_ODONTOLOGICO'
  if (source.includes('situacaodemonstrativoretorno')) return 'SITUACAO_DEMONSTRATIVO_RETORNO'
  if (detectedType === 'DESCONHECIDO' || detectedType === 'DEMONSTRATIVOS_RETORNO') {
    return EXPECTED_DEMONSTRATIVE_TYPES.has(expectedType) ? expectedType : detectedType
  }
  return detectedType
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
}: any) {
  const hash = await sha256Hex(xml)
  const { data: existing, error: existingError } = await admin
    .from('tiss_mensagens_recebidas')
    .select('id, status_processamento, storage_path, tipo_mensagem, versao_tiss, numero_protocolo, numero_demonstrativo')
    .eq('tenant_id', tenantId)
    .eq('hash_sha256', hash)
    .maybeSingle()
  if (existingError) throw existingError
  if (existing) return { ...existing, duplicate: true, hash_sha256: hash }

  const dateFolder = new Date().toISOString().slice(0, 10)
  const storagePath = `${tenantId}/tiss-auto/${dateFolder}/${hash}.xml`
  const fileName = `tiss_${expectedType || 'retorno'}_${hash.slice(0, 12)}.xml`
  const version = detectTissVersion(xml) || requestedVersion || null
  const detectedType = detectTissMessageType(xml)
  const messageType = classifyDemonstrativeResponse(xml, detectedType, expectedType)
  const protocol = requestProtocol || extractXmlTag(xml, 'numeroProtocolo') || extractXmlTag(xml, 'numeroProtocoloRecurso')
  const demonstrative = extractXmlTag(xml, 'numeroDemonstrativo')

  const { error: uploadError } = await admin.storage.from('anexos').upload(
    storagePath,
    new Blob([xml], { type: 'application/xml;charset=utf-8' }),
    { contentType: 'application/xml', upsert: false, cacheControl: '3600' },
  )
  if (uploadError) throw uploadError

  const { data: attachment, error: attachmentError } = await admin.from('anexos').insert({
    tenant_id: tenantId,
    conciliacao_id: conciliacaoId || null,
    categoria: 'xml_tiss_webservice',
    nome: fileName,
    descricao: `XML TISS recebido automaticamente da operadora (${messageType}).`,
    url: null,
    storage_path: storagePath,
    tipo: 'application/xml',
    tamanho: new TextEncoder().encode(xml).byteLength,
    created_by: userId || null,
  }).select('id').single()
  if (attachmentError) {
    await admin.storage.from('anexos').remove([storagePath])
    throw attachmentError
  }

  const { data: queued, error: queueError } = await admin.from('tiss_mensagens_recebidas').insert({
    tenant_id: tenantId,
    convenio_id: convenioId,
    conciliacao_id: conciliacaoId || null,
    origem,
    tipo_mensagem: messageType,
    versao_tiss: version,
    numero_protocolo: protocol || null,
    numero_demonstrativo: demonstrative || null,
    hash_sha256: hash,
    storage_path: storagePath,
    status_processamento: 'pendente',
    metadata: {
      anexo_id: attachment.id,
      endpoint,
      http_status: httpStatus,
      versao_solicitada: requestedVersion,
      tipo_esperado: expectedType,
      ...metadataExtra,
    },
  }).select('id, status_processamento, storage_path, tipo_mensagem, versao_tiss, numero_protocolo, numero_demonstrativo').single()

  if (queueError) {
    await admin.from('anexos').delete().eq('id', attachment.id)
    await admin.storage.from('anexos').remove([storagePath])
    throw queueError
  }
  return { ...queued, duplicate: false, hash_sha256: hash }
}
