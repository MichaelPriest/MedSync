// Pure helpers shared by the Edge preparation path and offline tests.
export const TISS_DOCUMENT_MAX_BYTES = 12 * 1024 * 1024
const starts = (data, bytes) => bytes.every((value, index) => data[index] === value)
export const detectTissDocumentFormat = (data) => {
  if (!(data instanceof Uint8Array)) return null
  if (starts(data,[0xff,0xd8,0xff])) return '01' // JPEG
  if (starts(data,[0x25,0x50,0x44,0x46,0x2d])) return '02' // PDF
  if (starts(data,[0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])) return '03' // PNG
  if (starts(data,[0x49,0x49,0x2a,0x00]) || starts(data,[0x4d,0x4d,0x00,0x2a])) return '04' // TIFF
  return null
}
export const clinicalAttachmentMatchesGuide = (attachment, guide, originAttendanceIds = []) => {
  if (!attachment?.id || !guide?.id || !attachment?.paciente_id || !guide?.paciente_id) return false
  if (attachment.tenant_id !== guide.tenant_id || attachment.paciente_id !== guide.paciente_id) return false
  if (!attachment.atendimento_id) return true
  return attachment.atendimento_id === guide.atendimento_id || originAttendanceIds.includes(attachment.atendimento_id)
}
export const privateClinicalAttachmentPath = (attachment) => {
  const tenant = String(attachment?.tenant_id || '')
  const patient = String(attachment?.paciente_id || '')
  const path = String(attachment?.storage_path || '')
  if (!tenant || !patient || !path.startsWith(tenant + '/clinica/' + patient + '/')) return null
  if (path.split('/').some(part => !part || part === '.' || part === '..') || path.includes('\\')) return null
  return path
}
export const encodeTissDocumentBase64 = (data) => {
  if (!(data instanceof Uint8Array) || data.length === 0 || data.length > TISS_DOCUMENT_MAX_BYTES) throw new Error('Documento vazio ou superior a 12 MiB.')
  let binary = ''
  for (let i = 0; i < data.length; i += 16384) binary += String.fromCharCode(...data.subarray(i,i+16384))
  return btoa(binary)
}
