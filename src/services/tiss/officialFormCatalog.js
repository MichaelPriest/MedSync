import { hasOfficialVector, markOfficialVectorPage } from './officialVectorPdf.js'
const entries = [
  ['consulta', 'Guia de consulta', 469, true, true],
  ['sp-sadt', 'Guia SP/SADT', 520, true],
  ['honorarios', 'Guia de honorário individual', 474, true, true],
  ['outras-despesas', 'Anexo de outras despesas', 409, true],
  ['opme', 'Anexo de solicitação de OPME', 414],
  ['quimioterapia', 'Anexo de solicitação de quimioterapia', 419],
  ['radioterapia', 'Anexo de solicitação de radioterapia', 427],
  ['odontologia-inicial', 'Anexo de situação inicial odontológica', 434],
  ['analise-conta', 'Demonstrativo de análise de conta médica', 437],
  ['pagamento-odontologico', 'Demonstrativo de pagamento odontológico', 446],
  ['pagamento', 'Demonstrativo de pagamento', 457],
  ['comprovante-presencial', 'Comprovante de presença', 466],
  ['prorrogacao', 'Guia de solicitação de prorrogação de internação', 481, false, true],
  ['recurso-odontologico', 'Guia de recurso de glosa odontológica', 487],
  ['resumo-internacao', 'Guia de resumo de internação', 494],
  ['solicitacao-internacao', 'Guia de solicitação de internação', 505, false, true],
  ['recurso-glosa', 'Guia de recurso de glosa', 513],
  ['tratamento-odontologico', 'Guia de tratamento odontológico', 532],
]
export const OFFICIAL_FORMS = Object.freeze(entries.map(([id, title, page, automatic = false, portrait = false]) => Object.freeze({
  id, title, page, automatic, portrait,
  width: portrait ? 595.32 : 841.92, height: portrait ? 841.92 : 595.32,
  asset: id + '.png', vector: hasOfficialVector(id),
})))
export const officialForm = (id) => OFFICIAL_FORMS.find(form => form.id === id)
export const officialAssetUrl = (form) => (import.meta.env?.BASE_URL || '/') + 'tiss/oficial-202511/' + form.asset

export function xmlLeaves(xml, Parser = globalThis.DOMParser) {
  if (xml.length > 5_000_000 || /<!\s*(DOCTYPE|ENTITY)\b/i.test(xml)) throw new Error('XML muito grande ou com declaração não permitida.')
  if (!Parser) throw new Error('Leitura XML indisponível.')
  const doc = new Parser().parseFromString(xml, 'application/xml')
  if (!doc.documentElement || doc.getElementsByTagName('parsererror').length) throw new Error('XML inválido.')
  const leaves = []
  const walk = (node, path, depth) => {
    if (depth > 80 || leaves.length >= 20_000) throw new Error('XML excede o limite de leitura.')
    const children = Array.from(node.children)
    if (!children.length) {
      const value = node.textContent.trim()
      if (value) leaves.push({ path, value })
      return
    }
    const counts = new Map()
    for (const child of children) {
      const name = child.nodeName
      const count = (counts.get(name) || 0) + 1
      counts.set(name, count)
      walk(child, path + '/' + name + '[' + count + ']', depth + 1)
    }
  }
  walk(doc.documentElement, '/' + doc.documentElement.nodeName + '[1]', 0)
  return leaves
}

export function fitOfficialText(doc, form, field) {
  const { x, y, width, size } = field
  if (![x, y, width, size].every(Number.isFinite) || x < 0 || y < size || y > form.height || width <= 0 || x + width > form.width || size < 4.5 || size > 14) {
    throw new Error('Posição, largura ou tamanho de fonte inválido.')
  }
  const value = String(field.text ?? '').replace(/\s+/g, ' ').trim()
  doc.setFont('helvetica', 'normal')
  let fontSize = size
  doc.setFontSize(fontSize)
  while (doc.getTextWidth(value) > width && fontSize > 4.5) {
    fontSize = Math.max(4.5, fontSize - 0.25)
    doc.setFontSize(fontSize)
  }
  if (doc.getTextWidth(value) <= width) return { text: value, fontSize }
  if (!field.truncate) throw new Error('Texto não cabe no campo. Aumente a largura ou autorize o corte na impressão.')
  const chars = Array.from(value)
  let low = 0, high = chars.length
  while (low < high) {
    const mid = Math.ceil((low + high) / 2)
    if (doc.getTextWidth(chars.slice(0, mid).join('')) <= width) low = mid
    else high = mid - 1
  }
  return { text: chars.slice(0, low).join(''), fontSize }
}

export async function renderOfficialForm(doc, form, pages, loadAsset = async (f) => {
  const response = await fetch(officialAssetUrl(f))
  if (!response.ok) throw new Error('Modelo oficial indisponível.')
  return new Uint8Array(await response.arrayBuffer())
}) {
  if (!officialForm(form.id) || !pages.length) throw new Error('Modelo ou páginas inválidos.')
  const bytes = form.vector ? null : await loadAsset(form)
  if (bytes && (bytes[0] !== 137 || bytes[1] !== 80 || bytes[2] !== 78 || bytes[3] !== 71)) throw new Error('Modelo oficial inválido.')
  const orientation = form.portrait ? 'portrait' : 'landscape'
  for (let index = 0; index < pages.length; index++) {
    if (index) doc.addPage([form.width, form.height], orientation)
    if (form.vector) markOfficialVectorPage(doc, form.id)
    else doc.addImage(bytes, 'PNG', 0, 0, form.width, form.height, 'official-' + form.id, 'FAST')
    doc.setTextColor(0)
    for (const field of pages[index]) {
      const fitted = fitOfficialText(doc, form, field)
      doc.setFontSize(fitted.fontSize)
      if (fitted.text) doc.text(fitted.text, field.x, field.y)
    }
  }
  return doc
}
