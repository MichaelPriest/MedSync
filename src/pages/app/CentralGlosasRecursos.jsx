import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, FileWarning, Filter, RefreshCw, Search, ShieldCheck } from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import { montarCentralGlosas, totaisCentralGlosas } from '../../lib/operacao/centralGlosas'
import { resumirPagamentosCentral } from '../../lib/operacao/centralPagamentos'
import { auditarFontesGlosas } from '../../lib/operacao/centralFontesGlosas'
import { buscarTodasPaginas } from '../../lib/operacao/centralConsultaCompleta'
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
  const { tenantAtual } = useTenant()
  const [loading, setLoading] = useState(false)
  const [glosas, setGlosas] = useState([])
  const [recursos, setRecursos] = useState([])
  const [conciliacoes, setConciliacoes] = useState([])
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState('todos')
  const [erroConsulta, setErroConsulta] = useState('')

  const carregar = async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    setErroConsulta('')
    const [g, r, c] = await Promise.all([
      buscarTodasPaginas(() => supabase.from('glosas').select('id,conciliacao_id,guia_tiss_id,codigo_glosa,descricao,valor,status,metadata,created_at').eq('tenant_id', tenantAtual.id).order('created_at', { ascending: false }).order('id', { ascending: false })),
      buscarTodasPaginas(() => supabase.from('recursos').select('id,glosa_id,conciliacao_id,status,valor_solicitado,valor_deferido,valor_indeferido,created_at').eq('tenant_id', tenantAtual.id).order('created_at', { ascending: false }).order('id', { ascending: false })),
      buscarTodasPaginas(() => supabase.from('conciliacoes').select('id,numero_lote,protocolo,valor_cobrado,valor_glosa,valor_glosa_original,valor_recurso_deferido,valor_pago,data_pagamento_realizada,historico_pagamentos,unidades(nome),convenios(nome)').eq('tenant_id', tenantAtual.id).order('created_at', { ascending: false }).order('id', { ascending: false })),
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

  const itens = useMemo(() => montarCentralGlosas({ glosas, recursos, conciliacoes }), [glosas, recursos, conciliacoes])
  const totais = useMemo(() => totaisCentralGlosas(itens), [itens])
  const pagamentos = useMemo(() => resumirPagamentosCentral({ conciliacoes, glosas }), [conciliacoes, glosas])
  const fontes = useMemo(() => auditarFontesGlosas({ conciliacoes, glosas, recursos, deferidoItensConsiderado: totais.total_deferido }), [conciliacoes, glosas, recursos, totais.total_deferido])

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

  return <div className="min-h-screen bg-gray-50 p-4 md:p-6">
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Central de Glosas e Recursos</h1>
          <p className="mt-1 text-sm text-gray-500">Visão operacional somente leitura. Conciliação por lote e glosa por item são bases diferentes. Valores deferidos são decisões administrativas, não recebimentos.</p>
        </div>
        <div className="flex flex-wrap gap-2"><Link to="/conciliacao/recursos/instancias" className="rounded-xl bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800">Réplica e Tréplica</Link><button type="button" onClick={carregar} className="inline-flex items-center gap-2 rounded-xl border bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Atualizar</button></div>
      </div>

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
      <div data-manual-id="glosas-recursos-filtros" className="flex flex-col gap-3 md:flex-row">
        <div className="relative flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" /><input data-manual-id="glosas-recursos-busca" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por código, lote, protocolo, convênio ou unidade" className="w-full rounded-xl border bg-white py-2.5 pl-9 pr-3 text-sm shadow-sm outline-none focus:border-sky-500" /></div>
        <div className="flex items-center gap-2"><Filter className="h-4 w-4 text-gray-400" /><select data-manual-id="glosas-recursos-status" value={filtro} onChange={(e) => setFiltro(e.target.value)} className="rounded-xl border bg-white px-3 py-2.5 text-sm shadow-sm"><option value="todos">Todas as etapas</option>{Object.entries(ROTULOS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
      </div>

      {erroConsulta && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
        Falha ao carregar parte dos dados: {erroConsulta}. Alguns vínculos podem estar incompletos.
      </div>}
      <div data-manual-id="glosas-recursos-tabela">
      <DataTable
        data={filtrados}
        columns={columns}
        loading={loading}
        searchable={false}
        pageSize={25}
        pageSizeOptions={[10, 25, 50, 100]}
        emptyMessage="Nenhuma glosa encontrada para os filtros atuais."
        getRowId={(row) => row.glosa.id}
      />
      </div>

      <div className="rounded-2xl border border-indigo-100 bg-indigo-50 p-4 text-sm text-indigo-900">
        <FileWarning className="mr-2 inline h-4 w-4" />Esta central não materializa recebimento: deferimento é resultado administrativo do recurso e só vira pagamento quando houver evidência financeira real.
      </div>
    </div>
  </div>
}
