import { createClient } from '@supabase/supabase-js'
import { notify } from '../notify'
import { guardPaymentMutation, PAYMENT_EVIDENCE_MESSAGE } from '../../utils/paymentEvidenceGuard'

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

// Defesa em profundidade para telas legadas: pagamentos continuam sendo
// persistidos somente quando o mesmo payload carrega evidência de demonstrativo
// TISS. Updates exclusivamente financeiros são bloqueados; formulários maiores
// têm os campos financeiros protegidos removidos para não impedir alterações
// administrativas não financeiras.
const originalFrom = supabase.from.bind(supabase)
const PAYMENT_MUTATION_METHODS = new Set(['insert', 'update', 'upsert'])

const showPaymentGuardMessage = (message) => {
  if (typeof window === 'undefined') return
  notify.info(message || PAYMENT_EVIDENCE_MESSAGE)
}

const createPaymentGuardError = (message) => {
  const error = new Error(message || PAYMENT_EVIDENCE_MESSAGE)
  error.name = 'PaymentEvidenceRequiredError'
  error.code = 'MEDSYNC_PAYMENT_EVIDENCE_REQUIRED'
  return error
}

supabase.from = (relation) => {
  const builder = originalFrom(relation)

  return new Proxy(builder, {
    get(target, property, receiver) {
      const original = Reflect.get(target, property, receiver)
      if (!PAYMENT_MUTATION_METHODS.has(property) || typeof original !== 'function') {
        return typeof original === 'function' ? original.bind(target) : original
      }

      return (values, options) => {
        const guarded = guardPaymentMutation(relation, property, values)
        if (guarded.action === 'block') {
          showPaymentGuardMessage(guarded.message)
          throw createPaymentGuardError(guarded.message)
        }
        if (guarded.action === 'sanitize') showPaymentGuardMessage(guarded.message)
        return original.call(target, guarded.values, options)
      }
    }
  })
}

// O SDK do Supabase encapsula respostas HTTP não-2xx de Edge Functions em
// FunctionsHttpError e, por padrão, a mensagem visível ao usuário perde o JSON
// devolvido pela própria função. Enriquecemos apenas a mensagem do erro, sem
// alterar status, payload de sucesso ou fluxo de autenticação.
const originalFunctionsInvoke = supabase.functions.invoke.bind(supabase.functions)
supabase.functions.invoke = async (...args) => {
  const result = await originalFunctionsInvoke(...args)
  const context = result?.error?.context
  if (!result?.error || !context || typeof context.clone !== 'function') return result

  try {
    const payload = await context.clone().json()
    const backendMessage = payload?.error || payload?.message
    if (!backendMessage) return result

    const enrichedError = new Error(String(backendMessage))
    enrichedError.name = result.error.name || 'FunctionsHttpError'
    enrichedError.cause = result.error
    enrichedError.context = context
    enrichedError.status = Number(context.status || 0) || undefined
    return { ...result, error: enrichedError }
  } catch {
    return result
  }
}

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
