import { ehCaminhoRetornoTiss, urlTemporariaRetornoTiss } from './xmlTiss.js'
import { normalizeCompanyDestination } from '../../utils/accessArea'
import { createClient } from '@supabase/supabase-js'
import { notify } from '../notify'
import { guardPaymentMutation, PAYMENT_EVIDENCE_MESSAGE } from '../../utils/paymentEvidenceGuard'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables')
}

// Configuração com opções adicionais
export const primaryClient = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  },
  db: {
    schema: 'public'
  }
})

const scopeKey = 'medsync.company.session'
const active = sessionStorage.getItem(scopeKey)
const loginUrl = import.meta.env.VITE_CLINICA_PREVIEW === 'true' ? '#/login' : '/login'
function companyClient(key) {
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: { storageKey: key, storage: sessionStorage, detectSessionInUrl: false }
  })
}
export const supabase = active ? companyClient(active) : primaryClient

function resetCompany() {
  sessionStorage.removeItem(scopeKey)
  if (active) sessionStorage.removeItem(active)
  for (const key of ['user_profile', 'unidadeAtual', 'tenant_selecionado', 'tenant_logo']) localStorage.removeItem(key)
}

if (active) {
  primaryClient.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT' || !session || !active.startsWith('ms-' + session.user.id + ':')) {
      resetCompany()
      window.location.replace(loginUrl)
      if (loginUrl.startsWith('#')) window.location.reload()
    }
  })
}

export async function validateCompanySession(user) {
  if (!active) return !user?.app_metadata?.medsync_owner
  if (!user?.app_metadata?.medsync_owner) return false
  const { data, error } = await primaryClient.rpc('minhas_empresas_medsync')
  return !error && data?.some(row => row.perfil === user.id && !row.principal)
}

export async function leaveCompany() {
  if (!active) return
  resetCompany()
  try { await primaryClient.auth.signOut({ scope: 'local' }) }
  finally {
    window.location.replace(loginUrl)
    if (loginUrl.startsWith('#')) window.location.reload()
  }
}

export async function openCompany(choice, destination = '/dashboard') {
  const target = normalizeCompanyDestination(destination)
  const { data: { user }, error } = await primaryClient.auth.getUser()
  if (error || !user) throw new Error('Entre novamente na conta principal.')
  let nextKey
  if (!choice.principal) {
    const { data, error: denied } = await primaryClient.functions.invoke('empresas-login', {
      body: { action: 'select', empresa: choice.empresa }
    })
    if (denied || !data?.access_token) throw new Error('Não foi possível abrir esta empresa.')
    nextKey = 'ms-' + user.id + ':' + crypto.randomUUID()
    const next = companyClient(nextKey)
    const result = await next.auth.setSession(data)
    if (result.error || result.data.user?.id !== choice.perfil || result.data.user?.app_metadata?.medsync_owner !== user.id) {
      await next.auth.signOut({ scope: 'local' })
      throw new Error('Não foi possível validar o vínculo.')
    }
  } else if (choice.perfil !== user.id) throw new Error('Conta principal alterada.')
  if (active) await supabase.auth.signOut({ scope: 'local' })
  resetCompany()
  if (nextKey) sessionStorage.setItem(scopeKey, nextKey)
  if (import.meta.env.VITE_CLINICA_PREVIEW === 'true') {
    window.location.hash = target
    window.location.reload()
  } else window.location.replace(target)
}

const PRIVATE_ATTACHMENT_SCHEME = 'medsync-private://anexos/'
const ATTACHMENT_STORAGE_MARKERS = [
  '/storage/v1/object/public/anexos/',
  '/storage/v1/object/sign/anexos/',
  '/storage/v1/object/authenticated/anexos/'
]
const SIGNED_URL_TTL_SECONDS = 300

const extrairPathAnexoPrivado = (valor) => {
  if (!valor || typeof valor !== 'string') return ''
  if (valor.startsWith(PRIVATE_ATTACHMENT_SCHEME)) {
    return decodeURIComponent(valor.slice(PRIVATE_ATTACHMENT_SCHEME.length).split('?')[0])
  }
  for (const marcador of ATTACHMENT_STORAGE_MARKERS) {
    const indice = valor.indexOf(marcador)
    if (indice >= 0) {
      return decodeURIComponent(valor.slice(indice + marcador.length).split('?')[0])
    }
  }
  return ''
}

