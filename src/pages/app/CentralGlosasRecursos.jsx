import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, Download, FileWarning, Filter, RefreshCw, Search, ShieldCheck, Columns, List, LayoutGrid, CalendarDays, X } from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import { montarCentralGlosas, totaisCentralGlosas } from '../../lib/operacao/centralGlosas'
import MedSyncIcon from '../../components/ui/MedSyncIcon'
import { resumirPagamentosCentral } from '../../lib/operacao/centralPagamentos'
import { auditarFontesGlosas } from '../../lib/operacao/centralFontesGlosas'
import { buscarTodasPaginas } from '../../lib/operacao/centralConsultaCompleta'
import { montarLotesGlosas, indicadoresLotesGlosas, filtrarLotesGlosas } from '../../lib/operacao/centralLotesRelatorios'
import DataTable from '../../components/ui/DataTable'

const dinheiro = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const csvCell = (value) => {
  const txt = String(value ?? '')
  const safe = /^[=+@-]/.test(txt) ? `'${txt}` : txt
  return `"${safe.replace(/"/g, '""')}"`
}
const LOTES_COLUMNS = [
  ['lote', 'Lote e protocolo'], ['convenio', 'Convênio'], ['unidade', 'Unidade'],
  ['competencia', 'Competência'], ['cobrado', 'Cobrado'],
  ['recebido', 'Recebido evidenciado'], ['glosa_original', 'Glosa original'],
  ['glosa_atual', 'Glosa atual'], ['recursado', 'Recursado'], ['deferido', 'Deferido'],
  ['indeferido', 'Indeferido'], ['aberto', 'Recurso em aberto'],
  ['status', 'Situação'], ['acoes', 'Ações'],
]
const statusLoteLabel = {
  divergencia: 'Conferir dados', em_recurso: 'Em recurso',
  com_glosa: 'Com glosa', pago: 'Pago com evidência', sem_pendencia_glosa: 'Sem glosa atual',
}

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
  const { tenantAtual } = useTenant()
  const [loading, setLoading] = useState(false)
  const [glosas, setGlosas] = useState([])
  const [recursos, setRecursos] = useState([])
  const [conciliacoes, setConciliacoes] = useState([])
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState('todos')
  const [erroConsulta, setErroConsulta] = useState('')
  const [visao, setVisao] = useState('lotes')
  const [statusLote, setStatusLote] = useState('todos')
  const [unidadeFiltro, setUnidadeFiltro] = useState('')
  const [convenioFiltro, setConvenioFiltro] = useState('')
  const [competenciaInicio, setCompetenciaInicio] = useState('')
  const [competenciaFim, setCompetenciaFim] = useState('')
  const [colunasAbertas, setColunasAbertas] = useState(false)
  const [auditoriaAberta, setAuditoriaAberta] = useState(false)
  const [colunasVisiveis, setColunasVisiveis] = useState({})

  const carregar = async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    setErroConsulta('')
    const [g, r, c] = await Promise.all([
      buscarTodasPaginas(() => supabase.from('glosas').select('id,conciliacao_id,guia_tiss_id,codigo_glosa,descricao,valor,status,possui_recurso,metadata,created_at').eq('tenant_id', tenantAtual.id).order('created_at', { ascending: false }).order('id', { ascending: false })),
      buscarTodasPaginas(() => supabase.from('recursos').select('id,glosa_id,conciliacao_id,guia_tiss_id,status,valor_solicitado,valor_deferido,valor_indeferido,metadata,created_at').eq('tenant_id', tenantAtual.id).order('created_at', { ascending: false }).order('id', { ascending: false })),
      buscarTodasPaginas(() => supabase.from('conciliacoes').select('id,unidade_id,convenio_id,numero_lote,protocolo,status,data_competencia,data_processamento,data_pagamento,valor_cobrado,valor_glosa,valor_glosa_original,valor_glosa_aceito,valor_recurso,valor_recurso_deferido,valor_recurso_indeferido,valor_recurso_em_aberto,valor_pago,data_pagamento_realizada,historico_pagamentos,metadata,unidades(nome),convenios(nome)').eq('tenant_id', tenantAtual.id).order('created_at', { ascending: false }).order('id', { ascending: false })),
    ])
    if (g.error) console.error('Erro ao carregar glosas:', g.error)
    if (r.error) console.error('Erro ao carregar recursos:', r.error)
    if (c.error) console.error('Erro ao carregar conciliações:', c.error)
    if (g.error || r.error || c.error) {
      setErroConsulta([
        g.error && `Glosas: ${g.error.message}`,
        r.error && `Recursos: ${r.error.message}`,
        c.error && `Conciliações: ${c.error.message}`,
      ].filter(Boolean).join(' | '))
    }
    setGlosas(g.data || [])
    setRecursos(r.data || [])
    setConciliacoes(c.data || [])
    setLoading(false)
  }

  useEffect(() => { carregar() }, [tenantAtual?.id])

  const lotes = useMemo(() => montarLotesGlosas({ conciliacoes, glosas, recursos }), [conciliacoes, glosas, recursos])
  const lotesFiltrados = useMemo(() => filtrarLotesGlosas(lotes, {
    busca, status: statusLote, unidade: unidadeFiltro, convenio: convenioFiltro,
    competenciaInicio, competenciaFim,
  }), [lotes, busca, statusLote, unidadeFiltro, convenioFiltro, competenciaInicio, competenciaFim])
  const idsFiltrados = useMemo(() => new Set(lotesFiltrados.map(c => c.id)), [lotesFiltrados])
  const glosasFiltradas = useMemo(() => glosas.filter(g => idsFiltrados.has(g.conciliacao_id)), [glosas, idsFiltrados])
  const recursosFiltrados = useMemo(() => recursos.filter(r => idsFiltrados.has(r.conciliacao_id)), [recursos, idsFiltrados])
  const itens = useMemo(() => montarCentralGlosas({ glosas, recursos, conciliacoes }), [glosas, recursos, conciliacoes])
  const itensFiltrados = useMemo(() => itens.filter(item => idsFiltrados.has(item.glosa?.conciliacao_id)), [itens, idsFiltrados])
  const totais = useMemo(() => totaisCentralGlosas(itensFiltrados), [itensFiltrados])
  const indicadores = useMemo(() => indicadoresLotesGlosas(lotesFiltrados), [lotesFiltrados])
  const pagamentos = useMemo(() => resumirPagamentosCentral({ conciliacoes: lotesFiltrados, glosas: glosasFiltradas }), [lotesFiltrados, glosasFiltradas])
  const fontes = useMemo(() => auditarFontesGlosas({
    conciliacoes: lotesFiltrados, glosas: glosasFiltradas, recursos: recursosFiltrados,
    deferidoItensConsiderado: totais.total_deferido,
  }), [lotesFiltrados, glosasFiltradas, recursosFiltrados, totais.total_deferido])
  const unidadesOpcoes = useMemo(() => [...new Map(conciliacoes.filter(c => c.unidade_id).map(c => [c.unidade_id, { id: c.unidade_id, nome: c.unidades?.nome || c.unidade_id }])).values()].sort((a,b)=>a.nome.localeCompare(b.nome, 'pt-BR')), [conciliacoes])
  const conveniosOpcoes = useMemo(() => [...new Map(conciliacoes.filter(c => c.convenio_id).map(c => [c.convenio_id, { id: c.convenio_id, nome: c.convenios?.nome || c.convenio_id }])).values()].sort((a,b)=>a.nome.localeCompare(b.nome, 'pt-BR')), [conciliacoes])
  const limparFiltros = () => {
    setBusca(''); setStatusLote('todos'); setFiltro('todos'); setUnidadeFiltro('')
    setConvenioFiltro(''); setCompetenciaInicio(''); setCompetenciaFim('')
  }
  const exportarCsv = () => {
    const linhas = [
      ['Lote','Protocolo','Convênio','Unidade','Competência','Cobrado','Recebido evidenciado','Glosa original','Glosa atual','Glosa detalhada','Recursado','Deferido','Indeferido','Recurso em aberto','Situação'],
      ...lotesFiltrados.map(c => [
        c.numero_lote,c.protocolo,c.convenios?.nome,c.unidades?.nome,c.data_competencia,
        c.valor_cobrado,c.valor_pago_evidenciado,c.glosa_original_relatorio,c.glosa_atual,
        c.glosa_detalhada,c.valor_recursado_consolidado,c.valor_deferido_consolidado,
        c.valor_indeferido_consolidado,c.valor_recurso_aberto,statusLoteLabel[c.situacao_central],
      ]),
    ]
    const csv = '\ufeff' + linhas.map(cols => cols.map(csvCell).join(';')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], {type:'text/csv;charset=utf-8'}))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `central-glosas-conciliacoes-${new Date().toISOString().slice(0,10)}.csv`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
  }

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return itensFiltrados.filter((item) => {
      if (filtro !== 'todos' && item.etapa !== filtro) return false
      if (!termo) return true
      const c = item.conciliacao || {}
      return [item.glosa?.codigo_glosa, item.glosa?.descricao, c.numero_lote, c.protocolo, c.convenios?.nome, c.unidades?.nome]
        .some((value) => String(value || '').toLowerCase().includes(termo))
    })
  }, [itensFiltrados, busca, filtro])

  const colunasLote = useMemo(() => [
    { id:'lote', accessorFn:(c)=>`${c.numero_lote || ''} ${c.protocolo || ''}`,
      header:'Lote / Protocolo',
      cell:({row})=><div><p className="font-semibold text-slate-900">{row.original.numero_lote || 'Sem lote'}</p><p className="text-xs text-slate-500">{row.original.protocolo || 'Protocolo pendente'}</p></div> },
    { id:'convenio', accessorFn:(c)=>c.convenios?.nome||'', header:'Convênio',
      cell:({row})=><span className="text-slate-700">{row.original.convenios?.nome || 'Não identificado'}</span> },
    { id:'unidade', accessorFn:(c)=>c.unidades?.nome||'', header:'Unidade',
      cell:({row})=><span className="text-slate-600">{row.original.unidades?.nome || 'Não identificada'}</span> },
    { id:'competencia', accessorKey:'data_competencia', header:'Competência',
      cell:({getValue})=><span className="text-xs text-slate-600">{getValue()?String(getValue()).slice(0,7).split('-').reverse().join('/'):'—'}</span> },
    { id:'cobrado', accessorKey:'valor_cobrado',header:'Cobrado',meta:{align:'right'},
      cell:({getValue})=><strong className="text-slate-800">{dinheiro(getValue())}</strong> },
    { id:'recebido', accessorKey:'valor_pago_evidenciado',header:'Recebido evidenciado',meta:{align:'right'},
      cell:({row,getValue})=><span className={row.original.tem_pagamento_evidenciado?'font-semibold text-emerald-700':'text-slate-400'}>{row.original.tem_pagamento_evidenciado?dinheiro(getValue()):'Sem evidência'}</span> },
    { id:'glosa_original', accessorKey:'glosa_original_relatorio',header:'Glosa original',meta:{align:'right'},
      cell:({getValue})=><span className="text-rose-700">{dinheiro(getValue())}</span> },
    { id:'glosa_atual', accessorKey:'glosa_atual',header:'Glosa atual',meta:{align:'right'},
      cell:({getValue})=><strong className="text-rose-800">{dinheiro(getValue())}</strong> },
    { id:'recursado', accessorKey:'valor_recursado_consolidado',header:'Recursado',meta:{align:'right'},
      cell:({getValue})=><span className="text-sky-700">{dinheiro(getValue())}</span> },
    { id:'deferido', accessorKey:'valor_deferido_consolidado',header:'Deferido',meta:{align:'right'},
      cell:({getValue})=><span className="font-semibold text-emerald-700">{dinheiro(getValue())}</span> },
    { id:'indeferido', accessorKey:'valor_indeferido_consolidado',header:'Indeferido',meta:{align:'right'},
      cell:({getValue})=><span className="text-rose-700">{dinheiro(getValue())}</span> },
    { id:'aberto', accessorKey:'valor_recurso_aberto',header:'Recurso em aberto',meta:{align:'right'},
      cell:({getValue})=><span className="text-amber-700">{dinheiro(getValue())}</span> },
    { id:'status', accessorKey:'situacao_central',header:'Situação',
      cell:({getValue})=><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${getValue()==='divergencia'?'bg-amber-100 text-amber-800':getValue()==='pago'?'bg-emerald-100 text-emerald-800':'bg-slate-100 text-slate-700'}`}>{statusLoteLabel[getValue()] || getValue()}</span> },
    { id:'acoes',header:'Ações',enableSorting:false,
      cell:({row})=><div className="flex flex-wrap items-center gap-2">
        <Link to={`/conciliacao/detalhes/${row.original.id}`} className="rounded-lg border px-2.5 py-1.5 text-xs font-medium text-sky-700 hover:bg-sky-50">Ver conciliação</Link>
        {row.original.qtd_glosas>0&&<button type="button" className="rounded-lg border px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50" onClick={()=>{setVisao('glosas');setBusca(row.original.numero_lote || row.original.protocolo || '')}}>Itens de glosa ({row.original.qtd_glosas})</button>}
      </div> },
  ], [])
  const colunasLoteAtivas = useMemo(() => colunasLote.filter(c => colunasVisiveis[c.id] !== false),[colunasLote,colunasVisiveis])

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
        const g = row.original.glosa || {}
        const dadosVinculoIndisponiveis = !c.id && Boolean(g.conciliacao_id)
        return <div>
          <p className="font-semibold text-gray-900">{c.convenios?.nome || g.metadata?.nome_operadora || 'Convênio não identificado'} · Lote {c.numero_lote || 'Não identificado'}</p>
          <p className="mt-1 text-xs text-gray-500">Protocolo {c.protocolo || g.metadata?.protocolo || '—'} · {c.unidades?.nome || 'Unidade não identificada'}</p>
          {dadosVinculoIndisponiveis && <p className="mt-1 text-xs font-semibold text-amber-700">Conciliação vinculada, mas dados indisponíveis na consulta</p>}
        </div>
      },
    },
    {
      id: 'glosa',
      accessorFn: (item) => `${item.glosa?.codigo_glosa || ''} ${item.glosa?.descricao || ''}`,
      header: 'Glosa',
      cell: ({ row }) => <div>
        <p className="font-medium text-gray-800">Código {row.original.glosa?.codigo_glosa || '—'}</p>
        <p className="mt-1 max-w-sm text-xs text-gray-500">{row.original.glosa?.descricao || 'Sem descrição'}</p>
        {row.original.glosa?.metadata?.numero_guia && <p className="mt-1 text-xs text-slate-500">Guia {row.original.glosa.metadata.numero_guia}</p>}
        <p className="mt-1 text-[11px] text-gray-400">{row.original.recursos.length} recurso(s) vinculado(s)</p>
        {row.original.valor_deferido_excedente > 0 && <p className="mt-1 text-xs font-semibold text-amber-700">
          Atenção: {dinheiro(row.original.valor_deferido_excedente)} de deferimento acima do valor glosado, não somados ao indicador.
        </p>}
      </div>,
    },
    {
      accessorKey: 'valor_glosa',
      header: 'Glosa detalhada',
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
      header: 'Deferido considerado',
      meta: { align: 'right' },
      cell: ({ getValue }) => <span className="font-medium text-emerald-700">{dinheiro(getValue())}</span>,
    },
    {
      accessorKey: 'saldo_glosa_administrativo',
      header: 'Saldo detalhado*',
      meta: { align: 'right' },
      cell: ({ getValue }) => <span className="font-medium text-rose-700">{dinheiro(getValue())}</span>,
    },
    {
      id: 'acoes',
      header: 'Ações',
      enableSorting: false,
      meta: { align: 'right' },
      cell: ({ row }) => {
        const id = row.original.conciliacao?.id || row.original.glosa?.conciliacao_id
        if (!id) return <span className="text-xs text-gray-400">Sem conciliação vinculada</span>
        return <div className="flex flex-wrap justify-end gap-2">
          <Link to={`/conciliacao/detalhes/${id}`} className="rounded-lg border px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50">Conciliação</Link>
          <Link to={`/conciliacao/recursos/${id}`} className="rounded-lg border px-3 py-1.5 text-xs font-medium text-sky-700 hover:bg-sky-50">Recursos</Link>
        </div>
      },
    },
  ], [])

  return <div className="min-h-screen bg-gray-50">
    <header className="sticky top-0 z-30 border-b border-gray-100 bg-white px-4 py-4 shadow-sm sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Central de Glosas e Recursos</h1>
          <p className="mt-1 text-sm text-gray-500">Visão operacional somente leitura, alinhada às páginas Conciliações e Relatórios. Deferimento administrativo não representa recebimento financeiro.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/conciliacao" className="inline-flex items-center gap-2 rounded-xl border bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"><MedSyncIcon name="conciliacoes" size="sm" />Conciliações</Link>
          <Link to="/relatorios" className="inline-flex items-center gap-2 rounded-xl border bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"><MedSyncIcon name="relatorios" size="sm" />Relatórios</Link>
          <Link to="/conciliacao/recursos/instancias" className="inline-flex items-center gap-2 rounded-xl bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800"><MedSyncIcon name="replica" size="sm" variant="indigo" />Réplica e Tréplica</Link>
          <button type="button" disabled={loading} onClick={carregar} className="inline-flex items-center gap-2 rounded-xl border bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 disabled:opacity-50"><MedSyncIcon name="atualizar" size="sm" />Atualizar</button>
        </div>
      </div>
    </header>
    <main className="mx-auto max-w-[1700px] space-y-5 p-3 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Indicadores financeiros por conciliação</h2>
          <p className="text-xs text-slate-500">Mesmo critério dos Relatórios: cada lote uma única vez; valor pago exige evidência. Indicadores acompanham os filtros.</p>
        </div>
        <span className="rounded-full border bg-white px-3 py-1.5 text-xs font-semibold text-slate-600">{indicadores.quantidade} conciliação(ões) no filtro</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Faturamento apresentado', dinheiro(indicadores.faturado), 'text-slate-900'],
          ['Recebido evidenciado', dinheiro(indicadores.recebido), 'text-emerald-700'],
          ['Glosa original (Relatórios)', dinheiro(indicadores.glosa_original), 'text-rose-700'],
          ['Glosa atual (Conciliações)', dinheiro(indicadores.glosa_atual), 'text-rose-700'],
          ['Total recursado', dinheiro(indicadores.recursado), 'text-sky-700'],
          ['Deferido administrativo', dinheiro(indicadores.deferido), 'text-emerald-700'],
          ['Indeferido administrativo', dinheiro(indicadores.indeferido), 'text-rose-700'],
          ['Recurso em aberto', dinheiro(indicadores.recurso_aberto), 'text-amber-700'],
        ].map(([titulo, valor, cor]) => <div key={titulo} className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{titulo}</p>
          <p className={`mt-2 text-xl font-bold tabular-nums ${cor}`}>{valor}</p>
        </div>)}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3">
        <p className="text-xs text-slate-600"><strong>{indicadores.conciliacoes_com_glosa}</strong> lote(s) com glosa · <strong>{indicadores.conciliacoes_com_recurso}</strong> com recurso · <strong>{indicadores.conciliacoes_pagas}</strong> com pagamento evidenciado · <strong>{indicadores.divergencias}</strong> com divergência de origem.</p>
        <button type="button" onClick={() => setAuditoriaAberta(v => !v)} className="rounded-lg border px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-50">
          {auditoriaAberta ? 'Ocultar auditoria detalhada' : 'Ver auditoria dos dados e divergências'}
        </button>
      </div>

      {auditoriaAberta && <>
      <section className="space-y-2" aria-label="Indicadores consolidados por conciliação">
        <h2 className="text-lg font-semibold text-slate-900">Conciliações — valores por lote</h2>
        <p className="text-sm text-slate-600">Fonte: cadastro de conciliações. Cada lote é somado uma única vez; o valor atual pode já refletir ajustes e não deve ter o deferido subtraído novamente.</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border bg-white p-4 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Glosa atual dos lotes</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{dinheiro(fontes.glosa_atual_lotes)}</p>
          </div>
          <div className="rounded-2xl border bg-white p-4 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Glosa original dos lotes</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{dinheiro(fontes.glosa_original_lotes)}</p>
          </div>
          <div className="rounded-2xl border border-sky-100 bg-sky-50 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-sky-700">Deferido no cadastro de recursos</p>
            <p className="mt-1 text-2xl font-bold text-sky-800">{dinheiro(fontes.deferido_recursos)}</p>
            <p className="mt-1 text-xs text-sky-700">Inclui recursos sem glosa_id; não representa pagamento.</p>
          </div>
          <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-emerald-700">Deferido consolidado nos lotes</p>
            <p className="mt-1 text-2xl font-bold text-emerald-800">{dinheiro(fontes.deferido_lotes)}</p>
            <p className="mt-1 text-xs text-emerald-700">Fonte distinta; conferir diferenças com recursos.</p>
          </div>
        </div>
      </section>
      <section className="space-y-2" aria-label="Glosas detalhadas pendentes de conciliação entre fontes">
        <h2 className="text-lg font-semibold text-slate-900">Glosas detalhadas — base em conferência</h2>
        <p className="text-sm text-slate-600">Fonte: registros individuais de glosa. Não usar estes totais como saldo financeiro definitivo até reconciliar cada glosa com seu lote e demonstrativo.</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-amber-100 bg-amber-50 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-amber-800">Soma bruta das glosas detalhadas</p>
            <p className="mt-1 text-2xl font-bold text-amber-900">{dinheiro(fontes.glosas_detalhadas)}</p>
          </div>
          <div className="rounded-2xl border border-sky-100 bg-sky-50 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-sky-700">Glosas com recurso em andamento</p>
            <p className="mt-1 text-2xl font-bold text-sky-800">{totais.em_recurso}</p>
            <p className="mt-1 text-xs text-sky-700">Quantidade de glosas, não quantidade de recursos.</p>
          </div>
          <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-emerald-700">Deferido vinculado a glosas (limitado)</p>
            <p className="mt-1 text-2xl font-bold text-emerald-800">{dinheiro(totais.total_deferido)}</p>
            <p className="mt-1 text-xs text-emerald-700">Não inclui recursos sem vínculo direto de glosa.</p>
          </div>
          <div className="rounded-2xl border border-rose-100 bg-rose-50 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-rose-700">Saldo teórico das glosas detalhadas*</p>
            <p className="mt-1 text-2xl font-bold text-rose-800">{dinheiro(totais.saldo_glosa_administrativo)}</p>
            <p className="mt-1 text-xs text-rose-700">*Não reconciliado com os lotes, não representa saldo a receber.</p>
          </div>
        </div>
        {(fontes.lotes_com_divergencia > 0 || fontes.qtd_recursos_sem_glosa > 0) && <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
          <AlertTriangle className="mr-2 inline h-4 w-4" />
          Auditoria de origem: {fontes.lotes_com_divergencia} lote(s) têm soma detalhada diferente da glosa atual;
          {fontes.lotes_detalhados_sem_glosa_cabecalho} lote(s) têm {dinheiro(fontes.valor_detalhado_sem_glosa_cabecalho)} em itens, mas glosa atual e original zeradas.
          Há {fontes.qtd_recursos_sem_glosa} recurso(s) sem vínculo direto de glosa, com {dinheiro(fontes.deferido_recursos_sem_glosa)} de deferimentos registrados.
          Nenhuma dessas diferenças foi corrigida automaticamente.
        </div>}
      </section>

      </>}

      <div className="space-y-2">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Pagamentos registrados por conciliação</h2>
          <p className="text-sm text-slate-600">
            Valores por lote, com data real ou histórico de pagamento. Não são somados às glosas nem comprovam crédito bancário.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-2xl border bg-white p-4 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Total pago registrado</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{dinheiro(pagamentos.total_pago_registrado)}</p>
            <p className="mt-1 text-xs text-slate-500">{pagamentos.lotes_pagos} conciliação(ões) com pagamento registrado</p>
          </div>
          <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-emerald-700">Pago em lotes sem glosa</p>
            <p className="mt-1 text-2xl font-bold text-emerald-800">{dinheiro(pagamentos.total_pago_sem_glosa)}</p>
            <p className="mt-1 text-xs text-emerald-800">{pagamentos.lotes_sem_glosa} conciliação(ões) sem glosa no lote nem itens ativos</p>
          </div>
          <div className="rounded-2xl border border-sky-100 bg-sky-50 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-sky-700">Pago em lotes com glosa ou divergência</p>
            <p className="mt-1 text-2xl font-bold text-sky-800">{dinheiro(pagamentos.total_pago_com_glosa_ou_divergencia)}</p>
            <p className="mt-1 text-xs text-sky-800">Parte do total pago, não acrescentar novamente ao valor global</p>
          </div>
        </div>
        {pagamentos.lotes_divergencia_cabecalho > 0 && <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <AlertTriangle className="mr-2 inline h-4 w-4" />
          Conferência: {pagamentos.lotes_divergencia_cabecalho} conciliação(ões) com glosa zerada no cabeçalho, mas itens de glosa vinculados.
          Pagamentos envolvidos: {dinheiro(pagamentos.valor_divergencia_cabecalho)}. Não classificados como pagos sem glosa.
        </p>}
        {pagamentos.pagamento_sem_evidencia > 0 && <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Há {dinheiro(pagamentos.pagamento_sem_evidencia)} em valor_pago sem data real ou histórico; não incluído nos cartões de recebimento.
        </p>}
      </div>

      {totais.total_deferido_excedente > 0 && <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
        <AlertTriangle className="mr-2 inline h-4 w-4" />
        Conferência necessária: {totais.glosas_com_excesso} glosa(s) têm {dinheiro(totais.total_deferido_excedente)} em deferimentos registrados acima do valor glosado.
        O indicador e o saldo consideram apenas o valor da glosa. Nenhum recurso foi alterado.
      </div>}
      <section data-manual-id="glosas-recursos-filtros" className="space-y-3 rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[250px] flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input data-manual-id="glosas-recursos-busca" value={busca} onChange={(e)=>setBusca(e.target.value)}
              placeholder="Buscar lote, protocolo, convênio ou unidade"
              className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-3 text-sm" />
          </div>
          <div className="flex items-center gap-2">
            <MedSyncIcon name="filtrar" size="sm" />
            {visao==='lotes' ? <select data-manual-id="glosas-recursos-status" value={statusLote} onChange={(e)=>setStatusLote(e.target.value)} className="rounded-xl border bg-white px-3 py-2.5 text-sm">
              <option value="todos">Todas as situações</option>
              <option value="com_glosa">Com glosa</option>
              <option value="com_recurso">Com recurso</option>
              <option value="pagas">Pagas com evidência</option>
              <option value="divergencias">Com divergência</option>
              <option value="sem_glosa">Sem glosa</option>
            </select> : <select data-manual-id="glosas-recursos-status" value={filtro} onChange={(e)=>setFiltro(e.target.value)} className="rounded-xl border bg-white px-3 py-2.5 text-sm">
              <option value="todos">Todas as etapas</option>
              {Object.entries(ROTULOS).map(([valor,nome])=><option key={valor} value={valor}>{nome}</option>)}
            </select>}
          </div>
          <select aria-label="Filtrar unidade" value={unidadeFiltro} onChange={(e)=>setUnidadeFiltro(e.target.value)} className="max-w-[230px] rounded-xl border bg-white px-3 py-2.5 text-sm">
            <option value="">Todas as unidades</option>{unidadesOpcoes.map(u=><option value={u.id} key={u.id}>{u.nome}</option>)}
          </select>
          <select aria-label="Filtrar convênio" value={convenioFiltro} onChange={(e)=>setConvenioFiltro(e.target.value)} className="max-w-[230px] rounded-xl border bg-white px-3 py-2.5 text-sm">
            <option value="">Todos os convênios</option>{conveniosOpcoes.map(c=><option value={c.id} key={c.id}>{c.nome}</option>)}
          </select>
          <button type="button" onClick={limparFiltros} className="inline-flex items-center gap-1 rounded-xl border px-3 py-2.5 text-sm font-medium text-rose-700 hover:bg-rose-50"><X className="h-4 w-4"/>Limpar</button>
        </div>
        <div className="flex flex-wrap items-end gap-3 border-t border-gray-100 pt-3">
          <label className="text-xs font-medium text-slate-500">Competência inicial
            <input type="date" value={competenciaInicio} onChange={(e)=>setCompetenciaInicio(e.target.value)} className="mt-1 block rounded-lg border px-3 py-2 text-sm text-slate-700"/>
          </label>
          <label className="text-xs font-medium text-slate-500">Competência final
            <input type="date" value={competenciaFim} onChange={(e)=>setCompetenciaFim(e.target.value)} className="mt-1 block rounded-lg border px-3 py-2 text-sm text-slate-700"/>
          </label>
          <span className="flex-1" />
          <div className="relative">
            <button type="button" onClick={()=>setColunasAbertas(v=>!v)} disabled={visao!=='lotes'} className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm text-slate-700 disabled:opacity-40"><Columns className="h-4 w-4" />Colunas</button>
            {colunasAbertas && visao==='lotes' && <div className="absolute right-0 z-40 mt-2 w-60 max-h-80 space-y-2 overflow-y-auto rounded-xl border bg-white p-3 shadow-xl">
              {LOTES_COLUMNS.map(([key,label])=><label key={key} className="flex items-center gap-2 text-xs text-slate-700"><input type="checkbox" checked={colunasVisiveis[key]!==false} onChange={(e)=>setColunasVisiveis(prev=>({...prev,[key]:e.target.checked}))}/>{label}</label>)}
              <button type="button" className="w-full rounded-lg border p-2 text-xs" onClick={()=>setColunasVisiveis({})}>Restaurar padrão</button>
            </div>}
          </div>
          <button type="button" onClick={exportarCsv} disabled={!lotesFiltrados.length} className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-40"><Download className="h-4 w-4"/>Exportar CSV</button>
        </div>
      </section>

      <div data-manual-id="glosas-recursos-visualizacoes" className="flex flex-wrap gap-2">
        <button type="button" onClick={()=>setVisao('lotes')} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold ${visao==='lotes'?'bg-sky-600 text-white':'border bg-white text-slate-600'}`}><List className="h-4 w-4"/>Por conciliação (lotes)</button>
        <button type="button" onClick={()=>setVisao('glosas')} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold ${visao==='glosas'?'bg-sky-600 text-white':'border bg-white text-slate-600'}`}><LayoutGrid className="h-4 w-4"/>Itens de glosa</button>
      </div>

      {erroConsulta && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
        Falha ao carregar parte dos dados: {erroConsulta}. Os totais não devem ser utilizados até corrigir a consulta.
      </div>}
      {visao==='lotes' ? <div data-manual-id="glosas-recursos-tabela">
        <DataTable data={lotesFiltrados} columns={colunasLoteAtivas} loading={loading}
          searchable={false} pageSize={25} pageSizeOptions={[10,25,50,100]}
          emptyMessage="Nenhuma conciliação encontrada para os filtros selecionados."
          getRowId={(row)=>row.id}/>
      </div> : <div data-manual-id="glosas-recursos-tabela">
        <p className="mb-3 text-xs text-slate-600">Glosas individuais em conferência; os valores detalhados não são somados aos totais por lote.</p>
        <DataTable data={filtrados} columns={columns} loading={loading}
          searchable={false} pageSize={25} pageSizeOptions={[10,25,50,100]}
          emptyMessage="Nenhuma glosa encontrada para os filtros selecionados."
          getRowId={(row)=>row.glosa.id}/>
      </div>}

      <div className="rounded-2xl border border-indigo-100 bg-indigo-50 p-4 text-sm text-indigo-900">
        <FileWarning className="mr-2 inline h-4 w-4" />Esta central não materializa recebimento: deferimento é resultado administrativo do recurso e só vira pagamento quando houver evidência financeira real.
      </div>
    </main>
  </div>
}
