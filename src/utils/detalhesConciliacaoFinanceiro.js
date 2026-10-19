import {
  datasPagamentoEvidenciadas,
  historicoPagamentos,
  valorPagoEvidenciado,
} from './conciliacaoPageModel.js'
import { calcularGlosaOriginal, consolidarRecursosComFallback } from './recursoConsolidacao.js'
import { calcularSaldoReceber } from './tissPagamento.js'
import { consolidarDemonstrativosPagamento, extrairPagamentosPorDemonstrativo, reconciliarCategoriasPagamento } from './pagamentoPorData.js'
import { ratearValorEmCentavos } from './tissTributos.js'

const n = (value) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

const positive = (value) => Math.max(0, n(value))


export const TIPOS_TRIBUTOS_CONCILIACAO = Object.freeze([
  { codigo: '01', natureza: 'irrf', campo: 'valor_irrf', label: 'IRRF', descricao: 'Imposto de Renda Retido na Fonte' },
  { codigo: '02', natureza: 'iss', campo: 'valor_iss', label: 'ISS', descricao: 'Imposto Sobre Serviços' },
  { codigo: '03', natureza: 'inss', campo: 'valor_inss', label: 'INSS', descricao: 'Instituto Nacional do Seguro Social' },
  { codigo: '04', natureza: 'pis', campo: 'valor_pis', label: 'PIS', descricao: 'Programa de Integração Social' },
  { codigo: '05', natureza: 'cofins', campo: 'valor_cofins', label: 'COFINS', descricao: 'Contribuição para o Financiamento da Seguridade Social' },
  { codigo: '06', natureza: 'csll', campo: 'valor_csll', label: 'CSLL', descricao: 'Contribuição Social sobre o Lucro Líquido' },
])

const arredondarCentavos = (value) => Number(n(value).toFixed(2))
const quaseIgual = (a, b) => Math.round(arredondarCentavos(a) * 100) === Math.round(arredondarCentavos(b) * 100)

const ehDebitoTributario = (item = {}) => {
  const indicador = String(item?.indicador || '').trim().toUpperCase()
  return ['D', '1', 'DEBITO', 'DÉBITO'].includes(indicador)
}

const codigoDebitoCredito = (item = {}) => String(
  item?.tipo_debito_credito || item?.tipoDebitoCredito || ''
).trim().padStart(2, '0')

const detalhamentoVazio = () => Object.fromEntries(
  TIPOS_TRIBUTOS_CONCILIACAO.map(({ natureza }) => [natureza, 0])
)

const detalharDemonstrativoPorNatureza = (demo = {}) => {
  const valorTributos = positive(demo?.valor_tributos ?? demo?.valorTributos)
  if (valorTributos <= 0) {
    return { valorTributos: 0, detalhamento: detalhamentoVazio(), possuiBase: false }
  }

  const debitosCreditos = Array.isArray(demo?.debitos_creditos)
    ? demo.debitos_creditos
    : Array.isArray(demo?.debitosCreditos) ? demo.debitosCreditos : []

  const bases = TIPOS_TRIBUTOS_CONCILIACAO.map(({ codigo }) => debitosCreditos
    .filter((item) => ehDebitoTributario(item) && codigoDebitoCredito(item) === codigo)
    .reduce((sum, item) => sum + positive(item?.valor), 0))

  const possuiBase = bases.some((value) => value > 0)
  if (!possuiBase) {
    return { valorTributos, detalhamento: detalhamentoVazio(), possuiBase: false }
  }

  // O valor tributário consolidado do demonstrativo é a referência financeira.
  // Os débitos/créditos identificam a composição por natureza e podem representar
  // uma retenção documental compartilhada/repetida; por isso usamos apenas sua proporção.
  const rateio = ratearValorEmCentavos(valorTributos, bases)
  const detalhamento = detalhamentoVazio()
  TIPOS_TRIBUTOS_CONCILIACAO.forEach(({ natureza }, index) => {
    detalhamento[natureza] = arredondarCentavos(rateio[index] || 0)
  })

  return { valorTributos, detalhamento, possuiBase: true }
}

