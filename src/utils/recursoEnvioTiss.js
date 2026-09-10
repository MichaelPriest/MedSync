const STATUS_RECURSO_NAO_REENVIAR = new Set([
  'protocolado',
  'deferido',
  'indeferido',
  'parcialmente_deferido',
  'finalizado',
  'encerrado',
  'cancelado',
])

const texto = (value) => String(value ?? '').trim()

export const recursoPodeSerEnviadoTiss = (recurso = {}) => {
  if (texto(recurso.numero_protocolo)) return false
  const status = texto(recurso.status).toLowerCase()
  return !STATUS_RECURSO_NAO_REENVIAR.has(status)
}

export const filtrarRecursosPendentesEnvioTiss = (recursos = []) =>
  (Array.isArray(recursos) ? recursos : []).filter(recursoPodeSerEnviadoTiss)
