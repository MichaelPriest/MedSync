import { NavLink, useLocation } from 'react-router-dom'
import { CircleDollarSign, Stethoscope } from 'lucide-react'
import { useEntitlements } from '../../contexts/EntitlementsContext'
import MedSyncSidebarIcon from './MedSyncSidebarIcons'

const products = [
  {
    key: 'conciliacao',
    label: 'Conciliação',
    short: 'C',
    to: '/dashboard',
    icon: CircleDollarSign,
  },
  {
    key: 'clinica',
    label: 'Clínica',
    short: 'CL',
    to: '/clinica',
    icon: Stethoscope,
  },
]

export default function ProductSwitcher({ collapsed = false, onNavigate }) {
  const { hasProduct, activeProducts = [] } = useEntitlements()
  const { pathname } = useLocation()
  const currentProduct = pathname === '/clinica' || pathname.startsWith('/clinica/') ? 'clinica' : 'conciliacao'
  const available = products.filter((product) => hasProduct(product.key))

  if (!available.length) return null

  if (collapsed) {
    return (
      <div className="space-y-1 px-2 pb-2">
        {available.map(({ key, label, short, to, icon: Icon }) => (
          <NavLink
            key={key}
            to={to}
            onClick={onNavigate}
            title={`MedSync ${label}`}
            aria-current={key === currentProduct ? 'page' : undefined}
            className={() => `flex h-10 w-full items-center justify-center rounded-xl border text-xs font-bold transition ${key === currentProduct ? 'border-sky-200 bg-sky-50 text-sky-700' : 'border-transparent text-slate-500 hover:bg-slate-50'}`}
          >
            {() => <><MedSyncSidebarIcon href={key==='conciliacao'?'produto-conciliacao':'produto-clinica'} fallback={Icon} active={key === currentProduct} compact/><span className="sr-only">{short}</span></>}
          </NavLink>
        ))}
      </div>
    )
  }

  return (
    <div className="px-3 pb-3">
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-1.5">
        <div className="mb-1 flex items-center justify-between px-2 pt-1">
          <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Produto</span>
          {activeProducts.length > 1 && <span className="text-[10px] text-emerald-600">contratados</span>}
        </div>
        <div className={`grid gap-1 ${available.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {available.map(({ key, label, to, icon: Icon }) => (
            <NavLink
              key={key}
              to={to}
              onClick={onNavigate}
              aria-current={key === currentProduct ? 'page' : undefined}
            className={() => `flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-semibold transition ${key === currentProduct ? 'bg-white text-sky-700 shadow-sm ring-1 ring-slate-200' : 'text-slate-500 hover:bg-white/70 hover:text-slate-700'}`}
            >
              {() => <><MedSyncSidebarIcon href={key==='conciliacao'?'produto-conciliacao':'produto-clinica'} fallback={Icon} active={key === currentProduct} compact/>{label}</>}
            </NavLink>
          ))}
        </div>
      </div>
    </div>
  )
}