export const calcularDetalhamentoTributosConciliacao = (conciliacao = {}) => {
  const totalTributos = positive(conciliacao?.valor_tributos)
  const componentesPersistidos = Object.fromEntries(
    TIPOS_TRIBUTOS_CONCILIACAO.map(({ natureza, campo }) => [natureza, positive(conciliacao?.[campo])])
  )
  const somaPersistida = arredondarCentavos(
    Object.values(componentesPersistidos).reduce((sum, value) => sum + value, 0)
  )

  if (totalTributos <= 0) {
    return {
      total: 0,
      somaDetalhada: 0,
      naoDetalhado: 0,
      fonte: 'sem_tributos',
      fechaComTotal: true,
      itens: TIPOS_TRIBUTOS_CONCILIACAO.map((item) => ({ ...item, valor: 0 })),
    }
  }

  if (somaPersistida > 0 && quaseIgual(somaPersistida, totalTributos)) {
    return {
      total: arredondarCentavos(totalTributos),
      somaDetalhada: somaPersistida,
      naoDetalhado: 0,
      fonte: 'colunas_conciliacao',
      fechaComTotal: true,
      itens: TIPOS_TRIBUTOS_CONCILIACAO.map((item) => ({
        ...item,
        valor: componentesPersistidos[item.natureza] || 0,
      })),
    }
  }

  const metadata = conciliacao?.metadata && typeof conciliacao.metadata === 'object'
    ? conciliacao.metadata
    : {}
  const demonstrativos = consolidarDemonstrativosPagamento(metadata)
  const acumulado = detalhamentoVazio()
  let totalComBase = 0
  let totalSemBase = 0

  for (const demo of demonstrativos) {
    const detalhe = detalharDemonstrativoPorNatureza(demo)
    if (detalhe.valorTributos <= 0) continue
    if (!detalhe.possuiBase) {
      totalSemBase += detalhe.valorTributos
      continue
    }
    totalComBase += detalhe.valorTributos
    for (const { natureza } of TIPOS_TRIBUTOS_CONCILIACAO) {
      acumulado[natureza] = arredondarCentavos(
        acumulado[natureza] + positive(detalhe.detalhamento[natureza])
      )
    }
  }

  let somaDetalhada = arredondarCentavos(
    Object.values(acumulado).reduce((sum, value) => sum + value, 0)
  )

  // Se os demonstrativos consolidados excederem o total financeiro, preservamos
  // a proporção das naturezas e reescalamos para o total efetivamente considerado.
  if (somaDetalhada > totalTributos + 0.01) {
    const rateio = ratearValorEmCentavos(
      totalTributos,
      TIPOS_TRIBUTOS_CONCILIACAO.map(({ natureza }) => acumulado[natureza])
    )
    TIPOS_TRIBUTOS_CONCILIACAO.forEach(({ natureza }, index) => {
      acumulado[natureza] = arredondarCentavos(rateio[index] || 0)
    })
    somaDetalhada = arredondarCentavos(
      Object.values(acumulado).reduce((sum, value) => sum + value, 0)
    )
    totalSemBase = 0
  }

  // Sem composição útil no XML, preserva eventual detalhamento parcial já persistido
  // e mantém a diferença explicitamente como "não detalhado".
  if (somaDetalhada === 0 && somaPersistida > 0 && somaPersistida <= totalTributos) {
    for (const { natureza } of TIPOS_TRIBUTOS_CONCILIACAO) {
      acumulado[natureza] = componentesPersistidos[natureza] || 0
    }
    somaDetalhada = somaPersistida
  }

  const naoDetalhado = arredondarCentavos(Math.max(0, totalTributos - somaDetalhada))
  const itens = TIPOS_TRIBUTOS_CONCILIACAO.map((item) => ({
    ...item,
    valor: acumulado[item.natureza] || 0,
  }))
  const fonte = somaDetalhada > 0
    ? (demonstrativos.length > 0 ? 'demonstrativos_tiss_rateados' : 'colunas_conciliacao_parcial')
    : 'sem_detalhamento'

  return {
    total: arredondarCentavos(totalTributos),
    somaDetalhada,
    naoDetalhado,
    fonte,
    fechaComTotal: quaseIgual(somaDetalhada + naoDetalhado, totalTributos),
    totalDemonstrativosComBase: arredondarCentavos(totalComBase),
    totalDemonstrativosSemBase: arredondarCentavos(totalSemBase),
    itens,
  }
}

