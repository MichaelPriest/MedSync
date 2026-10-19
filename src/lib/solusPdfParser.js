export const SOLUS_PDF_PARSER_VERSION = '2026-10-06.1'

const PLAN_SUFFIXES = new Set(['A', 'AD', 'AP', 'TE', 'PEC', 'U', 'M'])
const TOLERANCIA_VALOR = 0.02

export const parseSolusMoney = (value) => {
  if (value == null || value === '') return 0
  const normalized = String(value).trim().replace(/R\$\s*/gi, '').replace(/\./g, '').replace(',', '.').replace(/[^0-9.-]/g, '')
  const number = Number(normalized)
  return Number.isFinite(number) ? number : 0
}

export const parseSolusDate = (value) => {
  const text = String(value || '').trim()
  let match = text.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
  if (match) return `${match[3]}-${match[2]}-${match[1]}`
  match = text.match(/^(\d{2})\/(\d{2})\/(\d{2})$/)
  if (!match) return ''
  const year = Number(match[3]) >= 70 ? `19${match[3]}` : `20${match[3]}`
  return `${year}-${match[2]}-${match[1]}`
}

const normalizeSpaces = (value) => String(value || '').replace(/\u00a0/g, ' ').replace(/[\t ]+/g, ' ').trim()
const stripAccents = (value) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const normalizedUpper = (value) => stripAccents(normalizeSpaces(value)).toUpperCase()
const unique = (values) => [...new Set(values.filter(Boolean))]
const roundMoney = (value) => Math.round((Number(value) || 0) * 100) / 100
const difference = (left, right) => roundMoney((Number(left) || 0) - (Number(right) || 0))
const closeMoney = (left, right) => Math.abs(difference(left, right)) <= TOLERANCIA_VALOR

const firstMatch = (text, regex, group = 1) => text.match(regex)?.[group]?.trim() || ''
const lastMoneyMatch = (text, label) => {
  const regex = new RegExp(`${label}\\s*:?\\s*([\\d.]+,\\d{2})`, 'gi')
  let found = ''
  for (const match of text.matchAll(regex)) found = match[1]
  return parseSolusMoney(found)
}

const parsePlanAndBeneficiary = (value) => {
  const tokens = normalizeSpaces(value).split(' ').filter(Boolean)
  if (!tokens.length) return { plano: '', beneficiario: '' }
  const plan = [tokens.shift()]
  while (tokens.length && PLAN_SUFFIXES.has(tokens[0].toUpperCase())) plan.push(tokens.shift())
  return { plano: plan.join(' '), beneficiario: tokens.join(' ') }
}

const isNoiseLine = (line, prestadorNome = '') => {
  const normalized = normalizedUpper(line)
  if (!normalized) return true
  if (/^[-_]{5,}$/.test(normalized)) return true
  if (normalized.includes('SOLUS COMPUTACAO')) return true
  if (/^(ENDERECO|NOME|CNPJ|BANCO|REFERENCIA|VENCIMENTO|DT\. EMISSAO|EVENTO GUIA CONTA|PRESTADOR - ASSINATURA)/.test(normalized)) return true
  if (/^(TOTAL DO PRESTADOR|QUANTIDADE DE ATENDIMENTOS|TOTAL:|I\.R\.R\.F|BASE DE CALCULO|I\.N\.S\.S|I\.S\.S|C\.S\.L\.L|PIS:|COFINS:|CREDITOS:|DEBITOS:|LIQUIDO:|RECEBI)/.test(normalized)) return true
  if (/^ITU,?\s*[_ ]*$/.test(normalized)) return true
  if (prestadorNome && normalized === normalizedUpper(prestadorNome)) return true
  return false
}

