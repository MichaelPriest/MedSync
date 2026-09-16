import { deduplicarDemonstrativos, extrairNumeroDemonstrativo } from './demonstrativoFinanceiro.js'

const numero = (valor) => {
  const convertido = Number(valor)
  return Number.isFinite(convertido) ? convertido : 0
}

export const extrairPagamentosPorDemonstrativo = (metadata) => {
  if (!metadata || typeof metadata !== 'object') return []
  if (!Array.isArray(metadata.demonstrativos_pagamento)) return []

  const pagamentos = []
  const demonstrativos = deduplicarDemonstrativos(metadata.demonstrativos_pagamento)

  demonstrativos.forEach((demo) => {
    const dataPagamento = String(demo?.data_pagamento || demo?.dataPagamento || '').trim()
    const valorInformado = numero(demo?.valor_informado ?? demo?.valorInformado)
    const valorGlosa = numero(demo?.valor_glosa ?? demo?.valorGlosa)
    const valorTributos = numero(demo?.valor_tributos ?? demo?.valorTributos)
    const valorLiberadoRaw = demo?.valor_liberado ?? demo?.valorLiberado
    const possuiValorLiberado = valorLiberadoRaw !== null && valorLiberadoRaw !== undefined && valorLiberadoRaw !== ''
    const valorBruto = possuiValorLiberado
      ? Math.max(0, numero(valorLiberadoRaw))
      : Math.max(0, valorInformado - valorGlosa)

    // Pagamentos por Data só recebe movimentos com valor efetivamente liberado.
    // Uma data de pagamento com valor zero (ex.: glosa integral) não é recebimento.
    if (!dataPagamento || valorBruto <= 0) return

    const valorLiquido = Math.max(0, valorBruto - valorTributos)

    pagamentos.push({
      data: dataPagamento,
      datas: [dataPagamento],
      valorBruto,
      valorLiquido,
      valorTributos,
      arquivo: demo?.arquivo || '',
      numeroDemonstrativo: extrairNumeroDemonstrativo(demo),
      qtd_contas_original: numero(demo?.qtd_contas_original),
      status_calculado: demo?.status_calculado || '',
      valorInformado,
      valorGlosa,
      totalGuias: numero(demo?.total_guias),
      dataOriginal: dataPagamento,
      origemData: 'demonstrativo_pagamento'
    })
  })

  return pagamentos.sort((a, b) => a.data.localeCompare(b.data))
}
