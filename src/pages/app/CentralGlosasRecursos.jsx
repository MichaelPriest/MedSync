import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, FileWarning, RefreshCw, Search, ShieldCheck } from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import { montarCentralGlosas, totaisCentralGlosas } from '../../lib/operacao/centralGlosas'

const dinheiro = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

const ROTULOS = {
  glosa_sem_recurso: 'Sem recurso',
  recurso_em_andamento: 'Recurso em andamento',
  parcialmente_deferido: 'Parcialmente deferido',
  deferido: 'Deferido',
  indeferido: 'Indeferido',
  recurso_concluido: 'Recurso concluído',
}

export default function CentralGlosasRecursos() {
  const { tenantAtual } = useTenant()
  const [loading, setLoading] = useState(false)
  const [glosas, setGlosas] = useState([])
  const [recursos, setRecursos] = useState([])
  const [conciliacoes, setConciliacoes] = useState([])
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState('todos')

  const carregar = async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    const [g, r, c] = await Promise.all([
      supabase.from('glosas').select('*').eq('tenant_id', tenantAtual.id).order('created_at', { ascending: false }).limit(1000),
      supabase.from('recursos').select('*').eq('tenant_id', tenantAtual.id).order('created_at', { ascending: false }).limit(1000),
      supabase.from('conciliacoes').select('id,numero_lote,protocolo,competencia,valor_cobrado,valor_glosa,unidades(nome),convenios(nome)').eq('tenant_id', tenantAtual.id).limit(1000),
    ])
    if (g.error) console.error('Erro ao carregar glosas:', g.error)
    if (r.error) console.error('Erro ao carregar recursos:', r.error)
    if (c.error) console.error('Erro ao carregar conciliações:', c.error)
    setGlosas(g.data || [])
    setRecursos(r.data || [])
    setConciliacoes(c.data || [])
    setLoading(false)
  }

  useEffect(() => { carregar() }, [tenantAtual?.id])

  const itens = useMemo(() => montarCentralGlosas({ glosas, recursos, conciliacoes }), [glosas, recursos, conciliacoes])
  const totais = useMemo(() => totaisCentralGlosas(itens), [itens])

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return itens.filter((item) => {
      if (filtro !== 'todos' && item.etapa !== filtro) return false
      if (!termo) return true
      const c = item.conciliacao || {}
      return [item.glosa?.codigo_glosa, item.glosa?.descricao, c.numero_lote, c.protocolo, c.convenios?.nome, c.unidades?.nome]
        .some((value) => String(value || '').toLowerCase().includes(termo))
    })
  }, [itens, busca, filtro])

  return <div className="min-h-screen bg-gray-50 p-4 md:p-6">
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Central de Glosas e Recursos</h1>
          <p className="mt-1 text-sm text-gray-500">Visão operacional somente leitura. Valores deferidos representam decisão do recurso e não comprovam recebimento financeiro.</p>
        </div>
        <button type="button" onClick={carregar} className="inline-flex items-center gap-2 rounded-xl border bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Atualizar</button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border bg-white p-4 shadow-sm"><p className="text-xs font-medium uppercase tracking-wide text-gray-500">Total glosado</p><p className="mt-1 text-2xl font-bold text-gray-900">{dinheiro(totais.total_glosado)}</p></div>
        <div className="rounded-2xl border border-sky-100 bg-sky-50 p-4"><p className="text-xs font-medium uppercase tracking-wide text-sky-600">Em recurso</p><p className="mt-1 text-2xl font-bold text-sky-700">{totais.em_recurso}</p></div>
        <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4"><p className="text-xs font-medium uppercase tracking-wide text-emerald-600">Deferido em recurso</p><p className="mt-1 text-2xl font-bold text-emerald-700">{dinheiro(totais.total_deferido)}</p></div>
        <div className="rounded-2xl border border-rose-100 bg-rose-50 p-4"><p className="text-xs font-medium uppercase tracking-wide text-rose-600">Saldo glosado administrativo</p><p className="mt-1 text-2xl font-bold text-rose-700">{dinheiro(totais.saldo_glosa_administrativo)}</p></div>
      </div>

      <div className="flex flex-col gap-3 md:flex-row">
        <div className="relative flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" /><input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por código, lote, protocolo, convênio ou unidade" className="w-full rounded-xl border bg-white py-2.5 pl-9 pr-3 text-sm shadow-sm outline-none focus:border-sky-500" /></div>
        <select value={filtro} onChange={(e) => setFiltro(e.target.value)} className="rounded-xl border bg-white px-3 py-2.5 text-sm shadow-sm">
          <option value="todos">Todas as etapas</option>
          {Object.entries(ROTULOS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>

      <div className="space-y-3">
        {filtrados.map((item) => {
          const c = item.conciliacao || {}
          const semRecurso = item.etapa === 'glosa_sem_recurso'
          const concluido = ['deferido', 'indeferido', 'parcialmente_deferido', 'recurso_concluido'].includes(item.etapa)
          return <div key={item.glosa.id} className="rounded-2xl border bg-white p-4 shadow-sm">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${semRecurso ? 'bg-rose-100 text-rose-700' : concluido ? 'bg-emerald-100 text-emerald-700' : 'bg-sky-100 text-sky-700'}`}>{ROTULOS[item.etapa] || item.etapa}</span>
                  {semRecurso ? <AlertTriangle className="h-4 w-4 text-rose-500" /> : concluido ? <CheckCircle2 className="h-4 w-4 text-emerald-500" /> : <ShieldCheck className="h-4 w-4 text-sky-500" />}
                </div>
                <p className="mt-2 font-semibold text-gray-900">{c.convenios?.nome || 'Convênio'} · Lote {c.numero_lote || '—'} · Protocolo {c.protocolo || '—'}</p>
                <p className="mt-1 text-sm text-gray-500">Glosa {item.glosa.codigo_glosa || 'sem código'}{item.glosa.descricao ? ` · ${item.glosa.descricao}` : ''}</p>
                <p className="mt-1 text-xs text-gray-400">{c.unidades?.nome || 'Unidade não informada'} · {item.recursos.length} recurso(s) vinculado(s)</p>
              </div>
              <div className="grid grid-cols-2 gap-3 text-right sm:grid-cols-4 lg:min-w-[520px]">
                <div><p className="text-xs text-gray-400">Glosa</p><p className="font-semibold text-gray-900">{dinheiro(item.valor_glosa)}</p></div>
                <div><p className="text-xs text-gray-400">Recursado</p><p className="font-semibold text-sky-700">{dinheiro(item.valor_solicitado)}</p></div>
                <div><p className="text-xs text-gray-400">Deferido</p><p className="font-semibold text-emerald-700">{dinheiro(item.valor_deferido)}</p></div>
                <div><p className="text-xs text-gray-400">Saldo administrativo</p><p className="font-semibold text-rose-700">{dinheiro(item.saldo_glosa_administrativo)}</p></div>
              </div>
            </div>
            {c.id && <div className="mt-3 flex flex-wrap gap-2 border-t pt-3"><Link to={`/conciliacao/detalhes/${c.id}`} className="rounded-lg border px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50">Abrir conciliação</Link><Link to={`/conciliacao/recursos/${c.id}`} className="rounded-lg border px-3 py-1.5 text-xs font-medium text-sky-700 hover:bg-sky-50">Abrir recursos</Link></div>}
          </div>
        })}
        {!loading && !filtrados.length && <div className="rounded-2xl border bg-white p-10 text-center text-sm text-gray-500"><FileWarning className="mx-auto mb-3 h-8 w-8 text-gray-300" />Nenhuma glosa encontrada para os filtros atuais.</div>}
      </div>
    </div>
  </div>
}
