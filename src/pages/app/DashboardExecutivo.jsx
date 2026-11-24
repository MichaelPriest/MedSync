import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowRight, CircleDollarSign, Clock3, Filter, RefreshCw, TrendingUp, X } from 'lucide-react'
import { RelatorioClinicoIcon as BarChart3, UnidadeClinicaIcon as Building2, AgendaClinicaIcon as CalendarDays, ConciliacaoBancariaIcon as Landmark, DocumentoClinicoIcon as FileText, FinanceiroClinicoIcon as WalletCards, ExecutivoIcon } from '../../components/layout/MedSyncCoreIcons'
import { GuiaAutorizadaIcon as ShieldCheck } from '../../components/layout/MedSyncTissIcons'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { supabase } from '../../lib/supabase/client'
import { buscarTodasPaginas } from '../../lib/supabase/queryAllPages'
import { useTenant } from '../../contexts/TenantContext'
import { montarDashboardExecutivo } from '../../lib/operacao/dashboardExecutivo'
import DataTable from '../../components/ui/DataTable'

const dinheiro = (value) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const dinheiroCompacto = (value) => new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  notation: 'compact',
  maximumFractionDigits: 1,
}).format(Number(value || 0))
const percentual = (value) => `${Number(value || 0).toFixed(1).replace('.', ',')}%`
const dataPtBr = (value) => value ? new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString('pt-BR') : '—'

