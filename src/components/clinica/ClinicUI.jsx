import { Children, isValidElement, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Check,
  ChevronDown,
  Inbox,
  Loader2,
  Search,
  Sparkles,
  Pencil,
  Trash2,
  Save,
  Plus,
  RefreshCw,
  Eye,
  X,
} from 'lucide-react'

const toneMap = {
  sky: {
    icon: 'bg-blue-50 text-[#0b56e8] ring-blue-100',
    value: 'text-slate-950',
    badge: 'bg-blue-50 text-blue-700 ring-blue-100',
  },
  emerald: {
    icon: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
    value: 'text-slate-950',
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  },
  amber: {
    icon: 'bg-amber-50 text-amber-600 ring-amber-100',
    value: 'text-slate-950',
    badge: 'bg-amber-50 text-amber-700 ring-amber-100',
  },
  rose: {
    icon: 'bg-rose-50 text-rose-600 ring-rose-100',
    value: 'text-slate-950',
    badge: 'bg-rose-50 text-rose-700 ring-rose-100',
  },
  violet: {
    icon: 'bg-violet-50 text-violet-600 ring-violet-100',
    value: 'text-slate-950',
    badge: 'bg-violet-50 text-violet-700 ring-violet-100',
  },
  slate: {
    icon: 'bg-slate-100 text-slate-600 ring-slate-200',
    value: 'text-slate-950',
    badge: 'bg-slate-100 text-slate-700 ring-slate-200',
  },
}

export const clinicFieldClass = 'min-h-11 w-full touch-manipulation rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-base text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50 disabled:cursor-not-allowed disabled:border-slate-100 disabled:bg-slate-50 disabled:text-slate-400 data-[clinic-invalid=true]:border-rose-400 data-[clinic-invalid=true]:bg-rose-50/30 data-[clinic-invalid=true]:ring-4 data-[clinic-invalid=true]:ring-rose-50 sm:text-sm md:min-h-12'
export const clinicCompactFieldClass = 'min-h-11 w-full touch-manipulation rounded-xl border border-slate-200 bg-white px-3 py-2 text-base text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-400 focus:ring-4 focus:ring-blue-50 data-[clinic-invalid=true]:border-rose-400 data-[clinic-invalid=true]:ring-4 data-[clinic-invalid=true]:ring-rose-50 sm:text-sm md:min-h-12'
export const clinicPrimaryButtonClass = 'inline-flex min-h-11 touch-manipulation items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0757f2] to-[#356df3] px-4 py-2.5 text-sm font-bold text-white shadow-[0_6px_18px_rgba(7,87,242,0.18)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(7,87,242,0.24)] active:translate-y-0 active:scale-[0.99] disabled:cursor-not-allowed disabled:translate-y-0 disabled:opacity-50 md:min-h-12'
export const clinicSecondaryButtonClass = 'inline-flex min-h-11 touch-manipulation items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 shadow-[0_2px_8px_rgba(15,23,42,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:bg-blue-50/70 hover:text-blue-700 active:translate-y-0 active:scale-[0.99] disabled:cursor-not-allowed disabled:translate-y-0 disabled:opacity-50 md:min-h-12'
export const clinicSuccessButtonClass = 'inline-flex min-h-11 touch-manipulation items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-4 py-2.5 text-sm font-bold text-white shadow-[0_6px_18px_rgba(5,150,105,0.18)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(5,150,105,0.24)] active:translate-y-0 active:scale-[0.98] disabled:cursor-not-allowed disabled:translate-y-0 disabled:opacity-50 md:min-h-12'

export const clinicActionIcon = {
  novo: Plus,
  editar: Pencil,
  excluir: Trash2,
  salvar: Save,
  atualizar: RefreshCw,
  visualizar: Eye,
}

