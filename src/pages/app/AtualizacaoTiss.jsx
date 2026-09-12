import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, CheckCircle2, FileSearch, Inbox, RefreshCw, ShieldCheck, WalletCards } from 'lucide-react'
import toast from 'react-hot-toast'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { integracaoTissService } from '../../services/integracaoTissService'

const hojeCompetencia = () => new Date().toISOString().slice(0, 7)

const formatResult = (value) => {
  if (!value) return 'Solicitação concluída.'
  const parts = []
  if (value.protocolo) parts.push(`Protocolo ${value.protocolo}`)
  if (value.numero_protocolo) parts.push(`Protocolo ${value.numero_protocolo}`)
  if (value.situacao) parts.push(`Situação ${value.situacao}`)
  if (value.status) parts.push(`Status ${value.status}`)
  if (value.http_status) parts.push(`HTTP ${value.http_status}`)
  if (value.mensagem_recebida?.id) parts.push(`Retorno ${value.mensagem_recebida.id}`)
  return parts.length ? parts.join(' · ') : 'Solicitação concluída e encaminhada ao processamento TISS.'
}

function ActionCard({ icon: Icon, title, description, children, disabled, loading, onSubmit, buttonLabel }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600"><Icon className="h-5 w-5" /></div>
        <div>
          <h2 className="font-semibold text-gray-900">{title}</h2>
          <p className="mt-1 text-sm leading-6 text-gray-600">{description}</p>
        </div>
      </div>
      <div className="mt-5 space-y-4">{children}</div>
      <button
        type="button"
        onClick={onSubmit}
        disabled={disabled || loading}
        className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-gray-300"
      >
        <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        {loading ? 'Consultando webservice...' : buttonLabel}
      </button>
    </div>
  )
}

