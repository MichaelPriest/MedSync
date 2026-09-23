import { hasConciliacaoPaymentEvidence } from './paymentEvidenceGuard.js'
import { extrairPagamentosPorDemonstrativo } from './pagamentoPorData.js'

const numero = (value) => Number.isFinite(Number(value)) ? Number(value) : 0
const texto = (value) => String(value ?? '').trim()
const array = (value) => Array.isArray(value) ? value : []

export const STATUS_CONCILIACAO_FINAIS = new Set(['conciliada', 'conciliada_com_glosa'])

export const isConciliacaoFinalizada = (conciliacao = {}) => STATUS_CONCILIACAO_FINAIS.has(texto(conciliacao.status))

export const temEvidenciaPagamento = (conciliacao = {}) => Boolean(
  texto(conciliacao.data_pagamento_realizada)
  || hasConciliacaoPaymentEvidence(conciliacao)
)

export const historicoPagamentos = (conciliacao = {}) => {
  const metadata = conciliacao?.metadata && typeof conciliacao.metadata === 'object' ? conciliacao.metadata : {}
  const pagamentosDemonstrativo = extrairPagamentosPorDemonstrativo(metadata)
  if (pagamentosDemonstrativo.length > 0) {
    return pagamentosDemonstrativo.map((item) => ({
      numero_demonstrativo: item.numeroDemonstrativo || '',
      data_pagamento: item.data,
      valor_pago: item.valorBruto,
      valor_tributos: item.valorTributos,
      categoria_pagamento: item.categoriaPagamento,
      arquivo: item.arquivo || '',
      origem: 'demonstrativo_pagamento',
    }))
  }

  const candidatos = [
    ...array(conciliacao.historico_pagamentos),
    ...array(metadata.historico_pagamentos),
  ]
  const vistos = new Set()
  return candidatos.filter((item, index) => {
    if (!item || typeof item !== 'object') return false
    const chave = texto(item.numero_demonstrativo || item.numero || item.id || item.mensagem_id)
      || `${texto(item.data_pagamento_realizada || item.data_pagamento || item.data_credito || item.data)}|${numero(item.valor_pago ?? item.valor ?? item.valor_liberado)}|${index}`
    if (vistos.has(chave)) return false
    vistos.add(chave)
    return true
  })
}

const extrairDataItemPagamento = (item = {}) => texto(
  item.data_pagamento_realizada
  || item.data_pagamento
  || item.dataPagamento
  || item.data_credito
  || item.dataCredito
  || item.data
)

export const datasPagamentoEvidenciadas = (conciliacao = {}) => {
  if (!temEvidenciaPagamento(conciliacao)) return []
  const datas = []
  const direta = texto(conciliacao.data_pagamento_realizada)
  if (direta) datas.push(...direta.split(',').map((value) => texto(value)).filter(Boolean))
  historicoPagamentos(conciliacao).forEach((item) => {
    const data = extrairDataItemPagamento(item)
    if (data) datas.push(data)
  })
  return [...new Set(datas.map((value) => value.split('T')[0]).filter(Boolean))].sort()
}

const extrairValorItemPagamento = (item = {}) => {
  const candidatos = [item.valor_pago, item.valorPago, item.valor_creditado, item.valorCreditado, item.valor]
  const encontrado = candidatos.find((value) => value !== null && value !== undefined && value !== '')
  return encontrado === undefined ? null : Math.max(0, numero(encontrado))
}

export const valorPagoEvidenciado = (conciliacao = {}) => {
  if (!temEvidenciaPagamento(conciliacao)) return 0
  const metadata = conciliacao?.metadata && typeof conciliacao.metadata === 'object' ? conciliacao.metadata : {}

  // O editor registra valor_pago como o novo total após um ajuste manual.
  // Esse total substitui a consolidação anterior; não é um incremento a somar aos XMLs.
  if (metadata.ultimo_ajuste_manual_pagamento && numero(conciliacao.valor_pago) >= 0) {
    return Math.max(0, numero(conciliacao.valor_pago))
  }

  const historico = historicoPagamentos(conciliacao)
  const valoresHistorico = historico.map(extrairValorItemPagamento).filter((value) => value !== null)
  if (valoresHistorico.length > 0) return valoresHistorico.reduce((soma, valor) => soma + valor, 0)
  return Math.max(0, numero(conciliacao.valor_pago))
}