const looksLikeProviderHeading = (line, prestadorNome = '') => {
  if (isNoiseLine(line, prestadorNome)) return false
  if (/\d/.test(line) || /[:|]/.test(line) || line.includes(' - ')) return false
  const normalized = normalizeSpaces(line)
  if (normalized.length < 4 || normalized.length > 90) return false
  const letters = stripAccents(normalized).replace(/[^A-Za-z]/g, '')
  if (letters.length < 4) return false
  return normalized === normalized.toUpperCase()
}

const parseDetailLine = (line, provider) => {
  const normalized = normalizeSpaces(line)
  const match = normalized.match(/^(.*?)\s+(\d{5,})\s+(\d{5,})\s+(\d{2}\/\d{2}\/\d{2})\s+(.+?)\s+([A-Z0-9.\/-]{4,})\s+([\d.,]+)\s+([\d.]+,\d{2})$/i)
  if (!match) return null

  const [, evento, guia, conta, dataAtendimentoRaw, middleRaw, procedimento, quantidadeRaw, valorRaw] = match
  const pieces = middleRaw.split(/\s+-\s+/)
  const left = pieces.shift() || ''
  const historico = pieces.join(' - ').trim()
  const { plano, beneficiario } = parsePlanAndBeneficiary(left)
  const quantidade = parseSolusMoney(quantidadeRaw)
  const valor = parseSolusMoney(valorRaw)
  const classification = normalizedUpper(`${evento} ${historico}`)

  return {
    evento: normalizeSpaces(evento),
    guia,
    conta,
    dataAtendimento: parseSolusDate(dataAtendimentoRaw),
    dataAtendimentoRaw,
    plano,
    beneficiario,
    historico,
    procedimento,
    quantidade,
    valor,
    prestador: provider || '',
    glosa: classification.includes('GLOSA'),
    honorario: classification.includes('HONORAR'),
  }
}

const buildGuides = (rows) => {
  const map = new Map()
  rows.forEach((row) => {
    const key = `${row.guia}|${row.conta}`
    if (!map.has(key)) {
      map.set(key, {
        chave: key,
        guia: row.guia,
        conta: row.conta,
        dataAtendimento: row.dataAtendimento,
        plano: row.plano,
        beneficiario: row.beneficiario,
        prestador: row.prestador,
        valor: 0,
        valorGlosa: 0,
        procedimentos: [],
      })
    }
    const guide = map.get(key)
    guide.valor += row.valor
    if (row.glosa) guide.valorGlosa += row.valor
    guide.procedimentos.push({
      codigoProcedimento: row.procedimento,
      quantidade: row.quantidade,
      valorTotal: row.valor,
      descricao: row.historico || row.evento,
      glosa: row.glosa,
      evento: row.evento,
    })
  })
  return [...map.values()].map((guide) => ({
    ...guide,
    valor: roundMoney(guide.valor),
    valorGlosa: roundMoney(guide.valorGlosa),
  }))
}

const parseOperator = (fullText) => {
  const text = normalizeSpaces(fullText.replace(/\r?\n/g, ' '))
  const match = text.match(/RECEBI\s*EMOS\s+EM\s+([^ ]+)\s+DO\s+A\s+(.+?),\s*EMPRESA\s+REGISTRADA\s+CONFORME\s+CNPJ\s+([\d./-]+)/i)
  if (!match) return { nome: '', cnpj: '', recebimentoRaw: '', recebimentoData: '', recebimentoPreenchido: false }
  const recebimentoRaw = match[1]
  const recebimentoData = parseSolusDate(recebimentoRaw)
  return {
    nome: normalizeSpaces(match[2]),
    cnpj: match[3],
    recebimentoRaw,
    recebimentoData,
    recebimentoPreenchido: Boolean(recebimentoData),
  }
}

