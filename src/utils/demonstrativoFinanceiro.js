const TRIBUTOS_TISS = new Set(['01', '02', '03', '04', '05', '06'])

export const parseMoneyTiss = (valor) => {
  if (valor === null || valor === undefined || valor === '') return 0
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : 0

  const texto = String(valor).trim()
  if (!texto) return 0

  // TISS normalmente usa ponto decimal. Também tolera valor brasileiro.
  const normalizado = texto.includes(',')
    ? texto.replace(/\./g, '').replace(',', '.')
    : texto

  const numero = Number.parseFloat(normalizado)
  return Number.isFinite(numero) ? numero : 0
}

export const arredondarTiss = (valor) => Math.round((Number(valor || 0) + Number.EPSILON) * 100) / 100

export const extrairNumeroDemonstrativo = ({ numero_demonstrativo, numeroDemonstrativo, arquivo } = {}) => {
  const explicito = String(numero_demonstrativo || numeroDemonstrativo || '').trim()
  if (explicito) return explicito

  const nome = String(arquivo || '').split('/').pop() || ''
  const semExtensao = nome.replace(/\.xml$/i, '')

  // Ex.: 005711_519030904.xml -> 519030904
  const partes = semExtensao.split(/[_-]/).filter(Boolean)
  if (partes.length > 1) {
    const candidato = [...partes].reverse().find((parte) => /^\d{4,}$/.test(parte))
    if (candidato) return candidato
  }

  const numeros = semExtensao.match(/\d{4,}/g)
  return numeros?.at(-1) || ''
}

export const calcularTributosOperadora = (debitosCreditos = []) => arredondarTiss(
  debitosCreditos.reduce((total, item) => {
    const indicador = String(item?.indicador || '').trim().toUpperCase()
    const tipo = String(item?.tipo_debito_credito || item?.tipoDebitoCredito || '').trim()
    const ehDebito = ['D', '1', 'DEBITO', 'DÉBITO'].includes(indicador)
    return ehDebito && TRIBUTOS_TISS.has(tipo)
      ? total + Math.max(0, parseMoneyTiss(item?.valor))
      : total
  }, 0)
)

export const calcularTotaisDebitosCreditos = (itens = []) => itens.reduce((totais, item) => {
  const indicador = String(item?.indicador || '').trim().toUpperCase()
  const valor = Math.max(0, parseMoneyTiss(item?.valor))

  if (['D', '1', 'DEBITO', 'DÉBITO'].includes(indicador)) totais.debitos += valor
  if (['C', '2', 'CREDITO', 'CRÉDITO'].includes(indicador)) totais.creditos += valor

  totais.debitos = arredondarTiss(totais.debitos)
  totais.creditos = arredondarTiss(totais.creditos)
  return totais
}, { debitos: 0, creditos: 0 })

export const calcularStatusDemonstrativo = ({ valorInformado = 0, valorLiberado = 0, valorGlosa = 0 } = {}) => {
  const informado = Math.max(0, parseMoneyTiss(valorInformado))
  const liberado = Math.max(0, parseMoneyTiss(valorLiberado))
  const glosa = Math.max(0, parseMoneyTiss(valorGlosa))

  if (glosa > 0 && liberado <= 0) return 'conciliada_com_glosa'
  if (glosa > 0) return 'conciliada_com_glosa'
  if (informado > 0 && liberado >= informado) return 'conciliada'
  if (liberado > 0 && liberado < informado) return 'parcial'
  return 'pendente'
}

const normalizarLoteMovimento = (valor) => {
  const texto = String(valor ?? '').trim()
  if (!texto) return ''
  const sufixo = texto.match(/(\d+)\s*$/)?.[1]
  return String(sufixo || texto).replace(/^0+(?=\d)/, '')
}

