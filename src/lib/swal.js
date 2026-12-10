import Swal from 'sweetalert2'
import 'sweetalert2/dist/sweetalert2.min.css'
import { explainTissWebserviceError, formatTissTechnicalDetail } from './tissWebserviceErrors'

const common = {
  confirmButtonColor: '#111827',
  cancelButtonColor: '#64748b',
  reverseButtons: true,
  focusCancel: true,
  // SweetAlert2 is rendered in a portal on document.body; keep it above patient drawers/modals.
  didOpen: (popup) => {
    const container = popup?.closest('.swal2-container')
    if (container) {
      // Radix modal dialogs disable pointer events on document.body while open.
      // SweetAlert2 portals to body, so explicitly re-enable interaction on its layer.
      container.style.zIndex = '20000'
      container.style.pointerEvents = 'auto'
      popup.style.pointerEvents = 'auto'
    }
  },
}

const escapeHtml = (value = '') => String(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#039;')

export const swalConfirm = async ({
  title,
  text,
  confirmText = 'Confirmar',
  cancelText = 'Cancelar',
  icon = 'question',
  danger = false,
}) => {
  const result = await Swal.fire({
    ...common,
    title,
    text,
    icon,
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: cancelText,
    confirmButtonColor: danger ? '#dc2626' : common.confirmButtonColor,
  })
  return result.isConfirmed
}

export const swalConfirmText = (text, {
  title = 'Confirmar ação?',
  confirmText = 'Confirmar',
  cancelText = 'Cancelar',
  icon = 'question',
  danger = false,
} = {}) => swalConfirm({ title, text: String(text || ''), confirmText, cancelText, icon, danger })

export const swalDelete = (text = 'Esta ação não pode ser desfeita.', title = 'Confirmar exclusão?') => swalConfirm({
  title,
  text,
  confirmText: 'Excluir',
  cancelText: 'Cancelar',
  icon: 'warning',
  danger: true,
})

export const swalPromptText = async (title, {
  text = '',
  value = '',
  placeholder = '',
  confirmText = 'Confirmar',
  cancelText = 'Cancelar',
  required = false,
} = {}) => {
  const result = await Swal.fire({
    ...common,
    title,
    text,
    input: 'text',
    inputValue: value,
    inputPlaceholder: placeholder,
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: cancelText,
    inputValidator: required
      ? (inputValue) => String(inputValue || '').trim() ? undefined : 'Preencha este campo para continuar.'
      : undefined,
  })
  return result.isConfirmed ? String(result.value ?? '') : null
}

export const swalLoading = (title, text = '') => Swal.fire({
  title,
  text,
  allowOutsideClick: false,
  allowEscapeKey: false,
  showConfirmButton: false,
  didOpen: () => Swal.showLoading(),
})

export const swalClose = () => Swal.close()

export const swalSuccess = (title, text = '') => Swal.fire({
  ...common,
  icon: 'success',
  title,
  text,
  confirmButtonText: 'OK',
  focusCancel: false,
})

export const swalError = (title, text = '') => {
  const details = explainTissWebserviceError(text)
  const technical = formatTissTechnicalDetail(details)
  return Swal.fire({
    ...common,
    icon: 'error',
    title: title || details.title,
    text: details.message,
    footer: details.translated && technical
      ? `<div style="max-width:100%;overflow-wrap:anywhere;text-align:left;font-size:12px;color:#64748b"><strong>Detalhe técnico:</strong> ${escapeHtml(technical)}</div>`
      : undefined,
    confirmButtonText: 'Entendi',
    focusCancel: false,
  })
}

export const swalWarning = (title, text = '') => Swal.fire({
  ...common,
  icon: 'warning',
  title,
  text,
  confirmButtonText: 'Entendi',
  focusCancel: false,
})

export const swalInfo = (title, text = '') => Swal.fire({
  ...common,
  icon: 'info',
  title,
  text,
  confirmButtonText: 'OK',
  focusCancel: false,
})
