const PROFILE_CACHE_KEY = 'user_profile'
const ADMIN_ROLE = 'admin_grupo'
const ATTACHMENT_SECTION_HINTS = [
  'anexos da guia',
  'comprovantes de pagamento',
  'documentos de glosa',
  'documentos gerais',
  'outros documentos'
]

const perfilAtual = () => {
  try {
    const raw = window.localStorage.getItem(PROFILE_CACHE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export const usuarioPodeExcluirAnexos = () => perfilAtual()?.role === ADMIN_ROLE

const pertenceAListaDeAnexos = (button) => {
  const actions = button?.parentElement
  if (!actions?.querySelector('button .lucide-eye')) return false

  let node = actions
  for (let depth = 0; node && depth < 7; depth += 1, node = node.parentElement) {
    const text = String(node.textContent || '').toLowerCase()
    if (ATTACHMENT_SECTION_HINTS.some((hint) => text.includes(hint))) return true
  }
  return false
}

export const aplicarVisibilidadeExclusaoAnexos = () => {
  if (typeof document === 'undefined' || typeof window === 'undefined') return

  const podeExcluir = usuarioPodeExcluirAnexos()
  document.querySelectorAll('button').forEach((button) => {
    const trash = button.querySelector('.lucide-trash-2')
    const gerenciado = button.dataset.medsyncAttachmentDelete === 'true'

    if (!trash && !gerenciado) return
    if (!gerenciado && !pertenceAListaDeAnexos(button)) return

    button.dataset.medsyncAttachmentDelete = 'true'
    button.hidden = !podeExcluir
    button.setAttribute('aria-hidden', podeExcluir ? 'false' : 'true')
  })
}

if (typeof window !== 'undefined' && typeof document !== 'undefined' && !window.__medsyncAttachmentDeleteVisibilityInstalled) {
  window.__medsyncAttachmentDeleteVisibilityInstalled = true

  let scheduled = false
  const schedule = () => {
    if (scheduled) return
    scheduled = true
    queueMicrotask(() => {
      scheduled = false
      aplicarVisibilidadeExclusaoAnexos()
    })
  }

  const observer = new MutationObserver(schedule)
  observer.observe(document.documentElement, { childList: true, subtree: true })
  window.addEventListener('focus', schedule)
  window.addEventListener('storage', schedule)
  schedule()
}
