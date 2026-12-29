import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { jsPDF } from 'jspdf'
import { OFFICIAL_FORMS, officialForm, officialAssetUrl, xmlLeaves, fitOfficialText, renderOfficialForm } from '../../services/tiss/officialFormCatalog'
import { composeOfficialPdf, downloadOfficialPdf } from '../../services/tiss/officialVectorPdf'
const input = 'w-full rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900'
const button = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40'
const createDoc = form => new jsPDF({ orientation: form.portrait ? 'portrait' : 'landscape', unit: 'pt', format: [form.width, form.height] })

export default function ModelosTiss() {
  const [params, setParams] = useSearchParams()
  const [form, setForm] = useState(() => officialForm(params.get('modelo')) || OFFICIAL_FORMS[0])
  const [pages, setPages] = useState([[]])
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState(-1)
  const [pending, setPending] = useState('')
  const [leaves, setLeaves] = useState([])
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [nextModel, setNextModel] = useState('')
  const fileRef = useRef(null)
  const fields = pages[page]
  const field = fields[selected]
  const hasFields = pages.some(p => p.length)
  const changeModel = id => {
    setForm(officialForm(id)); setPages([[]]); setPage(0); setSelected(-1); setPending(''); setError(''); setNextModel('')
    setParams({ modelo: id })
  }
  const update = value => setPages(old => old.map((p, i) => i === page ? value : p))
  const updateField = (key, value) => update(fields.map((f, i) => i === selected ? { ...f, [key]: value } : f))
  const changePage = i => { setPage(i); setSelected(-1); setError('') }
  async function loadXml(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      if (file.size > 5_000_000) throw new Error('Limite de 5 MB por XML.')
      const bytes = await file.arrayBuffer()
      const header = new TextDecoder().decode(bytes.slice(0, 256))
      const encoding = header.match(/encoding\s*=\s*["']([^"']+)/i)?.[1] || 'utf-8'
      setLeaves(xmlLeaves(new TextDecoder(encoding).decode(bytes)))
      setSearch(''); setError('')
    } catch (e) { setLeaves([]); setError(e.message) }
  }
  function place(event) {
    if (!pending.trim()) return
    const rect = event.currentTarget.getBoundingClientRect()
    const x = Math.min(form.width - 6, Math.max(0, (event.clientX - rect.left) / rect.width * form.width))
    const y = Math.min(form.height - 1, Math.max(7, (event.clientY - rect.top) / rect.height * form.height))
    update([...fields, { text: pending, x, y, width: Math.min(100, form.width - x), size: 7, truncate: false }])
    setSelected(fields.length); setPending('')
  }
  async function save() {
    setBusy(true); setError('')
    try {
      const doc = createDoc(form)
      await renderOfficialForm(doc, form, pages)
      downloadOfficialPdf(await composeOfficialPdf(doc), 'TISS_ANS_202511_' + form.id + '.pdf')
    } catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }
  const matching = leaves.filter(item => (item.path + ' ' + item.value).toLowerCase().includes(search.toLowerCase()))
  const measure = createDoc(form)
  return <div className="mx-auto max-w-screen-2xl space-y-4 p-4 sm:p-6">
    <header><h1 className="text-2xl font-bold">Modelos oficiais TISS</h1><p className="text-sm text-slate-500">ANS · Conteúdo e Estrutura · novembro/2025. Preenchimento assistido para impressão, sem alterar cadastros ou transmitir XML.</p></header>
    <div className="flex flex-wrap gap-2">
      <select aria-label="Modelo oficial" className={input + ' max-w-xl'} value={form.id} onChange={e => hasFields ? setNextModel(e.target.value) : changeModel(e.target.value)}>{OFFICIAL_FORMS.map(f => <option key={f.id} value={f.id}>{f.title} (p. {f.page})</option>)}</select>
      <button className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={busy} onClick={save}>{busy ? 'Gerando…' : 'Baixar PDF'}</button>
    </div>
    <p className="text-sm text-slate-600">{form.traced ? 'PDF vetorial reconstruído do original digitalizado: rótulos em contornos, dados preenchidos selecionáveis, sem imagem de fundo.' : 'PDF vetorial: linhas e fontes da ANS, sem imagem de fundo.'}</p>
    {nextModel && <div className="flex flex-wrap items-center gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Trocar o modelo descarta os campos inseridos. <button className={button} onClick={() => changeModel(nextModel)}>Trocar modelo</button><button className={button} onClick={() => setNextModel('')}>Cancelar</button></div>}
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">{error}</p>}
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <section className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <button className={button} disabled={!page} onClick={() => changePage(page - 1)}>Anterior</button><span className="text-sm">Folha {page + 1} de {pages.length}</span><button className={button} disabled={page === pages.length - 1} onClick={() => changePage(page + 1)}>Próxima</button>
          <button className={button} onClick={() => { setPages([...pages, []]); changePage(pages.length) }}>Adicionar folha</button>
        </div>
        <div className="overflow-auto rounded-lg bg-slate-100 p-2">
          <svg aria-label="Prévia do formulário oficial" viewBox={'0 0 ' + form.width + ' ' + form.height} className="block w-full min-w-[600px] bg-white shadow-sm" style={{ cursor: pending ? 'crosshair' : 'default' }} onClick={place}>
            <image href={officialAssetUrl(form)} width={form.width} height={form.height} />
            {fields.map((f, i) => {
              let fitted
              try { fitted = fitOfficialText(measure, form, f) } catch { fitted = { text: '⚠', fontSize: f.size || 7 } }
              return <g key={i} onClick={event => { if (!pending) { event.stopPropagation(); setSelected(i) } }}>
                <rect x={f.x} y={f.y - f.size} width={f.width} height={f.size + 1} fill={i === selected ? '#dbeafe' : 'transparent'} stroke={i === selected ? '#2563eb' : 'transparent'} strokeWidth=".5" />
                <text x={f.x} y={f.y} fontFamily="Helvetica, Arial, sans-serif" fontSize={fitted.fontSize} fill="black">{fitted.text}</text>
              </g>
            })}
          </svg>
        </div>
      </section>
      <aside className="space-y-4 rounded-xl border bg-white p-4 text-slate-900">
        <div className="space-y-2"><h2 className="font-semibold">1. Escolha o dado</h2>
          <input ref={fileRef} type="file" accept=".xml,text/xml,application/xml" onChange={loadXml} className="hidden" />
          <button className={button} onClick={() => fileRef.current?.click()}>Importar XML local</button>
          {leaves.length > 0 && <><button className={button} onClick={() => { setLeaves([]); setSearch('') }}>Limpar XML</button><input aria-label="Buscar no XML" className={input} placeholder="Buscar campo ou valor" value={search} onChange={e => setSearch(e.target.value)} /><div className="max-h-52 overflow-auto rounded border">{matching.slice(0, 100).map(item => <button key={item.path} className="block w-full break-all border-b p-2 text-left hover:bg-blue-50" onClick={() => setPending(item.value)}><span className="block text-xs text-slate-500">{item.path}</span><span className="text-sm">{item.value}</span></button>)}</div><p className="text-xs">{matching.length} resultados; até 100 exibidos.</p></>}
          <textarea className={input} aria-label="Texto a inserir" placeholder="Digite ou selecione um valor do XML" value={pending} onChange={e => setPending(e.target.value)} />
          <p className="text-xs text-slate-600">2. Clique no formulário no ponto em que o texto deve começar.</p>
        </div>
        <div className="space-y-2 border-t pt-3"><h2 className="font-semibold">3. Ajuste o campo</h2>
          <select aria-label="Campo inserido" className={input} value={selected} onChange={e => setSelected(Number(e.target.value))}><option value={-1}>Selecione um campo</option>{fields.map((f, i) => <option key={i} value={i}>{i + 1}. {f.text.slice(0, 35)}</option>)}</select>
          {field && <><textarea aria-label="Valor do campo" className={input} value={field.text} onChange={e => updateField('text', e.target.value)} />
            <div className="grid grid-cols-2 gap-2">{[['x','Posição X'],['y','Posição Y'],['width','Largura'],['size','Fonte (pt)']].map(([key,label]) => <label key={key} className="text-xs">{label}<input type="number" step=".25" className={input} value={Number(field[key].toFixed(2))} onChange={e => updateField(key, Number(e.target.value))} /></label>)}</div>
            <label className="flex gap-2 text-sm"><input type="checkbox" checked={field.truncate} onChange={e => updateField('truncate', e.target.checked)} /> Permitir corte somente no PDF</label>
            <button className={button} onClick={() => { update(fields.filter((_, i) => i !== selected)); setSelected(-1) }}>Remover campo</button></>}
        </div>
        <p className="text-xs text-slate-500">Confira cada campo e a folha antes de baixar. Dados inseridos ficam apenas nesta tela. O formulário em branco também pode ser baixado.</p>
      </aside>
    </div>
  </div>
}
