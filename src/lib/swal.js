import Swal from 'sweetalert2'
import 'sweetalert2/dist/sweetalert2.min.css'

const common = {
  confirmButtonColor: '#111827',
  cancelButtonColor: '#64748b',
  reverseButtons: true,
  focusCancel: true,
}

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

export const swalError = (title, text = '') => Swal.fire({
  ...common,
  icon: 'error',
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
