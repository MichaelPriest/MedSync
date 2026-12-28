// Lossless, bounded TISS archive format. No destructive operation here.
export const MAX_ITEMS = 40
export const MAX_XML = 256 * 1024
export const MAX_PAYLOAD = 24 * 1024 * 1024
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const sha = /^[0-9a-f]{64}$/
export const kinds = ['status_processado', 'demonstrativo_sem_dados'] as const
export type Kind = typeof kinds[number]
type Row = Record<string, any>
export type Entry = { message: Row; attachment: Row; xml_base64: string; xml_bytes: number; content_type: string }
export type Bundle = { format: 'medsync-tiss-archive-v1'; batch_id: string; tenant_id: string; kind: Kind; items: Entry[] }
export const isUuid = (v: unknown): v is string => typeof v === 'string' && uuid.test(v)
export async function digest(bytes: Uint8Array) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(bytes).buffer))).map(v => v.toString(16).padStart(2, '0')).join('')
}
export function toBase64(bytes: Uint8Array) {
  let s = ''
  for (let i=0; i<bytes.length; i+=16384) s += String.fromCharCode(...bytes.subarray(i,i+16384))
  return btoa(s)
}
export function fromBase64(s: string) { return Uint8Array.from(atob(s), c => c.charCodeAt(0)) }
export function eligible(message: Row, attachment: Row, tenant: string, kind: Kind) {
  const m=message, a=attachment, meta=m.metadata || {}
  return isUuid(m.id) && isUuid(a.id) && isUuid(tenant) && m.tenant_id===tenant && a.tenant_id===tenant
    && sha.test(m.hash_sha256) && typeof m.storage_path==='string'
    && m.storage_path.startsWith(tenant+'/tiss-auto/') && m.storage_path.endsWith('/'+m.hash_sha256+'.xml')
    && m.storage_path.split('/').length===4
    && meta.coleta_automatica===true && meta.requer_acao_humana===false
    && !m.conciliacao_id && !m.erro_processamento && a.id===meta.anexo_id
    && a.storage_path===m.storage_path && a.categoria==='xml_tiss_webservice'
    && !a.conciliacao_id && !a.guia_tiss_id && !a.glosa_id && !a.recurso_id
    && (kind==='status_processado' ? m.tipo_mensagem==='STATUS_PROTOCOLO' && m.status_processamento==='processado'
      : ['DEMONSTRATIVO_ANALISE_CONTA','DEMONSTRATIVO_PAGAMENTO'].includes(m.tipo_mensagem) && m.status_processamento==='ignorado' && meta.classificacao_retorno==='sem_dados')
}
export async function verifyBundle(bundle: Bundle) {
  if (bundle?.format!=='medsync-tiss-archive-v1' || !isUuid(bundle.batch_id) || !isUuid(bundle.tenant_id)
       || !kinds.includes(bundle.kind) || !Array.isArray(bundle.items) || !bundle.items.length || bundle.items.length>MAX_ITEMS) throw Error('invalid_bundle')
  const messageIds=new Set(), attachmentIds=new Set(), paths=new Set()
  let sourceXmlBytes=0
  for (const item of bundle.items) {
    const m=item.message, a=item.attachment
    if (!m || !a || !eligible(m,a,bundle.tenant_id,bundle.kind) || messageIds.has(m.id) || attachmentIds.has(a.id) || paths.has(m.storage_path)) throw Error('invalid_item')
    if (typeof item.xml_base64!=='string' || item.xml_base64.length>Math.ceil(MAX_XML/3)*4) throw Error('xml_size_limit')
    const bytes=fromBase64(item.xml_base64)
    if (bytes.length===0 || bytes.length>MAX_XML || bytes.length!==item.xml_bytes || Number(a.tamanho)!==bytes.length || await digest(bytes)!==m.hash_sha256) throw Error('xml_integrity')
    messageIds.add(m.id); attachmentIds.add(a.id); paths.add(m.storage_path); sourceXmlBytes+=bytes.length
  }
  return {sourceXmlBytes, messageIds:[...messageIds] as string[], attachmentIds:[...attachmentIds] as string[]}
}
export async function transform(bytes: Uint8Array, operation: 'compress'|'decompress') {
  const transformer=operation==='compress' ? new CompressionStream('gzip') : new DecompressionStream('gzip')
  const reader=new Blob([bytes.slice().buffer]).stream().pipeThrough(transformer).getReader()
  const pieces: Uint8Array[]=[]; let length=0
  try {
    while (true) {
      const {done,value}=await reader.read()
      if(done) break
      length+=value.length
      if(length>MAX_PAYLOAD) {await reader.cancel(); throw Error('bundle_size_limit')}
      pieces.push(value)
    }
  } finally { reader.releaseLock() }
  const result=new Uint8Array(length); let i=0
  for(const piece of pieces) { result.set(piece,i); i+=piece.length }
  return result
}
export async function encodeBundle(bundle: Bundle) {
  const manifest=await verifyBundle(bundle)
  const payload=new TextEncoder().encode(JSON.stringify(bundle))
  if(payload.length>MAX_PAYLOAD) throw Error('bundle_size_limit')
  const compressed=await transform(payload,'compress')
  return {compressed, payloadSha256:await digest(payload), archiveSha256:await digest(compressed), uncompressedBytes:payload.length, ...manifest}
}
export async function decodeBundle(compressed: Uint8Array, archiveSha256: string, payloadSha256: string) {
  if(compressed.length>MAX_PAYLOAD || await digest(compressed)!==archiveSha256) throw Error('archive_integrity')
  const payload=await transform(compressed,'decompress')
  if(await digest(payload)!==payloadSha256) throw Error('payload_integrity')
  const bundle=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(payload)) as Bundle
  return {bundle, ...await verifyBundle(bundle), uncompressedBytes:payload.length}
}
