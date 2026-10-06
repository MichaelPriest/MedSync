import { useRef, useState } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import { AlertCircle, CheckCircle2, FileSearch, ShieldCheck, Upload, X } from 'lucide-react'
import { parseSolusReportText } from '../../lib/conciliacao/pdfSolus'

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString()

const money = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const date = (value) => {
  if (!value) return '—'
  const [ano, mes, dia] = value.split('-')
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : value
}

const sha256File = async (file) => {
  const buffer = await file.arrayBuffer()
  const digest = await crypto.subtle.digest('SHA-256', buffer)
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

const pageLines = async (page) => {
  const content = await page.getTextContent()
  const buckets = []

  content.items.forEach((item) => {
    const text = String(item?.str || '').trim()
    if (!text) return
    const x = Number(item?.transform?.[4] || 0)
    const y = Number(item?.transform?.[5] || 0)
    let bucket = buckets.find((row) => Math.abs(row.y - y) <= 2)
    if (!bucket) {
      bucket = { y, items: [] }
      buckets.push(bucket)
    }
    bucket.items.push({ x, text })
  })

  return buckets
    .sort((a, b) => b.y - a.y)
    .map((row) => row.items.sort((a, b) => a.x - b.x).map((item) => item.text).join(' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
}

export default function ModalImportarPdfSolus({ isOpen, onClose, onConfirm }) {
  const inputRef = useRef(null)
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [fingerprint, setFingerprint] = useState('')
  const [pages, setPages] = useState(0)
  const [loading, setLoading] = useState(false)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')

  if (!isOpen) return null

  const reset = () => {
    setFile(null)
    setPreview(null)
    setFingerprint('')
    setPages(0)
    setProgress('')
    setError('')
    if (inputRef.current) inputRef.current.value = ''
  }

  const close = () => {
    reset()
    onClose?.()
  }

  const parsePdf = async (selected) => {
    setLoading(true)
    setError('')
    setPreview(null)
    try {
      const bytes = new Uint8Array(await selected.arrayBuffer())
      const pdf = await pdfjsLib.getDocument({ data: bytes }).promise
      const lines = []
      let textItemCount = 0

      for (let index = 1; index <= pdf.numPages; index += 1) {
        setProgress(`Lendo camada de texto: página ${index} de ${pdf.numPages}`)
        const page = await pdf.getPage(index)
        const currentLines = await pageLines(page)
        textItemCount += currentLines.length
        lines.push(...currentLines)
      }

      if (textItemCount < 10) {
        throw new Error('O PDF não possui camada de texto suficiente. Este importador não executa OCR automaticamente.')
      }

      setProgress('Validando totais e estrutura Solus...')
      const parsed = parseSolusReportText(lines.join('\n'))
      const hash = await sha256File(selected)

      setPages(pdf.numPages)
      setFingerprint(hash)
      setPreview(parsed)
      if (!parsed.valido) setError('O PDF foi lido, mas há validações obrigatórias divergentes. Revise o preview antes de tentar salvar.')
    } catch (err) {
      console.error('Erro ao importar PDF Solus:', err)
      setError(err?.message || 'Não foi possível processar o PDF Solus.')
    } finally {
      setLoading(false)
      setProgress('')
    }
  }

  const changeFile = async (event) => {
    const selected = event.target.files?.[0]
    if (!selected) return
    if (selected.type !== 'application/pdf' && !selected.name.toLowerCase().endsWith('.pdf')) {
      setError('Selecione um arquivo PDF válido.')
      return
    }
    setFile(selected)
    await parsePdf(selected)
  }

  const confirm = () => {
    if (!preview?.valido || !file || !fingerprint) return
    onConfirm?.({ file, fingerprint, pages, dados: preview })
    close()
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={close} />
      <div className="flex min-h-full items-center justify-center p-4">
        <div className="relative w-full max-w-6xl rounded-2xl bg-white p-6 shadow-2xl">
          <button type="button" onClick={close} className="absolute right-5 top-5 rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700">
            <X className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-3 pr-12">
            <div className="rounded-xl bg-violet-100 p-2.5 text-violet-700">
              <FileSearch className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-gray-900">Importar PDF Solus</h3>
              <p className="text-sm text-gray-500">Faturamento externo: o relatório cria uma nova conciliação e não confirma pagamento.</p>
            </div>
          </div>

          {!preview && (
            <div className="mt-6">
              <div className="rounded-xl border border-violet-200 bg-violet-50 p-4 text-sm text-violet-900">
                O importador usa primeiro a camada de texto do PDF com <strong>pdfjs-dist</strong>. OCR não é executado automaticamente.
              </div>
              <label className="mt-5 block text-sm font-semibold text-gray-700">Arquivo PDF Solus</label>
              <input
                ref={inputRef}
                type="file"
                accept=".pdf,application/pdf"
                onChange={changeFile}
                disabled={loading}
                className="mt-2 w-full rounded-xl border-2 border-dashed border-gray-300 px-4 py-3 file:mr-4 file:rounded-lg file:border-0 file:bg-violet-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-violet-700 hover:file:bg-violet-100"
              />
              {loading && <p className="mt-4 text-sm font-medium text-violet-700">{progress || 'Processando PDF...'}</p>}
            </div>
          )}

          {preview && (
            <div className="mt-6 space-y-5">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl bg-gray-50 p-4"><p className="text-xs text-gray-500">Prestador / CNPJ</p><p className="mt-1 font-semibold">{preview.cnpjPrestador || '—'}</p></div>
                <div className="rounded-xl bg-gray-50 p-4"><p className="text-xs text-gray-500">Operadora</p><p className="mt-1 font-semibold">{preview.operadoraNome || '—'}</p></div>
                <div className="rounded-xl bg-gray-50 p-4"><p className="text-xs text-gray-500">Emissão / vencimento</p><p className="mt-1 font-semibold">{date(preview.dataEmissao)} · {date(preview.vencimento)}</p></div>
                <div className="rounded-xl bg-gray-50 p-4"><p className="text-xs text-gray-500">Nota / páginas</p><p className="mt-1 font-semibold">{preview.nota || '—'} · {pages}</p></div>
              </div>

              <div className="rounded-xl border border-gray-200 p-4">
                <p className="text-sm font-semibold text-gray-900">Lotes identificados</p>
                <p className="mt-2 break-words font-mono text-sm text-gray-700">{preview.lotes.join(' | ') || '—'}</p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <div className="rounded-xl bg-sky-50 p-4"><p className="text-xs text-sky-700">Atendimentos</p><p className="mt-1 text-xl font-bold text-sky-900">{preview.quantidadeAtendimentos || preview.detalhes.length}</p></div>
                <div className="rounded-xl bg-emerald-50 p-4"><p className="text-xs text-emerald-700">TOTAL</p><p className="mt-1 font-bold text-emerald-900">{money(preview.total)}</p></div>
                <div className="rounded-xl bg-emerald-50 p-4"><p className="text-xs text-emerald-700">CRÉDITOS</p><p className="mt-1 font-bold text-emerald-900">{money(preview.creditos)}</p></div>
                <div className="rounded-xl bg-rose-50 p-4"><p className="text-xs text-rose-700">DÉBITOS</p><p className="mt-1 font-bold text-rose-900">{money(preview.debitos)}</p></div>
                <div className="rounded-xl bg-indigo-50 p-4"><p className="text-xs text-indigo-700">LÍQUIDO</p><p className="mt-1 font-bold text-indigo-900">{money(preview.liquido)}</p></div>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <div className="rounded-xl border border-gray-200 p-4">
                  <p className="font-semibold text-gray-900">Tributos e descontos</p>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                    <span>IRRF</span><strong className="text-right">{money(preview.tributos.irrf)}</strong>
                    <span>CSLL</span><strong className="text-right">{money(preview.tributos.csll)}</strong>
                    <span>PIS</span><strong className="text-right">{money(preview.tributos.pis)}</strong>
                    <span>COFINS</span><strong className="text-right">{money(preview.tributos.cofins)}</strong>
                    <span>ISS</span><strong className="text-right">{money(preview.tributos.iss)}</strong>
                    <span>INSS patronal</span><strong className="text-right">{money(preview.tributos.inssPatronal)}</strong>
                    <span>INSS trabalhador</span><strong className="text-right">{money(preview.tributos.inssTrabalhador)}</strong>
                    <span>Glosas identificadas nas linhas</span><strong className="text-right">{money(preview.glosasRelatorio)}</strong>
                    <span>Honorários identificados</span><strong className="text-right">{money(preview.honorarios)}</strong>
                  </div>
                </div>

                <div className="rounded-xl border border-gray-200 p-4">
                  <p className="font-semibold text-gray-900">Validação do relatório</p>
                  <div className="mt-3 space-y-2">
                    {preview.validacoes.map((item) => (
                      <div key={item.id} className="flex items-start gap-2 text-sm">
                        {item.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />}
                        <span className={item.ok ? 'text-gray-700' : item.blocking ? 'font-semibold text-rose-700' : 'text-amber-700'}>{item.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                <div className="flex gap-2">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                  <p><strong>Pagamento pendente.</strong> Vencimento é apenas previsão. Como o campo de recebimento do relatório não está preenchido, a importação não registra valor pago nem data de baixa.</p>
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-gray-200">
                <div className="flex items-center justify-between border-b bg-gray-50 px-4 py-3">
                  <p className="font-semibold text-gray-900">Prévia dos itens</p>
                  <span className="text-xs text-gray-500">{preview.detalhes.length} linhas · {preview.guias.length} guia/conta(s)</span>
                </div>
                <div className="max-h-64 overflow-auto">
                  <table className="w-full min-w-[980px] text-left text-xs">
                    <thead className="sticky top-0 bg-white text-gray-500">
                      <tr><th className="p-3">Prestador</th><th>Guia</th><th>Conta</th><th>Data</th><th>Plano</th><th>Beneficiário</th><th>Proced.</th><th>Qtd.</th><th className="pr-3 text-right">Valor</th></tr>
                    </thead>
                    <tbody>
                      {preview.detalhes.slice(0, 20).map((item, index) => (
                        <tr key={`${item.guia}-${item.conta}-${item.procedimento}-${index}`} className="border-t">
                          <td className="p-3">{item.prestador || '—'}</td><td>{item.guia}</td><td>{item.conta}</td><td>{date(item.dataAtendimento)}</td><td>{item.plano}</td><td>{item.beneficiario}</td><td>{item.procedimento}</td><td>{item.quantidade}</td><td className="pr-3 text-right">{money(item.valor)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {error && <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}

          <div className="mt-6 flex flex-wrap justify-end gap-3">
            {preview && <button type="button" onClick={reset} className="rounded-xl border border-gray-300 px-5 py-2.5 font-medium text-gray-700 hover:bg-gray-50">Trocar PDF</button>}
            <button type="button" onClick={close} className="rounded-xl border border-gray-300 px-5 py-2.5 font-medium text-gray-700 hover:bg-gray-50">Cancelar</button>
            {preview && (
              <button type="button" onClick={confirm} disabled={!preview.valido} className="flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 font-semibold text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50">
                <Upload className="h-4 w-4" /> Usar este PDF
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