export function parseSolusPdfPages(pages = []) {
  const pageObjects = pages.map((page, index) => typeof page === 'string' ? { pagina: index + 1, texto: page } : page)
  const fullText = pageObjects.map((page) => String(page?.texto || '')).join('\n')
  const normalizedFull = normalizedUpper(fullText)
  if (!normalizedFull.includes('SOLUS COMPUTACAO')) throw new Error('O PDF não foi reconhecido como relatório Solus.')

  const prestadorNome = firstMatch(fullText, /\bNOME:\s*([^\n]+?)(?:\s+TELEFONE:|\s+DT\.NASC\.:|$)/i)
  const prestadorCnpj = firstMatch(fullText, /\bCNPJ:\s*([\d./-]+)/i)
  const vencimento = parseSolusDate(firstMatch(fullText, /\bVENCIMENTO:\s*(\d{2}\/\d{2}\/\d{4})/i))
  const emissao = parseSolusDate(firstMatch(fullText, /\bDT\.\s*EMISS[AÃ]O:\s*(\d{2}\/\d{2}\/\d{4})/i))
  const nota = firstMatch(fullText, /\bNOTA\s*S\s*:\s*([^\s\n]+)/i)
  const lotesRaw = firstMatch(fullText, /\bLOTE\s*S\s*:\s*([\d|\s-]+)/i)
  const lotes = unique(lotesRaw.split('|').map((item) => item.trim()).filter(Boolean))
  const operadora = parseOperator(fullText)

  const rows = []
  const providerTotals = []
  let currentProvider = ''

  pageObjects.forEach((page) => {
    String(page?.texto || '').split(/\r?\n/).forEach((rawLine) => {
      const line = normalizeSpaces(rawLine)
      if (!line) return
      const providerTotal = line.match(/^TOTAL DO PRESTADOR\s+([\d.]+,\d{2})$/i)
      if (providerTotal) {
        providerTotals.push({ prestador: currentProvider || 'Não identificado', totalInformado: parseSolusMoney(providerTotal[1]) })
        return
      }
      const detail = parseDetailLine(line, currentProvider)
      if (detail) {
        rows.push({ ...detail, pagina: page?.pagina || null })
        return
      }
      if (looksLikeProviderHeading(line, prestadorNome)) currentProvider = line
    })
  })

  const quantidadeAtendimentos = Number(firstMatch(fullText, /QUANTIDADE\s+DE\s+ATENDIMENTOS:\s*(\d+)/i)) || 0
  const totalBruto = lastMoneyMatch(fullText, '(?:^|\\n)\\s*TOTAL')
  const creditos = lastMoneyMatch(fullText, 'CREDITOS')
  const debitos = lastMoneyMatch(fullText, 'DEBITOS')
  const liquido = lastMoneyMatch(fullText, 'LIQUIDO')
  const tributos = {
    irrf: lastMoneyMatch(fullText, 'I\\.R\\.R\\.F\\.'),
    baseInss: lastMoneyMatch(fullText, 'BASE DE CALCULO DO I\\.N\\.S\\.S\\.'),
    inssPatronal: lastMoneyMatch(fullText, 'I\\.N\\.S\\.S PATRONAL'),
    inssTrabalhador: lastMoneyMatch(fullText, 'I\\.N\\.S\\.S TRABALHADOR'),
    iss: lastMoneyMatch(fullText, 'I\\.S\\.S\\.'),
    csll: lastMoneyMatch(fullText, 'C\\.S\\.L\\.L\\.'),
    pis: lastMoneyMatch(fullText, 'PIS'),
    cofins: lastMoneyMatch(fullText, 'COFINS'),
  }
  const tributosRetidos = roundMoney(tributos.irrf + tributos.inssPatronal + tributos.inssTrabalhador + tributos.iss + tributos.csll + tributos.pis + tributos.cofins)
  const glosasTotal = roundMoney(rows.filter((row) => row.glosa).reduce((sum, row) => sum + row.valor, 0))
  const honorariosTotal = roundMoney(rows.filter((row) => row.honorario && !row.glosa).reduce((sum, row) => sum + row.valor, 0))
  const guides = buildGuides(rows)

  const providerDerived = new Map()
  rows.forEach((row) => providerDerived.set(row.prestador || 'Não identificado', roundMoney((providerDerived.get(row.prestador || 'Não identificado') || 0) + row.valor)))
  const totalsByProvider = unique([...providerTotals.map((item) => item.prestador), ...providerDerived.keys()]).map((provider) => {
    const informed = providerTotals.find((item) => item.prestador === provider)?.totalInformado ?? null
    const calculated = providerDerived.get(provider) || 0
    return { prestador: provider, totalInformado: informed, totalCalculado: calculated, confere: informed == null ? null : closeMoney(informed, calculated) }
  })

  const validations = [
    {
      id: 'creditos_menos_debitos',
      label: 'Créditos - débitos = líquido',
      ok: closeMoney(creditos - debitos, liquido),
      esperado: liquido,
      calculado: roundMoney(creditos - debitos),
    },
    {
      id: 'bruto_menos_tributos',
      label: 'Total - tributos = líquido',
      ok: closeMoney(totalBruto - tributosRetidos, liquido),
      esperado: liquido,
      calculado: roundMoney(totalBruto - tributosRetidos),
    },
    {
      id: 'atendimentos_extraidos',
      label: 'Atendimentos extraídos',
      ok: quantidadeAtendimentos > 0 && rows.length === quantidadeAtendimentos,
      esperado: quantidadeAtendimentos,
      calculado: rows.length,
      warningOnly: true,
    },
  ]

  const criticalValidations = validations.filter((item) => !item.warningOnly)
  const errors = []
  if (!prestadorCnpj) errors.push('CNPJ do prestador não identificado.')
  if (!lotes.length) errors.push('Nenhum lote foi identificado.')
  if (!emissao) errors.push('Data de emissão não identificada.')
  if (!totalBruto || !liquido) errors.push('Totais financeiros do relatório não foram identificados.')
  if (!rows.length) errors.push('Nenhum atendimento/procedimento foi extraído da camada de texto.')
  if (criticalValidations.some((item) => !item.ok)) errors.push('Os totais financeiros do PDF não fecharam nas validações obrigatórias.')

  return {
    parserVersion: SOLUS_PDF_PARSER_VERSION,
    origem: 'pdf_solus',
    prestador: { nome: prestadorNome, cnpj: prestadorCnpj },
    operadora,
    emissao,
    vencimento,
    nota,
    lotes,
    quantidadeAtendimentos,
    totalBruto,
    creditos,
    debitos,
    liquido,
    tributos: { ...tributos, totalRetido: tributosRetidos },
    glosasTotal,
    honorariosTotal,
    linhas: rows,
    guias: guides,
    totaisPorPrestador: totalsByProvider,
    validacoes: validations,
    erros: errors,
    validoParaImportacao: errors.length === 0,
    pagamento: {
      evidenciaNoPdf: operadora.recebimentoPreenchido,
      dataRecebimento: operadora.recebimentoData || null,
      campoRecebimento: operadora.recebimentoRaw || '',
      aplicarBaixaAutomaticamente: false,
    },
  }
}

export async function extractSolusPdfPages(file, pdfjsLib) {
  const bytes = new Uint8Array(await file.arrayBuffer())
  const pdf = await pdfjsLib.getDocument({ data: bytes }).promise
  const pages = []
  let textItems = 0

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber)
    const content = await page.getTextContent()
    const lines = []
    let current = ''
    content.items.forEach((item) => {
      const text = normalizeSpaces(item?.str || '')
      if (text) {
        current = current ? `${current} ${text}` : text
        textItems += 1
      }
      if (item?.hasEOL && current) {
        lines.push(current)
        current = ''
      }
    })
    if (current) lines.push(current)
    pages.push({ pagina: pageNumber, texto: lines.join('\n') })
  }

  if (textItems < 20) throw new Error('O PDF não possui camada de texto suficiente. Este importador Solus não executa OCR automaticamente.')
  return pages
}
