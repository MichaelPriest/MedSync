import { useEffect, useRef, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { AlertTriangle, Check, ChevronRight, X } from 'lucide-react'

function useClinicFormCompletion(open) {
  const contentRef = useRef(null)
  const [state, setState] = useState({ required: 0, valid: 0, invalid: 0 })

  useEffect(() => {
    if (!open || !contentRef.current) {
      setState({ required: 0, valid: 0, invalid: 0 })
      return undefined
    }

    const root = contentRef.current
    const update = () => {
      const controls = Array.from(root.querySelectorAll('input,select,textarea'))
        .filter((element) => !element.disabled)

      controls.forEach((element) => {
        if (element.getAttribute('aria-label') || element.getAttribute('aria-labelledby')) return
        const id = element.getAttribute('id')
        if (id && root.querySelector(`label[for="${id}"]`)) return
        if (element.closest('label')) return
        const fallback = element.getAttribute('placeholder')
          || (element.tagName === 'SELECT' ? element.options?.[0]?.textContent : '')
          || element.getAttribute('name')
        if (fallback) element.setAttribute('aria-label', String(fallback).replace(/\s*\*\s*$/, '').trim())
      })

      const requiredControls = controls.filter((element) => element.required)
      const valid = requiredControls.filter((element) => element.checkValidity()).length
      const invalid = controls.filter((element) => !element.checkValidity()).length
      setState({ required: requiredControls.length, valid, invalid })
    }

    const onInvalid = (event) => {
      const target = event.target
      if (target?.setAttribute) target.setAttribute('data-clinic-invalid', 'true')
      window.requestAnimationFrame(() => target?.scrollIntoView?.({ block: 'center', behavior: 'smooth' }))
      update()
    }

    const onChange = (event) => {
      const target = event.target
      if (target?.checkValidity?.()) target.removeAttribute?.('data-clinic-invalid')
      update()
    }

    update()
    const onKeyDown = (event) => {
      if (!(event.ctrlKey || event.metaKey) || event.key !== 'Enter') return
      const form = event.target?.closest?.('form') || root.querySelector('form')
      if (!form || typeof form.requestSubmit !== 'function') return
      event.preventDefault()
      form.requestSubmit()
    }

    root.addEventListener('input', onChange, true)
    root.addEventListener('change', onChange, true)
    root.addEventListener('invalid', onInvalid, true)
    root.addEventListener('keydown', onKeyDown, true)
    const observer = new MutationObserver(update)
    observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['required', 'disabled'] })

    return () => {
      root.removeEventListener('input', onChange, true)
      root.removeEventListener('change', onChange, true)
      root.removeEventListener('invalid', onInvalid, true)
      root.removeEventListener('keydown', onKeyDown, true)
      observer.disconnect()
    }
  }, [open])

  return { contentRef, ...state }
}

function ClinicFormCompletion({ required, valid, invalid }) {
  if (!required) return null
  const percentage = Math.round((valid / required) * 100)
  return (
    <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-2.5 sm:px-6">
      <div className="flex items-center justify-between gap-3 text-[10px]">
        <div className="flex items-center gap-2 text-slate-500">
          {invalid > 0 && <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />}
          <span><strong className="text-slate-700">{valid}/{required}</strong> campos obrigatórios preenchidos</span>
        </div>
        <span className="font-bold text-[#0757f2]">{percentage}%</span>
      </div>
      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-slate-200">
        <div className="h-full rounded-full bg-[#0757f2] transition-all duration-300" style={{ width: percentage + '%' }} />
      </div>
    </div>
  )
}

