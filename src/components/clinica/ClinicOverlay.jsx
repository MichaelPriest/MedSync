import { useEffect, useRef, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import MedSyncContextIcon from '../layout/MedSyncContextIcon'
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
        .filter((element) => !element.disabled && element.willValidate)

      controls.forEach((element) => {
        if (element.getAttribute('aria-label') || element.getAttribute('aria-labelledby')) return
        const id = element.getAttribute('id')
        if (id && Array.from(root.querySelectorAll('label[for]')).some(label => label.htmlFor === id)) return
        if (element.closest('label') || element.labels?.length) return
        const fallback = element.getAttribute('placeholder')
          || (element.tagName === 'SELECT' ? element.options?.[0]?.textContent : '')
          || element.getAttribute('name')
        if (fallback) element.setAttribute('aria-label', String(fallback).replace(/\s*\*\s*$/, '').trim())
      })

      const requiredControls = controls.filter((element) => element.required)
      const valid = requiredControls.filter((element) => element.validity.valid).length
      const invalid = controls.filter((element) => !element.validity.valid).length
      setState(current => current.required === requiredControls.length && current.valid === valid && current.invalid === invalid ? current : { required: requiredControls.length, valid, invalid })
    }

    const onInvalid = (event) => {
      const target = event.target
      if (target?.setAttribute) target.setAttribute('data-clinic-invalid', 'true')
      window.requestAnimationFrame(() => target?.scrollIntoView?.({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }))
      update()
    }

    const onChange = (event) => {
      const target = event.target
      if (target?.validity?.valid) target.removeAttribute?.('data-clinic-invalid')
      update()
    }

    update()
    const onKeyDown = (event) => {
      if (!(event.ctrlKey || event.metaKey) || event.key !== 'Enter') return
      const forms = root.querySelectorAll('form')
      const form = event.target?.closest?.('form') || (forms.length === 1 ? forms[0] : null)
      if (!form || typeof form.requestSubmit !== 'function') return
      event.preventDefault()
      const dialog = root.closest('[role="dialog"]') || root
      const submitter = Array.from(dialog.querySelectorAll('button[type="submit"], input[type="submit"]')).find(button => button.form === form && !button.disabled)
      if (!submitter || event.repeat) return
      form.requestSubmit(submitter)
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
    <div className="shrink-0 border-b border-slate-100 bg-gradient-to-r from-slate-50/90 to-blue-50/50 px-5 py-2.5 sm:px-6" role="status" aria-live="polite">
      <div className="flex items-center justify-between gap-3 text-[10px]">
        <div className="flex items-center gap-2 text-slate-500">
          {invalid > 0 && <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />}
          <span><strong className="text-slate-700">{valid}/{required}</strong> campos obrigatórios preenchidos</span>
        </div>
        <span className="font-bold text-[#0757f2]">{percentage}%</span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200/80" role="progressbar" aria-label="Campos obrigatórios preenchidos" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentage}>
        <div className="h-full rounded-full bg-gradient-to-r from-blue-600 to-indigo-500 transition-all duration-300" style={{ width: percentage + '%' }} />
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
  presentation = 'modal',
}) {
  if (presentation === 'drawer') return <ClinicDrawer open={open} onOpenChange={onOpenChange} title={title} description={description} footer={footer} wide={size === 'xl'} width={size === 'xl' ? 'max-w-[1200px]' : 'max-w-[1000px]'}>{children}</ClinicDrawer>
  return <ClinicModalCentered open={open} onOpenChange={onOpenChange} title={title} description={description} footer={footer} size={size} fullscreen={fullscreen}>{children}</ClinicModalCentered>
}

