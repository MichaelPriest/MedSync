import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock3,
  FileCheck2,
  Filter,
  Loader2,
  RefreshCw,
  RotateCcw,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X
} from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'

const TOLERANCIA = 0.01

const TIPOS_DIVERGENCIA = [
  { value: 'glosa_a_registrar', label: 'Glosa a registrar' },
  { value: 'tributo_retencao', label: 'Tributo / retenção' },
  { value: 'pagamento_parcial', label: 'Pagamento parcial' },
  { value: 'ajuste_contratual', label: 'Ajuste contratual' },
  { value: 'credito_debito', label: 'Crédito / débito da operadora' },
  { value: 'erro_cadastro', label: 'Erro de cadastro / lançamento' },
  { value: 'outro', label: 'Outro' }
]

const formatMoney = (value) => Number(value || 0).toLocaleString('pt-BR', {
  style: 'currency',
  currency: 'BRL'
})

const formatDate = (value) => {
  if (!value) return '-'
  try {
    return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value))
  } catch {
    return '-'
  }
}

const getOrigin = (conciliacao) => {
  const origem = conciliacao?.metadata?.origem_criacao
  if (origem === 'webservice_tiss' || conciliacao?.metadata?.coleta_automatica) return 'tiss'
  return 'manual'
}

const getFinancials = (conciliacao) => {
  const cobrado = Number(conciliacao?.valor_cobrado || 0)
  const tributos = Number(conciliacao?.valor_tributos || 0)
  const pago = Number(conciliacao?.valor_pago || 0)
  const glosa = Number(conciliacao?.valor_glosa || 0)
  const liquidoEsperado = cobrado - tributos
  const diferencaPagamento = liquidoEsperado - pago
  const residual = diferencaPagamento - glosa
  return { cobrado, tributos, pago, glosa, liquidoEsperado, diferencaPagamento, residual }
}

const DivergenciaBadge = ({ status }) => {
  const config = {
    nao_avaliada: ['Não avaliada', 'bg-gray-100 text-gray-700 border-gray-200'],
    em_analise: ['Em análise', 'bg-amber-100 text-amber-800 border-amber-200'],
    justificada: ['Justificada', 'bg-sky-100 text-sky-800 border-sky-200'],
    resolvida: ['Resolvida', 'bg-emerald-100 text-emerald-800 border-emerald-200'],
    devolvida: ['Devolvida', 'bg-rose-100 text-rose-800 border-rose-200']
  }
  const [label, classes] = config[status] || [status || 'Não avaliada', 'bg-gray-100 text-gray-700 border-gray-200']
  return <span className={`inline-flex rounded-full border px-2 py-1 text-xs font-medium ${classes}`}>{label}</span>
}

const LiberacaoBadge = ({ status }) => {
  const config = {
    nao_solicitada: ['Não solicitada', 'bg-gray-100 text-gray-700 border-gray-200'],
    aguardando: ['Aguardando liberação', 'bg-violet-100 text-violet-800 border-violet-200'],
    liberada: ['Liberada', 'bg-emerald-100 text-emerald-800 border-emerald-200'],
    devolvida: ['Devolvida', 'bg-rose-100 text-rose-800 border-rose-200']
  }
  const [label, classes] = config[status] || [status || 'Não solicitada', 'bg-gray-100 text-gray-700 border-gray-200']
  return <span className={`inline-flex rounded-full border px-2 py-1 text-xs font-medium ${classes}`}>{label}</span>
}