const obterTipoPagamentoMovimento = (item = {}) => {
  const direto = String(item?.tipo_pagamento_tiss || item?.tipoPagamentoTiss || '').trim()
  if (direto) return direto
  const tipos = Array.isArray(item?.tipos_pagamento_tiss)
    ? item.tipos_pagamento_tiss.map((tipo) => String(tipo).trim()).filter(Boolean).sort()
    : []
  return tipos.join(',')
}

const obterGuiasMovimento = (item = {}) => {
  const fontes = [
    item?.guias_movimento,
    item?.guiasMovimento,
    item?.numeros_guias,
    item?.numerosGuias
  ]
  const valores = fontes.find(Array.isArray) || []
  return [...new Set(valores.map((valor) => String(valor || '').trim()).filter(Boolean))].sort()
}

const obterCampoComparavel = (item = {}, chaves = [], normalizar = (valor) => valor) => {
  for (const chave of chaves) {
    if (!Object.prototype.hasOwnProperty.call(item || {}, chave)) continue
    const bruto = item?.[chave]
    if (bruto === null || bruto === undefined || bruto === '') continue
    return { presente: true, valor: normalizar(bruto) }
  }
  return { presente: false, valor: null }
}

const mesmaReemissaoFinanceira = (a = {}, b = {}) => {
  const loteA = normalizarLoteMovimento(a?.numero_lote || a?.numeroLote)
  const loteB = normalizarLoteMovimento(b?.numero_lote || b?.numeroLote)
  const dataA = String(a?.data_pagamento || a?.dataPagamento || '').trim()
  const dataB = String(b?.data_pagamento || b?.dataPagamento || '').trim()

  if (!loteA || !loteB || loteA !== loteB || !dataA || !dataB || dataA !== dataB) return false

  const tipoA = obterTipoPagamentoMovimento(a)
  const tipoB = obterTipoPagamentoMovimento(b)
  if (tipoA && tipoB && tipoA !== tipoB) return false

  const guiasA = obterGuiasMovimento(a)
  const guiasB = obterGuiasMovimento(b)
  if (guiasA.length && guiasB.length && guiasA.join('|') !== guiasB.join('|')) return false

  const campos = [
    [['valor_informado', 'valorInformado', 'valorApresentado'], (valor) => arredondarTiss(parseMoneyTiss(valor))],
    [['valor_liberado', 'valorLiberado', 'valor_pago'], (valor) => arredondarTiss(parseMoneyTiss(valor))],
    [['valor_glosa', 'valorGlosa'], (valor) => arredondarTiss(parseMoneyTiss(valor))],
    [['valor_tributos', 'valorTributos', 'tributosOperadora'], (valor) => arredondarTiss(parseMoneyTiss(valor))],
    [['total_guias', 'totalGuias', 'qtd_contas_original', 'qtdContas'], (valor) => Number(valor) || 0]
  ]

  let camposCoincidentes = 0
  for (const [chaves, normalizar] of campos) {
    const campoA = obterCampoComparavel(a, chaves, normalizar)
    const campoB = obterCampoComparavel(b, chaves, normalizar)
    if (!campoA.presente || !campoB.presente) continue
    if (campoA.valor !== campoB.valor) return false
    camposCoincidentes += 1
  }

  // Lote + data + um único valor ainda pode ocorrer em dois pagamentos legítimos.
  // Exigimos pelo menos dois sinais financeiros/operacionais coincidentes.
  return camposCoincidentes >= 2
}

const chaveEstruturalLegada = (item = {}) => {
  const lote = normalizarLoteMovimento(item?.numero_lote || item?.numeroLote)
  const data = String(item?.data_pagamento || item?.dataPagamento || '').trim()
  const protocolo = String(item?.numero_protocolo || item?.numeroProtocolo || '').trim().replace(/^0+(?=\d)/, '')

  if (lote && data && protocolo) return `LEG|${lote}|${data}|${protocolo}`
  return ''
}

