import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables')
}

// Configuração com opções adicionais
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  },
  db: {
    schema: 'public'
  }
})

const PRIVATE_ATTACHMENT_SCHEME = 'medsync-private://anexos/'
const LEGACY_PUBLIC_ATTACHMENT_MARKER = '/storage/v1/object/public/anexos/'
const SIGNED_URL_TTL_SECONDS = 300

const extrairPathAnexoPrivado = (valor) => {
  if (!valor || typeof valor !== 'string') return ''
  if (valor.startsWith(PRIVATE_ATTACHMENT_SCHEME)) {
    return decodeURIComponent(valor.slice(PRIVATE_ATTACHMENT_SCHEME.length).split('?')[0])
  }
  const indice = valor.indexOf(LEGACY_PUBLIC_ATTACHMENT_MARKER)
  if (indice >= 0) {
    return decodeURIComponent(valor.slice(indice + LEGACY_PUBLIC_ATTACHMENT_MARKER.length).split('?')[0])
  }
  return ''
}

// Compatibilidade temporária para telas legadas que ainda usam window.open(anexo.url).
// O localizador persistido não concede acesso ao objeto: antes de abrir, ele é trocado
// por uma URL assinada curta do bucket privado.
if (typeof window !== 'undefined' && !window.__medsyncPrivateAttachmentOpenInstalled) {
  const originalOpen = window.open.bind(window)
  window.__medsyncPrivateAttachmentOpenInstalled = true
  window.open = (url, target, features) => {
    const path = extrairPathAnexoPrivado(url)
    if (!path) return originalOpen(url, target, features)

    const popup = originalOpen('', target || '_blank', features || 'noopener,noreferrer')
    supabase.storage.from('anexos').createSignedUrl(path, SIGNED_URL_TTL_SECONDS)
      .then(({ data, error }) => {
        if (error || !data?.signedUrl) throw error || new Error('URL assinada não gerada')
        if (popup && !popup.closed) popup.location.replace(data.signedUrl)
        else originalOpen(data.signedUrl, target || '_blank', features || 'noopener,noreferrer')
      })
      .catch((error) => {
        console.error('Não foi possível abrir anexo privado:', error)
        if (popup && !popup.closed) popup.close()
      })

    return popup
  }
}