function ClinicModalCentered({ open, onOpenChange, title, description, children, footer, size, fullscreen }) {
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
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-slate-950/35 backdrop-blur-[4px] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in data-[state=closed]:fade-out" />
        <Dialog.Content
          onInteractOutside={(event) => {
            // SweetAlert2 is a separate portal layered above this dialog.
            // Treat its interactions as internal so the patient central stays open.
            if (event.target?.closest?.('.swal2-container')) event.preventDefault()
          }}
          className={`fixed left-1/2 top-1/2 z-[81] flex max-h-[96dvh] w-[calc(100vw-.5rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-white/80 bg-white shadow-[0_28px_90px_rgba(15,23,42,0.24)] outline-none data-[state=open]:animate-in data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:zoom-out-95 sm:w-[calc(100vw-2rem)] sm:rounded-3xl ${sizeClass}`}
        >
          <div className="relative flex items-start justify-between gap-4 overflow-hidden border-b border-slate-100 bg-gradient-to-r from-white via-blue-50/45 to-indigo-50/55 px-5 py-4 sm:px-6 sm:py-5">
            <div className="min-w-0">
              <Dialog.Title className="flex items-center gap-2 text-lg font-extrabold tracking-[-0.02em] text-slate-950"><MedSyncContextIcon label={title} className="h-6 w-6 shrink-0 text-blue-700"/>{title}</Dialog.Title>
              {description && <Dialog.Description className="mt-1 text-sm leading-5 text-slate-500">{description}</Dialog.Description>}
            </div>
            <Dialog.Close aria-label="Fechar janela" className="flex h-10 w-10 shrink-0 touch-manipulation items-center justify-center rounded-xl border border-slate-200/70 bg-white/80 text-slate-400 shadow-sm transition hover:bg-slate-100 hover:text-slate-700">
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
  width = 'max-w-[1000px]',
  wide = false,
  footer,
}) {
  const { contentRef, required, valid, invalid } = useClinicFormCompletion(open)
  // Painéis comuns seguem a largura ampliada da agenda; workspaces wide preservam seu limite maior.
  const maxWidthClass = wide ? width : 'max-w-[1000px]'
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-slate-950/30 backdrop-blur-[4px] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in data-[state=closed]:fade-out" />
        <Dialog.Content
          className={`fixed inset-y-0 right-0 z-[81] flex w-full ${maxWidthClass} flex-col border-l border-white/70 bg-white shadow-[0_0_70px_rgba(15,23,42,0.18)] outline-none data-[state=open]:animate-in data-[state=open]:slide-in-from-right data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right sm:w-[96vw] lg:w-[88vw]`}
        >
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 bg-gradient-to-r from-white to-blue-50/70 px-5 py-4 sm:px-6 sm:py-5">
            <div className="min-w-0">
              <Dialog.Title className="flex items-center gap-2 text-lg font-extrabold tracking-[-0.02em] text-slate-950"><MedSyncContextIcon label={title} className="h-6 w-6 shrink-0 text-blue-700"/>{title}</Dialog.Title>
              {description && <Dialog.Description className="mt-1 text-sm text-slate-500">{description}</Dialog.Description>}
            </div>
            <Dialog.Close aria-label="Fechar painel" className="flex h-11 w-11 shrink-0 touch-manipulation items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700">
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
    <div className="flex gap-1 overflow-x-auto rounded-2xl border border-slate-200/80 bg-slate-100/70 p-1.5 shadow-inner shadow-slate-200/30 scrollbar-thin scrollbar-thumb-slate-200 scrollbar-track-transparent">
      {items.map((item) => {
        const Icon = item.icon
        const active = value === item.value
        return (
        <button
          key={item.value}
          type="button"
          onClick={() => onChange?.(item.value)}
          className={`relative inline-flex min-h-10 shrink-0 touch-manipulation items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-bold transition-all duration-200 md:min-h-11 ${active
            ? 'bg-white text-blue-700 shadow-[0_4px_12px_rgba(15,23,42,0.07)] ring-1 ring-slate-200'
            : 'text-slate-500 hover:bg-white/70 hover:text-slate-800'}`}
        >
          {Icon ? <Icon className={`h-4 w-4 shrink-0 transition-transform duration-200 ${active ? 'scale-110 text-blue-600' : ''}`} /> : <MedSyncContextIcon label={item.label} />}
          {item.label}
          {item.count !== undefined && <span className={`ml-1 rounded-full px-1.5 py-0.5 text-[10px] ${active ? 'bg-blue-50 text-blue-700' : 'bg-slate-200/70 text-slate-500'}`}>{item.count}</span>}
          {active && <span className="absolute inset-x-3 -bottom-1 h-0.5 rounded-full bg-gradient-to-r from-blue-500 to-indigo-500" />}
        </button>
        )
      })}
    </div>
  )
}
