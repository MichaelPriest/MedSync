import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, Banknote, CheckCircle2, RefreshCw } from 'lucide-react'
import { FinanceiroClinicoIcon as CircleDollarSign, FinanceiroClinicoIcon as WalletCards } from '../../../components/layout/MedSyncCoreIcons'
import { GlosaGuiaIcon as FileWarning, GuiaAutorizadaIcon as ShieldCheck } from '../../../components/layout/MedSyncTissIcons'
import {
  ClinicLoading,
  ClinicMetricCard,
  ClinicPage,
  ClinicPageHeader,
  ClinicStatusBadge,
  clinicPrimaryButtonClass,
  clinicSecondaryButtonClass,
} from '../../../components/clinica/ClinicUI'
import { ClinicTabs } from '../../../components/clinica/ClinicOverlay'
import ClinicDataTable from '../../../components/clinica/ClinicDataTable'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { montarDashboardExecutivo } from '../../../lib/operacao/dashboardExecutivo'
import { montarCentralGlosas } from '../../../lib/operacao/centralGlosas'
import { carregarFinanceiroClinica } from '../../../services/clinicaFinanceiroService'

const dinheiro = (value) => Number(value || 0).toLocaleString('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

const statusTone = {
  pendente: 'amber',
  aguardando_processamento: 'sky',
  processada: 'sky',
  conciliada: 'emerald',
  conciliada_com_glosa: 'violet',
  com_glosa: 'rose',
  cancelada: 'slate',
}

const recursoTone = {
  aberto: 'amber',
  pendente: 'amber',
  enviado: 'sky',
  protocolado: 'sky',
  em_analise: 'violet',
  parcialmente_deferido: 'violet',
  deferido: 'emerald',
  indeferido: 'rose',
  concluido: 'emerald',
}

export default function FinanceiroClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [dados, setDados] = useState(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('visao')

  const requestRef = useRef(0)
  const scope = (tenantAtual?.id || '') + ':' + (unidadeAtual?.id || '')
  const [loadedScope, setLoadedScope] = useState('')
  const [loadError, setLoadError] = useState('')

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    const request = ++requestRef.current
    setLoading(true)
    setLoadError('')
    setLoadedScope('')
    try {
      const resultado = await carregarFinanceiroClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null })
      if (request !== requestRef.current) return
      setDados(resultado)
    } catch (error) {
      if (request !== requestRef.current) return
      const message = error.message || 'Falha ao carregar Financeiro da Clínica.'
      setLoadError(message)
      notify.error(message)
    } finally {
      if (request === requestRef.current) {
        setLoadedScope(scope)
        setLoading(false)
      }
    }
  }, [tenantAtual?.id, unidadeAtual?.id, scope])

  useEffect(() => {
    void carregar()
    return () => { requestRef.current++ }
  }, [carregar])

  const ciclo = dados?.cicloConvenios || {}
  const todasConciliacoes = ciclo.conciliacoes || []
  const conciliacoes = useMemo(
    () => unidadeAtual?.id
      ? todasConciliacoes.filter((item) => item.unidade_id === unidadeAtual.id)
      : todasConciliacoes,
    [todasConciliacoes, unidadeAtual?.id],
  )

  const conciliacaoIds = useMemo(
    () => new Set(conciliacoes.map((item) => item.id)),
    [conciliacoes],
  )

  const glosas = useMemo(
    () => (ciclo.glosas || []).filter((item) => conciliacaoIds.has(item.conciliacao_id)),
    [ciclo.glosas, conciliacaoIds],
  )

  const recursos = useMemo(
    () => (ciclo.recursos || []).filter((item) => conciliacaoIds.has(item.conciliacao_id)),
    [ciclo.recursos, conciliacaoIds],
  )

  const executivo = useMemo(
    () => montarDashboardExecutivo(conciliacoes),
    [conciliacoes],
  )

  const centralGlosas = useMemo(
    () => montarCentralGlosas({ glosas, recursos, conciliacoes }),
    [glosas, recursos, conciliacoes],
  )

  const recursoTotal = useMemo(
    () => recursos.reduce((sum, item) => sum + Number(item.valor_solicitado || 0), 0),
    [recursos],
  )



  if (loading || loadedScope !== scope) {
    return <ClinicPage><ClinicLoading label="Carregando dados financeiros..." /></ClinicPage>
  }
  if (loadError) {
    return <ClinicPage>
      <section role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
        <p className="font-semibold">Dados financeiros indisponíveis</p>
        <p className="mt-1">{loadError} Os totais não foram calculados para evitar exibir valores incompletos.</p>
        <button type="button" onClick={() => void carregar()} className={clinicSecondaryButtonClass + ' mt-3'}>Tentar novamente</button>
      </section>
    </ClinicPage>
  }

  return (
    <ClinicPage>
      <ClinicPageHeader
        title="Financeiro da Clínica"
        description="Visão financeira das guias da Clínica usando diretamente as tabelas oficiais da Conciliação, Glosas, Recursos e Guias TISS."
        icon={WalletCards}
        eyebrow="Clínica › Financeiro"
        meta={<ClinicStatusBadge tone="sky">{unidadeAtual?.nome || 'Todas as unidades'}</ClinicStatusBadge>}
        actions={
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void carregar()} className={clinicSecondaryButtonClass}>
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Atualizar
            </button>
            <Link to="/dashboard" className={clinicPrimaryButtonClass}>
              <CircleDollarSign className="h-4 w-4" />Abrir Conciliação
            </Link>
          </div>
        }
      />

      <div className="rounded-2xl border border-sky-100 bg-sky-50/60 p-4 text-xs leading-5 text-sky-900">
        <strong>Fonte única de dados:</strong> esta tela não cria títulos ou baixas financeiras paralelas.
        Cobrança, pagamento, tributos e status vêm de <code>conciliacoes</code>; glosas de <code>glosas</code>;
        recursos de <code>recursos</code>; e os valores por guia de <code>guias_tiss</code>.
      </div>

      <ClinicTabs
        value={tab}
        onChange={setTab}
        items={[
          { value: 'visao', label: 'Visão geral' },
          { value: 'conciliacoes', label: 'Conciliações', count: conciliacoes.length },
          { value: 'glosas', label: 'Glosas', count: glosas.length },
          { value: 'recursos', label: 'Recursos', count: recursos.length },
        ]}
      />

      {tab === 'visao' && (
        <div className="space-y-4">
          <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <ClinicMetricCard
              label="Apresentado"
              value={dinheiro(executivo.resumo.valor_apresentado)}
              hint="valor cobrado nas conciliações da Clínica"
              icon={CircleDollarSign}
              tone="sky"
            />
            <ClinicMetricCard
              label="Recebido com evidência"
              value={dinheiro(executivo.resumo.valor_pago_evidenciado)}
              hint="pagamento real confirmado"
              icon={CheckCircle2}
              tone="emerald"
            />
            <ClinicMetricCard
              label="Glosas"
              value={dinheiro(executivo.resumo.valor_glosa)}
              hint={`${glosas.length} registro(s) em glosas`}
              icon={AlertTriangle}
              tone="rose"
            />
            <ClinicMetricCard
              label="Recursos"
              value={dinheiro(recursoTotal)}
              hint={`${recursos.length} recurso(s) registrados`}
              icon={ShieldCheck}
              tone="violet"
            />
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Saldo operacional</p>
                <p className="mt-1 text-lg font-extrabold text-slate-900">{dinheiro(executivo.resumo.saldo_operacional)}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Conciliações</p>
                <p className="mt-1 text-lg font-extrabold text-slate-900">{conciliacoes.length}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Glosas vinculadas</p>
                <p className="mt-1 text-lg font-extrabold text-rose-700">{centralGlosas.length}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Recursos</p>
                <p className="mt-1 text-lg font-extrabold text-violet-700">{recursos.length}</p>
              </div>
            </div>
          </section>
        </div>
      )}

      {tab === 'conciliacoes' && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <ClinicDataTable
            data={conciliacoes}
            loading={loading}
            loadingLabel="Carregando conciliações..."
            emptyTitle="Sem conciliações da Clínica"
            emptyDescription="Após o envio/protocolo dos lotes TISS, a conciliação oficial aparecerá aqui."
            emptyIcon={CircleDollarSign}
            minWidth="1040px"
            pageSize={15}
            initialSort={{ key:'data_competencia', direction:'desc' }}
            columns={[
              { key:'convenio', header:'Convênio', sortValue:(item)=>item.convenios?.nome || '', className:'text-xs font-semibold text-slate-900', cell:(item)=>item.convenios?.nome || 'Convênio' },
              { key:'numero_lote', header:'Lote', className:'text-xs text-slate-600', cell:(item)=>item.numero_lote || '—' },
              { key:'protocolo', header:'Protocolo', className:'text-xs text-slate-600', cell:(item)=>item.protocolo || '—' },
              { key:'data_competencia', header:'Competência', className:'text-xs text-slate-600', cell:(item)=>item.data_competencia || '—' },
              { key:'valor_cobrado', header:'Cobrado', className:'text-xs font-semibold text-slate-800', cell:(item)=>dinheiro(item.valor_cobrado) },
              { key:'valor_pago', header:'Pago', className:'text-xs font-semibold text-emerald-700', cell:(item)=>dinheiro(item.data_pagamento_realizada ? item.valor_pago : 0) },
              { key:'valor_glosa', header:'Glosa', className:'text-xs font-semibold text-rose-700', cell:(item)=>dinheiro(item.valor_glosa) },
              { key:'valor_tributos', header:'Tributos', className:'text-xs text-slate-600', cell:(item)=>dinheiro(item.valor_tributos) },
              { key:'status', header:'Status', cell:(item)=><ClinicStatusBadge tone={statusTone[item.status] || 'slate'}>{item.status || 'pendente'}</ClinicStatusBadge> },
              { key:'acao', header:'Ação', sortable:false, cell:(item)=><Link to={`/conciliacao/detalhes/${item.id}`} className="inline-flex rounded-lg bg-[#0757f2] px-2.5 py-1.5 text-[10px] font-semibold text-white">Abrir</Link> },
            ]}
          />
        </section>
      )}

      {tab === 'glosas' && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <ClinicDataTable
            data={glosas}
            loading={loading}
            loadingLabel="Carregando glosas..."
            emptyTitle="Nenhuma glosa"
            emptyDescription="As glosas da tabela oficial aparecerão aqui quando vinculadas às conciliações da Clínica."
            emptyIcon={FileWarning}
            minWidth="980px"
            pageSize={15}
            initialSort={{ key:'data_identificacao', direction:'desc' }}
            columns={[
              { key:'codigo_glosa', header:'Código', className:'text-xs font-bold text-slate-900', cell:(item)=>item.codigo_glosa || '—' },
              { key:'descricao', header:'Descrição', className:'text-xs text-slate-600', cell:(item)=>item.descricao || item.motivo || '—' },
              { key:'valor', header:'Valor', className:'text-xs font-bold text-rose-700', cell:(item)=>dinheiro(item.valor) },
              { key:'data_identificacao', header:'Identificação', className:'text-xs text-slate-600', cell:(item)=>item.data_identificacao || '—' },
              { key:'status', header:'Status', cell:(item)=><ClinicStatusBadge tone={item.status === 'resolvida' ? 'emerald' : 'rose'}>{item.status || 'pendente'}</ClinicStatusBadge> },
              { key:'acao', header:'Ação', sortable:false, cell:(item)=><Link to={`/clinica/conciliacao/${item.conciliacao_id}/glosas`} className="inline-flex rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10px] font-semibold text-slate-700">Detalhar</Link> },
            ]}
          />
        </section>
      )}

      {tab === 'recursos' && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <ClinicDataTable
            data={recursos}
            loading={loading}
            loadingLabel="Carregando recursos..."
            emptyTitle="Nenhum recurso"
            emptyDescription="Os recursos da tabela oficial aparecerão aqui quando vinculados às glosas da Clínica."
            emptyIcon={ShieldCheck}
            minWidth="980px"
            pageSize={15}
            initialSort={{ key:'data_abertura', direction:'desc' }}
            columns={[
              { key:'numero_protocolo', header:'Protocolo', className:'text-xs font-semibold text-slate-900', cell:(item)=>item.numero_protocolo || '—' },
              { key:'data_abertura', header:'Abertura', className:'text-xs text-slate-600', cell:(item)=>item.data_abertura || '—' },
              { key:'valor_solicitado', header:'Solicitado', className:'text-xs font-bold text-violet-700', cell:(item)=>dinheiro(item.valor_solicitado) },
              { key:'valor_deferido', header:'Deferido', className:'text-xs font-semibold text-emerald-700', cell:(item)=>dinheiro(item.valor_deferido) },
              { key:'valor_indeferido', header:'Indeferido', className:'text-xs font-semibold text-rose-700', cell:(item)=>dinheiro(item.valor_indeferido) },
              { key:'status', header:'Status', cell:(item)=><ClinicStatusBadge tone={recursoTone[item.status] || 'slate'}>{item.status || 'pendente'}</ClinicStatusBadge> },
              { key:'acao', header:'Ação', sortable:false, cell:(item)=>item.conciliacao_id ? <Link to={`/clinica/conciliacao/${item.conciliacao_id}/recursos`} className="inline-flex rounded-lg bg-[#0757f2] px-2.5 py-1.5 text-[10px] font-semibold text-white">Abrir recurso</Link> : '—' },
            ]}
          />
        </section>
      )}

      <div className="rounded-2xl border border-amber-100 bg-amber-50/70 p-4 text-xs leading-5 text-amber-900">
        <Banknote className="mr-1 inline h-4 w-4" />
        Baixas e pagamentos de convênio devem ser registrados no fluxo oficial da Conciliação, preservando a evidência TISS/bancária.
      </div>
    </ClinicPage>
  )
}