export const chaveMovimentoBaseDemonstrativo = (item = {}) => {
  const lote = normalizarLoteMovimento(item?.numero_lote || item?.numeroLote)
  const data = String(item?.data_pagamento || item?.dataPagamento || '').trim()
  const tipo = obterTipoPagamentoMovimento(item)

  if (lote && data && tipo) return `MOV|${lote}|${data}|${tipo}`
  return ''
}

export const chaveDemonstrativo = (item = {}) => {
  const baseMovimento = chaveMovimentoBaseDemonstrativo(item)
  if (baseMovimento) {
    const guias = obterGuiasMovimento(item)
    return guias.length ? `${baseMovimento}|G:${guias.join(',')}` : baseMovimento
  }

  const chaveLegada = chaveEstruturalLegada(item)
  if (chaveLegada) {
    const guias = obterGuiasMovimento(item)
    return guias.length ? `${chaveLegada}|G:${guias.join(',')}` : chaveLegada
  }

  return [
    'DOC',
    extrairNumeroDemonstrativo(item),
    String(item?.numero_protocolo || item?.numeroProtocolo || '').trim(),
    normalizarLoteMovimento(item?.numero_lote || item?.numeroLote),
    String(item?.data_pagamento || item?.dataPagamento || '').trim(),
  ].join('|')
}

export const mesmoMovimentoDemonstrativo = (a = {}, b = {}) => {
  const baseA = chaveMovimentoBaseDemonstrativo(a)
  const baseB = chaveMovimentoBaseDemonstrativo(b)

  if (baseA && baseB) {
    if (baseA !== baseB) return false
    const guiasA = obterGuiasMovimento(a)
    const guiasB = obterGuiasMovimento(b)
    if (guiasA.length && guiasB.length) return guiasA.join('|') === guiasB.join('|')

    // Lote, data e tipo não identificam sozinhos um pagamento: uma operadora
    // pode dividir o mesmo protocolo em vários demonstrativos (SulAmérica).
    const documentoA = extrairNumeroDemonstrativo(a)
    const documentoB = extrairNumeroDemonstrativo(b)
    if (documentoA && documentoB && documentoA === documentoB) return true
    const mensagemA = String(a?.tiss_mensagem_id || '').trim()
    const mensagemB = String(b?.tiss_mensagem_id || '').trim()
    // Dois XMLs individualmente registrados não são reemissões comprovadas
    // sem identificação da mesma guia. Até valores iguais podem ser parcelas.
    if (mensagemA && mensagemB) return mensagemA === mensagemB

    // Compatibilidade apenas com evidência financeira, não só estrutural.
    return mesmaReemissaoFinanceira(a, b)
  }

  // Compatibilidade com históricos antigos: muitos registros têm lote, data e
  // protocolo, mas não tipo_pagamento_tiss/guias_movimento. Se a assinatura
  // estrutural coincide, tratamos o número do demonstrativo como versão documental.
  const estruturalA = chaveEstruturalLegada(a)
  const estruturalB = chaveEstruturalLegada(b)
  if (estruturalA && estruturalB && estruturalA === estruturalB) {
    const guiasA = obterGuiasMovimento(a)
    const guiasB = obterGuiasMovimento(b)
    if (guiasA.length && guiasB.length) return guiasA.join('|') === guiasB.join('|')
    if (a?.tiss_mensagem_id && b?.tiss_mensagem_id) {
      return a.tiss_mensagem_id === b.tiss_mensagem_id
        || (extrairNumeroDemonstrativo(a) !== '' && extrairNumeroDemonstrativo(a) === extrairNumeroDemonstrativo(b))
    }
    // Sem tipo em um dos registros, preserva a migração histórica conhecida.
    return true
  }

  // Alguns portais criam um novo número de demonstrativo e até um novo protocolo
  // documental ao reemitir o mesmo pagamento. Nesses casos, lote + data e uma
  // assinatura financeira forte identificam a reemissão sem somar o dinheiro de novo.
  if (mesmaReemissaoFinanceira(a, b)) return true

  return chaveDemonstrativo(a) === chaveDemonstrativo(b)
}