export const formatarDataSomente = (value) => {
  const raw = texto(value)
  if (!raw) return null
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) {
    const date = new Date(raw)
    if (Number.isNaN(date.getTime())) return null
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  }
  return `${match[1]}-${match[2]}-${match[3]}`
}

export const criarDataLocal = (value) => {
  const key = formatarDataSomente(value)
  if (!key) return null
  const [ano, mes, dia] = key.split('-').map(Number)
  return new Date(ano, mes - 1, dia)
}

export const diasEmAberto = (conciliacao = {}, agora = new Date()) => {
  const origem = criarDataLocal(conciliacao.data_processamento || conciliacao.created_at)
  if (!origem) return null
  const fim = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate())
  const diff = Math.floor((fim - origem) / 86400000)
  return Math.max(0, diff)
}

export const atendeFiltroDiasAberto = (conciliacao, faixa, agora = new Date()) => {
  if (!faixa) return true
  const dias = diasEmAberto(conciliacao, agora)
  if (dias === null) return false
  if (faixa === '0-30') return dias <= 30
  if (faixa === '30-60') return dias > 30 && dias <= 60
  if (faixa === '60-90') return dias > 60 && dias <= 90
  if (faixa === '90+') return dias > 90
  return true
}

export const grupoKanbanConciliacao = (conciliacao = {}) => {
  const status = texto(conciliacao.status)
  if (status === 'cancelada') return 'cancelada'
  if (STATUS_CONCILIACAO_FINAIS.has(status)) return 'conciliada'
  if (status === 'com_glosa' || status === 'parcial' || numero(conciliacao.valor_glosa) > 0) return 'atencao'
  if (status === 'processada') return 'processada'
  if (status === 'pendente') return 'pendente'
  return 'outros'
}

export const normalizarFiltroSalvo = (filtro = {}) => {
  const origem = filtro?.filters && typeof filtro.filters === 'object' ? filtro.filters : {}
  const {
    searchTerm = '',
    statusFilter = 'todas',
    notaFilter = 'todas',
    protocoloFilter = 'todas',
    dateFilter = 'todos',
    filters: legadoAvancado,
    ...avancadosPlanos
  } = origem
  const avancados = legadoAvancado && typeof legadoAvancado === 'object'
    ? { ...avancadosPlanos, ...legadoAvancado }
    : avancadosPlanos
  return { searchTerm, statusFilter, notaFilter, protocoloFilter, dateFilter, avancados }
}

export const eventosPagamentoEvidenciado = (conciliacao = {}) => {
  if (!temEvidenciaPagamento(conciliacao)) return []
  const historico = historicoPagamentos(conciliacao)
  const eventosHistorico = historico.map((item) => ({
    data: formatarDataSomente(extrairDataItemPagamento(item)),
    valor: extrairValorItemPagamento(item),
  })).filter((item) => item.data)
  if (eventosHistorico.length > 0) {
    const somaConhecida = eventosHistorico.reduce((soma, item) => soma + (item.valor ?? 0), 0)
    if (somaConhecida > 0) return eventosHistorico.map((item) => ({ ...item, valor: item.valor ?? 0 }))
  }
  const datas = datasPagamentoEvidenciadas(conciliacao)
  if (!datas.length) return []
  const total = valorPagoEvidenciado(conciliacao)
  const porData = datas.length ? total / datas.length : 0
  return datas.map((data) => ({ data, valor: porData }))
}

export const escaparCsv = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`
