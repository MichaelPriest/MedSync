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
  // Logical paths of TISS messages remain unchanged after consolidation.
  const tiss = /^([a-f0-9-]{36})\/tiss-(?:auto|manual)\/\d{4}-\d{2}-\d{2}\/([a-f0-9]{64})\.xml$/.exec(path)
  if (tiss) {
    const { data: xml, error: falha } = await supabase.functions.invoke('tiss-archive-read', {
      body: { mode: 'live_xml', tenant_id: tiss[1], sha256: tiss[2] },
    })
    if (falha || !xml?.success || xml.sha256 !== tiss[2]) throw new Error('Não foi possível verificar o XML TISS.')
    const bytes = Uint8Array.from(atob(xml.xml_base64), value => value.charCodeAt(0))
    if (bytes.length !== xml.xml_bytes) throw new Error('Tamanho inválido do XML TISS.')
    const local = URL.createObjectURL(new Blob([bytes], { type: 'text/plain;charset=utf-8' }))
    setTimeout(() => URL.revokeObjectURL(local), Math.max(1, expiresIn) * 1000)
    return local
  }
  const { data, error } = await supabase.storage.from(ANEXOS_BUCKET).createSignedUrl(path, expiresIn)
  if (error) throw error
  if (!data?.signedUrl) throw new Error('Não foi possível gerar acesso temporário ao anexo.')
  return data.signedUrl
}

export const ehAnexoXml = (anexo) => {
  const nome = String(anexo?.nome || anexo?.name || '').toLowerCase()
  const tipo = String(anexo?.tipo || anexo?.type || '').toLowerCase()
  return nome.endsWith('.xml') || tipo.includes('xml')
}

export const formatarXmlParaVisualizacao = (xml) => {
  const fonte = String(xml || '').replace(/>\s*</g, '><').trim()
  if (!fonte) return ''

  const tokens = fonte.replace(/></g, '>\n<').split('\n')
  let nivel = 0
  const linhas = []

  for (const tokenBruto of tokens) {
    const token = tokenBruto.trim()
    if (!token) continue

    const fechamento = /^<\//.test(token)
    const declaracaoOuComentario = /^<\?|^<!/.test(token)
    const autoFechamento = /\/>$/.test(token) || declaracaoOuComentario
    const abreEFechaNaMesmaLinha = /^<[^!?/][^>]*>.*<\/[^>]+>$/.test(token)

    if (fechamento) nivel = Math.max(0, nivel - 1)
    linhas.push(`${'  '.repeat(nivel)}${token}`)
    if (!fechamento && !autoFechamento && !abreEFechaNaMesmaLinha) nivel += 1
  }

  return linhas.join('\n')
}

const prepararPopup = (titulo = 'Visualização de anexo') => {
  if (typeof window === 'undefined') return null
  const abrir = window.__medsyncOriginalWindowOpen || window.open.bind(window)
  const popup = abrir('', '_blank')
  if (!popup) return null
  try { popup.opener = null } catch { /* noop */ }
  try {
    popup.document.title = titulo
    popup.document.body.innerHTML = '<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;padding:24px;color:#475569">Carregando anexo...</div>'
  } catch { /* o navegador ainda pode navegar normalmente */ }
  return popup
}

const renderizarXmlNoPopup = (popup, xml, anexo, urlOriginal) => {
  if (!popup || popup.closed) return false
  const titulo = anexo?.nome || 'Documento XML'
  const formatado = formatarXmlParaVisualizacao(xml)
  const doc = popup.document
  doc.open()
  doc.write('<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title></title><style>body{margin:0;background:#f8fafc;color:#0f172a;font-family:system-ui,-apple-system,Segoe UI,sans-serif}.bar{position:sticky;top:0;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;background:#fff;border-bottom:1px solid #e2e8f0}.name{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.actions{display:flex;gap:8px}.actions a{font-size:13px;color:#2563eb;text-decoration:none;border:1px solid #bfdbfe;border-radius:8px;padding:7px 10px;background:#eff6ff}.wrap{padding:16px}.xml{margin:0;white-space:pre;overflow:auto;background:#0f172a;color:#e2e8f0;border-radius:10px;padding:16px;line-height:1.5;font:13px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;tab-size:2}</style></head><body><div class="bar"><div class="name" id="xml-title"></div><div class="actions"><a id="xml-original" target="_self">Ver XML original</a></div></div><div class="wrap"><pre class="xml" id="xml-content"></pre></div></body></html>')
  doc.close()
  doc.title = titulo
  doc.getElementById('xml-title').textContent = titulo
  doc.getElementById('xml-content').textContent = formatado
  doc.getElementById('xml-original').href = urlOriginal
  return true
}

export const abrirAnexoPrivado = async (anexo, { newTab = true } = {}) => {
  const popup = newTab ? prepararPopup(anexo?.nome || 'Visualização de anexo') : null

  try {
    const url = await criarUrlAssinadaAnexo(anexo)

    if (!newTab || typeof window === 'undefined') return url

    if (ehAnexoXml(anexo)) {
      const resposta = await fetch(url)
      if (!resposta.ok) throw new Error(`Falha ao carregar XML (${resposta.status})`)
      const xml = await resposta.text()
      if (popup && !popup.closed) {
        renderizarXmlNoPopup(popup, xml, anexo, url)
      } else {
        const abrir = window.__medsyncOriginalWindowOpen || window.open.bind(window)
        const fallback = abrir('', '_blank')
        if (!renderizarXmlNoPopup(fallback, xml, anexo, url)) throw new Error('O navegador bloqueou a abertura do XML.')
      }
      return url
    }

    if (popup && !popup.closed) popup.location.replace(url)
    else {
      const abrir = window.__medsyncOriginalWindowOpen || window.open.bind(window)
      abrir(url, '_blank', 'noopener,noreferrer')
    }
    return url
  } catch (error) {
    if (popup && !popup.closed) popup.close()
    throw error
  }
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
