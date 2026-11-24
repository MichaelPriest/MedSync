import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, Filter, RefreshCw, Search } from 'lucide-react'
import { GlosaGuiaIcon as FileWarning, GuiaAutorizadaIcon as ShieldCheck, GlosaGuiaIcon } from '../../components/layout/MedSyncTissIcons'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import { montarCentralGlosas, totaisCentralGlosas } from '../../lib/operacao/centralGlosas'
import DataTable from '../../components/ui/DataTable'

const dinheiro = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

const ROTULOS = {
  glosa_sem_recurso: 'Sem recurso',
  recurso_em_andamento: 'Recurso em andamento',
  parcialmente_deferido: 'Parcialmente deferido',
  deferido: 'Deferido',
  indeferido: 'Indeferido',
  recurso_concluido: 'Recurso concluído',
}

const statusClasses = (etapa) => {
  if (etapa === 'glosa_sem_recurso') return 'border-rose-200 bg-rose-50 text-rose-700'
  if (['deferido', 'indeferido', 'parcialmente_deferido', 'recurso_concluido'].includes(etapa)) return 'border-emerald-200 bg-emerald-50 text-emerald-700'
  return 'border-sky-200 bg-sky-50 text-sky-700'
}

export default function CentralGlosasRecursos() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState('')
  const requestRef = useRef(0)
  const [glosas, setGlosas] = useState([])
  const [recursos, setRecursos] = useState([])
  const [conciliacoes, setConciliacoes] = useState([])
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState('todos')

  const carregar = async () => {
    const request = ++requestRef.current
    setGlosas([]); setRecursos([]); setConciliacoes([])
    setErro('')
    if (!tenantAtual?.id) { setLoading(false); return }
    setLoading(true)
    const paginar = async criarConsulta => {
      const rows = []
      const pageSize = 500
      for (let offset = 0; ; offset += pageSize) {
        if (request !== requestRef.current) return []
        let query = criarConsulta()
        if (unidadeAtual?.id) query = query.eq('unidade_id', unidadeAtual.id)
        const { data, error } = await query.order('id').range(offset, offset + pageSize - 1)
        if (error) throw error
        rows.push(...(data || []))
        if ((data || []).length < pageSize) return rows
      }
    }
    try {
      const [g,r,c] = await Promise.all([
        paginar(() => supabase.from('glosas').select('*').eq('tenant_id',tenantAtual.id)),
        paginar(() => supabase.from('recursos').select('*').eq('tenant_id',tenantAtual.id)),
        paginar(() => supabase.from('conciliacoes').select('id,numero_lote,protocolo,data_competencia,valor_cobrado,valor_glosa,unidades(nome),convenios(nome)').eq('tenant_id',tenantAtual.id)),
      ])
      if (request === requestRef.current) { setGlosas(g); setRecursos(r); setConciliacoes(c) }
    } catch (error) {
      if (request === requestRef.current) { setGlosas([]); setRecursos([]); setConciliacoes([]); setErro(error.message || 'Falha ao carregar os dados.'); }
    } finally {
      if (request === requestRef.current) setLoading(false)
    }
  }

  useEffect(() => { void carregar(); return () => { requestRef.current += 1 } }, [tenantAtual?.id, unidadeAtual?.id])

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

  const columns = useMemo(() => [
    {
      accessorKey: 'etapa',
      header: 'Situação',
      cell: ({ row }) => {
        const item = row.original
        const concluido = ['deferido', 'indeferido', 'parcialmente_deferido', 'recurso_concluido'].includes(item.etapa)
        const Icon = item.etapa === 'glosa_sem_recurso' ? AlertTriangle : concluido ? CheckCircle2 : ShieldCheck
        return <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${statusClasses(item.etapa)}`}><Icon className="h-3.5 w-3.5" />{ROTULOS[item.etapa] || item.etapa}</span>
      },
    },
    {
      id: 'conciliacao',
      accessorFn: (item) => `${item.conciliacao?.convenios?.nome || ''} ${item.conciliacao?.numero_lote || ''} ${item.conciliacao?.protocolo || ''}`,
      header: 'Conciliação',
      cell: ({ row }) => {
        const c = row.original.conciliacao || {}
        return <div><p className="font-semibold text-gray-900">{c.convenios?.nome || 'Convênio'} · Lote {c.numero_lote || '—'}</p><p className="mt-1 text-xs text-gray-500">Protocolo {c.protocolo || '—'} · {c.unidades?.nome || 'Unidade não informada'}</p></div>
      },
    },
    {
      id: 'glosa',
      accessorFn: (item) => `${item.glosa?.codigo_glosa || ''} ${item.glosa?.descricao || ''}`,
      header: 'Glosa',
      cell: ({ row }) => <div><p className="font-medium text-gray-800">Código {row.original.glosa?.codigo_glosa || '—'}</p><p className="mt-1 max-w-sm text-xs text-gray-500">{row.original.glosa?.descricao || 'Sem descrição'}</p><p className="mt-1 text-[11px] text-gray-400">{row.original.recursos.length} recurso(s) vinculado(s)</p></div>,
    },
    {
      accessorKey: 'valor_glosa',
      header: 'Glosa',
      meta: { align: 'right' },
      cell: ({ getValue }) => <span className="font-medium text-gray-900">{dinheiro(getValue())}</span>,
    },
    {
      accessorKey: 'valor_solicitado',
      header: 'Recursado',
      meta: { align: 'right' },
      cell: ({ getValue }) => <span className="font-medium text-sky-700">{dinheiro(getValue())}</span>,
    },
    {
      accessorKey: 'valor_deferido',
      header: 'Deferido',
      meta: { align: 'right' },
      cell: ({ getValue }) => <span className="font-medium text-emerald-700">{dinheiro(getValue())}</span>,
    },
    {
      accessorKey: 'saldo_glosa_administrativo',
      header: 'Saldo administrativo',
      meta: { align: 'right' },
      cell: ({ getValue }) => <span className="font-medium text-rose-700">{dinheiro(getValue())}</span>,
    },
    {
      id: 'acoes',
      header: 'Ações',
      enableSorting: false,
      meta: { align: 'right' },
      cell: ({ row }) => {
        const c = row.original.conciliacao || {}
        if (!c.id) return <span className="text-xs text-gray-400">Sem vínculo</span>
        return <div className="flex flex-wrap justify-end gap-2"><Link to={`/conciliacao/detalhes/${c.id}`} className="rounded-lg border px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50">Conciliação</Link><Link to={`/conciliacao/recursos/${c.id}`} className="rounded-lg border px-3 py-1.5 text-xs font-medium text-sky-700 hover:bg-sky-50">Recursos</Link></div>
      },
    },
  ], [])

  return <div className="min-h-screen bg-gray-50 p-4 md:p-6">
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2"><GlosaGuiaIcon className="h-7 w-7 shrink-0 text-blue-700 dark:text-blue-300"/>Central de Glosas e Recursos</h1>
          <p className="mt-1 text-sm text-gray-500">Visão operacional somente leitura. Valores deferidos representam decisão do recurso e não comprovam recebimento financeiro.</p>
        </div>
        <button type="button" disabled={loading} onClick={carregar} className="inline-flex items-center gap-2 rounded-xl border bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Atualizar</button>
      </div>

      {erro && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">Não foi possível carregar os dados: {erro}. Os indicadores não estão disponíveis. <button type="button" onClick={carregar} className="font-semibold underline">Tentar novamente</button></div>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border bg-white p-4 shadow-sm"><p className="text-xs font-medium uppercase tracking-wide text-gray-500">Total glosado</p><p className="mt-1 text-2xl font-bold text-gray-900">{erro || loading ? '—' : dinheiro(totais.total_glosado)}</p></div>
        <div className="rounded-2xl border border-sky-100 bg-sky-50 p-4"><p className="text-xs font-medium uppercase tracking-wide text-sky-600">Em recurso</p><p className="mt-1 text-2xl font-bold text-sky-700">{erro || loading ? '—' : totais.em_recurso}</p></div>
        <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4"><p className="text-xs font-medium uppercase tracking-wide text-emerald-600">Deferido em recurso</p><p className="mt-1 text-2xl font-bold text-emerald-700">{erro || loading ? '—' : dinheiro(totais.total_deferido)}</p></div>
        <div className="rounded-2xl border border-rose-100 bg-rose-50 p-4"><p className="text-xs font-medium uppercase tracking-wide text-rose-600">Saldo glosado administrativo</p><p className="mt-1 text-2xl font-bold text-rose-700">{erro || loading ? '—' : dinheiro(totais.saldo_glosa_administrativo)}</p></div>
      </div>

      <div data-manual-id="glosas-recursos-filtros" className="flex flex-col gap-3 md:flex-row">
        <div className="relative flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" /><input data-manual-id="glosas-recursos-busca" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por código, lote, protocolo, convênio ou unidade" className="w-full rounded-xl border bg-white py-2.5 pl-9 pr-3 text-sm shadow-sm outline-none focus:border-sky-500" /></div>
        <div className="flex items-center gap-2"><Filter className="h-4 w-4 text-gray-400" /><select data-manual-id="glosas-recursos-status" value={filtro} onChange={(e) => setFiltro(e.target.value)} className="rounded-xl border bg-white px-3 py-2.5 text-sm shadow-sm"><option value="todos">Todas as etapas</option>{Object.entries(ROTULOS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
      </div>

      <div data-manual-id="glosas-recursos-tabela">
      <DataTable
        data={filtrados}
        columns={columns}
        loading={loading}
        searchable={false}
        pageSize={25}
        pageSizeOptions={[10, 25, 50, 100]}
        emptyMessage={erro ? 'Dados indisponíveis por erro de consulta.' : 'Nenhuma glosa encontrada para os filtros atuais.'}
        getRowId={(row) => row.glosa.id}
      />
      </div>

      <div className="rounded-2xl border border-indigo-100 bg-indigo-50 p-4 text-sm text-indigo-900">
        <FileWarning className="mr-2 inline h-4 w-4" />Esta central não materializa recebimento: deferimento é resultado administrativo do recurso e só vira pagamento quando houver evidência financeira real.
      </div>
    </div>
  </div>
}
