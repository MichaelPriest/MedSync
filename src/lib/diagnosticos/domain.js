// Experimental, pure domain. No storage, network, clinical release or billing side effects.
export const SPECIALTIES = Object.freeze(['LIS', 'RIS', 'PATOLOGIA', 'CARDIOLOGIA', 'METODOS_GRAFICOS', 'ENDOSCOPIA', 'ESPECIALIZADOS'])
export const PAYERS = Object.freeze(['PARTICULAR', 'CONVENIO', 'SUS'])
export const FIELD_TYPES = Object.freeze(['text', 'textarea', 'number', 'choice', 'multichoice', 'boolean'])
const INSTRUMENTS = ['BPA-I', 'BPA-C', 'APAC']
const fail = (code) => { throw new Error(code) }
const validText = (v) => typeof v === 'string' && v.trim().length > 0
const key = (v) => typeof v === 'string' && /^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(v) && !['constructor', 'prototype', '__proto__'].includes(v)
const date = (v) => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
  const parsed = new Date(v + 'T00:00:00Z')
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === v
}
export function validateTemplate(template) {
  if (!template || !key(template.id) || !Number.isInteger(template.version) || template.version < 1 || !validText(template.name) || !Array.isArray(template.fields) || !template.fields.length) fail('MODELO_INVALIDO')
  const ids = new Set()
  for (const field of template.fields) {
    if (!field || !key(field.id) || ids.has(field.id) || !validText(field.label) || !FIELD_TYPES.includes(field.type) || (field.required !== undefined && typeof field.required !== 'boolean')) fail('CAMPO_INVALIDO')
    if (['choice','multichoice'].includes(field.type) && (!Array.isArray(field.options) || !field.options.length || !field.options.every(validText) || new Set(field.options).size !== field.options.length)) fail('OPCOES_INVALIDAS')
    if (field.unit !== undefined && (field.type !== 'number' || !validText(field.unit) || field.unit.length > 40)) fail('UNIDADE_INVALIDA')
    ids.add(field.id)
  }
  return template
}
export function validateResults(template, results) {
  validateTemplate(template)
  if (!results || typeof results !== 'object' || Array.isArray(results)) fail('RESULTADOS_INVALIDOS')
  const errors = []
  for (const id of Object.keys(results)) {
    if (!template.fields.some(f => f.id === id)) errors.push({ id, code: 'CAMPO_DESCONHECIDO' })
  }
  for (const field of template.fields) {
    const value = Object.hasOwn(results, field.id) ? results[field.id] : undefined
    if (value === undefined || value === null || (typeof value === 'string' && !value.trim()) || (field.type === 'multichoice' && Array.isArray(value) && !value.length)) {
      if (field.required) errors.push({ id: field.id, code: 'OBRIGATORIO' })
      continue
    }
    const valid = ['text','textarea'].includes(field.type) ? validText(value)
      : field.type === 'number' ? typeof value === 'number' && Number.isFinite(value)
        : field.type === 'boolean' ? typeof value === 'boolean'
          : field.type === 'multichoice' ? Array.isArray(value) && new Set(value).size === value.length && value.every(v => field.options.includes(v))
            : field.options.includes(value)
    if (!valid) errors.push({ id: field.id, code: 'TIPO_INVALIDO' })
  }
  return errors
}
export function validateExam(exam) {
  if (!exam || !key(exam.id) || !validText(exam.name) || !SPECIALTIES.includes(exam.specialty) || !['sample','study','procedure'].includes(exam.workflow)) fail('EXAME_INVALIDO')
  if ((exam.specialty === 'LIS' || exam.specialty === 'PATOLOGIA') && exam.workflow !== 'sample') fail('FLUXO_INCOMPATIVEL')
  if (exam.specialty === 'RIS' && exam.workflow !== 'study') fail('FLUXO_INCOMPATIVEL')
  validateTemplate(exam.template)
  return exam
}
// No fallback between financing modalities. Prices and codes are explicit and versioned.
export function resolveBilling(examId, payer, serviceDate, mappings) {
  if (!key(examId) || !payer || !PAYERS.includes(payer.type) || !validText(payer.tableId) || !date(serviceDate) || !Array.isArray(mappings)) fail('COBRANCA_INVALIDA')
  const eligible = mappings.filter(m => m.examId === examId && m.type === payer.type && m.tableId === payer.tableId && date(m.from) && (m.until === null || date(m.until)) && m.from <= serviceDate && (m.until === null || serviceDate <= m.until))
  if (eligible.length !== 1) fail(eligible.length ? 'COBRANCA_AMBIGUA' : 'COBRANCA_AUSENTE')
  const m = eligible[0]
  if (!validText(m.code) || !Number.isSafeInteger(m.priceCents) || m.priceCents < 0 || !validText(m.version)) fail('MAPEAMENTO_INVALIDO')
  if (m.type === 'SUS' && (!/^\d{10}$/.test(m.code) || !INSTRUMENTS.includes(m.instrument))) fail('SIGTAP_INSTRUMENTO_INVALIDO')
  if (m.type === 'CONVENIO' && (!/^\d{8}$/.test(m.code) || !validText(m.contractId) || m.contractId !== payer.contractId)) fail('CONTRATO_INVALIDO')
  return { ...structuredClone(m), simulated: true }
}
const NEXT = Object.freeze({
  requested: 'scheduled', scheduled: 'received', received: 'executed', executed: 'drafted', drafted: 'reviewed',
})
export function newOrder({ id, patientRef, tenantId, unitId, exam, payer, serviceDate, mappings }) {
  if (![id, patientRef, tenantId, unitId].every(validText)) fail('IDENTIFICACAO_OBRIGATORIA')
  validateExam(exam)
  const billing = resolveBilling(exam.id, payer, serviceDate, mappings)
  return { id, patientRef, tenantId, unitId, exam: structuredClone(exam), payer: structuredClone(payer), serviceDate, billing, status: 'requested', events: [], simulated: true }
}
// A simulation stops at review: there is deliberately no release/signature/dispatch transition.
export function advanceOrder(order, { next, actor, at, tenantId, unitId, evidence = {}, results } = {}) {
  if (!order?.simulated || order.tenantId !== tenantId || order.unitId !== unitId || !validText(actor) || typeof at !== 'string' || !Number.isFinite(Date.parse(at))) fail('ESCOPO_INVALIDO')
  if (NEXT[order.status] !== next || !next) fail('TRANSICAO_BLOQUEADA')
  if (order.events.length && Date.parse(at) < Date.parse(order.events.at(-1).at)) fail('EVENTO_FORA_DE_ORDEM')
  if (next === 'scheduled' && (!validText(evidence.resource) || !Number.isFinite(Date.parse(evidence.startsAt)))) fail('AGENDA_OBRIGATORIA')
  if (next === 'received' && order.exam.workflow === 'sample' && (!validText(evidence.sampleId) || evidence.accepted !== true)) fail('AMOSTRA_NAO_ACEITA')
  if (next === 'executed' && (evidence.qualityPassed !== true || !validText(evidence.executionRef))) fail('QUALIDADE_PENDENTE')
  if (next === 'drafted' && validateResults(order.exam.template, results).length) fail('RESULTADO_INCOMPLETO')
  if (next === 'reviewed' && (!validText(evidence.reviewRef) || evidence.criticalPending !== false)) fail('REVISAO_PENDENTE')
  const event = { from: order.status, to: next, actor, at, evidence: structuredClone(evidence) }
  return { ...order, status: next, events: [...order.events, event], ...(next === 'drafted' ? { results: structuredClone(results) } : {}) }
}