export function ClinicModal({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  size = 'lg',
  fullscreen = false,
}) {
  const { contentRef, required, valid, invalid } = useClinicFormCompletion(open)
  const sizeClass = fullscreen
    ? 'h-[94vh] w-[96vw] max-w-none'
    : size === 'sm'
      ? 'max-w-lg'
      : size === 'xl'
        ? 'max-w-6xl'
        : 'max-w-3xl'

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-slate-950/45 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in data-[state=closed]:fade-out" />
        <Dialog.Content
          className={`fixed left-1/2 top-1/2 z-[81] flex max-h-[96dvh] w-[calc(100vw-.75rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/20 outline-none data-[state=open]:animate-in data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:zoom-out-95 sm:w-[calc(100vw-2rem)] sm:rounded-3xl ${sizeClass}`}
        >
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 bg-gradient-to-r from-white via-sky-50/40 to-indigo-50/50 px-5 py-4 sm:px-6">
            <div className="min-w-0">
              <Dialog.Title className="text-lg font-bold text-slate-950">{title}</Dialog.Title>
              {description && <Dialog.Description className="mt-1 text-sm leading-5 text-slate-500">{description}</Dialog.Description>}
            </div>
            <Dialog.Close className="flex h-11 w-11 shrink-0 touch-manipulation items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700">
              <X className="h-5 w-5" />
            </Dialog.Close>
          </div>
          <ClinicFormCompletion required={required} valid={valid} invalid={invalid} />
          <div ref={contentRef} className="min-h-0 flex-1 scroll-smooth overflow-y-auto p-4 sm:p-6">{children}</div>
          {footer && <div className="shrink-0 border-t border-slate-100 bg-white/95 px-4 py-3 shadow-[0_-10px_30px_rgba(15,23,42,0.04)] backdrop-blur sm:px-6 sm:py-4 [&>div]:flex-wrap [&_button]:max-sm:flex-1">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export function ClinicDrawer({
  open,
  onOpenChange,
  title,
  description,
  children,
  width = 'max-w-xl',
  footer,
}) {
  const { contentRef, required, valid, invalid } = useClinicFormCompletion(open)
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-slate-950/35 backdrop-blur-[1px] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in data-[state=closed]:fade-out" />
        <Dialog.Content
          className={`fixed inset-y-0 right-0 z-[81] flex w-screen ${width} flex-col border-l border-slate-200 bg-white shadow-2xl outline-none data-[state=open]:animate-in data-[state=open]:slide-in-from-right data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right sm:w-[min(96vw,48rem)] md:w-[min(92vw,56rem)]`}
        >
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 bg-gradient-to-r from-white to-sky-50/60 px-5 py-4 sm:px-6">
            <div className="min-w-0">
              <Dialog.Title className="text-lg font-bold text-slate-950">{title}</Dialog.Title>
              {description && <Dialog.Description className="mt-1 text-sm text-slate-500">{description}</Dialog.Description>}
            </div>
            <Dialog.Close className="flex h-11 w-11 touch-manipulation items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700">
              <X className="h-5 w-5" />
            </Dialog.Close>
          </div>
          <ClinicFormCompletion required={required} valid={valid} invalid={invalid} />
          <div ref={contentRef} className="min-h-0 flex-1 scroll-smooth overflow-y-auto p-4 sm:p-6">{children}</div>
          {footer && <div className="shrink-0 border-t border-slate-100 bg-white/95 px-4 py-3 shadow-[0_-10px_30px_rgba(15,23,42,0.04)] backdrop-blur sm:px-6 sm:py-4 [&>div]:flex-wrap [&_button]:max-sm:flex-1">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export function ClinicStepper({ steps = [], current = 0, onChange }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
      {steps.map((step, index) => {
        const active = index === current
        const done = index < current
        return (
          <button
            key={step.id || step.label}
            type="button"
            onClick={() => onChange?.(index)}
            className={`group flex min-h-16 touch-manipulation items-center gap-3 rounded-2xl border p-3 text-left transition ${active
              ? 'border-sky-200 bg-gradient-to-r from-sky-50 to-indigo-50 shadow-sm ring-2 ring-sky-100'
              : done
                ? 'border-emerald-100 bg-emerald-50/60'
                : 'border-slate-200 bg-white hover:border-sky-200 hover:bg-slate-50'}`}
          >
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${active
              ? 'bg-gradient-to-br from-sky-500 to-indigo-600 text-white'
              : done
                ? 'bg-emerald-500 text-white'
                : 'bg-slate-100 text-slate-500'}`}>
              {done ? <Check className="h-4 w-4" /> : index + 1}
            </span>
            <span className="min-w-0 flex-1">
              <span className={`block truncate text-sm font-semibold ${active ? 'text-sky-900' : 'text-slate-800'}`}>{step.label}</span>
              {step.description && <span className="mt-0.5 block truncate text-[11px] text-slate-500">{step.description}</span>}
            </span>
            {index < steps.length - 1 && <ChevronRight className="hidden h-4 w-4 text-slate-300 xl:block" />}
          </button>
        )
      })}
    </div>
  )
}

export function ClinicActionBar({ children, className = '' }) {
  return (
    <div className={`sticky bottom-0 z-20 flex flex-wrap items-center justify-stretch gap-2 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-[0_-12px_30px_rgba(15,23,42,0.05)] backdrop-blur-xl sm:justify-end [&>button]:max-sm:flex-1 ${className}`}>
      {children}
    </div>
  )
}

export function ClinicTabs({ items = [], value, onChange }) {
  return (
    <div className="flex gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-slate-50 p-1">
      {items.map((item) => {
        const Icon = item.icon
        return (
        <button
          key={item.value}
          type="button"
          onClick={() => onChange?.(item.value)}
          className={`inline-flex min-h-11 shrink-0 touch-manipulation items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200 md:min-h-12 ${value === item.value
            ? 'bg-white text-sky-700 shadow-sm ring-1 ring-slate-200'
            : 'text-slate-500 hover:bg-white/70 hover:text-slate-800'}`}
        >
          {Icon && <Icon className={`h-4 w-4 shrink-0 transition-transform duration-200 ${value === item.value ? 'scale-110' : ''}`} />}
          {item.label}
          {item.count !== undefined && <span className="ml-1.5 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px]">{item.count}</span>}
        </button>
        )
      })}
    </div>
  )
}
