import { deduplicarDemonstrativos, demonstrativoIgnoradoFinanceiramente, extrairNumeroDemonstrativo } from './demonstrativoFinanceiro.js'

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
    return { ...demo, numero_lote: loteContexto, __lote_contexto_inferido: true }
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

  // Esta compatibilidade existe apenas para migrar registros antigos, que não
  // traziam valor_liberado/protocolo/guias, para o demonstrativo detalhado novo.
  // Dois demonstrativos modernos continuam separados mesmo com valores iguais.
  const liberadoA = possuiValorLiberadoExplicito(a)
  const liberadoB = possuiValorLiberadoExplicito(b)
  if (liberadoA === liberadoB) return false

  const tributosA = arredondarCentavos(a?.valor_tributos ?? a?.valorTributos)
  const tributosB = arredondarCentavos(b?.valor_tributos ?? b?.valorTributos)
  const tributoLegadoAusente = (!liberadoA && tributosA === 0) || (!liberadoB && tributosB === 0)

  // Nos históricos antigos, valor_tributos=0 frequentemente significava que o
  // rateio ainda não era persistido, e não que a operadora reteve zero. Quando
  // a outra versão é moderna e a identidade financeira fecha, tratamos esse
  // zero como campo legado ausente.
  if (!tributoLegadoAusente && tributosA !== tributosB) return false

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


const possuiTipoPagamentoExplicito = (demo = {}) => Boolean(
  String(demo?.tipo_pagamento_tiss || demo?.tipoPagamentoTiss || '').trim()
  || (Array.isArray(demo?.tipos_pagamento_tiss) && demo.tipos_pagamento_tiss.some((tipo) => String(tipo || '').trim()))
)

const possuiGuiasMovimento = (demo = {}) => (
  (Array.isArray(demo?.guias_movimento) && demo.guias_movimento.some(Boolean))
  || (Array.isArray(demo?.guiasMovimento) && demo.guiasMovimento.some(Boolean))
)

const mesmoPagamentoReimportado = (a = {}, b = {}) => {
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

  const totalGuiasA = numero(a?.total_guias ?? a?.totalGuias)
  const totalGuiasB = numero(b?.total_guias ?? b?.totalGuias)
  if (totalGuiasA <= 0 || totalGuiasB <= 0 || totalGuiasA !== totalGuiasB) return false

  const qtdOriginalA = numero(a?.qtd_contas_original ?? a?.qtdContasOriginal)
  const qtdOriginalB = numero(b?.qtd_contas_original ?? b?.qtdContasOriginal)
  if (qtdOriginalA > 0 && qtdOriginalB > 0 && qtdOriginalA !== qtdOriginalB) return false

  const modernoA = possuiTipoPagamentoExplicito(a) && possuiGuiasMovimento(a)
  const modernoB = possuiTipoPagamentoExplicito(b) && possuiGuiasMovimento(b)
  const legadoA = !possuiTipoPagamentoExplicito(a) && !possuiGuiasMovimento(a)
  const legadoB = !possuiTipoPagamentoExplicito(b) && !possuiGuiasMovimento(b)

  // Só elimina a versão antiga quando existe uma reimportação estruturalmente
  // mais rica do MESMO movimento: tipo TISS + guia(s), mesma data/valor/tributo,
  // e a versão rica não é anterior à versão legada.
  if (legadoA && modernoB) {
    const antigo = timestampDetalhamento(a)
    const novo = timestampDetalhamento(b)
    return antigo === 0 || novo === 0 || novo >= antigo
  }
  if (legadoB && modernoA) {
    const antigo = timestampDetalhamento(b)
    const novo = timestampDetalhamento(a)
    return antigo === 0 || novo === 0 || novo >= antigo
  }
  return false
}

const deduplicarReimportacoesSubstituidas = (lista = []) => {
  const unicos = []

  for (const demo of Array.isArray(lista) ? lista : []) {
    const indice = unicos.findIndex((existente) => mesmoPagamentoReimportado(existente, demo))
    if (indice < 0) {
      unicos.push(demo)
      continue
    }
    unicos[indice] = escolherDemonstrativoMaisDetalhado(unicos[indice], demo)
  }

  return unicos
}

const legadoAgregadoInferido = (demo = {}) => {
  const protocolo = String(demo?.numero_protocolo || demo?.numeroProtocolo || '').trim()
  const tipo = String(demo?.tipo_pagamento_tiss || demo?.tipoPagamentoTiss || '').trim()
  const temLiberado = possuiValorLiberadoExplicito(demo)
  return Boolean(demo?.__lote_contexto_inferido) && !protocolo && !tipo && !temLiberado
}

const ehDemonstrativoDetalhadoAtual = (demo = {}) => {
  const numeroDemonstrativo = String(demo?.numero_demonstrativo || demo?.numeroDemonstrativo || '').trim()
  const lote = normalizarLoteContexto(demo?.numero_lote || demo?.numeroLote)
  const guias = Array.isArray(demo?.guias_movimento) ? demo.guias_movimento.filter(Boolean) : []
  return Boolean(numeroDemonstrativo && lote && possuiValorLiberadoExplicito(demo) && guias.length > 0)
}

