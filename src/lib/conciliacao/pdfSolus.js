const SOLUS_PARSER_VERSION = '2026-11-06.2'

const normalizeSpaces = (value = '') => String(value || '').replace(/\s+/g, ' ').trim()
const normalizeAscii = (value = '') => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')

export const parseBrMoney = (value) => {
  const text = String(value ?? '').replace(/R\$/gi, '').replace(/\s/g, '').trim()
  if (!text) return 0
  const normalized = text.includes(',')
    ? text.replace(/\./g, '').replace(',', '.')
    : text
  const number = Number(normalized)
  return Number.isFinite(number) ? number : 0
}

export const dateBrToIso = (value = '') => {
  const match = String(value).trim().match(/^(\d{2})\/(\d{2})\/(\d{2}|\d{4})$/)
  if (!match) return ''
  const year = match[3].length === 2 ? `20${match[3]}` : match[3]
  return `${year}-${match[2]}-${match[1]}`
}

export const normalizeCnpjSolus = (value = '') => String(value || '').replace(/\D/g, '')


export const dedupePdfTextItemsSolus = (items = []) => {
  const unique = []
  const byPosition = new Map()

  ;(items || []).forEach((item) => {
    const text = String(item?.str || '').trim()
    if (!text) return

    const x = Number(item?.transform?.[4] || 0)
    const y = Number(item?.transform?.[5] || 0)
    const key = `${text}|${Math.round(x * 2)}|${Math.round(y * 2)}`
    const existing = byPosition.get(key)

    if (existing) {
      if (item?.hasEOL) existing.hasEOL = true
      return
    }

    const normalized = { ...item, str: text }
    byPosition.set(key, normalized)
    unique.push(normalized)
  })

  return unique
}

const PLAN_PATTERNS = [
  /^(NOVO\s+U\s+M)\s+/i,
  /^(GSPF\s+PEC)\s+/i,
  /^(SMPF\s+PEC)\s+/i,
  /^(SMPJA\s+(?:TE|AD))\s+/i,
  /^(PLENOA\s+A)\s+/i,
  /^(PLENOB\s+A)\s+/i,
  /^(FLEXPJA)\s+/i,
  /^(FLEXPFA)\s+/i,
  /^(EVENTUAL)\s+/i,
  /^(GSA)\s+/i,
]

const splitPlanBeneficiary = (value = '') => {
  const source = normalizeSpaces(value)
  for (const pattern of PLAN_PATTERNS) {
    const match = source.match(pattern)
    if (match) return { plano: normalizeSpaces(match[1]), beneficiario: normalizeSpaces(source.slice(match[0].length)) }
  }
  const parts = source.split(' ')
  return {
    plano: parts.shift() || '',
    beneficiario: parts.join(' '),
  }
}

const moneyAfter = (text, pattern) => {
  const match = text.match(pattern)
  return match ? parseBrMoney(match[1]) : 0
}

const firstMatch = (text, pattern) => normalizeSpaces(text.match(pattern)?.[1] || '')