const criarLocalizadorPrivadoAnexo = (path) => `${PRIVATE_ATTACHMENT_SCHEME}${encodeURI(String(path || '').replace(/^\/+/, ''))}`

// O bucket `anexos` é privado. Algumas telas legadas ainda chamam getPublicUrl()
// antes de persistir o registro em `anexos`; devolver um localizador interno evita
// que novas gravações armazenem uma URL pública que não representa autorização.
// Outros buckets (como `logos`) continuam usando o comportamento padrão do SDK.
const originalStorageFrom = supabase.storage.from.bind(supabase.storage)
supabase.storage.from = (bucket) => {
  const storageBucket = originalStorageFrom(bucket)
  if (bucket !== 'anexos') return storageBucket

  return new Proxy(storageBucket, {
    get(target, property, receiver) {
      if (property === 'getPublicUrl') {
        return (path) => ({ data: { publicUrl: criarLocalizadorPrivadoAnexo(path) } })
      }
      const original = Reflect.get(target, property, receiver)
      return typeof original === 'function' ? original.bind(target) : original
    }
  })
}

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

const abrirPathAnexoPrivado = (path, target = '_blank', features = 'noopener,noreferrer') => {
  if (!path || typeof window === 'undefined') return null
  const originalOpen = window.__medsyncOriginalWindowOpen || window.open.bind(window)
  const normalizedTarget = target || '_blank'
  const sameWindow = normalizedTarget === '_self'
  const xml = ehCaminhoRetornoTiss(path)
  const popup = sameWindow ? null : xml ? originalOpen('', '_blank') : originalOpen('', normalizedTarget, features || 'noopener,noreferrer')
  if (xml && popup) popup.opener = null
  const pending = xml
    ? urlTemporariaRetornoTiss(supabase, path, SIGNED_URL_TTL_SECONDS).then(signedUrl => ({ data: { signedUrl } }))
    : originalStorageFrom('anexos').createSignedUrl(path, SIGNED_URL_TTL_SECONDS)
  pending.then(({ data, error }) => {
      if (error || !data?.signedUrl) throw error || new Error('URL assinada não gerada')
      if (sameWindow) window.location.assign(data.signedUrl)
      else if (popup && !popup.closed) popup.location.replace(data.signedUrl)
      else originalOpen(data.signedUrl, normalizedTarget, features || 'noopener,noreferrer')
    })
    .catch((error) => {
      console.error('Não foi possível abrir anexo privado:', error)
      if (popup && !popup.closed) popup.close()
      notify.error('Não foi possível abrir o anexo. Tente novamente.')
    })

  return sameWindow ? window : popup
}

// Compatibilidade temporária para telas legadas que ainda usam
// window.open(anexo.url). O localizador persistido não concede acesso ao objeto:
// antes de abrir, ele é trocado por uma URL assinada curta do bucket privado.
if (typeof window !== 'undefined' && !window.__medsyncPrivateAttachmentOpenInstalled) {
  const originalOpen = window.open.bind(window)
  window.__medsyncOriginalWindowOpen = originalOpen
  window.__medsyncPrivateAttachmentOpenInstalled = true
  window.open = (url, target, features) => {
    const path = extrairPathAnexoPrivado(url)
    if (!path) return originalOpen(url, target, features)
    return abrirPathAnexoPrivado(path, target, features)
  }
}

// Algumas telas antigas renderizam <a href={anexo.url}> em vez de window.open.
// Interceptamos somente URLs do bucket privado; navegação normal permanece intacta.
if (typeof document !== 'undefined' && !window.__medsyncPrivateAttachmentClickInstalled) {
  window.__medsyncPrivateAttachmentClickInstalled = true
  document.addEventListener('click', (event) => {
    const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null
    if (!anchor) return
    const href = anchor.getAttribute('href') || ''
    const path = extrairPathAnexoPrivado(href)
    if (!path) return

    event.preventDefault()
    event.stopPropagation()
    abrirPathAnexoPrivado(path, anchor.getAttribute('target') || '_self', 'noopener,noreferrer')
  }, true)
}