const timestampFinanceiro = (demo = {}) => {
  const valor = demo?.data_emissao || demo?.dataEmissao || demo?.data_processamento || demo?.updated_at || ''
  if (!valor) return 0
  const timestamp = Date.parse(String(valor).includes('T') ? String(valor) : `${valor}T00:00:00`)
  return Number.isFinite(timestamp) ? timestamp : 0
}

const emCentavos = (valor) => Math.round(arredondarCentavos(valor) * 100)

const agregadoRepresentadoPorDetalhes = (legado = {}, detalhados = []) => {
  const alvoBruto = emCentavos(obterValorFinanceiroDemonstrativo(legado))
  const alvoTributos = emCentavos(legado?.valor_tributos ?? legado?.valorTributos)
  const validarTributos = alvoTributos > 0
  const alvoGuias = numero(legado?.total_guias ?? legado?.totalGuias)
  const qtdOriginalLegado = numero(legado?.qtd_contas_original ?? legado?.qtdContasOriginal)
  const timestampLegado = timestampFinanceiro(legado)

  if (alvoBruto <= 0 || alvoGuias <= 0) return false

  const candidatos = detalhados.filter((demo) => {
    const bruto = emCentavos(obterValorFinanceiroDemonstrativo(demo))
    const tributos = emCentavos(demo?.valor_tributos ?? demo?.valorTributos)
    const guias = numero(demo?.total_guias ?? demo?.totalGuias)
    const qtdOriginal = numero(demo?.qtd_contas_original ?? demo?.qtdContasOriginal)
    const timestamp = timestampFinanceiro(demo)

    if (bruto <= 0 || bruto > alvoBruto || (validarTributos && tributos > alvoTributos) || guias <= 0 || guias > alvoGuias) return false
    if (qtdOriginalLegado > 0 && qtdOriginal > 0 && qtdOriginal !== qtdOriginalLegado) return false
    if (timestampLegado > 0 && timestamp > 0 && timestamp < timestampLegado) return false
    return true
  })

  if (candidatos.length < 2) return false

  let estados = new Map([['0|0|0', 0]])

  for (const demo of candidatos) {
    const bruto = emCentavos(obterValorFinanceiroDemonstrativo(demo))
    const tributos = emCentavos(demo?.valor_tributos ?? demo?.valorTributos)
    const tributosEstado = validarTributos ? tributos : 0
    const guias = numero(demo?.total_guias ?? demo?.totalGuias)
    const proximos = new Map(estados)

    for (const [chave, quantidade] of estados.entries()) {
      const [somaBruto, somaTributos, somaGuias] = chave.split('|').map(Number)
      const novoBruto = somaBruto + bruto
      const novoTributos = somaTributos + tributosEstado
      const novasGuias = somaGuias + guias
      if (novoBruto > alvoBruto || (validarTributos && novoTributos > alvoTributos) || novasGuias > alvoGuias) continue

      const novaQuantidade = quantidade + 1
      if (novoBruto === alvoBruto && (!validarTributos || novoTributos === alvoTributos) && novasGuias === alvoGuias && novaQuantidade >= 2) return true

      const novaChave = `${novoBruto}|${novoTributos}|${novasGuias}`
      const quantidadeAnterior = proximos.get(novaChave) || 0
      if (novaQuantidade > quantidadeAnterior) proximos.set(novaChave, novaQuantidade)
    }

    estados = proximos
  }

  return false
}

const removerAgregadosLegadosDistribuidos = (lista = []) => {
  const demonstrativos = Array.isArray(lista) ? lista : []
  const detalhados = demonstrativos.filter(ehDemonstrativoDetalhadoAtual)
  if (detalhados.length < 2) return demonstrativos

  const lotesDetalhados = [...new Set(detalhados.map((demo) => normalizarLoteContexto(demo?.numero_lote || demo?.numeroLote)).filter(Boolean))]
  if (lotesDetalhados.length !== 1) return demonstrativos

  return demonstrativos.filter((demo) => {
    if (!legadoAgregadoInferido(demo)) return true
    return !agregadoRepresentadoPorDetalhes(demo, detalhados)
  })
}

export const consolidarDemonstrativosPagamento = (metadata) => {
  if (!metadata || typeof metadata !== 'object') return []
  if (!Array.isArray(metadata.demonstrativos_pagamento)) return []

  const preparados = prepararDemonstrativosParaDeduplicacao(metadata)
    .filter((demo) => !demonstrativoIgnoradoFinanceiramente(demo))
  const demonstrativosBase = deduplicarReimportacoesSubstituidas(
    deduplicarCompatibilidadeLegada(deduplicarDemonstrativos(preparados))
  )
  const demonstrativos = removerAgregadosLegadosDistribuidos(demonstrativosBase)

  return demonstrativos.map((demo) => {
    const limpo = { ...demo }
    delete limpo.__lote_contexto_inferido
    return limpo
  })
}