export function ClinicActionButton({
  icon: Icon,
  action,
  children,
  tone = 'primary',
  className = '',
  ...props
}) {
  const ResolvedIcon = Icon || clinicActionIcon[action]
  const toneClass = tone === 'secondary'
    ? clinicSecondaryButtonClass
    : tone === 'success'
      ? clinicSuccessButtonClass
      : clinicPrimaryButtonClass
  return (
    <button {...props} className={`${toneClass} group ${className}`}>
      {ResolvedIcon && <ResolvedIcon className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110" />}
      {children}
    </button>
  )
}

export function ClinicIconButton({
  icon: Icon,
  label,
  tone = 'slate',
  className = '',
  ...props
}) {
  const toneClass = tone === 'danger'
    ? 'border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700'
    : tone === 'primary'
      ? 'border-blue-200 text-blue-600 hover:bg-blue-50 hover:text-blue-700'
      : 'border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-800'
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...props}
      className={`group inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 ${toneClass} ${className}`}
    >
      {Icon && <Icon className="h-4 w-4 transition-transform duration-200 group-hover:scale-110" />}
    </button>
  )
}

export function ClinicPage({ children, className = '' }) {
  const handleInvalid = (event) => {
    const target = event.target
    if (!target?.setAttribute) return
    target.setAttribute('data-clinic-invalid', 'true')
    target.setAttribute('aria-invalid', 'true')
    window.requestAnimationFrame(() => target.scrollIntoView?.({ block: 'center', behavior: 'smooth' }))
  }

  const handleInput = (event) => {
    const target = event.target
    if (!target?.checkValidity?.()) return
    target.removeAttribute?.('data-clinic-invalid')
    target.removeAttribute?.('aria-invalid')
  }

  return (
    <div
      onInvalidCapture={handleInvalid}
      onInputCapture={handleInput}
      onChangeCapture={handleInput}
      className={`relative min-h-full overflow-x-clip bg-[#f7f9fd] p-3 sm:p-4 md:p-5 lg:p-6 animate-in fade-in duration-300 [&_form]:accent-[#0757f2] [&_form_textarea]:resize-y ${className}`}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(circle_at_18%_0%,rgba(59,130,246,0.10),transparent_34%),radial-gradient(circle_at_82%_0%,rgba(99,102,241,0.08),transparent_30%)]" />
      <div className="relative mx-auto max-w-[1680px] space-y-5">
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
    <section className="relative overflow-hidden rounded-2xl border border-white/80 bg-white/85 px-4 py-4 shadow-[0_10px_35px_rgba(15,23,42,0.05)] backdrop-blur-xl sm:px-5 lg:flex lg:items-center lg:justify-between lg:gap-6">
      <div className="pointer-events-none absolute -right-20 -top-24 h-52 w-52 rounded-full bg-blue-100/50 blur-3xl" />
      <div className="relative flex min-w-0 items-start gap-3.5">
        {Icon && (
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-200/60">
            <Icon className="h-5 w-5" strokeWidth={1.9} />
          </div>
        )}
        <div className="min-w-0">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] text-blue-700 ring-1 ring-blue-100">{eyebrow}</span>
            {meta}
          </div>
          <h1 className="text-[25px] font-extrabold tracking-[-0.03em] text-slate-950 sm:text-[30px]">{title}</h1>
          {description && <p className="mt-1 max-w-4xl text-[13px] leading-5 text-slate-500 sm:text-sm">{description}</p>}
        </div>
      </div>
      {actions && <div className="relative mt-4 flex shrink-0 flex-wrap gap-2 lg:mt-0 lg:justify-end">{actions}</div>}
    </section>
  )
}

