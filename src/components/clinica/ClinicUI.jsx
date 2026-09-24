import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Inbox,
  Loader2,
  Search,
  Sparkles,
} from 'lucide-react'

const toneMap = {
  sky: {
    shell: 'from-sky-50 to-indigo-50 border-sky-100',
    icon: 'bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-sky-200/70',
    value: 'text-sky-950',
    badge: 'bg-sky-50 text-sky-700 ring-sky-100',
  },
  emerald: {
    shell: 'from-emerald-50 to-teal-50 border-emerald-100',
    icon: 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-emerald-200/70',
    value: 'text-emerald-950',
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  },
  amber: {
    shell: 'from-amber-50 to-orange-50 border-amber-100',
    icon: 'bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-amber-200/70',
    value: 'text-amber-950',
    badge: 'bg-amber-50 text-amber-700 ring-amber-100',
  },
  rose: {
    shell: 'from-rose-50 to-red-50 border-rose-100',
    icon: 'bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-rose-200/70',
    value: 'text-rose-950',
    badge: 'bg-rose-50 text-rose-700 ring-rose-100',
  },
  violet: {
    shell: 'from-violet-50 to-indigo-50 border-violet-100',
    icon: 'bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-violet-200/70',
    value: 'text-violet-950',
    badge: 'bg-violet-50 text-violet-700 ring-violet-100',
  },
  slate: {
    shell: 'from-slate-50 to-gray-50 border-slate-200',
    icon: 'bg-gradient-to-br from-slate-700 to-slate-900 text-white shadow-slate-200/70',
    value: 'text-slate-950',
    badge: 'bg-slate-100 text-slate-700 ring-slate-200',
  },
}

export const clinicFieldClass = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-sky-400 focus:ring-4 focus:ring-sky-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400'
export const clinicCompactFieldClass = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-sky-400 focus:ring-4 focus:ring-sky-100'
export const clinicPrimaryButtonClass = 'inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-sky-200 transition hover:-translate-y-0.5 hover:from-sky-600 hover:to-indigo-700 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0'
export const clinicSecondaryButtonClass = 'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-sky-200 hover:bg-sky-50 hover:text-sky-700 disabled:cursor-not-allowed disabled:opacity-50'
export const clinicSuccessButtonClass = 'inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-emerald-200 transition hover:-translate-y-0.5 hover:from-emerald-600 hover:to-teal-700 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0'

export function ClinicPage({ children, className = '' }) {
  return (
    <div className={`min-h-full bg-gradient-to-b from-slate-50 via-white to-sky-50/40 p-3 sm:p-4 md:p-6 ${className}`}>
      <div className="mx-auto max-w-[1500px] space-y-5">
        {children}
      </div>
    </div>
  )
}

export function ClinicPageHeader({
  title,
  description,
  icon: Icon,
  eyebrow = 'MedSync Clínica',
  actions,
  meta,
}) {
  return (
    <section className="relative overflow-hidden rounded-3xl border border-sky-100 bg-white shadow-sm">
      <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-sky-100/50 blur-3xl" />
      <div className="pointer-events-none absolute right-24 top-10 h-28 w-28 rounded-full bg-indigo-100/60 blur-2xl" />
      <div className="relative flex flex-col gap-5 bg-gradient-to-r from-white via-sky-50/45 to-indigo-50/55 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-lg shadow-sky-200/70">
            {Icon ? <Icon className="h-6 w-6" /> : <Sparkles className="h-6 w-6" />}
          </div>
          <div className="min-w-0">
            <div className="mb-1.5 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-sky-700 ring-1 ring-sky-100">
                <Sparkles className="h-3 w-3" />
                {eyebrow}
              </span>
              {meta}
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">{title}</h1>
            {description && <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">{description}</p>}
          </div>
        </div>
        {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
      </div>
    </section>
  )
}

export function ClinicPanel({ title, description, icon: Icon, action, children, className = '', contentClassName = '' }) {
  return (
    <section className={`overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition-shadow hover:shadow-md ${className}`}>
      {(title || description || action) && (
        <div className="flex flex-col gap-3 border-b border-slate-100 bg-gradient-to-r from-white to-slate-50/70 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex items-start gap-3">
            {Icon && (
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 ring-1 ring-sky-100">
                <Icon className="h-4.5 w-4.5" />
              </div>
            )}
            <div>
              {title && <h2 className="font-semibold text-slate-900">{title}</h2>}
              {description && <p className="mt-0.5 text-xs leading-5 text-slate-500">{description}</p>}
            </div>
          </div>
          {action}
        </div>
      )}
      <div className={`p-4 sm:p-5 ${contentClassName}`}>{children}</div>
    </section>
  )
}

export function ClinicMetricCard({ label, value, hint, icon: Icon, tone = 'sky', to, badge }) {
  const toneStyle = toneMap[tone] || toneMap.sky
  const content = (
    <div className={`group h-full rounded-2xl border bg-gradient-to-br p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${toneStyle.shell}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-bold uppercase tracking-[0.08em] text-slate-500">{label}</p>
            {badge && <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ${toneStyle.badge}`}>{badge}</span>}
          </div>
          <p className={`mt-2 text-3xl font-bold tracking-tight ${toneStyle.value}`}>{value}</p>
          {hint && <p className="mt-1 text-xs leading-5 text-slate-500">{hint}</p>}
        </div>
        {Icon && (
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-md transition-transform group-hover:scale-105 ${toneStyle.icon}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
      {to && (
        <div className="mt-3 flex items-center gap-1 text-xs font-semibold text-slate-500 transition group-hover:text-sky-700">
          Abrir detalhes <ArrowRight className="h-3.5 w-3.5" />
        </div>
      )}
    </div>
  )

  return to ? <Link to={to} className="block h-full">{content}</Link> : content
}

export function ClinicSearch({ value, onChange, placeholder = 'Buscar...', right }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 shadow-inner shadow-slate-100 transition focus-within:border-sky-300 focus-within:bg-white focus-within:ring-4 focus-within:ring-sky-50">
        <Search className="h-4 w-4 shrink-0 text-slate-400" />
        <input
          className="w-full bg-transparent py-2.5 text-sm text-slate-800 outline-none placeholder:text-slate-400"
          placeholder={placeholder}
          value={value}
          onChange={onChange}
        />
      </label>
      {right}
    </div>
  )
}

export function ClinicStatusBadge({ children, tone = 'slate', dot = true }) {
  const toneStyle = toneMap[tone] || toneMap.slate
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${toneStyle.badge}`}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />}
      {children}
    </span>
  )
}

export function ClinicEmptyState({ title = 'Nenhum registro encontrado', description, icon: Icon = Inbox }) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-50 to-indigo-50 text-sky-600 ring-1 ring-sky-100">
        <Icon className="h-6 w-6" />
      </div>
      <p className="mt-4 font-semibold text-slate-800">{title}</p>
      {description && <p className="mt-1 max-w-md text-sm leading-6 text-slate-500">{description}</p>}
    </div>
  )
}

export function ClinicLoading({ label = 'Carregando...' }) {
  return (
    <div className="flex min-h-40 flex-col items-center justify-center gap-3 text-slate-500">
      <div className="rounded-2xl bg-sky-50 p-3 text-sky-600 ring-1 ring-sky-100">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
      <span className="text-xs font-medium">{label}</span>
    </div>
  )
}

export function ClinicSectionLabel({ children }) {
  return <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">{children}</p>
}
