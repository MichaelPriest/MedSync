export const MANUAL_TISS_PAYMENT_MESSAGE =
  'Operadoras sem WebService continuam suportadas. Importe manualmente o Demonstrativo de Pagamento TISS para registrar o recebimento com evidência.'

const param = (value) => String(value ?? '').trim()

export const buildManualDemonstrativoUrl = ({ conciliacaoId, guiaId, origem } = {}) => {
  const search = new URLSearchParams()
  const conciliacao = param(conciliacaoId)
  const guia = param(guiaId)
  const source = param(origem)

  if (conciliacao) search.set('conciliacao', conciliacao)
  if (guia) search.set('guia', guia)
  if (source) search.set('origem', source)

  const query = search.toString()
  return `/conciliacao/importar-demonstrativo${query ? `?${query}` : ''}`
}

export const pagamentoManualPermitidoComEvidencia = ({ possuiDemonstrativo } = {}) =>
  Boolean(possuiDemonstrativo)
