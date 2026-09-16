import { deduplicarDemonstrativos, extrairNumeroDemonstrativo } from './demonstrativoFinanceiro.js'

const numero = (valor) => {
  const convertido = Number(valor)
  return Number.isFinite(convertido) ? convertido : 0
}

const normalizarLoteContexto = (valor) => {
  const texto = String(valor ?? '').trim()
  if (!texto) return ''
  const sufixo = texto.match(/(\d+)\s*$/)?.[1]
  return String(sufixo || texto).replace(/^0+(?=\d)/, '')
}

const obterLoteSeguroDoContexto = (metadata) => {
  const loteMetadata = metadata?.numero_lote || metadata?.numeroLote || metadata?.xml_processado?.numero_lote
  if (loteMetadata) return String(loteMetadata).trim()

  const demonstrativos = Array.isArray(metadata?.demonstrativos_pagamento)
    ? metadata.demonstrativos_pagamento
    : []
  const lotesExplicitos = demonstrativos
    .map((demo) => String(demo?.numero_lote || demo?.numeroLote || '').trim())
    .filter(Boolean)
  const lotesNormalizados = [...new Set(lotesExplicitos.map(normalizarLoteContexto).filter(Boolean))]

  // Só herdamos o lote quando todos os demonstrativos que o informam apontam
  // para o mesmo lote. Se houver conflito, não inferimos nada.
  if (lotesNormalizados.length !== 1) return ''
  return lotesExplicitos[0] || ''
}

const prepararDemonstrativosParaDeduplicacao = (metadata) => {
  const demonstrativos = Array.isArray(metadata?.demonstrativos_pagamento)
    ? metadata.demonstrativos_pagamento
    : []
  const loteContexto = obterLoteSeguroDoContexto(metadata)

  if (!loteContexto) return demonstrativos

  return demonstrativos.map((demo) => {
    const loteProprio = demo?.numero_lote || demo?.numeroLote
    if (loteProprio) return demo
    return { ...demo, numero_lote: loteContexto }
  })
}

export const extrairPagamentosPorDemonstrativo = (metadata) => {
  if (!metadata || typeof metadata !== 'object') return []
  if (!Array.isArray(metadata.demonstrativos_pagamento)) return []

  const pagamentos = []
  const demonstrativos = deduplicarDemonstrativos(prepararDemonstrativosParaDeduplicacao(metadata))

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