const limparCamposControle = (item = {}) => {
  const {
    historico_versoes: _historicoVersoes,
    qtd_importacoes: _qtdImportacoes,
    primeira_importacao_em: _primeiraImportacao,
    ultima_importacao_em: _ultimaImportacao,
    ...snapshot
  } = item || {}
  return snapshot
}

const chaveVersao = (item = {}) => JSON.stringify({
  numero_demonstrativo: extrairNumeroDemonstrativo(item),
  arquivo: String(item?.arquivo || ''),
  data_emissao: String(item?.data_emissao || item?.dataEmissao || ''),
  data_pagamento: String(item?.data_pagamento || item?.dataPagamento || ''),
  numero_protocolo: String(item?.numero_protocolo || item?.numeroProtocolo || ''),
  valor_informado: arredondarTiss(parseMoneyTiss(item?.valor_informado ?? item?.valorApresentado)),
  valor_liberado: arredondarTiss(parseMoneyTiss(item?.valor_liberado ?? item?.valorLiberado ?? item?.valor_pago)),
  valor_glosa: arredondarTiss(parseMoneyTiss(item?.valor_glosa ?? item?.valorGlosa)),
  valor_tributos: arredondarTiss(parseMoneyTiss(item?.valor_tributos ?? item?.tributosOperadora))
})

const adicionarVersaoUnica = (historico = [], item = {}) => {
  const snapshot = limparCamposControle(item)
  const chave = chaveVersao(snapshot)
  const resultado = Array.isArray(historico) ? [...historico] : []
  if (!resultado.some((versao) => chaveVersao(versao) === chave)) resultado.push(snapshot)
  return resultado
}

const timestampFonte = (item = {}) => {
  const valor = item?.data_emissao || item?.dataEmissao || ''
  if (!valor) return null
  const timestamp = Date.parse(String(valor).includes('T') ? String(valor) : `${valor}T00:00:00`)
  return Number.isFinite(timestamp) ? timestamp : null
}

const deveSubstituirAtual = (atual = {}, novo = {}) => {
  const atualTs = timestampFonte(atual)
  const novoTs = timestampFonte(novo)
  if (atualTs !== null && novoTs !== null) return novoTs >= atualTs
  if (novoTs !== null) return true
  if (atualTs !== null) return false
  return true
}

const dataPagamentoMovimento = (item = {}) => String(item?.data_pagamento || item?.dataPagamento || '').trim()

const legadoSemIdentidadeFinanceira = (item = {}) => {
  const lote = normalizarLoteMovimento(item?.numero_lote || item?.numeroLote)
  const protocolo = String(item?.numero_protocolo || item?.numeroProtocolo || '').trim()
  const tipo = obterTipoPagamentoMovimento(item)
  const temValorLiberadoExplicito = [
    'valor_liberado', 'valorLiberado', 'valor_pago', 'valorPago'
  ].some((chave) => Object.prototype.hasOwnProperty.call(item || {}, chave) && item?.[chave] !== null && item?.[chave] !== undefined && item?.[chave] !== '')

  return !lote && !protocolo && !tipo && !temValorLiberadoExplicito
}

const localizarReemissaoLegadaUnica = (lista = [], novo = {}) => {
  const data = dataPagamentoMovimento(novo)
  const loteNovo = normalizarLoteMovimento(novo?.numero_lote || novo?.numeroLote)
  const tipoNovo = obterTipoPagamentoMovimento(novo)
  if (!data || !loteNovo || !tipoNovo) return -1

  const candidatos = []
  for (let indice = 0; indice < lista.length; indice += 1) {
    const item = lista[indice]
    if (!legadoSemIdentidadeFinanceira(item)) continue
    if (dataPagamentoMovimento(item) !== data) continue
    candidatos.push(indice)
  }

  // Só migra automaticamente o legado quando existe exatamente um candidato
  // sem identidade na mesma data. Com dois ou mais, não adivinha o movimento.
  return candidatos.length === 1 ? candidatos[0] : -1
}

