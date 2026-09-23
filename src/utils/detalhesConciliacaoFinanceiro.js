import {
  datasPagamentoEvidenciadas,
  historicoPagamentos,
  valorPagoEvidenciado,
} from './conciliacaoPageModel.js'
import { calcularGlosaOriginal, consolidarRecursosComFallback } from './recursoConsolidacao.js'
import { calcularSaldoReceber } from './tissPagamento.js'

const n = (value) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

const positive = (value) => Math.max(0, n(value))

export const calcularResumoFinanceiroConciliacao = ({
  conciliacao = {},
  recursos = [],
  glosas = [],
  guias = [],
} = {}) => {
  const metadata = conciliacao?.metadata && typeof conciliacao.metadata === 'object'
    ? conciliacao.metadata
    : {}

  const valorCobrado = positive(conciliacao?.valor_cobrado)
  const valorPago = positive(valorPagoEvidenciado(conciliacao))
  const totalTributos = positive(conciliacao?.valor_tributos)
  const glosaAtual = positive(conciliacao?.valor_glosa)
  const glosaAceita = positive(conciliacao?.valor_glosa_aceito)

  const recursosConsolidados = consolidarRecursosComFallback({
    recursos,
    conciliacao,
    metadata,
  })
  const totalRecursos = positive(recursosConsolidados.solicitado)
  const totalRecursosDeferidos = positive(recursosConsolidados.deferido)
  const totalRecursosIndeferidos = positive(recursosConsolidados.indeferido)
  const totalRecursosEmAberto = positive(recursosConsolidados.emAberto)

  const glosaOriginal = calcularGlosaOriginal({
    conciliacao,
    valorRecursado: totalRecursos,
    valorGlosaAtual: glosaAtual,
    valorGlosaAceita: glosaAceita,
  })

  // Produção reconhecida antes do desfecho dos recursos.
  const valorBaseProducao = Math.max(0, valorCobrado - glosaOriginal)

  // Tudo que ainda pode ou já pôde ser recuperado, excluindo somente perdas definitivas.
  const valorPotencialReceber = Math.max(0, valorCobrado - glosaAceita - totalRecursosIndeferidos)

  // O saldo é bruto: tributos reduzem o líquido recebido, não a obrigação da operadora.
  const saldoReceber = calcularSaldoReceber({
    valorApresentado: valorCobrado,
    valorPagoBruto: valorPago,
    valorGlosaAceita: glosaAceita,
    valorRecursoIndeferido: totalRecursosIndeferidos,
  })

  const valorLiquidoRecebido = Math.max(0, valorPago - totalTributos)
  const perdasDefinitivas = glosaAceita + totalRecursosIndeferidos
  const totalDescontos = perdasDefinitivas + totalTributos

  const taxaGlosa = valorCobrado > 0 ? (glosaOriginal / valorCobrado) * 100 : 0
  const taxaTributos = valorPago > 0 ? (totalTributos / valorPago) * 100 : 0
  const taxaPagamento = valorCobrado > 0 ? (valorPago / valorCobrado) * 100 : 0
  const taxaRecursoDeferido = totalRecursos > 0 ? (totalRecursosDeferidos / totalRecursos) * 100 : 0

  const totalGlosasRegistradas = (Array.isArray(glosas) ? glosas : [])
    .reduce((sum, item) => sum + positive(item?.valor), 0)

  const guiasLista = Array.isArray(guias) ? guias : []
  const guiasComGlosa = guiasLista.filter((guia) => positive(guia?.valor_glosa_original ?? guia?.valor_glosa_guia) > 0).length
  const guiasComRecursoDeferido = guiasLista.filter((guia) => (
    positive(guia?.valor_recurso_deferido) > 0
    || ['deferido', 'parcialmente_deferido'].includes(String(guia?.status_recurso || '').toLowerCase())
  )).length
  const guiasPagas = guiasLista.filter((guia) => positive(guia?.valor_pago_guia) > 0).length

  return {
    valorCobrado,
    valorPago,
    totalTributos,
    glosaAtual,
    glosaAceita,
    glosaOriginal,
    totalGlosasRegistradas,
    totalRecursos,
    totalRecursosDeferidos,
    totalRecursosIndeferidos,
    totalRecursosEmAberto,
    valorBaseProducao,
    valorPotencialReceber,
    saldoReceber,
    valorLiquidoRecebido,
    perdasDefinitivas,
    totalDescontos,
    taxaGlosa,
    taxaTributos,
    taxaPagamento,
    taxaRecursoDeferido,
    guiasComGlosa,
    guiasComRecursoDeferido,
    guiasPagas,
    historicoPagamentos: historicoPagamentos(conciliacao),
    datasPagamentoReal: datasPagamentoEvidenciadas(conciliacao),
  }
}
