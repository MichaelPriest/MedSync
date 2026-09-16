import { deduplicarDemonstrativos, extrairNumeroDemonstrativo } from './demonstrativoFinanceiro.js'

const numero = (valor) => {
  const convertido = Number(valor)
  return Number.isFinite(convertido) ? convertido : 0
}

const arredondarCentavos = (valor) => Math.round((numero(valor) + Number.EPSILON) * 100) / 100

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

const possuiValorLiberadoExplicito = (demo = {}) => [
  'valor_liberado',
  'valorLiberado',
  'valor_pago'
].some((chave) => Object.prototype.hasOwnProperty.call(demo, chave) && demo?.[chave] !== null && demo?.[chave] !== undefined && demo?.[chave] !== '')

const obterValorFinanceiroDemonstrativo = (demo = {}) => {
  const valorInformado = numero(demo?.valor_informado ?? demo?.valorInformado)
  const valorGlosa = numero(demo?.valor_glosa ?? demo?.valorGlosa)
  const valorLiberadoDeclarado = numero(demo?.valor_liberado ?? demo?.valorLiberado ?? demo?.valor_pago)
  const possuiBaseDoLote = valorInformado > 0 || valorGlosa > 0

  return arredondarCentavos(
    possuiBaseDoLote
      ? Math.max(0, valorInformado - valorGlosa)
      : Math.max(0, valorLiberadoDeclarado)
  )
}

const pontuarDetalhamentoDemonstrativo = (demo = {}) => {
  let pontos = 0
  if (possuiValorLiberadoExplicito(demo)) pontos += 4
  if (String(demo?.numero_protocolo || demo?.numeroProtocolo || '').trim()) pontos += 2
  if (Array.isArray(demo?.guias_movimento) && demo.guias_movimento.length > 0) pontos += 2
  if (String(demo?.numero_demonstrativo || demo?.numeroDemonstrativo || '').trim()) pontos += 1
  if (String(demo?.data_emissao || demo?.dataEmissao || '').trim()) pontos += 1
  return pontos
}

const timestampDetalhamento = (demo = {}) => {
  const valor = demo?.data_emissao || demo?.dataEmissao || demo?.data_processamento || demo?.updated_at || ''
  if (!valor) return 0
  const timestamp = Date.parse(String(valor).includes('T') ? String(valor) : `${valor}T00:00:00`)
  return Number.isFinite(timestamp) ? timestamp : 0
}

const mesmoPagamentoLegadoDetalhado = (a = {}, b = {}) => {
  const loteA = normalizarLoteContexto(a?.numero_lote || a?.numeroLote)
  const loteB = normalizarLoteContexto(b?.numero_lote || b?.numeroLote)
  const dataA = String(a?.data_pagamento || a?.dataPagamento || '').trim()
  const dataB = String(b?.data_pagamento || b?.dataPagamento || '').trim()

  if (!loteA || loteA !== loteB || !dataA || dataA !== dataB) return false

  const brutoA = obterValorFinanceiroDemonstrativo(a)
  const brutoB = obterValorFinanceiroDemonstrativo(b)
  if (brutoA <= 0 || brutoA !== brutoB) return false

  const tributosA = arredondarCentavos(a?.valor_tributos ?? a?.valorTributos)
  const tributosB = arredondarCentavos(b?.valor_tributos ?? b?.valorTributos)
  if (tributosA !== tributosB) return false

  // Esta compatibilidade existe apenas para migrar registros antigos, que não
  // traziam valor_liberado/protocolo/guias, para o demonstrativo detalhado novo.
  // Dois demonstrativos modernos continuam separados mesmo com valores iguais.
  const liberadoA = possuiValorLiberadoExplicito(a)
  const liberadoB = possuiValorLiberadoExplicito(b)
  if (liberadoA === liberadoB) return false

  const qtdOriginalA = numero(a?.qtd_contas_original ?? a?.qtdContasOriginal)
  const qtdOriginalB = numero(b?.qtd_contas_original ?? b?.qtdContasOriginal)
  const protocoloA = String(a?.numero_protocolo || a?.numeroProtocolo || '').trim()
  const protocoloB = String(b?.numero_protocolo || b?.numeroProtocolo || '').trim()

  const mesmaQuantidadeOriginal = qtdOriginalA > 0 && qtdOriginalB > 0 && qtdOriginalA === qtdOriginalB
  const mesmoProtocolo = Boolean(protocoloA && protocoloB && protocoloA === protocoloB)

  // Um terceiro sinal estrutural evita fundir por engano dois pagamentos reais
  // de mesmo lote/data/valor.
  return mesmaQuantidadeOriginal || mesmoProtocolo
}

const escolherDemonstrativoMaisDetalhado = (a = {}, b = {}) => {
  const pontosA = pontuarDetalhamentoDemonstrativo(a)
  const pontosB = pontuarDetalhamentoDemonstrativo(b)
  if (pontosA !== pontosB) return pontosB > pontosA ? b : a
  return timestampDetalhamento(b) >= timestampDetalhamento(a) ? b : a
}

const deduplicarCompatibilidadeLegada = (lista = []) => {
  const unicos = []

  for (const demo of Array.isArray(lista) ? lista : []) {
    const indice = unicos.findIndex((existente) => mesmoPagamentoLegadoDetalhado(existente, demo))
    if (indice < 0) {
      unicos.push(demo)
      continue
    }

    unicos[indice] = escolherDemonstrativoMaisDetalhado(unicos[indice], demo)
  }

  return unicos
}

export const extrairPagamentosPorDemonstrativo = (metadata) => {
  if (!metadata || typeof metadata !== 'object') return []
  if (!Array.isArray(metadata.demonstrativos_pagamento)) return []

  const pagamentos = []
  const preparados = prepararDemonstrativosParaDeduplicacao(metadata)
  const demonstrativos = deduplicarCompatibilidadeLegada(deduplicarDemonstrativos(preparados))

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
    const valorBruto = obterValorFinanceiroDemonstrativo(demo)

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
