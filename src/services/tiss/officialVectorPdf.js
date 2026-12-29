import { PDFDocument, PDFArray } from 'pdf-lib'

const vectorPages = new WeakMap()
const cache = new Map()
const validIds = new Set([
  'consulta', 'sp-sadt', 'honorarios', 'outras-despesas', 'opme', 'radioterapia',
  'odontologia-inicial', 'analise-conta', 'pagamento-odontologico', 'pagamento',
  'recurso-odontologico', 'resumo-internacao', 'recurso-glosa', 'tratamento-odontologico',
  'quimioterapia', 'comprovante-presencial', 'prorrogacao', 'solicitacao-internacao',
])
export const hasOfficialVector = id => validIds.has(id)
export function markOfficialVectorPage(doc, id) {
  if (!hasOfficialVector(id)) throw new Error('Modelo vetorial TISS indisponível.')
  let pages = vectorPages.get(doc)
  if (!pages) { pages = new Map(); vectorPages.set(doc, pages) }
  const index = doc.internal.getCurrentPageInfo().pageNumber - 1
  if (pages.has(index) && pages.get(index) !== id) throw new Error('Dois modelos na mesma folha TISS.')
  pages.set(index, id)
}
async function loadOfficialVector(id) {
  if (!cache.has(id)) {
    const root = import.meta.env?.BASE_URL || '/'
    cache.set(id, fetch(root + 'tiss/oficial-202511/' + id + '.pdf').then(async response => {
      if (!response.ok) throw new Error('Modelo vetorial TISS indisponível.')
      return new Uint8Array(await response.arrayBuffer())
    }).catch(error => { cache.delete(id); throw error }))
  }
  return cache.get(id)
}

/**
 * Incorpora cada página original como formulário PDF vetorial, por trás
 * dos dados gerados por jsPDF. Preserva fontes, traços, cores, modo de
 * impressão e metadados; reutiliza o mesmo formulário em lotes.
 */
export async function composeOfficialPdf(doc, loadVector = loadOfficialVector) {
  const bytes = new Uint8Array(doc.output('arraybuffer'))
  const marked = vectorPages.get(doc)
  if (!marked?.size) return bytes
  const output = await PDFDocument.load(bytes, { updateMetadata: false })
  const forms = new Map()
  const pages = output.getPages()
  for (const [index, id] of marked) {
    if (!forms.has(id)) {
      const template = await PDFDocument.load(await loadVector(id), { updateMetadata: false })
      if (template.getPageCount() !== 1) throw new Error('Modelo vetorial TISS inválido.')
      const [embedded] = await output.embedPages([template.getPage(0)])
      forms.set(id, embedded)
    }
    const page = pages[index]
    if (!page) throw new Error('Folha vetorial TISS não localizada.')
    const form = forms.get(id)
    const { width, height } = page.getSize()
    if (Math.abs(width / height - form.width / form.height) > .002) throw new Error('Orientação incompatível com o modelo oficial.')
    page.drawPage(form, { x: 0, y: 0, width, height })
    // drawPage acrescenta um fluxo isolado; movê-lo antes do conteúdo
    // existente mantém o formulário atrás dos dados, sem encobri-los.
    const streams = page.node.Contents()
    if (!(streams instanceof PDFArray) || streams.size() < 2) throw new Error('Falha ao compor a folha TISS.')
    const last = streams.size() - 1
    const background = streams.get(last)
    streams.remove(last)
    streams.insert(0, background)
  }
  return output.save()
}

export function officialPdfUrl(bytes) {
  return URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }))
}
export function downloadOfficialPdf(bytes, filename) {
  const url = officialPdfUrl(bytes)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
