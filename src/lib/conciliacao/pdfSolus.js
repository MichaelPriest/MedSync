const SOLUS_PARSER_VERSION = '2026-10-06.1'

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
  const match = normalized.match(/^(.+?)\s+(\d{5,})\s+(\d{5,})\s+(\d{2}\/\d{2}\/\d{2,4})\s+(.+?)\s+-\s+(.+?)\s+(\d{5,})\s+(\d+(?:[.,]\d+)?)\s+([\d.]+,\d{2})$/)
  if (!match) return null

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

  const cnpjPrestador = firstMatch(text, /\bCNPJ:\s*([\d.\/-]{14,})/i)
  const vencimento = dateBrToIso(firstMatch(text, /VENCIMENTO:\s*(\d{2}\/\d{2}\/\d{4})/i))
  const dataEmissao = dateBrToIso(firstMatch(text, /DT\.\s*EMISS(?:A|Ã)O:\s*(\d{2}\/\d{2}\/\d{4})/i))
  const nota = firstMatch(text, /NOTA\s*S?\s*:\s*([^\n]+)/i).split(' ')[0]
  const loteText = firstMatch(text, /LOTE\s*S?\s*:\s*([0-9|\s]+)/i)
  const lotes = [...new Set(loteText.split('|').map((item) => item.trim()).filter(Boolean))]

  const operadoraNome = firstMatch(text, /RECEBI\s+EMOS\s+EM\s+[^\n]*?DO\s+A\s+([\s\S]+?),\s*EMPRESA\s+REGISTRADA/i)
  const operadoraCnpj = firstMatch(text, /EMPRESA\s+REGISTRADA\s+CONFORME\s+CNPJ\s*([\d.\/-]{14,})/i)
  const recebimentoRaw = firstMatch(text, /RECEBI\s+EMOS\s+EM\s+([^\s]+)\s+DO\s+A/i)
  const recebimentoPreenchido = /^\d{2}\/\d{2}\/\d{4}$/.test(recebimentoRaw)

  const quantidadeAtendimentos = Number(firstMatch(asciiText, /QUANTIDADE DE ATENDIMENTOS:\s*(\d+)/i) || 0)
  const total = moneyAfter(asciiText, /\n\s*TOTAL:\s*([\d.]+,\d{2})/i)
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
  const somaDetalhes = roundMoney(detalhes.reduce((sum, item) => sum + item.valor, 0))
  const glosasRelatorio = roundMoney(detalhes.filter((item) => item.glosa).reduce((sum, item) => sum + item.valor, 0))
  const honorarios = roundMoney(detalhes.filter((item) => item.honorario).reduce((sum, item) => sum + item.valor, 0))
  const tributos = { irrf, csll, pis, cofins, iss, inssBase, inssPatronal, inssTrabalhador }
  const totalTributos = roundMoney(irrf + csll + pis + cofins + iss + inssPatronal + inssTrabalhador)

  const validacoes = [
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
  const tipoPreNotaSugerido = tiposEvento.length && tiposEvento.every((item) => /HONORARIOS|LABORAT|CONSULTA|SADT/.test(item))
    ? 'AMB'
    : ''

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
