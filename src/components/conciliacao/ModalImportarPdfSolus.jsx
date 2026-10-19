import { useRef, useState } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import { AlertCircle, CheckCircle2, FileSearch, ShieldCheck, Upload, X } from 'lucide-react'
import { compararOrigemRelatoriosSolus, dedupePdfTextItemsSolus, parseSolusReportText } from '../../lib/conciliacao/pdfSolus'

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

const pageTextVariants = async (page) => {
  const content = await page.getTextContent()
  const items = dedupePdfTextItemsSolus(content.items)
  const buckets = []
  const nativeLines = []
  let nativeCurrent = []

  items.forEach((item) => {
    const text = String(item?.str || '').trim()
    if (text) {
      const x = Number(item?.transform?.[4] || 0)
      const y = Number(item?.transform?.[5] || 0)
      let bucket = buckets.find((row) => Math.abs(row.y - y) <= 3.5)
      if (!bucket) {
        bucket = { y, items: [] }
        buckets.push(bucket)
      }
      bucket.items.push({ x, text })
      nativeCurrent.push(text)
    }

    if (item?.hasEOL && nativeCurrent.length) {
      nativeLines.push(nativeCurrent.join(' ').replace(/\s+/g, ' ').trim())
      nativeCurrent = []
    }
  })

  if (nativeCurrent.length) {
    nativeLines.push(nativeCurrent.join(' ').replace(/\s+/g, ' ').trim())
  }

  const visualLines = buckets
    .sort((a, b) => b.y - a.y)
    .map((row) => row.items.sort((a, b) => a.x - b.x).map((item) => item.text).join(' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean)

  return {
    visualLines,
    nativeLines: nativeLines.filter(Boolean),
    itemCount: items.length,
    originalItemCount: content.items.length,
    duplicateItemCount: Math.max(0, content.items.length - items.length),
  }
}

const extractionScore = (dados = {}) => {
  const blockingFailures = (dados.validacoes || []).filter((item) => item.blocking && !item.ok).length
  const quantityGap = dados.quantidadeAtendimentos
    ? Math.abs(Number(dados.quantidadeAtendimentos || 0) - Number(dados.detalhes?.length || 0))
    : 0
  const creditsGap = Math.abs(Number(dados.creditos || 0) - Number(dados.somaDetalhes || 0))

  return (
    (dados.valido ? 1000000 : 0)
    - (blockingFailures * 100000)
    - (quantityGap * 1000)
    - Math.round(creditsGap * 100)
    + Number(dados.detalhes?.length || 0)
  )
}

const chooseBestExtraction = (candidates = []) => {
  return [...candidates]
    .filter((item) => item?.dados)
    .sort((a, b) => extractionScore(b.dados) - extractionScore(a.dados))[0] || null
}

export default function ModalImportarPdfSolus({ isOpen, onClose, onConfirm }) {
  const inputRef = useRef(null)
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [fingerprint, setFingerprint] = useState('')
  const [pages, setPages] = useState(0)
  const [arquivos, setArquivos] = useState([])
  const [complementoPreview, setComplementoPreview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')

  if (!isOpen) return null

  const reset = () => {
    setFile(null)
    setPreview(null)
    setFingerprint('')
    setPages(0)
    setArquivos([])
    setComplementoPreview(null)
    setProgress('')
    setError('')
    if (inputRef.current) inputRef.current.value = ''
  }

  const close = () => {
    reset()
    onClose?.()
  }

  const parsePdf = async (selected) => {
    const bytes = new Uint8Array(await selected.arrayBuffer())
    const pdf = await pdfjsLib.getDocument({ data: bytes }).promise
    const visualLines = []
    const nativeLines = []
    let textItemCount = 0
    let duplicateItemCount = 0

    for (let index = 1; index <= pdf.numPages; index += 1) {
      setProgress(`Lendo ${selected.name}: página ${index} de ${pdf.numPages}`)
      const page = await pdf.getPage(index)
      const variants = await pageTextVariants(page)
      textItemCount += variants.itemCount
      duplicateItemCount += variants.duplicateItemCount || 0
      visualLines.push(...variants.visualLines)
      nativeLines.push(...variants.nativeLines)
    }

    if (textItemCount < 10) {
      throw new Error(`${selected.name}: o PDF não possui camada de texto suficiente. Este importador não executa OCR automaticamente.`)
    }

    const candidates = [
      {
        mode: 'visual-coordinates',
        dados: parseSolusReportText(visualLines.join('\n')),
      },
    ]

    if (nativeLines.length) {
      candidates.push({
        mode: 'pdfjs-native-eol',
        dados: parseSolusReportText(nativeLines.join('\n')),
      })
    }

    const best = chooseBestExtraction(candidates)
    const parsed = {
      ...(best?.dados || candidates[0].dados),
      extractionMode: best?.mode || 'visual-coordinates',
      duplicateTextItemsRemoved: duplicateItemCount,
      extractionCandidates: candidates.map((candidate) => ({
        mode: candidate.mode,
        valido: Boolean(candidate.dados?.valido),
        detalhes: candidate.dados?.detalhes?.length || 0,
        quantidadeAtendimentos: candidate.dados?.quantidadeAtendimentos || 0,
        somaDetalhes: candidate.dados?.somaDetalhes || 0,
        creditos: candidate.dados?.creditos || 0,
      })),
    }

    const hash = await sha256File(selected)
    return { file: selected, fingerprint: hash, pages: pdf.numPages, dados: parsed }
  }

  const changeFile = async (event) => {
    const selectedFiles = Array.from(event.target.files || [])
    if (!selectedFiles.length) return

    const invalid = selectedFiles.find((selected) => selected.type !== 'application/pdf' && !selected.name.toLowerCase().endsWith('.pdf'))
    if (invalid) {
      setError(`${invalid.name}: selecione somente arquivos PDF válidos.`)
      return
    }

    setLoading(true)
    setError('')
    setPreview(null)
    setComplementoPreview(null)
    try {
      const parsedFiles = []
      for (const selected of selectedFiles) {
        parsedFiles.push(await parsePdf(selected))
      }

      const producoes = parsedFiles.filter((item) => item.dados?.tipoRelatorio === 'producao_atendimentos')
      const complementos = parsedFiles.filter((item) => item.dados?.tipoRelatorio === 'complemento_faturamento_garantido')

      if (producoes.length !== 1) {
        throw new Error(producoes.length === 0
          ? 'Nenhum relatório de produção com atendimentos/guias foi identificado.'
          : 'Mais de um relatório de produção foi identificado. Selecione apenas uma produção por conciliação.')
      }
      if (complementos.length > 1) {
        throw new Error('Mais de um relatório de faturamento garantido foi identificado. Selecione apenas o complemento da mesma competência.')
      }

      const producao = producoes[0]
      const complemento = complementos[0] || null
      const descreverFalhas = (dados) => (dados?.validacoes || [])
        .filter((item) => item.blocking && !item.ok)
        .map((item) => {
          const valores = item.esperado !== undefined || item.encontrado !== undefined
            ? ` (esperado: ${item.esperado ?? '—'}; encontrado: ${item.encontrado ?? '—'})`
            : ''
          return `${item.label}${valores}`
        })
        .join('; ')

      if (!producao.dados?.valido) {
        throw new Error(`O relatório de produção possui validações obrigatórias divergentes: ${descreverFalhas(producao.dados) || 'falha não identificada'}.`)
      }
      if (complemento && !complemento.dados?.valido) {
        throw new Error(`O relatório de faturamento garantido possui validações obrigatórias divergentes: ${descreverFalhas(complemento.dados) || 'falha não identificada'}.`)
      }
      if (complemento) {
        const origem = compararOrigemRelatoriosSolus(producao.dados, complemento.dados)
        if (!origem.valido) {
          const v = origem.valores
          const detalhes = origem.divergencias.map((campo) => {
            if (campo === 'unidade/CNPJ do prestador') return `unidade: ${v.cnpjPrestadorProducao || '—'} x ${v.cnpjPrestadorComplemento || '—'}`
            if (campo === 'operadora') return `operadora: ${v.operadoraCnpjProducao || v.operadoraNomeProducao || '—'} x ${v.operadoraCnpjComplemento || v.operadoraNomeComplemento || '—'}`
            if (campo === 'data de emissão') return `emissão: ${v.dataEmissaoProducao || '—'} x ${v.dataEmissaoComplemento || '—'}`
            if (campo === 'vencimento') return `vencimento: ${v.vencimentoProducao || '—'} x ${v.vencimentoComplemento || '—'}`
            return campo
          }).join('; ')
          throw new Error(`Os PDFs foram reconhecidos, mas existe divergência real entre eles: ${detalhes}.`)
        }
      }

      setProgress('Validando totais e estrutura Solus...')
      setArquivos(parsedFiles)
      setFile(producao.file)
      setFingerprint(producao.fingerprint)
      setPages(producao.pages)
      setPreview(producao.dados)
      setComplementoPreview(complemento?.dados || null)
    } catch (err) {
      console.error('Erro ao importar PDF Solus:', err)
      setError(err?.message || 'Não foi possível processar os PDFs Solus.')
      setArquivos([])
    } finally {
      setLoading(false)
      setProgress('')
    }
  }

  const confirm = () => {
    if (!preview?.valido || !file || !fingerprint) return
    const producao = arquivos.find((item) => item.dados?.tipoRelatorio === 'producao_atendimentos')
    const complemento = arquivos.find((item) => item.dados?.tipoRelatorio === 'complemento_faturamento_garantido') || null
    onConfirm?.({
      file: producao?.file || file,
      fingerprint: producao?.fingerprint || fingerprint,
      pages: producao?.pages || pages,
      dados: producao?.dados || preview,
      arquivos,
      complemento,
    })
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
                Selecione o relatório de produção e, quando existir, o relatório de complemento do faturamento garantido. A classificação é feita pelo <strong>conteúdo</strong>, nunca pelo nome “01/02” do arquivo. O importador usa a camada de texto com <strong>pdfjs-dist</strong>; OCR não é executado automaticamente.
              </div>
              <label className="mt-5 block text-sm font-semibold text-gray-700">Relatórios PDF Solus</label>
              <input
                ref={inputRef}
                type="file"
                multiple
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
                <p className="text-sm font-semibold text-gray-900">Relatórios identificados pelo conteúdo</p>
                <div className="mt-2 grid gap-2 md:grid-cols-2">
                  <div className="rounded-lg bg-sky-50 p-3 text-sm text-sky-900">
                    <strong>Produção / atendimentos</strong>
                    <p className="mt-1">{arquivos.find((item) => item.dados?.tipoRelatorio === 'producao_atendimentos')?.file?.name || '—'}</p>
                    <p className="mt-1 break-words font-mono text-xs">{preview.lotes.join(' | ') || 'Lotes não informados'}</p>
                  </div>
                  <div className={`rounded-lg p-3 text-sm ${complementoPreview ? 'bg-violet-50 text-violet-900' : 'bg-gray-50 text-gray-600'}`}>
                    <strong>Complemento faturamento garantido</strong>
                    <p className="mt-1">{arquivos.find((item) => item.dados?.tipoRelatorio === 'complemento_faturamento_garantido')?.file?.name || 'Não selecionado'}</p>
                    {complementoPreview && <p className="mt-1 font-semibold">{money(complementoPreview.total)}</p>}
                  </div>
                </div>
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