export const extrairPagamentosPorDemonstrativo = (metadata) => {
  if (!metadata || typeof metadata !== 'object') return []
  if (!Array.isArray(metadata.demonstrativos_pagamento)) return []

  const pagamentos = []
  const demonstrativos = consolidarDemonstrativosPagamento(metadata)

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

    const tiposPagamento = Array.isArray(demo?.tipos_pagamento_tiss)
      ? demo.tipos_pagamento_tiss.map((tipo) => String(tipo).trim()).filter(Boolean)
      : []
    const tipoPagamento = String(
      demo?.tipo_pagamento_tiss ||
      demo?.tipoPagamentoTiss ||
      tiposPagamento[0] ||
      ''
    ).trim()
    const categoriaPagamento = tipoPagamento === '2'
      ? 'recurso'
      : tipoPagamento
        ? 'producao'
        : 'indefinido'

    pagamentos.push({
      data: dataPagamento,
      datas: [dataPagamento],
      valorBruto,
      valorLiquido,
      valorTributos,
      valorLiberadoDeclarado,
      debitosCreditos: Array.isArray(demo?.debitos_creditos)
        ? demo.debitos_creditos
        : Array.isArray(demo?.debitosCreditos) ? demo.debitosCreditos : [],
      registroANS: String(demo?.registro_ans || demo?.registroANS || metadata?.registro_ans || metadata?.registroANS || '').trim(),
      arquivo: demo?.arquivo || '',
      numeroDemonstrativo: extrairNumeroDemonstrativo(demo),
      numeroProtocolo: String(demo?.numero_protocolo || demo?.numeroProtocolo || '').trim(),
      guiasMovimento: Array.isArray(demo?.guias_movimento)
        ? demo.guias_movimento.filter(Boolean)
        : Array.isArray(demo?.guiasMovimento) ? demo.guiasMovimento.filter(Boolean) : [],
      qtd_contas_original: numero(demo?.qtd_contas_original),
      status_calculado: demo?.status_calculado || '',
      valorInformado,
      valorGlosa,
      totalGuias: numero(demo?.total_guias),
      dataOriginal: dataPagamento,
      origemData: 'demonstrativo_pagamento',
      tipoPagamento,
      tiposPagamento,
      categoriaPagamento
    })
  })

  return pagamentos.sort((a, b) => a.data.localeCompare(b.data))
}


const localizarSubsetExato = (itens = [], alvoCentavos = 0) => {
  if (alvoCentavos <= 0 || itens.length === 0) return new Set()

  // Mais recentes primeiro: em migrações antigas, complementos de recurso
  // costumam aparecer depois do pagamento de produção.
  const ordenados = [...itens].sort((a, b) => String(b.item?.data || '').localeCompare(String(a.item?.data || '')))
  const estados = new Map([[0, []]])

  for (const candidato of ordenados) {
    const valor = Math.max(0, emCentavos(candidato.item?.valorBruto))
    if (valor <= 0 || valor > alvoCentavos) continue

    const atuais = [...estados.entries()]
    for (const [soma, indices] of atuais) {
      const novaSoma = soma + valor
      if (novaSoma > alvoCentavos || estados.has(novaSoma)) continue
      const novos = [...indices, candidato.index]
      if (novaSoma === alvoCentavos) return new Set(novos)
      estados.set(novaSoma, novos)
    }
  }

  return new Set()
}

export const reconciliarCategoriasPagamento = (pagamentos = [], valorRecursoDeferido = 0) => {
  const lista = (Array.isArray(pagamentos) ? pagamentos : []).map((item) => ({ ...item }))
  const recursosExplicitos = lista.filter((item) => item?.categoriaPagamento === 'recurso')
  const recursoDeferidoCentavos = Math.max(0, emCentavos(valorRecursoDeferido))
  const recursoExplicitoCentavos = recursosExplicitos
    .reduce((soma, item) => soma + Math.max(0, emCentavos(item?.valorBruto)), 0)

  const faltante = Math.max(0, recursoDeferidoCentavos - recursoExplicitoCentavos)
  const ultimaDataRecursoExplicito = recursosExplicitos
    .map((item) => String(item?.data || '').trim())
    .filter(Boolean)
    .sort()
    .at(-1) || ''

  const indefinidos = lista
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => {
      if (item?.categoriaPagamento && item.categoriaPagamento !== 'indefinido') return false
      if (recursosExplicitos.length === 0) return false
      const data = String(item?.data || '').trim()
      return !ultimaDataRecursoExplicito || !data || data >= ultimaDataRecursoExplicito
    })

  const indicesRecurso = localizarSubsetExato(indefinidos, faltante)

  return lista.map((item, index) => {
    if (item.categoriaPagamento === 'recurso' || item.categoriaPagamento === 'producao') return item
    return {
      ...item,
      categoriaPagamento: indicesRecurso.has(index) ? 'recurso' : 'producao',
      categoriaPagamentoInferida: true,
      motivoCategoriaPagamento: indicesRecurso.has(index)
        ? 'reconciliado_com_recurso_deferido'
        : 'fallback_producao_sem_tipo_tiss'
    }
  })
}
