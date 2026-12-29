import { ArrowLeft } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'

function fallbackFor(path, home) {
  if (path.startsWith('/clinica/')) return '/clinica'
  if (path.startsWith('/conciliacao/')) return '/conciliacao'
  if (path.startsWith('/integracoes/tiss/retornos/')) return '/integracoes/tiss/retornos'
  if (path === '/esqueci-senha' || path === '/redefinir-senha') return '/login'
  return path === home ? '/' : home
}

export default function BackButton({ home = '/dashboard', floating = false }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const path = pathname.replace(/\/+$/, '') || '/'
  const canGoBack = window.history.state?.idx > 0
  if (!canGoBack && path === '/') return null

  return (
    <button
      type="button"
      title="Voltar"
      aria-label="Voltar"
      onClick={() => canGoBack ? navigate(-1) : navigate(fallbackFor(path, home), { replace: true })}
      className={`inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-sky-50 hover:text-sky-800 focus-visible:ring-2 focus-visible:ring-sky-500 print:hidden ${floating ? 'fixed bottom-4 left-4 z-40' : 'mr-2'}`}
    >
      <ArrowLeft aria-hidden="true" className="h-5 w-5" />
      <span className="hidden lg:inline">Voltar</span>
    </button>
  )
}