function ModalAnalise({ conciliacao, onClose, onSave, saving }) {
  const [tipo, setTipo] = useState(conciliacao?.divergencia_tipo || '')
  const [observacao, setObservacao] = useState(conciliacao?.divergencia_observacao || '')
  const financeiro = getFinancials(conciliacao)

  const submit = (status) => {
    if (!tipo) return notify.error('Selecione o tipo da divergência.')
    if (!observacao.trim()) return notify.error('Informe a análise/justificativa.')
    onSave({ tipo, observacao: observacao.trim(), status })
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4">
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b p-5">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Analisar divergência</h2>
            <p className="mt-1 text-sm text-gray-500">Lote {conciliacao?.numero_lote || '-'} · {conciliacao?.convenios?.nome || 'Convênio'}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 hover:bg-gray-100"><X className="h-5 w-5" /></button>
        </div>

        <div className="space-y-5 p-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">Cobrado</p><p className="mt-1 font-semibold">{formatMoney(financeiro.cobrado)}</p></div>
            <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">Tributos</p><p className="mt-1 font-semibold">{formatMoney(financeiro.tributos)}</p></div>
            <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">Pago</p><p className="mt-1 font-semibold">{formatMoney(financeiro.pago)}</p></div>
            <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">Glosa</p><p className="mt-1 font-semibold">{formatMoney(financeiro.glosa)}</p></div>
          </div>

          <div className={`rounded-xl border p-4 ${Math.abs(financeiro.residual) > TOLERANCIA ? 'border-amber-200 bg-amber-50' : 'border-emerald-200 bg-emerald-50'}`}>
            <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Residual não classificado</p>
            <p className={`mt-1 text-2xl font-bold ${Math.abs(financeiro.residual) > TOLERANCIA ? 'text-amber-800' : 'text-emerald-700'}`}>{formatMoney(financeiro.residual)}</p>
            <p className="mt-1 text-xs text-gray-600">Cálculo operacional: (cobrado − tributos − pago) − glosa registrada.</p>
          </div>

          <label className="block">
            <span className="text-sm font-medium text-gray-700">Classificação</span>
            <select value={tipo} onChange={(e) => setTipo(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-100">
              <option value="">Selecione...</option>
              {TIPOS_DIVERGENCIA.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-gray-700">Análise / justificativa</span>
            <textarea value={observacao} onChange={(e) => setObservacao(e.target.value)} rows={5} placeholder="Descreva a origem da diferença, evidência conferida e ação tomada." className="mt-1 w-full resize-none rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-100" />
          </label>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t bg-gray-50 p-4 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className="rounded-xl border bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50">Cancelar</button>
          <button type="button" disabled={saving} onClick={() => submit('justificada')} className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-sm font-medium text-sky-700 hover:bg-sky-100 disabled:opacity-50">Salvar justificativa</button>
          <button type="button" disabled={saving} onClick={() => submit('resolvida')} className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />} Marcar resolvida
          </button>
        </div>
      </div>
    </div>
  )
}

function ModalDecisao({ titulo, descricao, confirmLabel, confirmClass, onClose, onConfirm, saving }) {
  const [observacao, setObservacao] = useState('')
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b p-5">
          <div><h2 className="text-lg font-bold text-gray-900">{titulo}</h2><p className="mt-1 text-sm text-gray-500">{descricao}</p></div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 hover:bg-gray-100"><X className="h-5 w-5" /></button>
        </div>
        <div className="p-5">
          <label className="block text-sm font-medium text-gray-700">Observação</label>
          <textarea value={observacao} onChange={(e) => setObservacao(e.target.value)} rows={4} className="mt-1 w-full resize-none rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-100" placeholder="Registre o motivo ou comentário da decisão." />
        </div>
        <div className="flex justify-end gap-2 border-t bg-gray-50 p-4">
          <button type="button" onClick={onClose} className="rounded-xl border bg-white px-4 py-2.5 text-sm font-medium">Cancelar</button>
          <button type="button" disabled={saving} onClick={() => onConfirm(observacao.trim())} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50 ${confirmClass}`}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}{confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function DivergenciasLiberacoes() {
  const { user, profile } = useAuth()
  const { tenantAtual } = useTenant()
  const [conciliacoes, setConciliacoes] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')
  const [origin, setOrigin] = useState('manual')
  const [tab, setTab] = useState('divergencias')
  const [analise, setAnalise] = useState(null)
  const [decisao, setDecisao] = useState(null)

  const isLiberador = profile?.role === 'admin_grupo' || profile?.role === 'financeiro'

  const carregar = async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      const { data: rows, error } = await supabase
        .from('conciliacoes')
        .select('*')
        .eq('tenant_id', tenantAtual.id)
        .order('updated_at', { ascending: false })
      if (error) throw error

      const convenioIds = [...new Set((rows || []).map((r) => r.convenio_id).filter(Boolean))]
      const unidadeIds = [...new Set((rows || []).map((r) => r.unidade_id).filter(Boolean))]

      const [{ data: convenios, error: convenioError }, { data: unidades, error: unidadeError }] = await Promise.all([
        convenioIds.length ? supabase.from('convenios').select('id,nome,registro_ans').in('id', convenioIds) : Promise.resolve({ data: [] }),
        unidadeIds.length ? supabase.from('unidades').select('id,nome').in('id', unidadeIds) : Promise.resolve({ data: [] })
      ])
      if (convenioError) throw convenioError
      if (unidadeError) throw unidadeError

      const convenioMap = Object.fromEntries((convenios || []).map((item) => [item.id, item]))
      const unidadeMap = Object.fromEntries((unidades || []).map((item) => [item.id, item]))
      setConciliacoes((rows || []).map((row) => ({
        ...row,
        convenios: convenioMap[row.convenio_id] || null,
        unidades: unidadeMap[row.unidade_id] || null
      })))
    } catch (error) {
      console.error(error)
      notify.error('Não foi possível carregar as conciliações para revisão.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { carregar() }, [tenantAtual?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const appendHistory = (conciliacao, tipo, detalhe) => {
    const metadata = conciliacao?.metadata && typeof conciliacao.metadata === 'object' ? conciliacao.metadata : {}
    const fluxo = metadata.fluxo_manual_conciliacao && typeof metadata.fluxo_manual_conciliacao === 'object'
      ? metadata.fluxo_manual_conciliacao
      : {}
    const historico = Array.isArray(fluxo.historico) ? fluxo.historico : []
    return {
      ...metadata,
      fluxo_manual_conciliacao: {
        ...fluxo,
        historico: [
          ...historico,
          {
            tipo,
            detalhe,
            timestamp: new Date().toISOString(),
            usuario_id: user?.id || null,
            usuario_nome: profile?.nome || profile?.email || 'Usuário'
          }
        ]
      }
    }
  }

  const atualizar = async (conciliacao, patch, historyType, historyDetail) => {
    setSaving(true)
    try {
      const payload = {
        ...patch,
        metadata: appendHistory(conciliacao, historyType, historyDetail),
        updated_at: new Date().toISOString()
      }
      const { error } = await supabase.from('conciliacoes').update(payload).eq('id', conciliacao.id).eq('tenant_id', tenantAtual.id)
      if (error) throw error
      notify.success('Fluxo manual atualizado com sucesso.')
      setAnalise(null)
      setDecisao(null)
      await carregar()
    } catch (error) {
      console.error(error)
      notify.error(error?.message || 'Não foi possível atualizar a conciliação.')
    } finally {
      setSaving(false)
    }
  }

  const salvarAnalise = (payload) => atualizar(
    analise,
    {
      divergencia_status: payload.status,
      divergencia_tipo: payload.tipo,
      divergencia_observacao: payload.observacao,
      divergencia_atualizada_em: new Date().toISOString(),
      divergencia_atualizada_por: user?.id || null,
      ...(payload.status !== 'resolvida' ? { liberacao_status: 'nao_solicitada' } : {})
    },
    payload.status === 'resolvida' ? 'divergencia_resolvida' : 'divergencia_justificada',
    `${TIPOS_DIVERGENCIA.find((item) => item.value === payload.tipo)?.label || payload.tipo}: ${payload.observacao}`
  )

  const solicitarLiberacao = async (conciliacao) => {
    const { residual } = getFinancials(conciliacao)
    const resolvida = conciliacao.divergencia_status === 'resolvida'
    if (Math.abs(residual) > TOLERANCIA && !resolvida) {
      notify.error('Resolva a divergência financeira antes de solicitar a liberação.')
      return
    }
    await atualizar(
      conciliacao,
      {
        liberacao_status: 'aguardando',
        liberacao_solicitada_em: new Date().toISOString(),
        liberacao_solicitada_por: user?.id || null,
        liberacao_observacao: null
      },
      'liberacao_solicitada',
      'Conciliação encaminhada para liberação.'
    )
  }

  const confirmarDecisao = async (observacao) => {
    const { conciliacao, tipo } = decisao
    if (tipo === 'devolver' && !observacao) return notify.error('Informe o motivo da devolução.')

    if (tipo === 'liberar') {
      const statusFinal = Number(conciliacao.valor_glosa || 0) > TOLERANCIA ? 'conciliada_com_glosa' : 'conciliada'
      await atualizar(
        conciliacao,
        {
          liberacao_status: 'liberada',
          liberacao_decidida_em: new Date().toISOString(),
          liberacao_decidida_por: user?.id || null,
          liberacao_observacao: observacao || null,
          divergencia_status: conciliacao.divergencia_status === 'nao_avaliada' ? 'resolvida' : conciliacao.divergencia_status,
          status: statusFinal
        },
        'conciliacao_liberada',
        observacao || `Conciliação liberada e finalizada como ${statusFinal}.`
      )
      return
    }

    await atualizar(
      conciliacao,
      {
        liberacao_status: 'devolvida',
        liberacao_decidida_em: new Date().toISOString(),
        liberacao_decidida_por: user?.id || null,
        liberacao_observacao: observacao,
        divergencia_status: 'em_analise',
        divergencia_atualizada_em: new Date().toISOString(),
        divergencia_atualizada_por: user?.id || null
      },
      'liberacao_devolvida',
      observacao
    )
  }

  const rows = useMemo(() => {
    const termo = search.trim().toLowerCase()
    return conciliacoes.filter((item) => {
      if (origin !== 'todos' && getOrigin(item) !== origin) return false
      if (termo) {
        const haystack = `${item.numero_lote || ''} ${item.protocolo || ''} ${item.convenios?.nome || ''} ${item.unidades?.nome || ''}`.toLowerCase()
        if (!haystack.includes(termo)) return false
      }
      const financeiro = getFinancials(item)
      if (tab === 'divergencias') return Math.abs(financeiro.residual) > TOLERANCIA && item.liberacao_status !== 'liberada'
      if (tab === 'prontas') return Math.abs(financeiro.residual) <= TOLERANCIA && ['nao_solicitada', 'devolvida'].includes(item.liberacao_status)
      if (tab === 'aguardando') return item.liberacao_status === 'aguardando'
      if (tab === 'historico') return item.liberacao_status === 'liberada'
      return true
    })
  }, [conciliacoes, origin, search, tab])

  const metrics = useMemo(() => {
    const base = conciliacoes.filter((item) => origin === 'todos' || getOrigin(item) === origin)
    return {
      divergencias: base.filter((item) => Math.abs(getFinancials(item).residual) > TOLERANCIA && item.liberacao_status !== 'liberada').length,
      prontas: base.filter((item) => Math.abs(getFinancials(item).residual) <= TOLERANCIA && ['nao_solicitada', 'devolvida'].includes(item.liberacao_status)).length,
      aguardando: base.filter((item) => item.liberacao_status === 'aguardando').length,
      historico: base.filter((item) => item.liberacao_status === 'liberada').length
    }
  }, [conciliacoes, origin])

  const tabs = [
    { id: 'divergencias', label: 'Divergências', count: metrics.divergencias, icon: AlertTriangle },
    { id: 'prontas', label: 'Prontas para liberação', count: metrics.prontas, icon: FileCheck2 },
    { id: 'aguardando', label: 'Aguardando aprovação', count: metrics.aguardando, icon: Clock3 },
    { id: 'historico', label: 'Liberadas / histórico', count: metrics.historico, icon: ShieldCheck }
  ]

  return (
    <div className="space-y-6 p-4 lg:p-6">
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-900 p-6 text-white lg:p-8">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium">
                <Scale className="h-4 w-4" /> Processo manual de conciliação
              </div>
              <h1 className="text-2xl font-bold lg:text-3xl">Divergências e Liberação</h1>
              <p className="mt-2 max-w-3xl text-sm text-slate-200 lg:text-base">
                Confira diferenças financeiras, documente a causa e aplique o gate de liberação antes da baixa final. Estes status são internos do MedSync e não substituem os domínios do padrão TISS.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/conciliacao" className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-medium hover:bg-white/20">Conciliações <ArrowRight className="h-4 w-4" /></Link>
              <button type="button" onClick={carregar} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-medium text-slate-900 hover:bg-slate-100"><RefreshCw className="h-4 w-4" /> Atualizar</button>
            </div>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tabs.map((item) => {
          const Icon = item.icon
          const active = tab === item.id
          return (
            <button key={item.id} onClick={() => setTab(item.id)} className={`rounded-2xl border p-4 text-left transition ${active ? 'border-indigo-300 bg-indigo-50 ring-2 ring-indigo-100' : 'border-gray-200 bg-white hover:border-gray-300'}`}>
              <div className="flex items-center justify-between"><Icon className={`h-5 w-5 ${active ? 'text-indigo-600' : 'text-gray-400'}`} /><span className="text-2xl font-bold text-gray-900">{item.count}</span></div>
              <p className="mt-3 text-sm font-medium text-gray-700">{item.label}</p>
            </button>
          )
        })}
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-xl">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar lote, protocolo, convênio ou unidade..." className="w-full rounded-xl border border-gray-200 py-2.5 pl-10 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100" />
          </div>
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-gray-400" />
            <select value={origin} onChange={(e) => setOrigin(e.target.value)} className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm">
              <option value="manual">Fluxo manual</option>
              <option value="tiss">Exceções TISS</option>
              <option value="todos">Todas as origens</option>
            </select>
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex min-h-72 items-center justify-center gap-3 text-gray-500"><Loader2 className="h-5 w-5 animate-spin" /> Carregando conciliações...</div>
        ) : rows.length === 0 ? (
          <div className="flex min-h-72 flex-col items-center justify-center p-8 text-center">
            <CheckCircle2 className="h-12 w-12 text-emerald-400" />
            <h2 className="mt-4 font-semibold text-gray-900">Nenhuma conciliação nesta etapa</h2>
            <p className="mt-1 max-w-md text-sm text-gray-500">Altere os filtros ou retorne à lista de conciliações para continuar o fluxo manual.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1180px]">
              <thead className="border-b bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-4 py-3">Conciliação</th>
                  <th className="px-4 py-3">Origem</th>
                  <th className="px-4 py-3 text-right">Cobrado</th>
                  <th className="px-4 py-3 text-right">Tributos</th>
                  <th className="px-4 py-3 text-right">Pago</th>
                  <th className="px-4 py-3 text-right">Glosa</th>
                  <th className="px-4 py-3 text-right">Residual</th>
                  <th className="px-4 py-3">Divergência</th>
                  <th className="px-4 py-3">Liberação</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {rows.map((item) => {
                  const financeiro = getFinancials(item)
                  const temResidual = Math.abs(financeiro.residual) > TOLERANCIA
                  const podeSolicitar = !temResidual || item.divergencia_status === 'resolvida'
                  return (
                    <tr key={item.id} className="align-top hover:bg-slate-50/70">
                      <td className="px-4 py-4">
                        <Link to={`/conciliacao/detalhes/${item.id}`} className="font-semibold text-indigo-700 hover:underline">{item.numero_lote || 'Sem lote'}</Link>
                        <p className="mt-1 text-xs text-gray-500">{item.convenios?.nome || 'Convênio não identificado'}</p>
                        <p className="text-xs text-gray-400">{item.unidades?.nome || 'Unidade não identificada'} · Prot. {item.protocolo || '-'}</p>
                      </td>
                      <td className="px-4 py-4"><span className={`rounded-full px-2 py-1 text-xs font-medium ${getOrigin(item) === 'tiss' ? 'bg-violet-100 text-violet-700' : 'bg-slate-100 text-slate-700'}`}>{getOrigin(item) === 'tiss' ? 'TISS / Webservice' : 'Manual'}</span></td>
                      <td className="px-4 py-4 text-right text-sm font-medium">{formatMoney(financeiro.cobrado)}</td>
                      <td className="px-4 py-4 text-right text-sm">{formatMoney(financeiro.tributos)}</td>
                      <td className="px-4 py-4 text-right text-sm font-medium text-emerald-700">{formatMoney(financeiro.pago)}</td>
                      <td className="px-4 py-4 text-right text-sm font-medium text-rose-700">{formatMoney(financeiro.glosa)}</td>
                      <td className={`px-4 py-4 text-right text-sm font-bold ${temResidual ? 'text-amber-700' : 'text-emerald-700'}`}>{formatMoney(financeiro.residual)}</td>
                      <td className="px-4 py-4"><DivergenciaBadge status={item.divergencia_status} />{item.divergencia_tipo && <p className="mt-1 max-w-40 truncate text-xs text-gray-500">{TIPOS_DIVERGENCIA.find((t) => t.value === item.divergencia_tipo)?.label || item.divergencia_tipo}</p>}</td>
                      <td className="px-4 py-4"><LiberacaoBadge status={item.liberacao_status} />{item.liberacao_decidida_em && <p className="mt-1 text-[11px] text-gray-400">{formatDate(item.liberacao_decidida_em)}</p>}</td>
                      <td className="px-4 py-4">
                        <div className="flex justify-end gap-2">
                          {item.liberacao_status !== 'liberada' && (
                            <button type="button" onClick={() => setAnalise(item)} className="rounded-lg border px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50">Analisar</button>
                          )}
                          {['nao_solicitada', 'devolvida'].includes(item.liberacao_status) && (
                            <button type="button" disabled={!podeSolicitar || saving} onClick={() => solicitarLiberacao(item)} title={!podeSolicitar ? 'Resolva a divergência antes de solicitar liberação' : ''} className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40">Solicitar</button>
                          )}
                          {isLiberador && item.liberacao_status === 'aguardando' && (
                            <>
                              <button type="button" onClick={() => setDecisao({ conciliacao: item, tipo: 'devolver' })} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100"><RotateCcw className="h-3.5 w-3.5" /> Devolver</button>
                              <button type="button" onClick={() => setDecisao({ conciliacao: item, tipo: 'liberar' })} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700"><UserCheck className="h-3.5 w-3.5" /> Liberar</button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-indigo-100 bg-indigo-50 p-5">
          <div className="flex items-start gap-3"><Sparkles className="mt-0.5 h-5 w-5 text-indigo-600" /><div><h3 className="font-semibold text-indigo-950">Fluxo manual</h3><p className="mt-1 text-sm text-indigo-900">Recebimento → conferência financeira → divergência → liberação → glosa/recurso, quando houver → baixa final.</p></div></div>
        </div>
        <div className="rounded-2xl border border-amber-100 bg-amber-50 p-5">
          <div className="flex items-start gap-3"><AlertTriangle className="mt-0.5 h-5 w-5 text-amber-600" /><div><h3 className="font-semibold text-amber-950">Exceções do automático</h3><p className="mt-1 text-sm text-amber-900">Uma mensagem TISS ambígua pode ser revisada aqui, mas a Caixa de Retornos TISS continua sendo a trilha técnica de auditoria e reprocessamento.</p></div></div>
        </div>
      </section>

      {analise && <ModalAnalise conciliacao={analise} onClose={() => setAnalise(null)} onSave={salvarAnalise} saving={saving} />}
      {decisao && (
        <ModalDecisao
          titulo={decisao.tipo === 'liberar' ? 'Liberar conciliação' : 'Devolver para análise'}
          descricao={decisao.tipo === 'liberar' ? 'Confirme a liberação para concluir o gate manual.' : 'A conciliação voltará para a etapa de divergências.'}
          confirmLabel={decisao.tipo === 'liberar' ? 'Confirmar liberação' : 'Devolver'}
          confirmClass={decisao.tipo === 'liberar' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'}
          onClose={() => setDecisao(null)}
          onConfirm={confirmarDecisao}
          saving={saving}
        />
      )}
    </div>
  )
}
