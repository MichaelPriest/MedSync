import { supabase } from '../lib/supabase/client'

export const ANEXOS_BUCKET = 'anexos'
export const SIGNED_URL_TTL_SECONDS = 300
export const PRIVATE_ANEXO_SCHEME = 'medsync-private://anexos/'

const sanitizarSegmento = (valor, fallback = 'arquivo') => {
  const normalizado = String(valor || fallback).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^_+|_+$/g, '')
  return normalizado || fallback
}

export const extrairStoragePathDeUrl = (url) => {
  if (!url || typeof url !== 'string') return ''
  if (url.startsWith(PRIVATE_ANEXO_SCHEME)) {
    return decodeURIComponent(url.slice(PRIVATE_ANEXO_SCHEME.length).split('?')[0])
  }
  const marcadores = [`/storage/v1/object/public/${ANEXOS_BUCKET}/`, `/storage/v1/object/sign/${ANEXOS_BUCKET}/`, `/storage/v1/object/authenticated/${ANEXOS_BUCKET}/`]
  for (const marcador of marcadores) {
    const indice = url.indexOf(marcador)
    if (indice >= 0) return decodeURIComponent(url.slice(indice + marcador.length).split('?')[0])
  }
  return ''
}

export const obterStoragePathAnexo = (anexo) => anexo?.storage_path || anexo?.path || anexo?.arquivo_path || extrairStoragePathDeUrl(anexo?.url || anexo?.arquivo_url || '')
export const criarLocalizadorPrivadoAnexo = (storagePath) => `${PRIVATE_ANEXO_SCHEME}${encodeURI(storagePath)}`

export const criarPathAnexo = ({ tenantId, conciliacaoId = 'geral', categoria = 'documentos', nomeArquivo = 'arquivo', agora = Date.now(), uuid = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) }) => {
  if (!tenantId) throw new Error('tenantId é obrigatório para anexos.')
  return [tenantId, sanitizarSegmento(conciliacaoId, 'geral'), sanitizarSegmento(categoria, 'documentos'), `${agora}_${uuid}_${sanitizarSegmento(nomeArquivo)}`].join('/')
}

export const criarUrlAssinadaAnexo = async (anexoOuPath, expiresIn = SIGNED_URL_TTL_SECONDS) => {
  const path = typeof anexoOuPath === 'string' ? (extrairStoragePathDeUrl(anexoOuPath) || anexoOuPath) : obterStoragePathAnexo(anexoOuPath)
  if (!path) {
    const urlLegada = typeof anexoOuPath === 'object' ? anexoOuPath?.url : ''
    if (urlLegada && !urlLegada.includes(`/storage/v1/object/public/${ANEXOS_BUCKET}/`) && !urlLegada.startsWith(PRIVATE_ANEXO_SCHEME)) return urlLegada
    throw new Error('Caminho do anexo não encontrado.')
  }
  const { data, error } = await supabase.storage.from(ANEXOS_BUCKET).createSignedUrl(path, expiresIn)
  if (error) throw error
  if (!data?.signedUrl) throw new Error('Não foi possível gerar acesso temporário ao anexo.')
  return data.signedUrl
}

export const abrirAnexoPrivado = async (anexo, { newTab = true } = {}) => {
  const path = obterStoragePathAnexo(anexo)

  // O client instala um interceptor para localizadores medsync-private:// que abre
  // uma única aba no gesto do usuário e resolve a signed URL nessa mesma aba.
  // Usá-lo aqui evita criar um segundo about:blank antes da resolução assíncrona.
  if (newTab && typeof window !== 'undefined' && path) {
    window.open(criarLocalizadorPrivadoAnexo(path), '_blank', 'noopener,noreferrer')
    return criarLocalizadorPrivadoAnexo(path)
  }

  const url = await criarUrlAssinadaAnexo(anexo)
  if (newTab && typeof window !== 'undefined') window.open(url, '_blank', 'noopener,noreferrer')
  return url
}

export const uploadAnexoPrivado = async ({ tenantId, conciliacaoId = null, guiaId = null, categoria = 'documentos', file, descricao = '', metadata = {}, upsert = false }) => {
  if (!file) throw new Error('Arquivo não informado.')
  if (!tenantId) throw new Error('Tenant não informado.')
  const storagePath = criarPathAnexo({ tenantId, conciliacaoId: conciliacaoId || guiaId || 'geral', categoria, nomeArquivo: file.name })
  const { error: uploadError } = await supabase.storage.from(ANEXOS_BUCKET).upload(storagePath, file, { cacheControl: '3600', upsert, contentType: file.type || undefined })
  if (uploadError) throw uploadError
  const registro = { tenant_id: tenantId, conciliacao_id: conciliacaoId || null, categoria, nome: file.name, descricao: descricao || null, url: criarLocalizadorPrivadoAnexo(storagePath), storage_path: storagePath, tipo: file.type || null, tamanho: file.size || null, metadata: { ...metadata, ...(guiaId ? { guia_id: guiaId } : {}) } }
  const { data, error: insertError } = await supabase.from('anexos').insert(registro).select().single()
  if (insertError) {
    await supabase.storage.from(ANEXOS_BUCKET).remove([storagePath])
    throw insertError
  }
  return data
}

export const excluirAnexoPrivado = async (anexo) => {
  if (!anexo?.id) throw new Error('Anexo inválido.')
  const storagePath = obterStoragePathAnexo(anexo)
  if (storagePath) {
    const { count, error: countError } = await supabase.from('anexos').select('id', { count: 'exact', head: true }).eq('storage_path', storagePath)
    if (countError) throw countError
    if ((count || 0) <= 1) {
      const { error: storageError } = await supabase.storage.from(ANEXOS_BUCKET).remove([storagePath])
      if (storageError) throw storageError
    }
  }
  const { error: deleteError } = await supabase.from('anexos').delete().eq('id', anexo.id)
  if (deleteError) throw deleteError
}
