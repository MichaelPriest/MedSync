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
  Search,
  ShieldCheck,
  WalletCards,
  X,
} from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'
import {
  calcularConferenciaFinanceira,
  classificarEtapaFechamento,
  podeConcluirDireto,
  statusFinalConciliacao,
} from '../../utils/conciliacaoFechamento'

const TIPOS_DIFERENCA = [
  { value: 'glosa_a_registrar', label: 'Glosa ainda não registrada' },
  { value: 'tributo_retencao', label: 'Tributo / retenção' },
  { value: 'pagamento_parcial', label: 'Pagamento parcial / complemento pendente' },
  { value: 'ajuste_contratual', label: 'Ajuste contratual' },
  { value: 'credito_debito', label: 'Crédito / débito da operadora' },
  { value: 'erro_cadastro', label: 'Erro de cadastro / lançamento' },
  { value: 'outro', label: 'Outro' },
]

const formatMoney = (value) => Number(value || 0).toLocaleString('pt-BR', {
  style: 'currency',
  currency: 'BRL',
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

const etapaConfig = {
  aguardando_recebimento: ['Aguardando recebimento', 'bg-slate-100 text-slate-700 border-slate-200'],
  com_diferenca: ['Precisa de ajuste', 'bg-amber-100 text-amber-800 border-amber-200'],
  devolvida: ['Devolvida para ajuste', 'bg-rose-100 text-rose-800 border-rose-200'],
  em_recurso: ['Em recurso', 'bg-sky-100 text-sky-800 border-sky-200'],
  pronta: ['Pronta para fechar', 'bg-emerald-100 text-emerald-800 border-emerald-200'],
  aguardando_aprovacao: ['Aguardando aprovação', 'bg-violet-100 text-violet-800 border-violet-200'],
  fechada: ['Fechada', 'bg-emerald-100 text-emerald-800 border-emerald-200'],
}

const EtapaBadge = ({ etapa }) => {
  const [label, classes] = etapaConfig[etapa] || [etapa || 'Em análise', 'bg-gray-100 text-gray-700 border-gray-200']
  return <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${classes}`}>{label}</span>
}

function ModalDiferenca({ conciliacao, onClose, onSave, saving }) {
  const [tipo, setTipo] = useState(conciliacao?.divergencia_tipo || '')
  const [observacao, setObservacao] = useState(conciliacao?.divergencia_observacao || '')
  const financeiro = calcularConferenciaFinanceira(conciliacao)

  const submit = () => {
    if (!tipo) return notify.error('Selecione a causa da diferença.')
    if (!observacao.trim()) return notify.error('Informe o que foi conferido e qual será a ação.')
    onSave({ tipo, observacao: observacao.trim() })
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4">
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b p-5">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Registrar análise da diferença</h2>
            <p className="mt-1 text-sm text-gray-500">Lote {conciliacao?.numero_lote || '-'} · {conciliacao?.convenios?.nome || 'Convênio'}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 hover:bg-gray-100"><X className="h-5 w-5" /></button>
        </div>

        <div className="space-y-5 p-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">Apresentado</p><p className="mt-1 font-semibold">{formatMoney(financeiro.cobrado)}</p></div>
            <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">Pago</p><p className="mt-1 font-semibold text-emerald-700">{formatMoney(financeiro.pago)}</p></div>
            <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">Retenções</p><p className="mt-1 font-semibold">{formatMoney(financeiro.tributos)}</p></div>
            <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">Glosa</p><p className="mt-1 font-semibold text-rose-700">{formatMoney(financeiro.glosa)}</p></div>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-amber-700">Diferença ainda não conciliada</p>
            <p className="mt-1 text-2xl font-bold text-amber-900">{formatMoney(financeiro.diferenca)}</p>
            <p className="mt-2 text-xs text-amber-800">
              O MedSync reconheceu o padrão deste recebimento como valor pago {financeiro.convencaoPagamento === 'liquido' ? 'líquido, depois das retenções' : 'bruto, antes das retenções'}.
              A justificativa documenta a causa, mas não zera a diferença sozinha.
            </p>
          </div>

          <label className="block">
            <span className="text-sm font-medium text-gray-700">Causa identificada</span>
            <select value={tipo} onChange={(e) => setTipo(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-100">
              <option value="">Selecione...</option>
              {TIPOS_DIFERENCA.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-gray-700">O que foi conferido / próxima ação</span>
            <textarea value={observacao} onChange={(e) => setObservacao(e.target.value)} rows={5} placeholder="Ex.: pagamento parcial; aguardando complemento da operadora. Ou: retenção lançada incorretamente; corrigir recebimento." className="mt-1 w-full resize-none rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-100" />
          </label>
        </div>

        <div className="flex justify-end gap-2 border-t bg-gray-50 p-4">
          <button type="button" onClick={onClose} className="rounded-xl border bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50">Cancelar</button>
          <button type="button" disabled={saving} onClick={submit} className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-50">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />} Salvar análise
          </button>
        </div>
      </div>
    </div>
  )
}

function ModalDecisao({ titulo, descricao, confirmLabel, confirmClass, observationRequired = false, onClose, onConfirm, saving }) {
  const [observacao, setObservacao] = useState('')
  const confirmar = () => {
    if (observationRequired && !observacao.trim()) return notify.error('Informe o motivo da devolução.')
    onConfirm(observacao.trim())
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b p-5">
          <div><h2 className="text-lg font-bold text-gray-900">{titulo}</h2><p className="mt-1 text-sm text-gray-500">{descricao}</p></div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 hover:bg-gray-100"><X className="h-5 w-5" /></button>
        </div>
        <div className="p-5">
          <label className="block text-sm font-medium text-gray-700">Observação {observationRequired ? '*' : '(opcional)'}</label>
          <textarea value={observacao} onChange={(e) => setObservacao(e.target.value)} rows={4} className="mt-1 w-full resize-none rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-100" placeholder="Registre um comentário para a trilha de auditoria." />
        </div>
        <div className="flex justify-end gap-2 border-t bg-gray-50 p-4">
          <button type="button" onClick={onClose} className="rounded-xl border bg-white px-4 py-2.5 text-sm font-medium">Cancelar</button>
          <button type="button" disabled={saving} onClick={confirmar} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50 ${confirmClass}`}>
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
  const [origin, setOrigin] = useState('todos')
  const [tab, setTab] = useState('ajustes')
  const [analise, setAnalise] = useState(null)
  const [decisao, setDecisao] = useState(null)

  const isAprovador = podeConcluirDireto(profile)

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

      const ids = (rows || []).map((row) => row.id)
      const convenioIds = [...new Set((rows || []).map((r) => r.convenio_id).filter(Boolean))]
      const unidadeIds = [...new Set((rows || []).map((r) => r.unidade_id).filter(Boolean))]

      const [conveniosResponse, unidadesResponse, recursosResponse] = await Promise.all([
        convenioIds.length ? supabase.from('convenios').select('id,nome,registro_ans').in('id', convenioIds) : Promise.resolve({ data: [] }),
        unidadeIds.length ? supabase.from('unidades').select('id,nome').in('id', unidadeIds) : Promise.resolve({ data: [] }),
        ids.length ? supabase.from('recursos').select('id,conciliacao_id,status,numero_protocolo,valor_solicitado,valor_deferido,valor_indeferido').eq('tenant_id', tenantAtual.id).in('conciliacao_id', ids) : Promise.resolve({ data: [] }),
      ])
      if (conveniosResponse.error) throw conveniosResponse.error
      if (unidadesResponse.error) throw unidadesResponse.error
      if (recursosResponse.error) throw recursosResponse.error

      const convenioMap = Object.fromEntries((conveniosResponse.data || []).map((item) => [item.id, item]))
      const unidadeMap = Object.fromEntries((unidadesResponse.data || []).map((item) => [item.id, item]))
      const recursosMap = {}
      for (const recurso of recursosResponse.data || []) {
        recursosMap[recurso.conciliacao_id] = [...(recursosMap[recurso.conciliacao_id] || []), recurso]
      }

      setConciliacoes((rows || []).map((row) => ({
        ...row,
        convenios: convenioMap[row.convenio_id] || null,
        unidades: unidadeMap[row.unidade_id] || null,
        _recursos: recursosMap[row.id] || [],
      })))
    } catch (error) {
      console.error(error)
      notify.error('Não foi possível carregar as conciliações para conferência.')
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
            usuario_nome: profile?.nome || profile?.email || 'Usuário',
          },
        ],
      },
    }
  }

  const atualizar = async (conciliacao, patch, historyType, historyDetail) => {
    setSaving(true)
    try {
      const payload = {
        ...patch,
        metadata: appendHistory(conciliacao, historyType, historyDetail),
        updated_at: new Date().toISOString(),
      }
      const { error } = await supabase.from('conciliacoes').update(payload).eq('id', conciliacao.id).eq('tenant_id', tenantAtual.id)
      if (error) throw error
      notify.success('Conferência atualizada com sucesso.')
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
      divergencia_status: 'justificada',
      divergencia_tipo: payload.tipo,
      divergencia_observacao: payload.observacao,
      divergencia_atualizada_em: new Date().toISOString(),
      divergencia_atualizada_por: user?.id || null,
      liberacao_status: 'nao_solicitada',
    },
    'diferenca_analisada',
    `${TIPOS_DIFERENCA.find((item) => item.value === payload.tipo)?.label || payload.tipo}: ${payload.observacao}`,
  )

  const enviarParaAprovacao = async (conciliacao) => {
    const estado = classificarEtapaFechamento(conciliacao, conciliacao._recursos)
    if (!estado.podeFechar) return notify.error(estado.motivoBloqueio || 'Esta conciliação ainda não pode ser encaminhada para aprovação.')

    await atualizar(
      conciliacao,
      {
        divergencia_status: 'resolvida',
        divergencia_atualizada_em: new Date().toISOString(),
        divergencia_atualizada_por: user?.id || null,
        liberacao_status: 'aguardando',
        liberacao_solicitada_em: new Date().toISOString(),
        liberacao_solicitada_por: user?.id || null,
        liberacao_observacao: null,
      },
      'fechamento_enviado_aprovacao',
      'Conferência financeira concluída e enviada para aprovação de fechamento.',
    )
  }

  const concluir = async (conciliacao, observacao = '') => {
    const estado = classificarEtapaFechamento(conciliacao, conciliacao._recursos)
    if (!estado.podeFechar) return notify.error(estado.motivoBloqueio || 'Esta conciliação ainda não pode ser fechada.')
    const statusFinal = statusFinalConciliacao(conciliacao)
    await atualizar(
      conciliacao,
      {
        divergencia_status: 'resolvida',
        divergencia_atualizada_em: new Date().toISOString(),
        divergencia_atualizada_por: user?.id || null,
        liberacao_status: 'liberada',
        liberacao_decidida_em: new Date().toISOString(),
        liberacao_decidida_por: user?.id || null,
        liberacao_observacao: observacao || null,
        status: statusFinal,
      },
      'conciliacao_fechada',
      observacao || `Conferência concluída e conciliação fechada como ${statusFinal}.`,
    )
  }

  const confirmarDecisao = async (observacao) => {
    const { conciliacao, tipo } = decisao
    if (tipo === 'concluir' || tipo === 'aprovar') {
      await concluir(conciliacao, observacao)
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
        divergencia_atualizada_por: user?.id || null,
      },
      'fechamento_devolvido',
      observacao,
    )
  }

  const classificar = (item) => classificarEtapaFechamento(item, item._recursos)

  const metrics = useMemo(() => {
    const base = conciliacoes.filter((item) => origin === 'todos' || getOrigin(item) === origin)
    const counts = {
      recebimento: 0,
      ajustes: 0,
      recursos: 0,
      prontas: 0,
      aprovacao: 0,
      historico: 0,
    }
    for (const item of base) {
      const etapa = classificar(item).etapa
      if (etapa === 'aguardando_recebimento') counts.recebimento += 1
      else if (etapa === 'com_diferenca' || etapa === 'devolvida') counts.ajustes += 1
      else if (etapa === 'em_recurso') counts.recursos += 1
      else if (etapa === 'pronta') counts.prontas += 1
      else if (etapa === 'aguardando_aprovacao') counts.aprovacao += 1
      else if (etapa === 'fechada') counts.historico += 1
    }
    return counts
  }, [conciliacoes, origin])

  const rows = useMemo(() => {
    const termo = search.trim().toLowerCase()
    return conciliacoes.filter((item) => {
      if (origin !== 'todos' && getOrigin(item) !== origin) return false
      if (termo) {
        const haystack = `${item.numero_lote || ''} ${item.protocolo || ''} ${item.convenios?.nome || ''} ${item.unidades?.nome || ''}`.toLowerCase()
        if (!haystack.includes(termo)) return false
      }
      const etapa = classificar(item).etapa
      if (tab === 'recebimento') return etapa === 'aguardando_recebimento'
      if (tab === 'ajustes') return etapa === 'com_diferenca' || etapa === 'devolvida'
      if (tab === 'recursos') return etapa === 'em_recurso'
      if (tab === 'prontas') return etapa === 'pronta'
      if (tab === 'aprovacao') return etapa === 'aguardando_aprovacao'
      if (tab === 'historico') return etapa === 'fechada'
      return true
    })
  }, [conciliacoes, origin, search, tab])

  const tabs = [
    { id: 'recebimento', label: 'Aguardando recebimento', count: metrics.recebimento, icon: WalletCards },
    { id: 'ajustes', label: 'Precisa de ajuste', count: metrics.ajustes, icon: AlertTriangle },
    { id: 'recursos', label: 'Em recurso', count: metrics.recursos, icon: RotateCcw },
    { id: 'prontas', label: 'Prontas para fechar', count: metrics.prontas, icon: FileCheck2 },
    { id: 'aprovacao', label: 'Aguardando aprovação', count: metrics.aprovacao, icon: Clock3 },
    { id: 'historico', label: 'Fechadas', count: metrics.historico, icon: ShieldCheck },
  ]

  return (
    <div className="space-y-6 p-4 lg:p-6">
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-900 p-6 text-white lg:p-8">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium">
                <CheckCircle2 className="h-4 w-4" /> Controle interno de encerramento
              </div>
              <h1 className="text-2xl font-bold lg:text-3xl">Conferência e Fechamento</h1>
              <p className="mt-2 max-w-3xl text-sm text-slate-200 lg:text-base">
                Aqui você confere o que efetivamente foi recebido, resolve diferenças e encerra a conciliação. Não é uma “liberação” da operadora ou da ANS; é o último controle interno do MedSync antes de considerar a conciliação fechada.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/conciliacao" className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-medium hover:bg-white/20">Conciliações <ArrowRight className="h-4 w-4" /></Link>
              <Link to="/integracoes/tiss/retornos" className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-medium hover:bg-white/20">Retornos TISS</Link>
              <button type="button" onClick={carregar} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-medium text-slate-900 hover:bg-slate-100"><RefreshCw className="h-4 w-4" /> Atualizar</button>
            </div>
          </div>
        </div>

        <div className="grid gap-0 border-t bg-slate-50 md:grid-cols-5">
          {[
            ['1', 'Recebeu?', 'Sem recebimento, não existe divergência financeira para analisar.'],
            ['2', 'Conferir', 'Comparamos apresentado, pagamento, retenções e glosa.'],
            ['3', 'Ajustar', 'Se houver diferença, corrija o lançamento ou documente a causa.'],
            ['4', 'Acompanhar recurso', 'Recurso em aberto impede o fechamento final.'],
            ['5', 'Fechar', 'Tudo conciliado: conclua ou envie para aprovação, conforme seu perfil.'],
          ].map(([numero, titulo, descricao]) => (
            <div key={numero} className="border-b border-slate-200 p-4 md:border-b-0 md:border-r last:border-r-0">
              <div className="flex items-center gap-2"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">{numero}</span><p className="text-sm font-semibold text-slate-900">{titulo}</p></div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{descricao}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        {tabs.map((item) => {
          const Icon = item.icon
          const active = tab === item.id
          return (
            <button key={item.id} onClick={() => setTab(item.id)} className={`rounded-2xl border p-4 text-left transition ${active ? 'border-indigo-300 bg-indigo-50 ring-2 ring-indigo-100' : 'border-gray-200 bg-white hover:border-gray-300'}`}>
              <div className="flex items-center justify-between"><Icon className={`h-5 w-5 ${active ? 'text-indigo-600' : 'text-gray-400'}`} /><span className="text-2xl font-bold text-gray-900">{item.count}</span></div>
              <p className="mt-3 text-xs font-medium text-gray-700">{item.label}</p>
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
              <option value="todos">Todas as origens</option>
              <option value="manual">Lançadas manualmente</option>
              <option value="tiss">Criadas / atualizadas via TISS</option>
            </select>
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex min-h-72 items-center justify-center gap-3 text-gray-500"><Loader2 className="h-5 w-5 animate-spin" /> Carregando conferência...</div>
        ) : rows.length === 0 ? (
          <div className="flex min-h-72 flex-col items-center justify-center p-8 text-center">
            <CheckCircle2 className="h-12 w-12 text-emerald-400" />
            <h2 className="mt-4 font-semibold text-gray-900">Nenhuma conciliação nesta etapa</h2>
            <p className="mt-1 max-w-md text-sm text-gray-500">Isso significa que não há itens pendentes para este estágio com os filtros atuais.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1180px]">
              <thead className="border-b bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-4 py-3">Conciliação</th>
                  <th className="px-4 py-3">Etapa</th>
                  <th className="px-4 py-3 text-right">Apresentado</th>
                  <th className="px-4 py-3 text-right">Pago</th>
                  <th className="px-4 py-3 text-right">Retenções</th>
                  <th className="px-4 py-3 text-right">Glosa</th>
                  <th className="px-4 py-3 text-right">Diferença</th>
                  <th className="px-4 py-3">Análise</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {rows.map((item) => {
                  const estado = classificar(item)
                  const financeiro = estado.financeiro
                  const temDiferenca = !financeiro.reconciliado
                  return (
                    <tr key={item.id} className="align-top hover:bg-slate-50/70">
                      <td className="px-4 py-4">
                        <Link to={`/conciliacao/detalhes/${item.id}`} className="font-semibold text-indigo-700 hover:underline">{item.numero_lote || 'Sem lote'}</Link>
                        <p className="mt-1 text-xs text-gray-500">{item.convenios?.nome || 'Convênio não identificado'}</p>
                        <p className="text-xs text-gray-400">{item.unidades?.nome || 'Unidade não identificada'} · Prot. {item.protocolo || '-'}</p>
                        <span className={`mt-2 inline-flex rounded-full px-2 py-1 text-[11px] font-medium ${getOrigin(item) === 'tiss' ? 'bg-violet-100 text-violet-700' : 'bg-slate-100 text-slate-700'}`}>{getOrigin(item) === 'tiss' ? 'TISS / Webservice' : 'Manual'}</span>
                      </td>
                      <td className="px-4 py-4">
                        <EtapaBadge etapa={estado.etapa} />
                        {estado.etapa === 'em_recurso' && <p className="mt-2 text-xs text-sky-700">{item._recursos.filter((r) => !['deferido', 'indeferido', 'parcialmente_deferido', 'cancelado'].includes(String(r.status || '').toLowerCase())).length} recurso(s) em andamento</p>}
                        {estado.etapa === 'devolvida' && item.liberacao_observacao && <p className="mt-2 max-w-48 text-xs text-rose-700">{item.liberacao_observacao}</p>}
                      </td>
                      <td className="px-4 py-4 text-right text-sm font-medium">{formatMoney(financeiro.cobrado)}</td>
                      <td className="px-4 py-4 text-right text-sm font-medium text-emerald-700">{formatMoney(financeiro.pago)}</td>
                      <td className="px-4 py-4 text-right text-sm">{formatMoney(financeiro.tributos)}</td>
                      <td className="px-4 py-4 text-right text-sm font-medium text-rose-700">{formatMoney(financeiro.glosa)}</td>
                      <td className={`px-4 py-4 text-right text-sm font-bold ${temDiferenca && estado.recebeu ? 'text-amber-700' : 'text-emerald-700'}`}>
                        {estado.recebeu ? formatMoney(financeiro.diferenca) : '-'}
                        {estado.recebeu && <p className="mt-1 text-[10px] font-normal text-gray-400">pago {financeiro.convencaoPagamento}</p>}
                      </td>
                      <td className="px-4 py-4">
                        {item.divergencia_tipo ? (
                          <>
                            <p className="text-xs font-medium text-gray-700">{TIPOS_DIFERENCA.find((t) => t.value === item.divergencia_tipo)?.label || item.divergencia_tipo}</p>
                            <p className="mt-1 max-w-56 text-xs text-gray-500">{item.divergencia_observacao || '-'}</p>
                          </>
                        ) : <span className="text-xs text-gray-400">Sem análise manual</span>}
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex flex-wrap justify-end gap-2">
                          <Link to={`/conciliacao/detalhes/${item.id}`} className="rounded-lg border px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50">Detalhes</Link>

                          {estado.etapa === 'aguardando_recebimento' && (
                            <Link to={`/conciliacao/recebimento/${item.id}`} className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-700">Registrar recebimento</Link>
                          )}

                          {(estado.etapa === 'com_diferenca' || estado.etapa === 'devolvida') && (
                            <>
                              <Link to={`/conciliacao/recebimento/${item.id}`} className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 hover:bg-amber-100">Corrigir valores</Link>
                              {estado.etapa === 'com_diferenca' && <button type="button" onClick={() => setAnalise(item)} className="rounded-lg bg-amber-600 px-3 py-2 text-xs font-medium text-white hover:bg-amber-700">Analisar causa</button>}
                              {estado.etapa === 'devolvida' && !isAprovador && <button type="button" onClick={() => enviarParaAprovacao(item)} className="rounded-lg bg-violet-600 px-3 py-2 text-xs font-medium text-white hover:bg-violet-700">Reenviar para aprovação</button>}
                              {estado.etapa === 'devolvida' && isAprovador && <button type="button" onClick={() => setDecisao({ conciliacao: item, tipo: 'concluir' })} className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700">Concluir</button>}
                            </>
                          )}

                          {estado.etapa === 'em_recurso' && (
                            <Link to={`/conciliacao/recursos/${item.id}`} className="rounded-lg bg-sky-600 px-3 py-2 text-xs font-medium text-white hover:bg-sky-700">Acompanhar recurso</Link>
                          )}

                          {estado.etapa === 'pronta' && (
                            isAprovador
                              ? <button type="button" onClick={() => setDecisao({ conciliacao: item, tipo: 'concluir' })} className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700">Concluir conciliação</button>
                              : <button type="button" onClick={() => enviarParaAprovacao(item)} className="rounded-lg bg-violet-600 px-3 py-2 text-xs font-medium text-white hover:bg-violet-700">Enviar para aprovação</button>
                          )}

                          {estado.etapa === 'aguardando_aprovacao' && isAprovador && (
                            <>
                              <button type="button" onClick={() => setDecisao({ conciliacao: item, tipo: 'devolver' })} className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100">Devolver</button>
                              <button type="button" onClick={() => setDecisao({ conciliacao: item, tipo: 'aprovar' })} className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700">Aprovar fechamento</button>
                            </>
                          )}
                        </div>
                        {item.liberacao_decidida_em && estado.etapa === 'fechada' && <p className="mt-2 text-right text-[11px] text-gray-400">Fechada em {formatDate(item.liberacao_decidida_em)}</p>}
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
          <h3 className="font-semibold text-indigo-950">O que esta tela faz</h3>
          <p className="mt-2 text-sm leading-relaxed text-indigo-900">
            Ela responde uma pergunta simples: <strong>“podemos considerar esta conciliação encerrada?”</strong> Se ainda não recebeu, fica aguardando. Se recebeu diferente do esperado, vai para ajuste. Se existe recurso, acompanha o recurso. Só depois fica pronta para fechamento.
          </p>
        </div>
        <div className="rounded-2xl border border-violet-100 bg-violet-50 p-5">
          <h3 className="font-semibold text-violet-950">O que fica em Retornos TISS</h3>
          <p className="mt-2 text-sm leading-relaxed text-violet-900">
            XML sem vínculo, retorno ambíguo, erro de processamento e reprocessamento técnico continuam na Caixa de Retornos TISS. Eles não viram “divergência financeira” automaticamente.
          </p>
        </div>
      </section>

      {analise && <ModalDiferenca conciliacao={analise} onClose={() => setAnalise(null)} onSave={salvarAnalise} saving={saving} />}
      {decisao && (
        <ModalDecisao
          titulo={decisao.tipo === 'devolver' ? 'Devolver para ajuste' : decisao.tipo === 'aprovar' ? 'Aprovar fechamento' : 'Concluir conciliação'}
          descricao={decisao.tipo === 'devolver'
            ? 'A conciliação voltará para ajuste e deverá ser enviada novamente.'
            : 'Confirme que os valores estão conciliados e que não existe recurso pendente.'}
          confirmLabel={decisao.tipo === 'devolver' ? 'Devolver' : decisao.tipo === 'aprovar' ? 'Aprovar e fechar' : 'Concluir'}
          confirmClass={decisao.tipo === 'devolver' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'}
          observationRequired={decisao.tipo === 'devolver'}
          onClose={() => setDecisao(null)}
          onConfirm={confirmarDecisao}
          saving={saving}
        />
      )}
    </div>
  )
}
