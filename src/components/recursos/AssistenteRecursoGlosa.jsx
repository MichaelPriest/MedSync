import { useMemo, useState } from 'react'
import { Sparkles, ClipboardList } from 'lucide-react'
import { sugerirRecursoGlosa } from '../../utils/assistenteRecursoGlosa'

const labels = { favoravel: 'Indício favorável', documentacao: 'Documentação pendente', divergencia: 'Divergência de valor', revisar: 'Revisão necessária' }
const styles = { favoravel: 'bg-emerald-50 text-emerald-800', documentacao: 'bg-amber-50 text-amber-800', divergencia: 'bg-red-50 text-red-800', revisar: 'bg-slate-100 text-slate-700' }
const moeda = n => n === null || n === undefined ? '—' : Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const PAGE_SIZE = 15

export default function AssistenteRecursoGlosa({ rows, glosas, onAplicar }) {
  const [filter, setFilter] = useState('todos')
  const [page, setPage] = useState(0)
  const entries = useMemo(() => {
    const byId = new Map(glosas.map(g => [g.id, g]))
    return rows.filter(row => byId.has(row.id)).map(row => ({ row, ...sugerirRecursoGlosa(row, byId.get(row.id)) }))
  }, [rows, glosas])
  const totals = entries.reduce((acc, item) => ({ ...acc, [item.status]: (acc[item.status] || 0) + 1 }), {})
  const filtered = entries.filter(item => filter === 'todos' || item.status === filter)
  const maxPage = Math.max(0, Math.ceil(filtered.length / PAGE_SIZE) - 1)
  const currentPage = Math.min(page, maxPage)
  if (!entries.length) return null
  return (
    <section className="rounded-lg border border-violet-200 bg-white p-3 space-y-3" aria-label="Assistente inteligente de recursos">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-violet-900 flex items-center gap-2"><Sparkles className="h-4 w-4" /> Assistente inteligente de recursos</h3>
        <span className="text-xs text-gray-600">Motor local · Sem API externa</span>
      </div>
      <p className="text-xs text-gray-600">Revise os indícios e a documentação antes de aproveitar uma minuta. O assistente não aceita, registra nem transmite recursos; as sugestões usam regras e dados existentes, não um modelo generativo.</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar recomendações">
        {['todos', ...Object.keys(labels)].map(key => (
          <button key={key} type="button" aria-pressed={filter === key} onClick={() => { setFilter(key); setPage(0) }}
            className={'rounded-md border px-2.5 py-1.5 text-xs ' + (filter === key ? 'border-violet-500 bg-violet-50 text-violet-800' : 'border-gray-200 bg-white text-gray-700')}>
            {key === 'todos' ? 'Todos' : labels[key]} ({key === 'todos' ? entries.length : totals[key] || 0})
          </button>
        ))}
      </div>
      {filtered.length === 0 && <p className="text-xs text-gray-500">Nenhuma glosa nessa classificação.</p>}
      <div className="divide-y rounded-lg border">
        {filtered.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE).map(item => (
          <details key={item.id} className="p-3">
            <summary className="cursor-pointer text-xs">
              <span className="font-semibold mr-2">Guia {item.row.guia || 'não informada'}</span>
              <span className={'rounded px-2 py-1 mr-2 ' + styles[item.status]}>{item.titulo}</span>
              <span className="font-medium text-red-700">{moeda(item.row.glosa)}</span>
              <div className="mt-1 text-gray-500">Motivos {item.codes.join(', ') || 'não informados'} · {item.row.codigo || 'sem procedimento'}</div>
            </summary>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <div className="text-xs"><h4 className="font-semibold mb-1">Evidências disponíveis</h4>
                {item.evidencias.length ? <ul className="list-disc pl-4 space-y-1">{item.evidencias.map(e => <li key={e}>{e}</li>)}</ul> : <p>Sem evidências suficientes.</p>}
              </div>
              <div className="text-xs"><h4 className="font-semibold mb-1">Conferências necessárias</h4>
                {item.pendencias.length ? <ul className="list-disc pl-4 space-y-1">{item.pendencias.map(e => <li key={e}>{e}</li>)}</ul> : <p>Confira os documentos antes da decisão.</p>}
              </div>
            </div>
            <div className="mt-3 rounded-md bg-gray-50 p-3">
              <h4 className="text-xs font-semibold mb-1">Minuta de justificativa</h4>
              <p className="text-xs text-gray-700 break-words">{item.justificativa}</p>
              <button type="button" disabled={!onAplicar || item.status === 'divergencia'} onClick={() => onAplicar({ glosaId: item.id, texto: item.justificativa })}
                className="mt-2 flex items-center gap-1 rounded-md bg-violet-600 px-3 py-1.5 text-xs text-white disabled:opacity-50">
                <ClipboardList className="h-3.5 w-3.5" /> Preencher justificativa para revisão
              </button>
              {item.status === 'divergencia' && <p className="mt-1 text-xs text-gray-600">Revise a diferença de valor antes de preparar um recurso.</p>}
            </div>
          </details>
        ))}
      </div>
      {maxPage > 0 && <div className="flex justify-between items-center text-xs">
        <button type="button" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)} className="rounded border px-3 py-1 disabled:opacity-40">Anterior</button>
        <span>Página {currentPage + 1} de {maxPage + 1}</span>
        <button type="button" disabled={currentPage >= maxPage} onClick={() => setPage(currentPage + 1)} className="rounded border px-3 py-1 disabled:opacity-40">Próxima</button>
      </div>}
    </section>
  )
}