const parseDetailLine = (line, prestador) => {
  const normalized = normalizeSpaces(line)
  const matchComGuia = normalized.match(/^(.+?)\s+(\d{5,})\s+(\d{5,})\s+(\d{2}\/\d{2}\/\d{2,4})\s+(.+?)\s+-\s+(.+?)\s+(\d{5,})\s+(\d+(?:[.,]\d+)?)\s+([\d.]+,\d{2})$/)
  // Há atendimentos legítimos no Solus sem número de GUIA (ex.: Itu, CONTA 24331235).
  // Mantém a guia vazia, sem inventar identificador; preserva conta, glosa e valor.
  const semGuia = !matchComGuia && /^HONORARIOS\s*\/\s*LABORAT\b/i.test(normalized)
    ? normalized.match(/^(.+?)\s+(\d{5,})\s+(\d{2}\/\d{2}\/\d{2,4})\s+(.+?)\s+-\s+(.+?)\s+(\d{5,})\s+(\d+(?:[.,]\d+)?)\s+([\d.]+,\d{2})$/)
    : null
  if (!matchComGuia && !semGuia) return null
  const match = matchComGuia || [
    semGuia[0], semGuia[1], '', semGuia[2], semGuia[3],
    semGuia[4], semGuia[5], semGuia[6], semGuia[7], semGuia[8],
  ]

  const planBeneficiary = splitPlanBeneficiary(match[5])
  const history = normalizeSpaces(match[6])
  const quantity = parseBrMoney(match[8])
  const value = parseBrMoney(match[9])

  return {
    evento: normalizeSpaces(match[1]),
    guia: match[2],
    conta: match[3],
    dataAtendimento: dateBrToIso(match[4]),
    dataAtendimentoBr: match[4],
    plano: planBeneficiary.plano,
    beneficiario: planBeneficiary.beneficiario,
    planoBeneficiarioOriginal: normalizeSpaces(match[5]),
    historico: history,
    procedimento: match[7],
    quantidade: quantity,
    valor: value,
    prestador: prestador || '',
    honorario: /HONORARIO/i.test(normalizeAscii(`${match[1]} ${history}`)),
    glosa: /GLOSA/i.test(normalizeAscii(history)),
  }
}

const isProviderCandidate = (line) => {
  const text = normalizeSpaces(line)
  if (!text || text.length > 100 || /\d/.test(text) || text.includes(':')) return false
  const ascii = normalizeAscii(text).toUpperCase()
  if (ascii.includes('EVENTO GUIA CONTA') || ascii.includes('SOLUS COMPUTACAO') || ascii.includes('PRESTADOR - ASSINATURA')) return false
  if (ascii === 'BLOOMY LTDA ITU' || ascii === 'ITU, _____________________') return false
  return text === text.toUpperCase()
}

const groupGuides = (details) => {
  const groups = new Map()
  details.forEach((item) => {
    const key = `${item.guia}|${item.conta}`
    const current = groups.get(key) || {
      guia: item.guia,
      conta: item.conta,
      prestador: item.prestador,
      plano: item.plano,
      beneficiario: item.beneficiario,
      datasAtendimento: [],
      valor: 0,
      valorGlosaRelatorio: 0,
      valorHonorarios: 0,
      procedimentos: [],
    }
    if (item.dataAtendimento && !current.datasAtendimento.includes(item.dataAtendimento)) current.datasAtendimento.push(item.dataAtendimento)
    current.valor += item.valor
    if (item.glosa) current.valorGlosaRelatorio += item.valor
    if (item.honorario) current.valorHonorarios += item.valor
    current.procedimentos.push({
      evento: item.evento,
      codigoProcedimento: item.procedimento,
      descricao: item.historico,
      quantidade: item.quantidade,
      valorUnitario: item.quantidade ? item.valor / item.quantidade : item.valor,
      valorTotal: item.valor,
      dataExecucao: item.dataAtendimento,
      glosaRelatorio: item.glosa,
      honorario: item.honorario,
    })
    groups.set(key, current)
  })
  return [...groups.values()].map((item) => ({
    ...item,
    datasAtendimento: item.datasAtendimento.sort(),
    dataAtendimentoInicial: item.datasAtendimento.sort()[0] || null,
    dataAtendimentoFinal: item.datasAtendimento.sort().at(-1) || null,
  }))
}

const roundMoney = (value) => Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100
const moneyClose = (a, b, tolerance = 0.02) => Math.abs(roundMoney(a) - roundMoney(b)) <= tolerance

