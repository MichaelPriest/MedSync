const PAYMENT_TABLES = new Set(['conciliacoes', 'guias_tiss'])
const CONCILIACAO_PAYMENT_FIELDS = ['valor_pago', 'data_pagamento_realizada']
const GUIA_PAYMENT_FIELDS = ['valor_pago_guia', 'data_pagamento', 'data_pagamento_realizada']
const CONCILIACAO_TERMINAL_STATUS = new Set(['conciliada', 'conciliada_com_glosa'])
const GUIA_TERMINAL_STATUS = new Set(['conciliada'])

export const PAYMENT_EVIDENCE_MESSAGE = 'Pagamento é atualizado somente por Demonstrativo de Pagamento TISS. Use Financeiro > Importar Demonstrativo.'

const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value || {}, key)
const asObject = (value) => value && typeof value === 'object' && !Array.isArray(value) ? value : {}

const hasNonEmptyJson = (value) => {
  if (Array.isArray(value)) return value.length > 0
  if (value && typeof value === 'object') return Object.keys(value).length > 0
  return value !== null && value !== undefined && value !== ''
}

const hasMetadataEvidence = (metadata, keys) => {
  const data = asObject(metadata)
  return keys.some((key) => hasNonEmptyJson(data[key]))
}

export const hasConciliacaoPaymentEvidence = (values = {}) => (
  hasNonEmptyJson(values.historico_pagamentos)
  || hasMetadataEvidence(values.metadata, [
    'historico_pagamentos',
    'ultimo_demonstrativo_pagamento_tiss',
    'ultimo_pagamento_tiss_mensagem_id',
    'demonstrativos_pagamento',
    'demonstrativo_pagamento',
    'demonstrativo_importado',
  ])
)

export const hasGuiaPaymentEvidence = (values = {}) => (
  hasNonEmptyJson(values.historico_pagamentos)
  || hasNonEmptyJson(values.demonstrativo_pagamento)
  || hasMetadataEvidence(values.metadata, [
    'ultimo_pagamento_tiss_mensagem_id',
    'pagamento_tiss_atualizado_em',
    'historico_demonstrativos',
    'ultimo_demonstrativo',
    'pagamentos_recurso',
  ])
)

const hasMeaningfulPayment = (table, values = {}) => {
  if (table === 'conciliacoes') {
    return Number(values.valor_pago || 0) > 0.01 || Boolean(values.data_pagamento_realizada)
  }
  return Number(values.valor_pago_guia || 0) > 0.01
    || Boolean(values.data_pagamento)
    || Boolean(values.data_pagamento_realizada)
}

const touchesAny = (values, fields) => fields.some((field) => hasOwn(values, field))

const passedConciliationReleaseGate = (values = {}) => (
  Boolean(values.liberacao_decidida_em)
  || String(values.liberacao_status || '').trim() === 'liberada'
)

const sanitizeInsert = (table, values) => {
  const next = { ...values }
  if (table === 'conciliacoes') {
    next.valor_pago = 0
    next.data_pagamento_realizada = null
    if (CONCILIACAO_TERMINAL_STATUS.has(String(next.status || '').trim())) next.status = 'processada'
  } else {
    next.valor_pago_guia = 0
    next.data_pagamento = null
    next.data_pagamento_realizada = null
    if (GUIA_TERMINAL_STATUS.has(String(next.status_conciliacao || '').trim())) next.status_conciliacao = 'pendente'
  }
  return next
}

const removeProtectedUpdateFields = (table, values) => {
  const next = { ...values }
  const fields = table === 'conciliacoes' ? CONCILIACAO_PAYMENT_FIELDS : GUIA_PAYMENT_FIELDS
  fields.forEach((field) => delete next[field])

  if (table === 'conciliacoes') {
    const status = String(next.status || '').trim()
    if (CONCILIACAO_TERMINAL_STATUS.has(status) && !passedConciliationReleaseGate(next)) delete next.status
  } else if (GUIA_TERMINAL_STATUS.has(String(next.status_conciliacao || '').trim())) {
    delete next.status_conciliacao
  }

  return next
}

const hasSubstantiveFields = (values = {}) => Object.keys(values).some((key) => !['updated_at'].includes(key))

const guardOne = (table, operation, rawValues = {}) => {
  const values = asObject(rawValues)
  const evidence = table === 'conciliacoes'
    ? hasConciliacaoPaymentEvidence(values)
    : hasGuiaPaymentEvidence(values)
  const paymentFields = table === 'conciliacoes' ? CONCILIACAO_PAYMENT_FIELDS : GUIA_PAYMENT_FIELDS
  const touchesPayment = touchesAny(values, paymentFields)
  const terminalStatus = table === 'conciliacoes'
    ? CONCILIACAO_TERMINAL_STATUS.has(String(values.status || '').trim())
    : GUIA_TERMINAL_STATUS.has(String(values.status_conciliacao || '').trim())

  if (evidence) return { action: 'allow', values }

  if (operation === 'insert' || operation === 'upsert') {
    if (!hasMeaningfulPayment(table, values) && !terminalStatus) return { action: 'allow', values }
    return {
      action: 'sanitize',
      values: sanitizeInsert(table, values),
      message: PAYMENT_EVIDENCE_MESSAGE,
    }
  }

  if (table === 'conciliacoes' && terminalStatus && !touchesPayment && passedConciliationReleaseGate(values)) {
    return { action: 'allow', values }
  }

  if (!touchesPayment && !terminalStatus) return { action: 'allow', values }

  const sanitized = removeProtectedUpdateFields(table, values)
  if (hasSubstantiveFields(sanitized)) {
    return {
      action: 'sanitize',
      values: sanitized,
      message: PAYMENT_EVIDENCE_MESSAGE,
    }
  }

  return {
    action: 'block',
    values: sanitized,
    message: PAYMENT_EVIDENCE_MESSAGE,
  }
}

export const guardPaymentMutation = (table, operation, values) => {
  if (!PAYMENT_TABLES.has(table)) return { action: 'allow', values }

  if (Array.isArray(values)) {
    const guarded = values.map((value) => guardOne(table, operation, value))
    const action = guarded.some((item) => item.action === 'block')
      ? 'block'
      : guarded.some((item) => item.action === 'sanitize') ? 'sanitize' : 'allow'
    return {
      action,
      values: guarded.map((item) => item.values),
      message: action === 'allow' ? null : PAYMENT_EVIDENCE_MESSAGE,
    }
  }

  return guardOne(table, operation, values)
}