export const upsertDemonstrativo = (lista = [], demonstrativo = {}) => {
  const resultado = Array.isArray(lista) ? [...lista] : []
  const normalizado = {
    ...demonstrativo,
    numero_demonstrativo: extrairNumeroDemonstrativo(demonstrativo),
  }
  let indice = resultado.findIndex((item) => mesmoMovimentoDemonstrativo(item, normalizado))
  if (indice < 0) indice = localizarReemissaoLegadaUnica(resultado, normalizado)
  const processadoEm = normalizado.data_processamento || normalizado.updated_at || null

  if (indice < 0) {
    resultado.push({
      ...normalizado,
      historico_versoes: [],
      qtd_importacoes: 1,
      primeira_importacao_em: processadoEm,
      ultima_importacao_em: processadoEm
    })
    return resultado
  }

  const atual = resultado[indice] || {}
  let historicoVersoes = Array.isArray(atual.historico_versoes) ? [...atual.historico_versoes] : []
  const mesmaVersao = chaveVersao(atual) === chaveVersao(normalizado)

  if (!mesmaVersao) {
    historicoVersoes = adicionarVersaoUnica(historicoVersoes, atual)
    if (!deveSubstituirAtual(atual, normalizado)) {
      historicoVersoes = adicionarVersaoUnica(historicoVersoes, normalizado)
    }
  }

  const corrente = deveSubstituirAtual(atual, normalizado)
    ? { ...atual, ...normalizado }
    : { ...atual }

  resultado[indice] = {
    ...corrente,
    historico_versoes: historicoVersoes,
    qtd_importacoes: Math.max(1, Number(atual.qtd_importacoes || 1)) + 1,
    primeira_importacao_em: atual.primeira_importacao_em || atual.data_processamento || processadoEm,
    ultima_importacao_em: processadoEm || atual.ultima_importacao_em || atual.data_processamento || null
  }

  return resultado
}

export const demonstrativoIgnoradoFinanceiramente = (item = {}) => {
  const normalizacao = item?.normalizacao_financeira || item?.normalizacaoFinanceira || {}
  return normalizacao?.ignorar_no_consolidado === true
    || normalizacao?.ignorarNoConsolidado === true
    || String(normalizacao?.tipo || '').trim() === 'agregado_legado_substituido'
}

export const deduplicarDemonstrativos = (lista = []) => {
  const unicos = []
  for (const item of Array.isArray(lista) ? lista : []) {
    const indice = unicos.findIndex((existente) => mesmoMovimentoDemonstrativo(existente, item))
    if (indice >= 0) {
      if (deveSubstituirAtual(unicos[indice], item)) unicos[indice] = item
    } else {
      unicos.push(item)
    }
  }
  return unicos
}

export const somarDemonstrativosUnicos = (lista = []) => {
  const totais = deduplicarDemonstrativos(lista)
    .filter((item) => !demonstrativoIgnoradoFinanceiramente(item))
    .reduce((total, item) => {
    total.valorApresentado += parseMoneyTiss(item.valor_informado ?? item.valorApresentado)
    total.valorGlosa += parseMoneyTiss(item.valor_glosa ?? item.valorGlosa)
    total.tributosOperadora += parseMoneyTiss(item.valor_tributos ?? item.tributosOperadora)
    total.valorLiberado += parseMoneyTiss(item.valor_liberado ?? item.valorLiberado)
      return total
    }, { valorApresentado: 0, valorGlosa: 0, tributosOperadora: 0, valorLiberado: 0 })

  return {
    valorApresentado: arredondarTiss(totais.valorApresentado),
    valorGlosa: arredondarTiss(totais.valorGlosa),
    tributosOperadora: arredondarTiss(totais.tributosOperadora),
    valorLiberado: arredondarTiss(totais.valorLiberado)
  }
}