export const parseSolusReportText = (rawText = '') => {
  const text = String(rawText || '').replace(/\r/g, '')
  const lines = text.split('\n').map(normalizeSpaces).filter(Boolean)
  const asciiText = normalizeAscii(text)

  const cnpjPrestador = firstMatch(asciiText, /\bCNPJ:\s*([\d./-]{14,})/i)
  const vencimento = dateBrToIso(firstMatch(asciiText, /VENCIMENTO:\s*(\d{2}\/\d{2}\/\d{4})/i))
  const dataEmissao = dateBrToIso(firstMatch(asciiText, /DT\.\s*EMISSAO:\s*(\d{2}\/\d{2}\/\d{4})/i))
  const nota = firstMatch(text, /NOTA\s*S?\s*:\s*([^\n]+)/i).split(' ')[0]
  const loteText = firstMatch(text, /LOTE\s*S?\s*:\s*([0-9|\s]+)/i)
  const lotes = [...new Set(loteText.split('|').map((item) => item.trim()).filter(Boolean))]

  const operadoraNome = firstMatch(text, /RECEBI\s+EMOS\s+EM\s+[^\n]*?DO\s+A\s+([\s\S]+?),\s*EMPRESA\s+REGISTRADA/i)
  const operadoraCnpj = firstMatch(text, /EMPRESA\s+REGISTRADA\s+CONFORME\s+CNPJ\s*([\d./-]{14,})/i)
  const recebimentoRaw = firstMatch(text, /RECEBI\s+EMOS\s+EM\s+([^\s]+)\s+DO\s+A/i)
  const recebimentoPreenchido = /^\d{2}\/\d{2}\/\d{4}$/.test(recebimentoRaw)

  const quantidadeAtendimentos = Number(firstMatch(asciiText, /QUANTIDADE DE ATENDIMENTOS:\s*(\d+)/i) || 0)
  const total = moneyAfter(asciiText, /\bTOTAL:\s*([\d.]+,\d{2})/i)
  const irrf = moneyAfter(asciiText, /I\.R\.R\.F\.:\s*([\d.]+,\d{2})/i)
  const inssBase = moneyAfter(asciiText, /BASE DE CALCULO DO I\.N\.S\.S\.:\s*([\d.]+,\d{2})/i)
  const inssPatronal = moneyAfter(asciiText, /I\.N\.S\.S PATRONAL:\s*([\d.]+,\d{2})/i)
  const inssTrabalhador = moneyAfter(asciiText, /I\.N\.S\.S TRABALHADOR:\s*([\d.]+,\d{2})/i)
  const iss = moneyAfter(asciiText, /I\.S\.S\.:\s*([\d.]+,\d{2})/i)
  const csll = moneyAfter(asciiText, /C\.S\.L\.L\.:\s*([\d.]+,\d{2})/i)
  const pis = moneyAfter(asciiText, /\bPIS:\s*([\d.]+,\d{2})/i)
  const cofins = moneyAfter(asciiText, /\bCOFINS:\s*([\d.]+,\d{2})/i)
  const creditos = moneyAfter(asciiText, /\bCREDITOS:\s*([\d.]+,\d{2})/i)
  const debitos = moneyAfter(asciiText, /\bDEBITOS:\s*([\d.]+,\d{2})/i)
  const liquido = moneyAfter(asciiText, /\bLIQUIDO:\s*([\d.]+,\d{2})/i)

  let prestadorAtual = ''
  const detalhes = []
  const totaisPrestador = []
  lines.forEach((line) => {
    const totalPrestador = line.match(/^TOTAL DO PRESTADOR\s+([\d.]+,\d{2})$/i)
    if (totalPrestador) {
      totaisPrestador.push({ prestador: prestadorAtual, total: parseBrMoney(totalPrestador[1]) })
      return
    }
    const detail = parseDetailLine(line, prestadorAtual)
    if (detail) {
      detalhes.push(detail)
      return
    }
    if (isProviderCandidate(line)) prestadorAtual = line
  })

  const guias = groupGuides(detalhes)
  // Mantém os formatos anteriores e aceita o erro "GARANTOA MININA" do PDF Solus Itu.
  const padraoFaturamentoGarantido = /\b(?:FATURAMENTO\s+GARANTIDO|GARANT[IO]A\s+MINI[MN]A)\b/i
  const temFaturamentoGarantido = padraoFaturamentoGarantido.test(asciiText)
  const linhaFaturamentoGarantido = lines.find((line) => padraoFaturamentoGarantido.test(normalizeAscii(line))) || ''
  const valorFaturamentoGarantidoLinha = parseBrMoney(linhaFaturamentoGarantido.match(/([\d.]+,\d{2})\s*$/)?.[1] || 0)
  const valorFaturamentoGarantido = roundMoney(valorFaturamentoGarantidoLinha || total || creditos)
  const tipoRelatorio = temFaturamentoGarantido && detalhes.length === 0
    ? 'complemento_faturamento_garantido'
    : 'producao_atendimentos'
  const somaDetalhes = roundMoney(detalhes.reduce((sum, item) => sum + item.valor, 0))
  const glosasRelatorio = roundMoney(detalhes.filter((item) => item.glosa).reduce((sum, item) => sum + item.valor, 0))
  const honorarios = roundMoney(detalhes.filter((item) => item.honorario).reduce((sum, item) => sum + item.valor, 0))
  const tributos = { irrf, csll, pis, cofins, iss, inssBase, inssPatronal, inssTrabalhador }
  const totalTributos = roundMoney(irrf + csll + pis + cofins + iss + inssPatronal + inssTrabalhador)

  const validacoes = tipoRelatorio === 'complemento_faturamento_garantido'
    ? [
      { id: 'identificacao', label: 'CNPJ, emissão, vencimento e faturamento garantido identificados', ok: Boolean(cnpjPrestador && dataEmissao && vencimento && temFaturamentoGarantido && valorFaturamentoGarantido > 0), blocking: true },
      { id: 'faturamento_garantido_total', label: 'Faturamento garantido compatível com TOTAL', ok: moneyClose(valorFaturamentoGarantido, total), blocking: true, esperado: total, encontrado: valorFaturamentoGarantido },
      { id: 'creditos_total', label: 'CRÉDITOS compatíveis com TOTAL do complemento', ok: moneyClose(creditos, total), blocking: true, esperado: total, encontrado: creditos },
      { id: 'creditos_debitos', label: 'CRÉDITOS − DÉBITOS = LÍQUIDO', ok: moneyClose(creditos - debitos, liquido), blocking: true, esperado: roundMoney(creditos - debitos), encontrado: liquido },
      { id: 'total_tributos', label: 'TOTAL − tributos = LÍQUIDO', ok: moneyClose(total - totalTributos, liquido), blocking: true, esperado: roundMoney(total - totalTributos), encontrado: liquido },
      { id: 'recebimento', label: 'Recebimento não preenchido; pagamento ficará pendente', ok: !recebimentoPreenchido, blocking: false },
    ]
    : [
      { id: 'identificacao', label: 'CNPJ, emissão, vencimento e lotes identificados', ok: Boolean(cnpjPrestador && dataEmissao && vencimento && lotes.length), blocking: true },
      { id: 'detalhes', label: 'Atendimentos/guias extraídos da camada de texto', ok: detalhes.length > 0 && guias.length > 0, blocking: true },
      { id: 'detalhes_creditos', label: 'Soma dos atendimentos = CRÉDITOS', ok: moneyClose(somaDetalhes, creditos), blocking: true, esperado: creditos, encontrado: somaDetalhes },
      { id: 'glosas_total', label: 'CRÉDITOS − glosas = TOTAL', ok: moneyClose(creditos - glosasRelatorio, total), blocking: true, esperado: total, encontrado: roundMoney(creditos - glosasRelatorio) },
      { id: 'debitos_composicao', label: 'Glosas + tributos = DÉBITOS', ok: moneyClose(glosasRelatorio + totalTributos, debitos), blocking: true, esperado: debitos, encontrado: roundMoney(glosasRelatorio + totalTributos) },
      { id: 'creditos_debitos', label: 'CRÉDITOS − DÉBITOS = LÍQUIDO', ok: moneyClose(creditos - debitos, liquido), blocking: true, esperado: roundMoney(creditos - debitos), encontrado: liquido },
      { id: 'total_tributos', label: 'TOTAL − tributos = LÍQUIDO', ok: moneyClose(total - totalTributos, liquido), blocking: true, esperado: roundMoney(total - totalTributos), encontrado: liquido },
      { id: 'quantidade', label: 'Quantidade detalhada compatível com atendimentos informados', ok: !quantidadeAtendimentos || detalhes.length === quantidadeAtendimentos, blocking: false, esperado: quantidadeAtendimentos, encontrado: detalhes.length },
      { id: 'recebimento', label: 'Recebimento não preenchido; pagamento ficará pendente', ok: !recebimentoPreenchido, blocking: false },
    ]

  const tiposEvento = [...new Set(detalhes.map((item) => normalizeAscii(item.evento).toUpperCase()))]
  const tipoPreNotaSugerido = tipoRelatorio === 'complemento_faturamento_garantido'
    ? 'AMB'
    : (tiposEvento.length && tiposEvento.every((item) => /HONORARIOS|LABORAT|CONSULTA|SADT/.test(item)) ? 'AMB' : '')

  return {
    parserVersion: SOLUS_PARSER_VERSION,
    cnpjPrestador,
    vencimento,
    dataEmissao,
    nota,
    lotes,
    operadoraNome,
    operadoraCnpj,
    recebimentoRaw,
    recebimentoPreenchido,
    quantidadeAtendimentos,
    tipoRelatorio,
    temFaturamentoGarantido,
    valorFaturamentoGarantido,
    total,
    creditos,
    debitos,
    liquido,
    tributos,
    totalTributos,
    somaDetalhes,
    glosasRelatorio,
    honorarios,
    totaisPrestador,
    detalhes,
    guias,
    tiposEvento,
    tipoPreNotaSugerido,
    validacoes,
    valido: validacoes.every((item) => !item.blocking || item.ok),
  }
}

