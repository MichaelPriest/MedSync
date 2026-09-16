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
    const valorLiberadoDeclarado = numero(demo?.valor_liberado ?? demo?.valorLiberado)

    // Baseline validada de 01/09/2026:
    // o valor financeiro do lote/protocolo é o informado daquele lote menos a glosa.
    // Algumas operadoras repetem em valor_liberado um total agregado do demonstrativo,
    // que não pode ser atribuído ao lote individual (ex.: AMB/488, 492 e 495).
    // Só usamos valor_liberado como fallback quando o demonstrativo não traz valor
    // informado/glosa próprios do lote.
    const possuiBaseDoLote = valorInformado > 0 || valorGlosa > 0
    const valorBruto = possuiBaseDoLote
      ? Math.max(0, valorInformado - valorGlosa)
      : Math.max(0, valorLiberadoDeclarado)

    // Pagamentos por Data só recebe movimentos com data real e valor positivo.
    // Uma glosa integral continua fora, mesmo que exista data de pagamento.
    if (!dataPagamento || valorBruto <= 0) return

    const valorLiquido = Math.max(0, valorBruto - valorTributos)

    pagamentos.push({
      data: dataPagamento,
      datas: [dataPagamento],
      valorBruto,
      valorLiquido,
      valorTributos,
      valorLiberadoDeclarado,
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
