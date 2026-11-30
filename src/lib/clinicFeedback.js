import Swal from 'sweetalert2'
import 'sweetalert2/dist/sweetalert2.min.css'

const brand = {
  // SweetAlert2 também é usado sobre os diálogos Radix da Clínica. O Radix
  // bloqueia ponteiros no body enquanto o diálogo pai está aberto; reabilitamos
  // a interação no container do alerta para que os botões da confirmação
  // continuem clicáveis e o usuário consiga cancelar/fechar normalmente.
  didOpen: () => {
    const container = Swal.getContainer()
    if (container) {
      container.style.pointerEvents = 'auto'
      container.style.zIndex = '200'
    }
  },
  buttonsStyling: false,
  reverseButtons: true,
  focusCancel: true,
  customClass: {
    popup: 'rounded-[24px] border border-slate-200 shadow-2xl',
    title: 'text-slate-950 text-xl font-bold',
    htmlContainer: 'text-slate-600 text-sm leading-6',
    actions: 'gap-2',
    confirmButton: 'inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:from-sky-600 hover:to-indigo-700',
    cancelButton: 'inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50',
  },
}

export const clinicConfirm = async ({
  title = 'Confirmar ação?',
  text = '',
  confirmText = 'Confirmar',
  cancelText = 'Cancelar',
  danger = false,
  icon = 'question',
} = {}) => {
  const result = await Swal.fire({
    ...brand,
    title,
    text,
    icon,
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: cancelText,
    customClass: {
      ...brand.customClass,
      confirmButton: danger
        ? 'inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-rose-500 to-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:from-rose-600 hover:to-red-700'
        : brand.customClass.confirmButton,
    },
  })
  return result.isConfirmed
}

export const clinicSuccess = (title, text = '') => Swal.fire({
  ...brand,
  icon: 'success',
  title,
  text,
  confirmButtonText: 'OK',
  focusCancel: false,
})

export const clinicWarning = (title, text = '') => Swal.fire({
  ...brand,
  icon: 'warning',
  title,
  text,
  confirmButtonText: 'Entendi',
  focusCancel: false,
})

export const clinicError = (title, text = '') => Swal.fire({
  ...brand,
  icon: 'error',
  title,
  text,
  confirmButtonText: 'Tentar novamente',
  focusCancel: false,
})