export { SOLUS_PARSER_VERSION }

export const compararOrigemRelatoriosSolus = (producao = {}, complemento = {}) => {
  const digits = (value) => String(value || '').replace(/\D/g, '')
  const texto = (value) => normalizeSpaces(normalizeAscii(value)).toUpperCase().replace(/[^A-Z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()

  const cnpjPrestadorProducao = digits(producao?.cnpjPrestador)
  const cnpjPrestadorComplemento = digits(complemento?.cnpjPrestador)
  const mesmaUnidade = Boolean(
    cnpjPrestadorProducao
    && cnpjPrestadorComplemento
    && cnpjPrestadorProducao === cnpjPrestadorComplemento
  )

  const cnpjOperadoraProducao = digits(producao?.operadoraCnpj)
  const cnpjOperadoraComplemento = digits(complemento?.operadoraCnpj)
  const nomeOperadoraProducao = texto(producao?.operadoraNome)
  const nomeOperadoraComplemento = texto(complemento?.operadoraNome)

  let mesmaOperadora = true
  let operadoraComparadaPor = 'indisponivel'
  if (cnpjOperadoraProducao && cnpjOperadoraComplemento) {
    mesmaOperadora = cnpjOperadoraProducao === cnpjOperadoraComplemento
    operadoraComparadaPor = 'cnpj'
  } else if (nomeOperadoraProducao && nomeOperadoraComplemento) {
    mesmaOperadora = nomeOperadoraProducao === nomeOperadoraComplemento
      || nomeOperadoraProducao.includes(nomeOperadoraComplemento)
      || nomeOperadoraComplemento.includes(nomeOperadoraProducao)
    operadoraComparadaPor = 'nome'
  }

  const mesmaEmissao = Boolean(producao?.dataEmissao && complemento?.dataEmissao && producao.dataEmissao === complemento.dataEmissao)
  const mesmoVencimento = Boolean(producao?.vencimento && complemento?.vencimento && producao.vencimento === complemento.vencimento)

  const divergencias = []
  if (!mesmaUnidade) divergencias.push('unidade/CNPJ do prestador')
  if (!mesmaOperadora) divergencias.push('operadora')
  if (!mesmaEmissao) divergencias.push('data de emissão')
  if (!mesmoVencimento) divergencias.push('vencimento')

  return {
    valido: mesmaUnidade && mesmaOperadora && mesmaEmissao && mesmoVencimento,
    mesmaUnidade,
    mesmaOperadora,
    mesmaEmissao,
    mesmoVencimento,
    operadoraComparadaPor,
    divergencias,
    valores: {
      cnpjPrestadorProducao: producao?.cnpjPrestador || '',
      cnpjPrestadorComplemento: complemento?.cnpjPrestador || '',
      operadoraCnpjProducao: producao?.operadoraCnpj || '',
      operadoraCnpjComplemento: complemento?.operadoraCnpj || '',
      operadoraNomeProducao: producao?.operadoraNome || '',
      operadoraNomeComplemento: complemento?.operadoraNome || '',
      dataEmissaoProducao: producao?.dataEmissao || '',
      dataEmissaoComplemento: complemento?.dataEmissao || '',
      vencimentoProducao: producao?.vencimento || '',
      vencimentoComplemento: complemento?.vencimento || '',
    },
  }
}

export const calcularFaturamentoMinimoSolus = ({
  producao,
  complemento = null,
  faturamentoMinimo = 0,
  procedimentosForaMinimo = [],
} = {}) => {
  if (!producao || producao.tipoRelatorio !== 'producao_atendimentos') return null

  const codigosFora = new Set((procedimentosForaMinimo || []).map((codigo) => String(codigo || '').trim()).filter(Boolean))
  const valorForaMinimo = roundMoney((producao.detalhes || [])
    .filter((item) => codigosFora.has(String(item.procedimento || '').trim()))
    .reduce((sum, item) => sum + Number(item.valor || 0), 0))
  const minimo = roundMoney(faturamentoMinimo)
  const valorProducaoAposGlosa = roundMoney(producao.total || Math.max(0, Number(producao.creditos || 0) - Number(producao.glosasRelatorio || 0)))
  const baseElegivelMinimo = roundMoney(Math.max(0, valorProducaoAposGlosa - valorForaMinimo))
  const complementoCalculado = roundMoney(Math.max(0, minimo - baseElegivelMinimo))
  const complementoInformado = roundMoney(complemento?.total || complemento?.creditos || 0)
  const valorPrevistoContratual = roundMoney(Math.max(baseElegivelMinimo, minimo) + valorForaMinimo)

  const somarTributo = (campo) => roundMoney(Number(producao?.tributos?.[campo] || 0) + Number(complemento?.tributos?.[campo] || 0))
  const tributos = {
    irrf: somarTributo('irrf'),
    csll: somarTributo('csll'),
    pis: somarTributo('pis'),
    cofins: somarTributo('cofins'),
    iss: somarTributo('iss'),
    inssBase: somarTributo('inssBase'),
    inssPatronal: somarTributo('inssPatronal'),
    inssTrabalhador: somarTributo('inssTrabalhador'),
  }
  const totalTributos = roundMoney(tributos.irrf + tributos.csll + tributos.pis + tributos.cofins + tributos.iss + tributos.inssPatronal + tributos.inssTrabalhador)
  const creditosConsolidados = roundMoney(Number(producao.creditos || 0) + Number(complemento?.creditos || 0))
  const glosasConsolidadas = roundMoney(Number(producao.glosasRelatorio || 0) + Number(complemento?.glosasRelatorio || 0))
  const totalAposGlosasConsolidado = roundMoney(Number(producao.total || 0) + Number(complemento?.total || 0))
  const debitosConsolidados = roundMoney(Number(producao.debitos || 0) + Number(complemento?.debitos || 0))
  const liquidoConsolidado = roundMoney(Number(producao.liquido || 0) + Number(complemento?.liquido || 0))

  return {
    faturamentoMinimo: minimo,
    procedimentosForaMinimo: [...codigosFora],
    valorForaMinimo,
    baseElegivelMinimo,
    complementoCalculado,
    complementoInformado,
    complementoPresente: Boolean(complemento),
    complementoConfere: !complemento || moneyClose(complementoCalculado, complementoInformado),
    valorPrevistoContratual,
    creditosConsolidados,
    glosasConsolidadas,
    totalAposGlosasConsolidado,
    debitosConsolidados,
    liquidoConsolidado,
    tributos,
    totalTributos,
  }
}
