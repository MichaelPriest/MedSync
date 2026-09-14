const parseMoney = (value) => {
  const raw = String(value ?? '').trim().replace(/R\$/gi, '').replace(/\s/g, '')
  if (!raw) return 0
  if (raw.includes(',') && raw.includes('.')) return Number(raw.replace(/\./g, '').replace(',', '.')) || 0
  if (raw.includes(',')) return Number(raw.replace(',', '.')) || 0
  return Number(raw) || 0
}

const normalizeDate = (value) => {
  const raw = String(value || '').trim()
  if (!raw) return ''
  const ofx = raw.match(/^(\d{4})(\d{2})(\d{2})/)
  if (ofx) return `${ofx[1]}-${ofx[2]}-${ofx[3]}`
  const br = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
  if (br) return `${br[3]}-${br[2]}-${br[1]}`
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/)
  return iso ? `${iso[1]}-${iso[2]}-${iso[3]}` : raw
}

const getTag = (block, tag) => {
  const xml = String(block || '').match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'))
  if (xml) return xml[1].trim()
  const sgml = String(block || '').match(new RegExp(`<${tag}[^>]*>\\s*([^<\\r\\n]+)`, 'i'))
  return sgml ? sgml[1].trim() : ''
}

export const parseOfxBancario = (text) => {
  const source = String(text || '')
  const blocks = source.match(/<STMTTRN>[\s\S]*?(?:<\/STMTTRN>|(?=<STMTTRN>|<\/BANKTRANLIST>|$))/gi) || []
  return blocks.map((block, index) => {
    const valor = parseMoney(getTag(block, 'TRNAMT'))
    return {
      id: `ofx-${getTag(block, 'FITID') || index + 1}`,
      data: normalizeDate(getTag(block, 'DTPOSTED')),
      valor,
      descricao: getTag(block, 'MEMO') || getTag(block, 'NAME') || getTag(block, 'TRNTYPE'),
      documento: getTag(block, 'CHECKNUM') || getTag(block, 'REFNUM') || getTag(block, 'FITID'),
      origem: 'OFX',
    }
  }).filter((item) => item.data && item.valor > 0)
}

const onlyDigits = (value) => String(value || '').replace(/\D/g, '')
const amountFromCents = (value) => {
  const digits = onlyDigits(value)
  return digits ? Number(digits) / 100 : 0
}

export const parseCnabBancario = (text) => {
  const lines = String(text || '').split(/\r?\n/).filter(Boolean)
  const cnab240 = lines.some((line) => line.length >= 240 && line.length < 400)
  const cnab400 = !cnab240 && lines.some((line) => line.length >= 400)
  if (!cnab240 && !cnab400) return []

  if (cnab240) {
    return lines.flatMap((line, index) => {
      if (line.length < 240 || line[13] !== '3') return []
      const segment = line[13 + 1]
      if (!['A', 'J', 'O'].includes(segment)) return []
      const dateRaw = line.slice(93, 101)
      const valueRaw = line.slice(119, 134)
      const valor = amountFromCents(valueRaw)
      if (!valor) return []
      const dd = dateRaw.slice(0, 2); const mm = dateRaw.slice(2, 4); const yyyy = dateRaw.slice(4, 8)
      return [{
        id: `cnab240-${index + 1}`,
        data: /^\d{8}$/.test(dateRaw) ? `${yyyy}-${mm}-${dd}` : '',
        valor,
        descricao: line.slice(43, 73).trim() || line.slice(176, 201).trim(),
        documento: line.slice(73, 93).trim(),
        origem: 'CNAB240',
      }]
    }).filter((item) => item.data && item.valor > 0)
  }

  return lines.flatMap((line, index) => {
    if (line.length < 400 || line[0] !== '1') return []
    const valor = amountFromCents(line.slice(152, 165))
    const dateRaw = line.slice(110, 116)
    if (!valor || !/^\d{6}$/.test(dateRaw)) return []
    const dd = dateRaw.slice(0, 2); const mm = dateRaw.slice(2, 4); const yy = Number(dateRaw.slice(4, 6)); const yyyy = yy >= 70 ? 1900 + yy : 2000 + yy
    return [{
      id: `cnab400-${index + 1}`,
      data: `${yyyy}-${mm}-${dd}`,
      valor,
      descricao: line.slice(37, 62).trim(),
      documento: line.slice(62, 72).trim(),
      origem: 'CNAB400',
    }]
  }).filter((item) => item.data && item.valor > 0)
}

export const detectarFormatoExtrato = (fileName, text) => {
  const lower = String(fileName || '').toLowerCase()
  const source = String(text || '').toUpperCase()
  if (lower.endsWith('.ofx') || source.includes('<OFX>') || source.includes('<STMTTRN>')) return 'OFX'
  if (lower.endsWith('.ret') || lower.endsWith('.cnab') || source.split(/\r?\n/).some((line) => line.length >= 240)) return 'CNAB'
  return 'CSV'
}