const CardKpi = ({ label, value, helper, icon: Icon, tone = 'slate' }) => {
  const tones = {
    slate: 'border-gray-200 bg-white text-gray-900',
    emerald: 'border-emerald-100 bg-emerald-50/70 text-emerald-950',
    rose: 'border-rose-100 bg-rose-50/70 text-rose-950',
    amber: 'border-amber-100 bg-amber-50/70 text-amber-950',
    indigo: 'border-indigo-100 bg-indigo-50/70 text-indigo-950',
    sky: 'border-sky-100 bg-sky-50/70 text-sky-950',
  }
  const iconTones = {
    slate: 'bg-gray-100 text-gray-600',
    emerald: 'bg-emerald-100 text-emerald-700',
    rose: 'bg-rose-100 text-rose-700',
    amber: 'bg-amber-100 text-amber-700',
    indigo: 'bg-indigo-100 text-indigo-700',
    sky: 'bg-sky-100 text-sky-700',
  }
  return (
    <div className={`rounded-2xl border p-4 shadow-sm ${tones[tone] || tones.slate}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] opacity-60">{label}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight">{value}</p>
          {helper && <p className="mt-1 text-xs opacity-65">{helper}</p>}
        </div>
        {Icon && <div className={`rounded-xl p-2 ${iconTones[tone] || iconTones.slate}`}><Icon className="h-4 w-4" /></div>}
      </div>
    </div>
  )
}

const ChartEmpty = () => (
  <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-gray-200 bg-gray-50/60 text-sm text-gray-400">
    Sem dados para o período selecionado.
  </div>
)

export default function DashboardExecutivo() {
  const { tenantAtual } = useTenant()
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState('')
  const [conciliacoes, setConciliacoes] = useState([])
  const [ultimaAtualizacao, setUltimaAtualizacao] = useState(null)
  const [filtros, setFiltros] = useState({ periodo: 'all', convenio: 'all', unidade: 'all' })

  const carregar = async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    setErro('')

    const { data, error } = await buscarTodasPaginas(() => supabase
      .from('conciliacoes')
      .select('id,numero_lote,status,created_at,data_competencia,data_processamento,data_pagamento,data_pagamento_realizada,valor_cobrado,valor_glosa,valor_pago,valor_tributos,valor_recurso,valor_recurso_deferido,valor_recurso_indeferido,valor_recurso_em_aberto,metadata,convenios(id,nome),unidades(id,nome),recursos(id,status,valor_solicitado,valor_deferido,valor_indeferido)')
      .eq('tenant_id', tenantAtual.id)
      .order('created_at', { ascending: false }))

    if (error) {
      console.error('Erro ao carregar dashboard executivo:', error)
      setErro('Não foi possível carregar os indicadores executivos.')
      setConciliacoes([])
    } else {
      setConciliacoes(data || [])
      setUltimaAtualizacao(new Date())
    }
    setLoading(false)
  }

  useEffect(() => { carregar() }, [tenantAtual?.id])

  const opcoesConvenio = useMemo(() => [...new Set(conciliacoes.map((row) => row.convenios?.nome).filter(Boolean))].sort(), [conciliacoes])
  const opcoesUnidade = useMemo(() => [...new Set(conciliacoes.map((row) => row.unidades?.nome).filter(Boolean))].sort(), [conciliacoes])

  const conciliacoesFiltradas = useMemo(() => {
    const agora = new Date()
    agora.setHours(23, 59, 59, 999)
    let limite = null
    if (filtros.periodo === '30d') limite = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - 29)
    if (filtros.periodo === '90d') limite = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - 89)
    if (filtros.periodo === '12m') limite = new Date(agora.getFullYear() - 1, agora.getMonth(), agora.getDate() + 1)
    if (filtros.periodo === 'year') limite = new Date(agora.getFullYear(), 0, 1)

    return conciliacoes.filter((row) => {
      if (filtros.convenio !== 'all' && row.convenios?.nome !== filtros.convenio) return false
      if (filtros.unidade !== 'all' && row.unidades?.nome !== filtros.unidade) return false
      if (!limite) return true
      const referencia = row.data_competencia || row.data_processamento || row.created_at
      if (!referencia) return false
      const data = new Date(referencia)
      return !Number.isNaN(data.getTime()) && data >= limite && data <= agora
    })
  }, [conciliacoes, filtros])

  const { resumo, convenios, unidades, tendenciaMensal, aging, criticas } = useMemo(
    () => montarDashboardExecutivo(conciliacoesFiltradas),
    [conciliacoesFiltradas],
  )

  const filtrosAtivos = filtros.periodo !== 'all' || filtros.convenio !== 'all' || filtros.unidade !== 'all'
  const limparFiltros = () => setFiltros({ periodo: 'all', convenio: 'all', unidade: 'all' })
  const topConvenios = convenios.slice(0, 6)

  const convenioColumns = useMemo(() => [
    {
      accessorKey: 'convenio',
      header: 'Convênio',
      cell: ({ getValue }) => <span className="font-semibold text-gray-900">{getValue()}</span>,
    },
    { accessorKey: 'conciliacoes', header: 'Conciliações', meta: { align: 'right' } },
    {
      accessorKey: 'apresentado',
      header: 'Apresentado',
      meta: { align: 'right' },
      cell: ({ getValue }) => dinheiro(getValue()),
    },
    {
      accessorKey: 'pago_evidenciado',
      header: 'Recebido',
      meta: { align: 'right' },
      cell: ({ getValue }) => <span className="font-semibold text-emerald-700">{dinheiro(getValue())}</span>,
    },
    {
      accessorKey: 'glosa',
      header: 'Glosa',
      meta: { align: 'right' },
      cell: ({ getValue }) => <span className="text-rose-700">{dinheiro(getValue())}</span>,
    },
    {
      accessorKey: 'saldo_operacional',
      header: 'Saldo',
      meta: { align: 'right' },
      cell: ({ getValue }) => <span className="font-semibold text-amber-700">{dinheiro(getValue())}</span>,
    },
    {
      accessorKey: 'taxa_recebimento',
      header: '% recebido',
      meta: { align: 'right' },
      cell: ({ getValue }) => percentual(getValue()),
    },
    {
      accessorKey: 'taxa_glosa',
      header: '% glosa',
      meta: { align: 'right' },
      cell: ({ getValue }) => <span className={Number(getValue()) >= 5 ? 'font-semibold text-rose-700' : ''}>{percentual(getValue())}</span>,
    },
  ], [])

  return (
    <div className="min-h-screen bg-slate-50/70 p-4 md:p-6">
      <div className="mx-auto max-w-[1500px] space-y-5">
        <header className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-5 p-5 lg:flex-row lg:items-center lg:justify-between lg:p-6">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="rounded-2xl bg-indigo-600 p-2.5 text-white"><BarChart3 className="h-5 w-5" /></div>
                <div>
                  <h1 className="text-2xl font-bold tracking-tight text-slate-950 flex items-center gap-2"><ExecutivoIcon className="h-7 w-7 shrink-0 text-blue-700 dark:text-blue-300"/>Dashboard Executivo</h1>
                  <p className="mt-0.5 text-sm text-slate-500">Visão financeira consolidada, operacional e orientada a decisão.</p>
                </div>
                <span className="ml-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">Somente leitura</span>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                <span>{conciliacoesFiltradas.length.toLocaleString('pt-BR')} de {conciliacoes.length.toLocaleString('pt-BR')} conciliações no recorte</span>
                {ultimaAtualizacao && <span>Atualizado às {ultimaAtualizacao.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>}
              </div>
            </div>
            <button
              data-manual-id="executivo-atualizar"
              type="button"
              onClick={carregar}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Atualizar dados
            </button>
          </div>

          <div className="border-t border-slate-100 bg-slate-50/70 p-4 lg:px-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
              <div className="grid flex-1 gap-3 sm:grid-cols-3">
                <label className="text-xs font-semibold text-slate-600">
                  Período
                  <select value={filtros.periodo} onChange={(e) => setFiltros((current) => ({ ...current, periodo: e.target.value }))} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100">
                    <option value="all">Todo o histórico</option>
                    <option value="30d">Últimos 30 dias</option>
                    <option value="90d">Últimos 90 dias</option>
                    <option value="12m">Últimos 12 meses</option>
                    <option value="year">Ano atual</option>
                  </select>
                </label>
                <label className="text-xs font-semibold text-slate-600">
                  Convênio
                  <select value={filtros.convenio} onChange={(e) => setFiltros((current) => ({ ...current, convenio: e.target.value }))} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100">
                    <option value="all">Todos os convênios</option>
                    {opcoesConvenio.map((nome) => <option key={nome} value={nome}>{nome}</option>)}
                  </select>
                </label>
                <label className="text-xs font-semibold text-slate-600">
                  Unidade
                  <select value={filtros.unidade} onChange={(e) => setFiltros((current) => ({ ...current, unidade: e.target.value }))} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100">
                    <option value="all">Todas as unidades</option>
                    {opcoesUnidade.map((nome) => <option key={nome} value={nome}>{nome}</option>)}
                  </select>
                </label>
              </div>
              <div className="flex gap-2">
                <div className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-500 lg:flex"><Filter className="h-4 w-4" />Filtros executivos</div>
                {filtrosAtivos && (
                  <button type="button" onClick={limparFiltros} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">
                    <X className="h-3.5 w-3.5" />Limpar
                  </button>
                )}
              </div>
            </div>
          </div>
        </header>

        {erro && <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{erro}</div>}

        <section data-manual-id="executivo-indicadores" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
          <CardKpi label="Valor apresentado" value={dinheiro(resumo.valor_apresentado)} helper={`Ticket médio ${dinheiro(resumo.ticket_medio)}`} icon={CircleDollarSign} />
          <CardKpi label="Recebido com evidência" value={dinheiro(resumo.valor_pago_evidenciado)} helper={`${percentual(resumo.taxa_recebimento_evidenciado)} do apresentado`} icon={WalletCards} tone="emerald" />
          <CardKpi label="Saldo operacional" value={dinheiro(resumo.saldo_operacional)} helper="Apresentado − glosa − recebido" icon={Landmark} tone="amber" />
          <CardKpi label="Glosa" value={dinheiro(resumo.valor_glosa)} helper={`${percentual(resumo.taxa_glosa)} do apresentado`} icon={FileText} tone="rose" />
          <CardKpi label="Tributos registrados" value={dinheiro(resumo.valor_tributos)} helper="Informação financeira, não baixa" icon={ShieldCheck} tone="sky" />
          <CardKpi label="Recuperado em recursos" value={dinheiro(resumo.valor_recuperado_recursos)} helper={`${percentual(resumo.taxa_recuperacao_recursos)} do solicitado`} icon={TrendingUp} tone="indigo" />
        </section>

        <section className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-semibold text-slate-900">Evolução financeira</h2>
                <p className="mt-1 text-xs text-slate-500">Apresentado, recebido com evidência e glosa por competência/apresentação.</p>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-500">{tendenciaMensal.length} competência(s)</span>
            </div>
            {tendenciaMensal.length ? (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={tendenciaMensal} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="execApresentado" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#4f46e5" stopOpacity={0.25}/><stop offset="95%" stopColor="#4f46e5" stopOpacity={0}/></linearGradient>
                      <linearGradient id="execPago" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#059669" stopOpacity={0.2}/><stop offset="95%" stopColor="#059669" stopOpacity={0}/></linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                    <YAxis tickFormatter={dinheiroCompacto} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={76} />
                    <Tooltip formatter={(value, name) => [dinheiro(value), name === 'apresentado' ? 'Apresentado' : name === 'pago_evidenciado' ? 'Recebido' : 'Glosa']} />
                    <Area type="monotone" dataKey="apresentado" stroke="#4f46e5" fill="url(#execApresentado)" strokeWidth={2.25} />
                    <Area type="monotone" dataKey="pago_evidenciado" stroke="#059669" fill="url(#execPago)" strokeWidth={2.25} />
                    <Area type="monotone" dataKey="glosa" stroke="#e11d48" fill="transparent" strokeWidth={1.75} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : <ChartEmpty />}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4">
              <h2 className="font-semibold text-slate-900">Concentração por convênio</h2>
              <p className="mt-1 text-xs text-slate-500">Participação dos maiores convênios no valor apresentado.</p>
            </div>
            {topConvenios.length ? (
              <>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={topConvenios} layout="vertical" margin={{ top: 0, right: 8, left: 8, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                      <XAxis type="number" tickFormatter={dinheiroCompacto} tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                      <YAxis type="category" dataKey="convenio" width={115} tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                      <Tooltip formatter={(value) => dinheiro(value)} />
                      <Bar dataKey="apresentado" fill="#4f46e5" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-3 rounded-xl bg-indigo-50 p-3 text-xs text-indigo-800">
                  <strong>{resumo.maior_convenio || '—'}</strong> representa {percentual(resumo.maior_concentracao_convenio)} do apresentado no recorte atual.
                </div>
              </>
            ) : <ChartEmpty />}
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-4">
          <Link to="/conciliacao/pendencias" className="group rounded-2xl border border-rose-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="flex items-center justify-between"><div className="rounded-xl bg-rose-100 p-2 text-rose-700"><Clock3 className="h-4 w-4" /></div><ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-1 group-hover:text-rose-600" /></div>
            <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Previsões vencidas</p>
            <p className="mt-1 text-2xl font-bold text-slate-950">{resumo.previsao_vencida}</p>
            <p className="mt-1 text-xs text-rose-700">{dinheiro(resumo.valor_previsao_vencida)} em saldo operacional</p>
          </Link>
          <Link to="/conciliacao" className="group rounded-2xl border border-amber-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="flex items-center justify-between"><div className="rounded-xl bg-amber-100 p-2 text-amber-700"><AlertTriangle className="h-4 w-4" /></div><ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-1 group-hover:text-amber-600" /></div>
            <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Aguardando evidência</p>
            <p className="mt-1 text-2xl font-bold text-slate-950">{resumo.aguardando_pagamento}</p>
            <p className="mt-1 text-xs text-amber-700">{resumo.com_pagamento_evidenciado} conciliação(ões) com pagamento evidenciado</p>
          </Link>
          <Link to="/conciliacao/glosas-recursos" className="group rounded-2xl border border-indigo-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="flex items-center justify-between"><div className="rounded-xl bg-indigo-100 p-2 text-indigo-700"><ShieldCheck className="h-4 w-4" /></div><ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-1 group-hover:text-indigo-600" /></div>
            <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Recursos abertos</p>
            <p className="mt-1 text-2xl font-bold text-slate-950">{resumo.recursos_abertos}</p>
            <p className="mt-1 text-xs text-indigo-700">{dinheiro(resumo.valor_recursos_abertos)} ainda em discussão</p>
          </Link>
          <div className="rounded-2xl border border-sky-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between"><div className="rounded-xl bg-sky-100 p-2 text-sky-700"><Building2 className="h-4 w-4" /></div><span className="text-xs font-semibold text-sky-700">{unidades.length} unidade(s)</span></div>
            <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Cobertura do recorte</p>
            <p className="mt-1 text-2xl font-bold text-slate-950">{convenios.length} convênio(ões)</p>
            <p className="mt-1 text-xs text-sky-700">{resumo.conciliacoes.toLocaleString('pt-BR')} conciliação(ões) analisadas</p>
          </div>
        </section>

        <section className="grid gap-4 xl:grid-cols-[1fr_1.15fr]">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold text-slate-900">Aging das previsões vencidas</h2>
                <p className="mt-1 text-xs text-slate-500">Saldo operacional ainda sem evidência, por dias após a previsão.</p>
              </div>
              <CalendarDays className="h-5 w-5 text-slate-400" />
            </div>
            <div className="space-y-3">
              {aging.map((item, index) => {
                const max = Math.max(...aging.map((faixa) => faixa.valor), 1)
                const width = Math.max(item.valor > 0 ? 6 : 0, (item.valor / max) * 100)
                const tones = ['bg-amber-400', 'bg-orange-400', 'bg-rose-500', 'bg-rose-700']
                return (
                  <div key={item.id}>
                    <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                      <span className="font-medium text-slate-700">{item.faixa}</span>
                      <span className="text-slate-500">{item.conciliacoes} · <strong className="text-slate-800">{dinheiro(item.valor)}</strong></span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${tones[index]}`} style={{ width: `${width}%` }} /></div>
                  </div>
                )
              })}
              {!resumo.previsao_vencida && <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">Nenhuma previsão vencida no recorte atual.</div>}
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="font-semibold text-slate-900">Prioridades executivas</h2>
                <p className="mt-1 text-xs text-slate-500">Conciliações vencidas que merecem acompanhamento imediato.</p>
              </div>
              <Link to="/conciliacao/pendencias" className="text-xs font-semibold text-indigo-600 hover:text-indigo-800">Ver pendências</Link>
            </div>
            <div className="divide-y divide-slate-100">
              {criticas.slice(0, 6).map((item) => (
                <Link key={item.id} to={`/conciliacao/detalhes/${item.id}`} className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-slate-50">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-xs font-bold text-rose-700">{item.dias_atraso}d</div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900">{item.numero_lote}</p>
                    <p className="truncate text-xs text-slate-500">{item.convenio} · {item.unidade}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-amber-700">{dinheiro(item.saldo)}</p>
                    <p className="text-[11px] text-slate-400">prev. {dataPtBr(item.data_pagamento)}</p>
                  </div>
                </Link>
              ))}
              {!criticas.length && <div className="px-5 py-10 text-center text-sm text-slate-400">Nenhuma prioridade vencida no recorte atual.</div>}
            </div>
          </div>
        </section>

        <section data-manual-id="executivo-convenios" className="space-y-2">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-semibold text-slate-900">Performance por convênio</h2>
              <p className="text-xs text-slate-500">Compare volume, recebimento evidenciado, glosa e saldo operacional.</p>
            </div>
            <span className="text-xs text-slate-400">Os indicadores respeitam os filtros do topo.</span>
          </div>
          <DataTable
            data={convenios}
            columns={convenioColumns}
            loading={loading}
            pageSize={10}
            pageSizeOptions={[10, 25, 50, 100]}
            searchPlaceholder="Buscar convênio..."
            emptyMessage="Nenhum dado disponível para o recorte."
            getRowId={(row) => row.convenio}
          />
        </section>

        <div className="rounded-2xl border border-indigo-100 bg-indigo-50 p-4 text-sm text-indigo-900">
          Este painel é <strong>somente leitura</strong>. <strong>data_pagamento</strong> é apenas previsão e nunca confirma recebimento. <strong>valor_pago</strong> só entra nos indicadores quando existe <strong>data_pagamento_realizada</strong> ou histórico real de pagamentos.
        </div>
      </div>
    </div>
  )
}
