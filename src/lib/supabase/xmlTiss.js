// A TISS attachment is a logical address. The server resolves the document
// through the authenticated inbox, never by signing the whole private pack.
const tissPath = /^([a-f0-9-]{36})\/tiss-(?:auto|manual)\/\d{4}-\d{2}-\d{2}\/([a-f0-9]{64})\.xml$/
export const ehCaminhoRetornoTiss = path => tissPath.test(path)

export async function urlTemporariaRetornoTiss(supabase, path, seconds = 300) {
  const match = tissPath.exec(path)
  if (!match) throw new Error('Caminho de retorno inválido.')
  const { data, error } = await supabase.functions.invoke('tiss-archive-read', {
    body: { mode: 'live_xml', tenant_id: match[1], sha256: match[2] },
  })
  if (error || !data?.success || data.sha256 !== match[2]) throw new Error('Não foi possível verificar o XML TISS.')
  const bytes = Uint8Array.from(atob(data.xml_base64), value => value.charCodeAt(0))
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  const hash = Array.from(digest, value => value.toString(16).padStart(2, '0')).join('')
  if (bytes.length !== data.xml_bytes || hash !== match[2]) throw new Error('Falha na verificação do XML TISS.')
  // A direct link must not execute processing instructions from a third-party XML.
  const local = URL.createObjectURL(new Blob([bytes], { type: 'text/plain;charset=utf-8' }))
  setTimeout(() => URL.revokeObjectURL(local), Math.min(300, Math.max(1, seconds)) * 1000)
  return local
}
