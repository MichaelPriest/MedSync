// Shared append-only appointment projection: a reschedule supersedes, never rewrites.
export function latestAppointment(item){
  return item?.events?.findLast(e=>e.to==='scheduled')?.evidence??null
}
export function activeAppointment(item){
  return item?.status==='cancelled'?null:latestAppointment(item)
}
export const APPOINTMENT_REASONS=Object.freeze({
  PATIENT_REQUEST:'Solicitação do paciente (demo)',
  RESOURCE_UNAVAILABLE:'Indisponibilidade de recurso (demo)',
  ADMINISTRATIVE_CORRECTION:'Correção administrativa (demo)',
  OTHER_DEMO:'Outro motivo demonstrativo'
})
// Once material, preparation or technical work exists, the workflow cannot be administratively erased.
export function appointmentActionsAvailable(item){
  const untouched=item?.simulated===true&&!item.lab&&!item.imaging&&!item.procedure&&!item.pathology&&!item.results
  return {cancel:Boolean(untouched&&['requested','scheduled'].includes(item.status)),reschedule:Boolean(untouched&&item.status==='scheduled'&&activeAppointment(item))}
}