export default function AtualizacaoTiss() {
  const { tenantAtual, unidades = [] } = useTenant()
  const [convenios, setConvenios] = useState([])
  const [convenioId, setConvenioId] = useState('')
  const [unidadeId, setUnidadeId] = useState('')
  const [config, setConfig] = useState(null)
  const [configError, setConfigError] = useState('')
  const [conciliacoes, setConciliacoes] = useState([])
  const [conciliacaoId, setConciliacaoId] = useState('')
  const [competencia, setCompetencia] = useState(hojeCompetencia)
  const [protocoloAnalise, setProtocoloAnalise] = useState('')
  const [protocoloGlosa, setProtocoloGlosa] = useState('')
  const [protocoloRecurso, setProtocoloRecurso] = useState('')
  const [loadingKey, setLoadingKey] = useState('')
  const [lastResult, setLastResult] = useState(null)

  useEffect(() => {
    if (!tenantAtual?.id) return
    let mounted = true
    supabase
      .from('convenios')
      .select('id, nome, codigo_ans, registro_ans')
      .eq('tenant_id', tenantAtual.id)
      .order('nome')
      .then(({ data, error }) => {
        if (!mounted) return
        if (error) {
          toast.error('Não foi possível carregar os convênios.')
          return
        }
        setConvenios(data || [])
      })
    return () => { mounted = false }
  }, [tenantAtual?.id])

  useEffect(() => {
    setConfig(null)
    setConfigError('')
    setConciliacoes([])
    setConciliacaoId('')
    if (!convenioId || !tenantAtual?.id) return

    let mounted = true
    Promise.all([
      integracaoTissService.obterConfiguracao(convenioId),
      supabase
        .from('conciliacoes')
        .select('id, numero_lote, protocolo, data_competencia, status, unidade_id, codigo_prestador_operadora')
        .eq('tenant_id', tenantAtual.id)
        .eq('convenio_id', convenioId)
        .order('updated_at', { ascending: false })
        .limit(200),
    ]).then(([cfg, concResult]) => {
      if (!mounted) return
      setConfig(cfg)
      setConciliacoes(concResult.data || [])
    }).catch((error) => {
      if (!mounted) return
      setConfigError(error?.message || 'Integração TISS não configurada para este convênio.')
    })

    return () => { mounted = false }
  }, [convenioId, tenantAtual?.id])

  const conciliacoesFiltradas = useMemo(() => {
    if (!unidadeId) return conciliacoes
    return conciliacoes.filter((item) => item.unidade_id === unidadeId)
  }, [conciliacoes, unidadeId])

  const conciliacaoAtual = useMemo(
    () => conciliacoes.find((item) => item.id === conciliacaoId) || null,
    [conciliacoes, conciliacaoId]
  )

  useEffect(() => {
    if (!conciliacaoAtual) return
    if (conciliacaoAtual.protocolo) {
      setProtocoloAnalise(String(conciliacaoAtual.protocolo))
      setProtocoloGlosa(String(conciliacaoAtual.protocolo))
    }
  }, [conciliacaoAtual])

  const integrationReady = Boolean(config?.ativo && convenioId)
  const demonstrativoReady = integrationReady && Boolean(config?.url_solicitacao_demonstrativo)
  const recursoReady = integrationReady && Boolean(config?.url_status_recurso_glosa)

  const executar = async (key, action) => {
    setLoadingKey(key)
    setLastResult(null)
    try {
      const result = await action()
      setLastResult({ key, success: true, text: formatResult(result), raw: result })
      toast.success('Consulta TISS concluída.')
    } catch (error) {
      const message = error?.message || 'Falha ao consultar o webservice TISS.'
      setLastResult({ key, success: false, text: message })
      toast.error(message)
    } finally {
      setLoadingKey('')
    }
  }

  const solicitarPagamento = () => executar('pagamento', () => {
    if (!competencia) throw new Error('Informe a competência do pagamento.')
    return integracaoTissService.solicitarDemonstrativoPagamento(convenioId, {
      tipoDemonstrativo: config?.tipo_demonstrativo_pagamento_auto || '1',
      competencia: `${competencia}-01`,
      conciliacaoId: conciliacaoId || null,
    })
  })

  const solicitarAnalise = (key, protocolo) => executar(key, () => {
    const numero = String(protocolo || '').trim()
    if (!numero) throw new Error('Informe o protocolo da operadora.')
    return integracaoTissService.solicitarDemonstrativoAnaliseConta(
      convenioId,
      [numero],
      conciliacaoId || null,
    )
  })

  const consultarRecurso = () => executar('recurso', () => {
    const numero = String(protocoloRecurso || '').trim()
    if (!numero) throw new Error('Informe o protocolo do recurso de glosa.')
    return integracaoTissService.consultarStatusRecurso(convenioId, numero, conciliacaoId || null)
  })

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="rounded-2xl bg-gradient-to-r from-slate-950 to-indigo-950 p-6 text-white shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex items-center gap-2 text-sm text-indigo-200"><ShieldCheck className="h-4 w-4" /> Central segura de consulta TISS</div>
              <h1 className="mt-2 text-2xl font-bold">Atualização via Webservice</h1>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">Solicite diretamente à operadora demonstrativos e status. O MedSync preserva o XML retornado e somente atualiza guias, glosas, pagamentos ou recursos quando a resposta da operadora contém evidência compatível.</p>
            </div>
            <Link to="/integracoes/tiss/retornos" className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-medium hover:bg-white/20"><Inbox className="h-4 w-4" /> Caixa de Retornos TISS</Link>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-gray-900">Escopo da consulta</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <label className="text-sm text-gray-700">Convênio
              <select value={convenioId} onChange={(e) => setConvenioId(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5">
                <option value="">Selecione o convênio</option>
                {convenios.map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}
              </select>
            </label>
            <label className="text-sm text-gray-700">Unidade
              <select value={unidadeId} onChange={(e) => { setUnidadeId(e.target.value); setConciliacaoId('') }} className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5">
                <option value="">Todas as unidades</option>
                {unidades.map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}
              </select>
            </label>
            <label className="text-sm text-gray-700">Lote / conciliação (opcional)
              <select value={conciliacaoId} onChange={(e) => setConciliacaoId(e.target.value)} disabled={!convenioId} className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 disabled:bg-gray-100">
                <option value="">Consulta por convênio</option>
                {conciliacoesFiltradas.map((item) => <option key={item.id} value={item.id}>{item.numero_lote || 'Sem lote'} · {item.protocolo || 'sem protocolo'}</option>)}
              </select>
            </label>
          </div>

          {configError && <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{configError}</div>}
          {config && (
            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              <span className={`rounded-full px-2.5 py-1 font-medium ${config.ativo ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>{config.ativo ? 'Integração ativa' : 'Integração inativa'}</span>
              <span className={`rounded-full px-2.5 py-1 font-medium ${config.url_solicitacao_demonstrativo ? 'bg-indigo-100 text-indigo-700' : 'bg-gray-100 text-gray-600'}`}>Demonstrativos {config.url_solicitacao_demonstrativo ? 'configurados' : 'sem endpoint'}</span>
              <span className={`rounded-full px-2.5 py-1 font-medium ${config.url_status_recurso_glosa ? 'bg-violet-100 text-violet-700' : 'bg-gray-100 text-gray-600'}`}>Status recurso {config.url_status_recurso_glosa ? 'configurado' : 'sem endpoint'}</span>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">TISS {config.versao_padrao || '—'}</span>
            </div>
          )}
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <ActionCard icon={WalletCards} title="Demonstrativo de pagamentos" description="Solicita à operadora os pagamentos de uma competência. O retorno pode atualizar pagamento real, tributos e demonstrativos somente quando o XML trouxer esses dados." disabled={!demonstrativoReady} loading={loadingKey === 'pagamento'} onSubmit={solicitarPagamento} buttonLabel="Solicitar demonstrativo de pagamento">
            <label className="block text-sm text-gray-700">Competência
              <input type="month" value={competencia} onChange={(e) => setCompetencia(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5" />
            </label>
          </ActionCard>

          <ActionCard icon={FileSearch} title="Contas médicas / análise de conta" description="Consulta o demonstrativo de análise de conta do protocolo selecionado para atualizar guias, valores apresentados e análise retornada pela operadora." disabled={!demonstrativoReady} loading={loadingKey === 'analise'} onSubmit={() => solicitarAnalise('analise', protocoloAnalise)} buttonLabel="Atualizar contas médicas">
            <label className="block text-sm text-gray-700">Protocolo da operadora
              <input value={protocoloAnalise} onChange={(e) => setProtocoloAnalise(e.target.value)} placeholder="Ex.: 1168970737" className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5" />
            </label>
          </ActionCard>

          <ActionCard icon={AlertCircle} title="Demonstrativo de glosas" description="No padrão TISS, as glosas vêm no Demonstrativo de Análise de Conta. Esta ação consulta esse documento e deixa o processador atualizar somente as glosas efetivamente devolvidas pela operadora." disabled={!demonstrativoReady} loading={loadingKey === 'glosas'} onSubmit={() => solicitarAnalise('glosas', protocoloGlosa)} buttonLabel="Atualizar glosas">
            <label className="block text-sm text-gray-700">Protocolo da operadora
              <input value={protocoloGlosa} onChange={(e) => setProtocoloGlosa(e.target.value)} placeholder="Protocolo relacionado às contas/glosas" className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5" />
            </label>
          </ActionCard>

          <ActionCard icon={RefreshCw} title="Status de recurso de glosa" description="Consulta o protocolo do recurso de glosa no endpoint de status da operadora. O retorno fica auditável e pode atualizar o recurso quando houver resposta TISS válida." disabled={!recursoReady} loading={loadingKey === 'recurso'} onSubmit={consultarRecurso} buttonLabel="Consultar status do recurso">
            <label className="block text-sm text-gray-700">Protocolo do recurso
              <input value={protocoloRecurso} onChange={(e) => setProtocoloRecurso(e.target.value)} placeholder="Número do protocolo do recurso" className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5" />
            </label>
          </ActionCard>
        </div>

        {lastResult && (
          <div className={`rounded-2xl border p-4 ${lastResult.success ? 'border-emerald-200 bg-emerald-50' : 'border-red-200 bg-red-50'}`}>
            <div className="flex items-start gap-3">
              {lastResult.success ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" /> : <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />}
              <div>
                <p className={`font-medium ${lastResult.success ? 'text-emerald-900' : 'text-red-900'}`}>{lastResult.success ? 'Consulta concluída' : 'Falha na consulta'}</p>
                <p className={`mt-1 text-sm ${lastResult.success ? 'text-emerald-800' : 'text-red-800'}`}>{lastResult.text}</p>
                {lastResult.success && <Link to="/integracoes/tiss/retornos" className="mt-2 inline-flex text-sm font-medium text-indigo-700 hover:text-indigo-900">Ver retorno e processamento TISS</Link>}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