export function ClinicPanel({ title, description, icon: Icon, action, children, className = '', contentClassName = '' }) {
  return (
    <section className={`overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 shadow-[0_8px_28px_rgba(15,23,42,0.045)] ${className}`}>
      {(title || description || action) && (
        <div className="flex flex-col gap-3 border-b border-slate-100 bg-gradient-to-r from-white via-white to-slate-50/70 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex min-w-0 items-start gap-3">
            {Icon && (
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#0b56e8] ring-1 ring-blue-100">
                <Icon className="h-4 w-4" />
              </div>
            )}
            <div className="min-w-0">
              {title && <h2 className="font-bold tracking-[-0.01em] text-slate-900">{title}</h2>}
              {description && <p className="mt-0.5 text-xs leading-5 text-slate-500">{description}</p>}
            </div>
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className={`p-4 sm:p-5 ${contentClassName}`}>{children}</div>
    </section>
  )
}

export function ClinicMetricCard({ label, value, hint, icon: Icon, tone = 'sky', to, badge, trend, trendLabel }) {
  const toneStyle = toneMap[tone] || toneMap.sky
  const content = (
    <div className="group relative h-full overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_7px_24px_rgba(15,23,42,0.04)] transition duration-300 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[0_12px_30px_rgba(15,23,42,0.08)]">
      <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-blue-50 opacity-70 blur-2xl" />
      <div className="flex items-start gap-3">
        {Icon && (
          <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ring-1 ${toneStyle.icon}`}>
            <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-medium text-slate-500">{label}</p>
            {badge && <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ${toneStyle.badge}`}>{badge}</span>}
          </div>
          <p className={`mt-1 text-[27px] font-extrabold leading-none tracking-[-0.02em] ${toneStyle.value}`}>{value}</p>
          {hint && <p className="mt-2 text-[11px] leading-4 text-slate-500">{hint}</p>}
          {trend !== undefined && trend !== null && (
            <div className="mt-2 flex items-center gap-1.5 text-[10px] font-semibold text-slate-500">
              <span className={Number(trend) >= 0 ? 'text-emerald-600' : 'text-rose-600'}>{Number(trend) >= 0 ? '+' : ''}{trend}%</span>
              {trendLabel && <span>{trendLabel}</span>}
            </div>
          )}
        </div>
      </div>
      {to && (
        <div className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-[#0b56e8] opacity-0 transition group-hover:opacity-100">
          Abrir detalhes <ArrowRight className="h-3.5 w-3.5" />
        </div>
      )}
    </div>
  )

  return to ? <Link to={to} className="block h-full">{content}</Link> : content
}

export function ClinicSearch({ value, onChange, placeholder = 'Buscar...', right }) {
  const clear = () => onChange?.({ target: { value: '' } })
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <label className="group flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 shadow-[0_2px_10px_rgba(15,23,42,0.035)] transition focus-within:border-blue-300 focus-within:ring-4 focus-within:ring-blue-50">
        <Search className="h-4 w-4 shrink-0 text-slate-400 transition group-focus-within:text-blue-500" />
        <input
          className="min-h-11 w-full bg-transparent py-2.5 text-base text-slate-800 outline-none placeholder:text-slate-400 sm:text-sm"
          placeholder={placeholder}
          value={value}
          onChange={onChange}
        />
        {value && (
          <button type="button" onClick={clear} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700" aria-label="Limpar busca">
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </label>
      {right}
    </div>
  )
}

export function ClinicCombobox({
  value,
  onChange,
  options = [],
  placeholder = 'Selecione...',
  searchPlaceholder = 'Digite para buscar...',
  required = false,
  disabled = false,
  className = '',
  emptyText = 'Nenhuma opção encontrada.',
  buttonClassName = '',
}) {
  const rootRef = useRef(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const selected = useMemo(
    () => options.find((option) => String(option.value) === String(value)) || null,
    [options, value],
  )

  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase('pt-BR')
    if (!term) return options
    return options.filter((option) => {
      const haystack = [
        option.label,
        option.value,
        option.description,
        option.searchText,
        option.group,
      ].filter(Boolean).join(' ').toLocaleLowerCase('pt-BR')
      return haystack.includes(term)
    })
  }, [options, query])

  useEffect(() => {
    if (!open) setQuery('')
  }, [open])

  useEffect(() => {
    const close = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const choose = (option) => {
    if (option.disabled) return
    onChange?.(option.value, option)
    setOpen(false)
    setQuery('')
  }

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        className={`${clinicFieldClass} flex items-center justify-between gap-3 text-left ${!selected ? 'text-slate-400' : ''} ${buttonClassName}`}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="min-w-0 flex-1 truncate">
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition ${open ? 'rotate-180' : ''}`} />
      </button>

      {required && (
        <input
          tabIndex={-1}
          aria-hidden="true"
          className="pointer-events-none absolute h-px w-px opacity-0"
          value={value || ''}
          onChange={() => {}}
          required
        />
      )}

      {open && !disabled && (
        <div className="absolute z-50 mt-1 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="border-b border-slate-100 p-2">
            <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 focus-within:border-blue-300 focus-within:bg-white">
              <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') setOpen(false)
                  if (event.key === 'Enter') {
                    const firstEnabled = filtered.find((option) => !option.disabled)
                    if (firstEnabled) {
                      event.preventDefault()
                      choose(firstEnabled)
                    }
                  }
                }}
                placeholder={searchPlaceholder}
                className="min-w-0 flex-1 bg-transparent py-2 text-sm text-slate-800 outline-none placeholder:text-slate-400"
              />
            </label>
          </div>

          <div role="listbox" className="max-h-64 overflow-y-auto p-1">
            {filtered.length ? filtered.map((option) => {
              const active = String(option.value) === String(value)
              return (
                <button
                  key={String(option.value)}
                  type="button"
                  role="option"
                  aria-selected={active}
                  aria-disabled={option.disabled || undefined}
                  disabled={option.disabled}
                  onClick={() => choose(option)}
                  className={`flex min-h-11 w-full touch-manipulation items-start gap-2 rounded-lg px-3 py-2.5 text-left transition md:min-h-12 ${
                    option.disabled
                      ? 'cursor-not-allowed bg-slate-50 text-slate-300'
                      : active
                        ? 'bg-blue-50 text-blue-800'
                        : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{option.label}</span>
                    {(option.description || option.disabledReason) && (
                      <span className={`mt-0.5 block text-[10px] leading-4 ${option.disabled ? 'text-slate-400' : 'text-slate-400'}`}>
                        {option.disabledReason || option.description}
                      </span>
                    )}
                  </span>
                  {active && <Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />}
                </button>
              )
            }) : (
              <p className="px-3 py-6 text-center text-xs text-slate-400">{emptyText}</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export function ClinicSelect({
  value,
  defaultValue = '',
  onChange,
  children,
  required = false,
  disabled = false,
  className = '',
  placeholder,
  searchPlaceholder = 'Digite para buscar...',
  emptyText = 'Nenhuma opção encontrada.',
  name,
}) {
  const controlled = value !== undefined
  const [innerValue, setInnerValue] = useState(defaultValue ?? '')

  useEffect(() => {
    if (!controlled) setInnerValue(defaultValue ?? '')
  }, [controlled, defaultValue])

  const options = useMemo(() => {
    const result = []
    const visit = (nodes, group = '') => {
      Children.forEach(nodes, (child) => {
        if (!isValidElement(child)) return
        if (child.type === 'option') {
          const optionValue = child.props.value ?? ''
          const label = Children.toArray(child.props.children).join('')
          result.push({
            value: String(optionValue),
            label: String(label || optionValue),
            disabled: Boolean(child.props.disabled),
            searchText: String(child.props['data-search'] || ''),
            group,
          })
          return
        }
        if (child.type === 'optgroup') {
          visit(child.props.children, String(child.props.label || ''))
          return
        }
        if (child.props?.children) visit(child.props.children, group)
      })
    }
    visit(children)
    return result
  }, [children])

  const currentValue = controlled ? value : innerValue
  const firstEmpty = options.find((option) => option.value === '')
  const effectivePlaceholder = placeholder || firstEmpty?.label || 'Selecione...'

  const handleChange = (nextValue, option) => {
    const event = {
      target: { value: String(nextValue ?? ''), name: name || '' },
      currentTarget: { value: String(nextValue ?? ''), name: name || '' },
      option,
    }
    onChange?.(event)
    if (!controlled) setInnerValue(String(event.target.value ?? ''))
  }

  return (
    <ClinicCombobox
      value={currentValue}
      onChange={handleChange}
      options={options}
      placeholder={effectivePlaceholder}
      searchPlaceholder={searchPlaceholder}
      required={required}
      disabled={disabled}
      emptyText={emptyText}
      buttonClassName={className}
    />
  )
}

export function ClinicStatusBadge({ children, tone = 'slate', dot = true }) {
  const toneStyle = toneMap[tone] || toneMap.slate
  return (
    <span className={`inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold ring-1 ${toneStyle.badge}`}>
      {dot && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-70" />}
      <span className="truncate">{children}</span>
    </span>
  )
}

export function ClinicEmptyState({ title = 'Nenhum registro encontrado', description, icon: Icon = Inbox, action }) {
  return (
    <div className="flex min-h-52 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-gradient-to-b from-slate-50/70 to-white px-5 py-10 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-50 text-blue-600 shadow-sm ring-1 ring-blue-100">
        <Icon className="h-6 w-6" />
      </div>
      <p className="mt-4 font-bold text-slate-800">{title}</p>
      {description && <p className="mt-1 max-w-md text-sm leading-6 text-slate-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ClinicLoading({ label = 'Carregando...' }) {
  return (
    <div className="flex min-h-44 flex-col items-center justify-center gap-3 text-slate-500">
      <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 ring-1 ring-blue-100">
        <span className="absolute inset-1 animate-ping rounded-xl bg-blue-100/70" />
        <Loader2 className="relative h-5 w-5 animate-spin" />
      </div>
      <span className="text-xs font-semibold">{label}</span>
      <div className="h-1 w-28 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full w-1/2 animate-pulse rounded-full bg-blue-400" />
      </div>
    </div>
  )
}

export function ClinicFormField({
  label,
  required = false,
  hint,
  error,
  children,
  className = '',
}) {
  return (
    <label className={`block min-w-0 ${className}`}>
      {label && (
        <span className="mb-1.5 flex items-center gap-1 text-[11px] font-bold text-slate-700">
          {label}
          {required && <span className="text-rose-500" aria-hidden="true">*</span>}
        </span>
      )}
      {children}
      {(error || hint) && (
        <span className={`mt-1.5 block text-[10px] leading-4 ${error ? 'font-semibold text-rose-600' : 'text-slate-400'}`}>
          {error || hint}
        </span>
      )}
    </label>
  )
}

export function ClinicFormSection({
  title,
  description,
  icon: Icon,
  children,
  className = '',
  tone = 'slate',
}) {
  const toneClass = tone === 'blue'
    ? 'border-blue-100 bg-blue-50/25'
    : tone === 'emerald'
      ? 'border-emerald-100 bg-emerald-50/25'
      : tone === 'violet'
        ? 'border-violet-100 bg-violet-50/25'
        : 'border-slate-200 bg-white'
  return (
    <section className={`rounded-2xl border p-4 shadow-[0_2px_10px_rgba(15,23,42,0.02)] sm:p-5 ${toneClass} ${className}`}>
      {(title || description) && (
        <div className="mb-4 flex items-start gap-3">
          {Icon && (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#0757f2] shadow-sm ring-1 ring-slate-100">
              <Icon className="h-4 w-4" />
            </span>
          )}
          <div className="min-w-0">
            {title && <h3 className="text-sm font-extrabold text-slate-900">{title}</h3>}
            {description && <p className="mt-0.5 text-[11px] leading-5 text-slate-500">{description}</p>}
          </div>
        </div>
      )}
      {children}
    </section>
  )
}

export function ClinicFormGrid({ children, columns = 2, className = '' }) {
  const cols = columns === 1
    ? ''
    : columns === 3
      ? 'md:grid-cols-2 xl:grid-cols-3'
      : columns === 4
        ? 'md:grid-cols-2 xl:grid-cols-4'
        : 'md:grid-cols-2'
  return <div className={`grid gap-3 ${cols} ${className}`}>{children}</div>
}

export function ClinicFormHint({ children, tone = 'info', className = '' }) {
  const toneClass = tone === 'warning'
    ? 'border-amber-200 bg-amber-50 text-amber-800'
    : tone === 'success'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
      : 'border-blue-100 bg-blue-50 text-blue-800'
  return (
    <div className={`rounded-xl border px-3 py-2.5 text-[11px] leading-5 ${toneClass} ${className}`}>
      {children}
    </div>
  )
}

export function ClinicSectionLabel({ children }) {
  return <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">{children}</p>
}
