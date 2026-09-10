import Swal from 'sweetalert2'
import 'sweetalert2/dist/sweetalert2.min.css'
import { explainTissWebserviceError, formatTissTechnicalDetail } from './tissWebserviceErrors'

const common = {
  confirmButtonColor: '#111827',
  cancelButtonColor: '#64748b',
  reverseButtons: true,
  focusCancel: true,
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

export const swalInfo = (title, text = '') => Swal.fire({
  ...common,
  icon: 'info',
  title,
  text,
  confirmButtonText: 'OK',
  focusCancel: false,
})
