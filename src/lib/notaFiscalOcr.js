export const parseMoneyBr = (value) => {
  if (value === '' || value === null || value === undefined) return null
  let text = String(value).replace(/R\$/gi, '').replace(/\s/g, '')
  if (text.includes(',') && text.includes('.')) text = text.replace(/\./g, '').replace(',', '.')
  else if (text.includes(',')) text = text.replace(',', '.')
  const parsed = Number(text)
  return Number.isFinite(parsed) ? parsed : null
}

export const normalizeDateBr = (value) => {
  const match = String(value || '').match(/(\d{2})[\/-](\d{2})[\/-](\d{4})/)
  return match ? `${match[3]}-${match[2]}-${match[1]}` : ''
}

const itemPosition = (item) => ({
  text: String(item?.str || '').trim(),
  x: Number(item?.transform?.[4] || 0),
  y: Number(item?.transform?.[5] || 0),
  height: Math.abs(Number(item?.height || item?.transform?.[3] || 0)),
})

export const pdfItemsToLayoutLines = (items = []) => {
  const positioned = items.map(itemPosition).filter((item) => item.text)
  positioned.sort((a, b) => (b.y - a.y) || (a.x - b.x))
  const lines = []
  for (const item of positioned) {
    const tolerance = Math.max(2.2, Math.min(5, item.height * 0.55 || 3))
    let line = lines.find((candidate) => Math.abs(candidate.y - item.y) <= tolerance)
    if (!line) {
      line = { y: item.y, items: [] }
      lines.push(line)
    }
    line.items.push(item)
  }
  return lines
    .sort((a, b) => b.y - a.y)
    .map((line) => line.items.sort((a, b) => a.x - b.x).map((item) => item.text).join(' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
}

export const pdfItemsToLayoutText = (items = []) => pdfItemsToLayoutLines(items).join('\n')

const first = (text, patterns) => {
  for (const pattern of patterns) {
    const match = String(text || '').match(pattern)
    if (match) return match
  }
  return null
}

const section = (text, start, ends) => {
  const source = String(text || '')
  const startIndex = source.search(start)
  if (startIndex < 0) return ''
  const rest = source.slice(startIndex).replace(start, '')
  let endIndex = rest.length
  for (const end of ends) {
    const idx = rest.search(end)
    if (idx >= 0 && idx < endIndex) endIndex = idx
  }
  return rest.slice(0, endIndex)
}

const cleanCnpj = (value) => {
  const digits = String(value || '').replace(/\D/g, '')
  if (digits.length !== 14) return ''
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`
}

const cnpjPattern = /(\d{2}[.\s]?\d{3}[.\s]?\d{3}[\/.\s]?\d{4}[-\s]?\d{2})/
const labelOnly = /^(?:CPF\s*\/\s*CNPJ|CNPJ|NIF|Inscri[cç][aã]o Municipal|Nome\s*\/\s*Raz[aã]o Social|Raz[aã]o Social|Endere[cç]o|Munic[ií]pio|UF|E-mail)\s*:?/i

const companyFromSection = (block) => {
  const lines = String(block || '').split('\n').map((line) => line.replace(/\s+/g, ' ').trim()).filter(Boolean)
  const joined = lines.join('\n')
  const cnpjMatch = joined.match(cnpjPattern)
  const cnpj = cnpjMatch ? cleanCnpj(cnpjMatch[1]) : ''

  let nome = first(joined, [/(?:Nome\s*\/\s*Raz[aã]o Social|Raz[aã]o Social)\s*:\s*([^\n]{2,120})/i])?.[1]?.trim() || ''
  if (!nome || labelOnly.test(nome)) {
    const nomeLabelIndex = lines.findIndex((line) => /Nome\s*\/\s*Raz[aã]o Social|Raz[aã]o Social/i.test(line))
    const cnpjIndex = lines.findIndex((line) => cnpjPattern.test(line))
    const inicio = nomeLabelIndex >= 0 ? nomeLabelIndex + 1 : 0
    const candidatos = lines.slice(inicio).map((line, offset) => ({ line, index: inicio + offset })).filter(({ line }) => {
      if (labelOnly.test(line)) return false
      if (cnpjPattern.test(line)) return false
      if (/^(?:RUA|R\s|AV\.?|AVENIDA|ALAMEDA|ESTRADA|RODOVIA)\b/i.test(line)) return false
      if (/\bCEP\s*:/i.test(line)) return false
      if (/^(?:S[aã]o Paulo|Munic[ií]pio)\b/i.test(line)) return false
      if (/\bUF\s*:/i.test(line)) return false
      if (/^-+$/.test(line)) return false
      return line.replace(/[^A-Za-zÀ-ÿ]/g, '').length >= 4
    })
    if (candidatos.length) {
      candidatos.sort((a, b) => {
        if (cnpjIndex < 0) return a.index - b.index
        return Math.abs(a.index - cnpjIndex) - Math.abs(b.index - cnpjIndex)
      })
      nome = candidatos[0].line
    } else nome = ''
  }
  nome = nome.replace(/\s+(?:CPF\s*\/\s*CNPJ|CNPJ|Inscri[cç][aã]o Municipal|Endere[cç]o|Munic[ií]pio|UF|E-mail)\s*:.*$/i, '').trim()

  const inscricao = first(joined, [
    /Inscri[cç][aã]o Municipal\s*:\s*([\d.\/-]+)/i,
    new RegExp(`${cnpjPattern.source}\\s+([\\d.]{5,20})`),
  ])
  const inscricaoMunicipal = inscricao ? (inscricao[2] || inscricao[1] || '').trim() : ''
  return { cnpj, nome, inscricaoMunicipal }
}

export const extractLotesProtocolos = (text) => {
  const pairs = []
  const regex = /lote(?:\s+[\wÀ-ÿ]+){0,4}\s*\(?lote\s*(\d{1,12})\)?\s*(?:-|\/)?\s*protocolo\s*(\d{4,20})|lote\s*(\d{1,12})\s*\/\s*protocolo\s*(\d{4,20})/gi
  let match
  while ((match = regex.exec(String(text || ''))) !== null) {
    const lote = match[1] || match[3]
    const protocolo = match[2] || match[4]
    if (lote && protocolo && !pairs.some((item) => item.lote === lote && item.protocolo === protocolo)) pairs.push({ lote, protocolo })
  }
  return pairs
}

const parseHeaderSaoPaulo = (text) => {
  const header = String(text || '').slice(0, 3500)
  const out = {}
  const number = first(header, [
    /N[uú]mero da Nota\s*(?:\n|:)\s*(\d{1,15})/i,
    /CPF\/CNPJ\/NIF do Fornecedor\s+N[uú]mero da Nota\s+C[oó]digo de Verifica[cç][aã]o\s*\n[^\n]*?\s(\d{5,15})\s+[A-Z0-9-]{4,30}/i,
    /RPS[^\n]*\n\s*(\d{5,15})\s*\n\s*\d{2}\/\d{2}\/\d{4}/i,
  ])
  if (number) out.nota_fiscal = number[1].replace(/^0+/, '') || '0'

  const dateTime = first(header, [
    /Data e Hora de Emiss[aã]o\s*(?:\n|:)\s*(\d{2}\/\d{2}\/\d{4})\s+(\d{2}:\d{2}(?::\d{2})?)/i,
    /(?:RPS[^\n]*\n\s*\d{5,15}\s*\n\s*)(\d{2}\/\d{2}\/\d{4})\s+(\d{2}:\d{2}(?::\d{2})?)/i,
  ])
  if (dateTime) {
    out.data_emissao = normalizeDateBr(dateTime[1])
    out.hora_emissao = dateTime[2].slice(0, 5)
  }

  const code = first(header, [
    /C[oó]digo de Verifica[cç][aã]o\s*(?:\n|:)\s*([A-Z0-9]{2,16}(?:-[A-Z0-9]{2,16})+)/i,
    /\b([A-Z0-9]{4}-[A-Z0-9]{4})\b/i,
  ])
  if (code) out.codigo_verificacao = code[1].toUpperCase()
  return out
}

const parseSaoPauloNfse = (text) => {
  if (!/PREFEITURA DO MUNIC[IÍ]PIO DE S[ÃA]O PAULO/i.test(text) || !/NOTA FISCAL ELETR[ÔO]NICA DE SERVI[ÇC]OS/i.test(text)) return {}
  const out = { ...parseHeaderSaoPaulo(text) }

  const prestadorBlock = section(text, /PRESTADOR DE SERVI[ÇC]OS/i, [/TOMADOR DE SERVI[ÇC]OS/i])
  const tomadorBlock = section(text, /TOMADOR DE SERVI[ÇC]OS/i, [/INTERMEDI[ÁA]RIO DE SERVI[ÇC]OS/i, /DISCRIMINA[ÇC][ÃA]O DE SERVI[ÇC]OS/i])
  const prestador = companyFromSection(prestadorBlock)
  const tomador = companyFromSection(tomadorBlock)
  if (prestador.cnpj) out.cnpj_emitente = prestador.cnpj
  if (prestador.nome) out.nome_emitente = prestador.nome
  if (prestador.inscricaoMunicipal) out.inscricao_municipal_emitente = prestador.inscricaoMunicipal
  if (tomador.cnpj) out.cnpj_intermediario = tomador.cnpj
  if (tomador.nome) out.nome_intermediario = tomador.nome

  const discr = section(text, /DISCRIMINA[ÇC][ÃA]O DE SERVI[ÇC]OS/i, [/VALOR TOTAL DO SERVI[ÇC]O/i, /OUTRAS INFORMA[ÇC][ÕO]ES/i])
  const discrClean = discr.replace(/\s+/g, ' ').trim()
  if (discrClean) out.discriminacao = discrClean.slice(0, 1500)
  const vencimento = first(discr, [/Vencimento\s*[:\-]?\s*(\d{2}\/\d{2}\/\d{4})/i])
  if (vencimento) out.vencimento = normalizeDateBr(vencimento[1])

  const total = first(text, [
    /VALOR TOTAL DO SERVI[ÇC]O\s*=\s*R\$\s*([\d.]+,\d{2})/i,
    /VALOR TOTAL COBRADO\s*=\s*R\$\s*([\d.]+,\d{2})/i,
  ])
  if (total) out.valor_total = String(parseMoneyBr(total[1]))

  const impostosLinha = first(text, [
    /Contribui[cç][aã]o Previdenci[áa]ria\s*-\s*Retida\s*\(R\$\)[^\n]*IRRF\s*\(R\$\)[^\n]*COFINS\s*\(R\$\)[^\n]*PIS\/PASEP\s*\(R\$\)[^\n]*IPI\s*\(R\$\)\s*\n\s*([\d.,]+)\s+([\d.,]+)\s+([\d.,]+)\s+([\d.,]+)\s+([\d.,]+)/i,
  ])
  if (impostosLinha) {
    out.inss_valor = String(parseMoneyBr(impostosLinha[1]) ?? 0)
    out.irrf_valor = String(parseMoneyBr(impostosLinha[2]) ?? 0)
    out.cofins_valor = String(parseMoneyBr(impostosLinha[3]) ?? 0)
    out.pis_valor = String(parseMoneyBr(impostosLinha[4]) ?? 0)
  }

  const csll = first(text, [/Contribui[cç][õo]es Sociais\s*-\s*Retidas\s*\(R\$\)[^\n]*\n\s*([\d.,]+)/i])
  if (csll) out.csll_valor = String(parseMoneyBr(csll[1]) ?? 0)
  const iss = first(text, [
    /Valor Total das Dedu[cç][õo]es\s*\(R\$\)[^\n]*Valor do ISS\s*\(R\$\)[^\n]*\n\s*[\d.,]+\s+[\d.,]+\s+[\d.,]+%\s+([\d.,]+)/i,
    /Valor do ISS\s*\(R\$\)[^\n]*\n[^\n]*?([\d.]+,\d{2})\b/i,
  ])
  if (iss) out.iss_valor = String(parseMoneyBr(iss[1]) ?? 0)

  const pairs = extractLotesProtocolos(discr)
  if (pairs.length === 1) {
    out.lote = pairs[0].lote
    out.protocolo = pairs[0].protocolo
  }
  return out
}

const parseGeneric = (text) => {
  const out = {}
  const number = first(text, [
    /N[uú]mero\s+(?:da\s+)?(?:NFS[-\s]?e|Nota(?:\s+Fiscal)?)\s*[:\-]?\s*(\d{1,15})/i,
    /N[º°o]\s*[:.\-]?\s*(\d{3,15})/i,
  ])
  if (number) out.nota_fiscal = number[1].replace(/^0+/, '') || '0'
  const code = first(text, [/C[oó]digo\s+(?:de\s+)?Verifica[cç][aã]o\s*[:\-]?\s*([A-Z0-9]{2,16}(?:-[A-Z0-9]{2,16})+)/i])
  if (code) out.codigo_verificacao = code[1].toUpperCase()
  const dateTime = first(text, [/(?:Data\s+e\s+Hora\s+de\s+Emiss[aã]o|Emiss[aã]o)\s*[:\-]?\s*(\d{2}[\/-]\d{2}[\/-]\d{4})\s*(\d{2}:\d{2}(?::\d{2})?)/i])
  if (dateTime) { out.data_emissao = normalizeDateBr(dateTime[1]); out.hora_emissao = dateTime[2].slice(0, 5) }
  else {
    const date = first(text, [/(?:Data\s+(?:da\s+)?Emiss[aã]o|Emitida?\s+em)\s*[:\-]?\s*(\d{2}[\/-]\d{2}[\/-]\d{4})/i])
    if (date) out.data_emissao = normalizeDateBr(date[1])
  }
  const total = first(text, [/(?:VALOR TOTAL DO SERVI[ÇC]O|VALOR TOTAL COBRADO|VALOR TOTAL)\s*(?:=|:)?\s*(?:R\$)?\s*([\d.]+,\d{2})/i])
  if (total) out.valor_total = String(parseMoneyBr(total[1]))
  const venc = first(text, [/Vencimento\s*[:\-]?\s*(\d{2}[\/-]\d{2}[\/-]\d{4})/i])
  if (venc) out.vencimento = normalizeDateBr(venc[1])
  const pairs = extractLotesProtocolos(text)
  if (pairs.length === 1) { out.lote = pairs[0].lote; out.protocolo = pairs[0].protocolo }
  return out
}

export const extractNotaFiscalFields = (text) => {
  const source = String(text || '').replace(/\r/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n')
  return { ...parseGeneric(source), ...parseSaoPauloNfse(source) }
}

export const notaFiscalConfidence = (fields = {}) => {
  const weighted = [
    ['nota_fiscal', 2], ['codigo_verificacao', 2], ['data_emissao', 1], ['valor_total', 2],
    ['cnpj_emitente', 1], ['nome_emitente', 1], ['cnpj_intermediario', 1], ['nome_intermediario', 1],
  ]
  return weighted.reduce((sum, [key, weight]) => sum + (fields[key] ? weight : 0), 0)
}