export const extrairDemonstrativosSolusConciliacao = (conciliacao = {}) => {
  const metadata = conciliacao?.metadata && typeof conciliacao.metadata === 'object'
    ? conciliacao.metadata
    : {}
  const importacao = metadata?.importacao_pdf_solus && typeof metadata.importacao_pdf_solus === 'object'
    ? metadata.importacao_pdf_solus
    : null
  const regra = metadata?.faturamento_minimo_contratual && typeof metadata.faturamento_minimo_contratual === 'object'
    ? metadata.faturamento_minimo_contratual
    : null

  if (!importacao && !regra) {
    return {
      aplicavel: false,
      regra: null,
      producao: null,
      complemento: null,
      consolidado: null,
    }
  }

  const normalizarTributos = (tributos = {}) => ({
    irrf: positive(tributos?.irrf),
    iss: positive(tributos?.iss),
    inss: positive(tributos?.inss ?? (positive(tributos?.inssPatronal) + positive(tributos?.inssTrabalhador))),
    pis: positive(tributos?.pis),
    cofins: positive(tributos?.cofins),
    csll: positive(tributos?.csll),
  })

  const totalTributosDe = (tributos = {}) => arredondarCentavos(
    positive(tributos.irrf)
    + positive(tributos.iss)
    + positive(tributos.inss)
    + positive(tributos.pis)
    + positive(tributos.cofins)
    + positive(tributos.csll)
  )

  const arquivos = Array.isArray(importacao?.arquivos) ? importacao.arquivos : []
  const arquivoProducao = arquivos.find((item) => item?.tipo_relatorio === 'producao_atendimentos') || null
  const arquivoComplemento = arquivos.find((item) => item?.tipo_relatorio === 'complemento_faturamento_garantido') || null
  const legadoComplemento = importacao?.relatorio_complemento && typeof importacao.relatorio_complemento === 'object'
    ? importacao.relatorio_complemento
    : null

  const producaoTributos = normalizarTributos(arquivoProducao?.tributos || importacao?.tributos || {})
  const producao = importacao ? {
    titulo: 'Produção / atendimentos',
    arquivo: arquivoProducao?.arquivo || importacao?.arquivo || null,
    creditos: positive(arquivoProducao?.creditos ?? importacao?.creditos),
    glosas: positive(importacao?.glosas_identificadas_relatorio ?? 0),
    totalAposGlosas: positive(arquivoProducao?.total ?? importacao?.total),
    debitos: positive(arquivoProducao?.debitos ?? importacao?.debitos),
    tributos: producaoTributos,
    totalTributos: totalTributosDe(producaoTributos),
    liquido: positive(arquivoProducao?.liquido ?? importacao?.liquido),
    quantidadeAtendimentos: positive(importacao?.quantidade_atendimentos),
  } : null

  const complementoOrigem = arquivoComplemento || legadoComplemento
  const complementoTributos = normalizarTributos(complementoOrigem?.tributos || {})
  const complemento = complementoOrigem ? {
    titulo: 'Complemento do faturamento garantido',
    arquivo: complementoOrigem?.arquivo || null,
    creditos: positive(complementoOrigem?.creditos ?? complementoOrigem?.total),
    glosas: positive(complementoOrigem?.glosas ?? 0),
    totalAposGlosas: positive(complementoOrigem?.total),
    debitos: positive(complementoOrigem?.debitos),
    tributos: complementoTributos,
    totalTributos: totalTributosDe(complementoTributos),
    liquido: positive(complementoOrigem?.liquido),
  } : null

  const consolidadoOrigem = importacao?.consolidado || regra || null
  const consolidado = {
    creditos: positive(consolidadoOrigem?.creditosConsolidados ?? (positive(producao?.creditos) + positive(complemento?.creditos))),
    glosas: positive(consolidadoOrigem?.glosasConsolidadas ?? (positive(producao?.glosas) + positive(complemento?.glosas))),
    totalAposGlosas: positive(consolidadoOrigem?.totalAposGlosasConsolidado ?? (positive(producao?.totalAposGlosas) + positive(complemento?.totalAposGlosas))),
    debitos: positive(consolidadoOrigem?.debitosConsolidados ?? (positive(producao?.debitos) + positive(complemento?.debitos))),
    tributos: positive(consolidadoOrigem?.totalTributos ?? (positive(producao?.totalTributos) + positive(complemento?.totalTributos))),
    liquido: positive(consolidadoOrigem?.liquidoConsolidado ?? (positive(producao?.liquido) + positive(complemento?.liquido))),
  }

  return {
    aplicavel: true,
    regra: regra ? {
      minimo: positive(regra?.faturamentoMinimo),
      procedimentosForaMinimo: Array.isArray(regra?.procedimentosForaMinimo) ? regra.procedimentosForaMinimo.map(String) : [],
      valorForaMinimo: positive(regra?.valorForaMinimo),
      baseElegivelMinimo: positive(regra?.baseElegivelMinimo),
      complementoCalculado: positive(regra?.complementoCalculado),
      complementoInformado: positive(regra?.complementoInformado),
      valorPrevistoContratual: positive(regra?.valorPrevistoContratual),
    } : null,
    producao,
    complemento,
    consolidado,
  }
}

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
  const detalhamentoTributos = calcularDetalhamentoTributosConciliacao(conciliacao)
  const glosaAtual = positive(conciliacao?.valor_glosa)
  const glosaAceita = positive(conciliacao?.valor_glosa_aceito)

  const recursosConsolidados = consolidarRecursosComFallback({
    recursos,
    conciliacao,
    metadata,
  })
  const totalRecursos = positive(recursosConsolidados.solicitado)
  const totalRecursosIndeferidos = positive(recursosConsolidados.indeferido)

  // "Deferido" é financeiro: só entra quando existe pagamento de recurso.
  // O valor retornado/acatado pela operadora permanece apenas como dado técnico
  // de compatibilidade para classificar pagamentos legados sem tipo TISS.
  const pagamentosRecurso = reconciliarCategoriasPagamento(
    extrairPagamentosPorDemonstrativo(metadata),
    positive(recursosConsolidados.deferido)
  )
  const totalPagoRecursoPorDemonstrativo = pagamentosRecurso
    .filter((item) => item?.categoriaPagamento === 'recurso')
    .reduce((sum, item) => sum + positive(item?.valorBruto), 0)

  const guiasLista = Array.isArray(guias) ? guias : []
  const totalPagoRecursoPorGuia = guiasLista
    .reduce((sum, guia) => sum + positive(guia?.valor_recurso_deferido), 0)

  const totalRecursosDeferidos = Number((
    totalPagoRecursoPorDemonstrativo > 0
      ? totalPagoRecursoPorDemonstrativo
      : totalPagoRecursoPorGuia
  ).toFixed(2))
  const totalRecursosEmAberto = Number(Math.max(
    0,
    totalRecursos - totalRecursosDeferidos - totalRecursosIndeferidos
  ).toFixed(2))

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

  const guiasComGlosa = guiasLista.filter((guia) => positive(guia?.valor_glosa_original ?? guia?.valor_glosa_guia) > 0).length
  const guiasComRecursoDeferido = guiasLista.filter((guia) => positive(guia?.valor_recurso_deferido) > 0).length
  const guiasPagas = guiasLista.filter((guia) => positive(guia?.valor_pago_guia) > 0).length

  return {
    valorCobrado,
    valorPago,
    totalTributos,
    detalhamentoTributos,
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
