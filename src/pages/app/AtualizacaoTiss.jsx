import { useEffect, useMemo, useState } from 'react'
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts'
import * as XLSX from 'xlsx'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { Link, useSearchParams } from 'react-router-dom'
import { AlertCircle, CheckCircle2, FileSearch, RefreshCw } from 'lucide-react'
import { FinanceiroClinicoIcon as WalletCards, AtualizacaoTissIcon } from '../../components/layout/MedSyncCoreIcons'
import { RetornoTissIcon as Inbox, GuiaAutorizadaIcon as ShieldCheck } from '../../components/layout/MedSyncTissIcons'
import toast from 'react-hot-toast'
import { obterLeituraHumanaTiss, TISS_STATUS_HUMAN_LABELS } from '../../utils/tissRetornoHumano'
import { TISS_TIPO_LABELS } from '../../services/tissMensagensService'
import { loadTissMonitorDay, tissMonitorIsToday } from '../../services/tissMonitorHistoryService'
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
  const [searchParams] = useSearchParams()
  const convenioInicial = searchParams.get('convenio') || ''
  const unidadeInicial = searchParams.get('unidade') || ''
  const [convenios, setConvenios] = useState([])
  const [convenioId, setConvenioId] = useState('')
  const [unidadeId, setUnidadeId] = useState(unidadeInicial)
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
  const [retornos, setRetornos] = useState([])
  const [monitorError, setMonitorError] = useState('')
  const [monitorVersion, setMonitorVersion] = useState(0)
  const [modoVisual, setModoVisual] = useState('cards')
  const [buscaRetorno, setBuscaRetorno] = useState('')
  const [autoMonitor, setAutoMonitor] = useState(true)
  const [ultimaConsulta, setUltimaConsulta] = useState(null)
  const [statusFiltro, setStatusFiltro] = useState('todos')
  const [diaRetorno, setDiaRetorno] = useState(() => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }))
  const monitorHoje = tissMonitorIsToday(diaRetorno)

  useEffect(() => {
    setRetornos([])
    setLastResult(null)
    setMonitorError('')
    setUltimaConsulta(null)
    setStatusFiltro('todos')
    setBuscaRetorno('')
  }, [tenantAtual?.id, convenioId])

  useEffect(() => {
    if (!tenantAtual?.id || !convenioId || !diaRetorno) return
    let active = true
    let busy = false
    const carregar = async () => {
      if (busy) return
      busy = true
      try {
        const data = await loadTissMonitorDay(supabase,{tenantId:tenantAtual.id,convenioId,dia:diaRetorno})
        if (active) { setRetornos(data); setMonitorError(''); setUltimaConsulta(new Date()) }
      } catch (error) { if (active) setMonitorError(error.message || 'Falha ao carregar retornos.') }
      finally { busy = false }
    }
    carregar()
    const timer = autoMonitor && monitorHoje ? setInterval(carregar, 15000) : null
    return () => { active = false; if (timer) clearInterval(timer) }
  }, [tenantAtual?.id, convenioId, diaRetorno, monitorVersion, autoMonitor, monitorHoje])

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
        setConvenioId(current => (data || []).some(c => String(c.id) === convenioInicial) ? convenioInicial : (data || []).some(c => String(c.id) === current) ? current : '')
      })
    return () => { mounted = false }
  }, [tenantAtual?.id, convenioInicial])

  useEffect(() => {
    setConfig(null)
    setConfigError('')
    setConciliacoes([])
    setConciliacaoId('')
    if (!convenioId || !tenantAtual?.id) return

    let mounted = true
    Promise.all([
      integracaoTissService.obterParametros(convenioId, unidadeId || null),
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
  }, [convenioId, tenantAtual?.id, unidadeId])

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

  const integrationReady = Boolean(config?.ativo && convenioId && (!unidadeId || unidades.some(u => String(u.id) === unidadeId)))
  const demonstrativoReady = integrationReady
  const recursoReady = integrationReady

  const executar = async (key, action) => {
    setLoadingKey(key)
    setLastResult(null)
    try {
      const result = await action()
      setLastResult({ key, success: true, text: formatResult(result), raw: result })
      toast.success('Resposta recebida. Confira o processamento abaixo.')
    } catch (error) {
      const message = error?.message || 'Falha ao consultar o webservice TISS.'
      setLastResult({ key, success: false, text: message })
      toast.error(message)
    } finally {
      setLoadingKey('')
      setMonitorVersion(v => v + 1)
    }
  }

  const visiveis = useMemo(() => retornos.filter(r => {
    const leitura = obterLeituraHumanaTiss(r)
    return (statusFiltro === 'todos' || r.status_processamento === statusFiltro) && [r.numero_protocolo, r.numero_demonstrativo, TISS_TIPO_LABELS[r.tipo_mensagem], leitura.title, leitura.summary].filter(Boolean).join(' ').toLowerCase().includes(buscaRetorno.trim().toLowerCase())
  }), [retornos, statusFiltro, buscaRetorno])
  const distribuicao = useMemo(() => ['processado','pendente','processando','erro','ignorado'].map((status, i) => ({
    status, name: TISS_STATUS_HUMAN_LABELS[status], value: retornos.filter(r => r.status_processamento === status).length,
    color: ['#059669','#d97706','#2563eb','#dc2626','#64748b'][i]
  })).filter(item => item.value > 0), [retornos])
  const porHora = useMemo(() => Array.from({length:24}, (_, hora) => ({
    hora: String(hora).padStart(2,'0') + 'h', total: retornos.filter(r => Number(new Date(r.recebido_em).toLocaleString('en-GB',{timeZone:'America/Sao_Paulo',hour:'2-digit',hourCycle:'h23'})) === hora).length
  })), [retornos])
  const financeiro = useMemo(() => {
    const result = { pago: 0, movimentos: 0, demonstrativos: 0, incompletos: 0 }
    for (const retorno of retornos) {
      if (obterLeituraHumanaTiss(retorno).title === 'Operadora respondeu sem demonstrativo') result.incompletos++
      const app = retorno.metadata?.aplicacao
      if (retorno.status_processamento !== 'processado' || !['pagamento','pagamento_odontologico'].includes(app?.tipo) || !Array.isArray(app.aplicacoes)) continue
      let informado = false
      for (const item of app.aplicacoes) {
        if (item?.valor_pago_adicionado != null && Number.isFinite(Number(item.valor_pago_adicionado))) {
          result.pago += Number(item.valor_pago_adicionado)
          informado = true
        }
        if (item?.movimentos_novos != null && Number.isFinite(Number(item.movimentos_novos))) result.movimentos += Number(item.movimentos_novos)
      }
      if (informado) result.demonstrativos++
    }
    return result
  }, [retornos])
  const exportarExcel = () => {
    const workbook = XLSX.utils.book_new()
    const sheet = XLSX.utils.json_to_sheet(visiveis.map(r => ({ Recebimento: r.recebido_em, Documento: TISS_TIPO_LABELS[r.tipo_mensagem] || r.tipo_mensagem, Protocolo: r.numero_protocolo, Demonstrativo: r.numero_demonstrativo, Situacao: TISS_STATUS_HUMAN_LABELS[r.status_processamento], Resultado: obterLeituraHumanaTiss(r).summary, Orientacao: obterLeituraHumanaTiss(r).nextAction })))
    sheet['!cols'] = [25,35,22,22,25,65,65].map(wch => ({wch}))
    XLSX.utils.book_append_sheet(workbook, sheet, 'Retornos')
    XLSX.writeFile(workbook, 'retornos-tiss-' + diaRetorno + '.xlsx')
  }
  const exportarPdf = () => {
    const doc = new jsPDF({orientation:'landscape'})
    doc.setFontSize(18)
    doc.text('MedSync | Central de retornos TISS', 14, 16)
    doc.setFontSize(10)
    doc.text('Recebimento: ' + diaRetorno + ' | Registros: ' + visiveis.length, 14, 24)
    autoTable(doc, {startY:30, head:[['Recebimento','Documento','Protocolo','Situação','Resultado']], body:visiveis.map(r => [new Date(r.recebido_em).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}), TISS_TIPO_LABELS[r.tipo_mensagem] || r.tipo_mensagem, r.numero_protocolo || '—', TISS_STATUS_HUMAN_LABELS[r.status_processamento] || r.status_processamento, obterLeituraHumanaTiss(r).summary]), styles:{fontSize:8,overflow:'linebreak'}, columnStyles:{4:{cellWidth:100}}, headStyles:{fillColor:[49,46,129]}})
    doc.save('retornos-tiss-' + diaRetorno + '.pdf')
  }
  const exportarRetornos = () => {
    const rows = visiveis
    const cell = value => {
      const text = String(value ?? '')
      return '"' + (/^[\s]*[=+@-]/.test(text) ? "'" + text : text).replaceAll('"', '""') + '"'
    }
    const csv = [['Recebido em','Processado em','Tipo','Protocolo','Demonstrativo','Situação','Tentativas','Observação'], ...rows.map(r => [r.recebido_em, r.processado_em, r.tipo_mensagem, r.numero_protocolo, r.numero_demonstrativo, r.status_processamento, r.tentativas, r.erro_processamento])].map(row => row.map(cell).join(';')).join('\r\n')
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'retornos-tiss-' + diaRetorno + '.csv'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const solicitarPagamento = () => executar('pagamento', () => {
    if (!competencia) throw new Error('Informe a competência do pagamento.')
    return integracaoTissService.solicitarDemonstrativoPagamento(convenioId, {
      tipoDemonstrativo: config?.tipo_demonstrativo_pagamento_auto || '1',
      competencia,
      conciliacaoId: conciliacaoId || null,
      unidadeId: unidadeId || conciliacaoAtual?.unidade_id || null,
    })
  })

  const solicitarAnalise = (key, protocolo) => executar(key, () => {
    const numero = String(protocolo || '').trim()
    if (!numero) throw new Error('Informe o protocolo da operadora.')
    return integracaoTissService.solicitarDemonstrativoAnaliseConta(
      convenioId,
      [numero],
      conciliacaoId || null,
      { unidadeId: unidadeId || conciliacaoAtual?.unidade_id || null },
    )
  })

  const consultarRecurso = () => executar('recurso', () => {
    const numero = String(protocoloRecurso || '').trim()
    if (!numero) throw new Error('Informe o protocolo do recurso de glosa.')
    return integracaoTissService.consultarStatusRecurso(convenioId, numero, conciliacaoId || null, unidadeId || conciliacaoAtual?.unidade_id || null)
  })

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="rounded-2xl bg-gradient-to-r from-slate-950 to-indigo-950 p-6 text-white shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex items-center gap-2 text-sm text-indigo-200"><ShieldCheck className="h-4 w-4" /> Central segura de consulta TISS</div>
              <h1 className="mt-2 text-2xl font-bold flex items-center gap-2"><AtualizacaoTissIcon className="h-7 w-7 shrink-0 text-blue-700 dark:text-blue-300"/>Atualização via Webservice</h1>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">Solicite diretamente à operadora demonstrativos e status. O MedSync preserva o XML retornado e somente atualiza guias, glosas, pagamentos ou recursos quando a resposta da operadora contém evidência compatível.</p>
            </div>
            <Link to="/integracoes/tiss/modelos?modelo=pagamento" className="rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-medium hover:bg-white/20">Modelos oficiais TISS</Link>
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
              <span className="rounded-full bg-indigo-100 px-2.5 py-1 font-medium text-indigo-700">Demonstrativos via webservice</span>
              <span className="rounded-full bg-violet-100 px-2.5 py-1 font-medium text-violet-700">Status de recurso via webservice</span>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">TISS {config.versao_padrao || '—'}</span>
            </div>
          )}
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <ActionCard icon={WalletCards} title="Demonstrativo de pagamentos" description="Solicita à operadora os pagamentos de uma competência. O retorno pode atualizar pagamento real, tributos e demonstrativos somente quando o XML trouxer esses dados." disabled={!demonstrativoReady || Boolean(loadingKey)} loading={loadingKey === 'pagamento'} onSubmit={solicitarPagamento} buttonLabel="Solicitar demonstrativo de pagamento">
            <label className="block text-sm text-gray-700">Competência
              <input type="month" value={competencia} onChange={(e) => setCompetencia(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5" />
            </label>
          </ActionCard>

          <ActionCard icon={FileSearch} title="Contas médicas / análise de conta" description="Consulta o demonstrativo de análise de conta do protocolo selecionado para atualizar guias, valores apresentados e análise retornada pela operadora." disabled={!demonstrativoReady || Boolean(loadingKey)} loading={loadingKey === 'analise'} onSubmit={() => solicitarAnalise('analise', protocoloAnalise)} buttonLabel="Atualizar contas médicas">
            <label className="block text-sm text-gray-700">Protocolo da operadora
              <input value={protocoloAnalise} onChange={(e) => setProtocoloAnalise(e.target.value)} placeholder="Ex.: 1168970737" className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5" />
            </label>
          </ActionCard>

          <ActionCard icon={AlertCircle} title="Demonstrativo de glosas" description="No padrão TISS, as glosas vêm no Demonstrativo de Análise de Conta. Esta ação consulta esse documento e deixa o processador atualizar somente as glosas efetivamente devolvidas pela operadora." disabled={!demonstrativoReady} loading={loadingKey === 'glosas'} onSubmit={() => solicitarAnalise('glosas', protocoloGlosa)} buttonLabel="Atualizar glosas">
            <label className="block text-sm text-gray-700">Protocolo da operadora
              <input value={protocoloGlosa} onChange={(e) => setProtocoloGlosa(e.target.value)} placeholder="Protocolo relacionado às contas/glosas" className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5" />
            </label>
          </ActionCard>

          <ActionCard icon={RefreshCw} title="Status de recurso de glosa" description="Consulta o protocolo do recurso de glosa no endpoint de status da operadora. O retorno fica auditável e pode atualizar o recurso quando houver resposta TISS válida." disabled={!recursoReady || Boolean(loadingKey)} loading={loadingKey === 'recurso'} onSubmit={consultarRecurso} buttonLabel="Consultar status do recurso">
            <label className="block text-sm text-gray-700">Protocolo do recurso
              <input value={protocoloRecurso} onChange={(e) => setProtocoloRecurso(e.target.value)} placeholder="Número do protocolo do recurso" className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5" />
            </label>
          </ActionCard>
        </div>

        {convenioId && (
          <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="font-semibold text-gray-900">Monitor de retornos TISS</h2><p className="text-sm text-gray-600">Histórico por convênio e dia de recebimento, abrangendo todas as unidades e competências.</p></div>
              <button type="button" onClick={() => setMonitorVersion(v => v + 1)} className="rounded-xl border px-3 py-2 text-sm">Atualizar monitor</button>
              <button type="button" disabled={!retornos.length || Boolean(monitorError)} onClick={exportarRetornos} className="rounded-xl border px-3 py-2 text-sm disabled:opacity-50">Exportar CSV</button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={autoMonitor && monitorHoje} disabled={!monitorHoje} onChange={e => setAutoMonitor(e.target.checked)} /> {monitorHoje ? 'Atualização automática (15s)' : 'Histórico: atualização manual'}</label>
              <span className="text-xs text-gray-500">{ultimaConsulta ? 'Última leitura: ' + ultimaConsulta.toLocaleTimeString('pt-BR') : 'Aguardando leitura'}</span>
              <button type="button" disabled={!visiveis.length || Boolean(monitorError)} onClick={exportarExcel} className="rounded-xl border px-3 py-2 text-sm disabled:opacity-50">Exportar Excel</button>
              <button type="button" disabled={!visiveis.length || Boolean(monitorError)} onClick={exportarPdf} className="rounded-xl border px-3 py-2 text-sm disabled:opacity-50">Exportar PDF</button>
              <div role="group" aria-label="Visualização dos retornos" className="inline-flex rounded-xl border p-1">{['cards','tabela'].map(modo => <button type="button" key={modo} aria-pressed={modoVisual === modo} onClick={() => setModoVisual(modo)} className={'rounded-lg px-3 py-1.5 text-sm ' + (modoVisual === modo ? 'bg-indigo-600 text-white' : 'text-gray-600')}>{modo === 'cards' ? 'Cards' : 'Tabela'}</button>)}</div>
              <input aria-label="Buscar retornos" placeholder="Buscar protocolo ou resultado" value={buscaRetorno} onChange={e => setBuscaRetorno(e.target.value)} className="rounded-xl border px-3 py-2 text-sm"/>
              <label className="text-sm">Data de recebimento <input type="date" value={diaRetorno} onChange={e => { setRetornos([]); setUltimaConsulta(null); setStatusFiltro('todos'); setDiaRetorno(e.target.value) }} className="rounded-lg border p-2" /></label>
              <label className="text-sm">Status <select value={statusFiltro} onChange={e => setStatusFiltro(e.target.value)} className="rounded-lg border p-2"><option value="todos">Todos</option>{[...new Set(retornos.map(r => r.status_processamento))].map(status => <option key={status} value={status}>{status}</option>)}</select></label>
            </div>
            {monitorError && <p role="alert" className="text-sm text-red-700">{monitorError}</p>}
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {[['Recebidos', retornos.length], ['Processados', retornos.filter(r => r.status_processamento === 'processado').length], ['Pendentes', retornos.filter(r => r.status_processamento === 'pendente').length], ['Erros', retornos.filter(r => r.status_processamento === 'erro').length]].map(([label, total]) => <div key={label} className="rounded-xl border p-3"><p className="text-xs text-gray-600">{label}</p><p className="text-2xl font-semibold">{total}</p></div>)}
            </div>
            <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 dark:border-slate-700 dark:bg-slate-800">
              <h3 className="font-semibold dark:text-white">Impacto financeiro registrado</h3>
              <p className="mt-1 text-xs text-gray-600 dark:text-slate-300">Movimentos adicionados pelos retornos carregados neste dia de recebimento. Não representa saldo acumulado nem total da competência.</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-white p-3 dark:bg-slate-900"><p className="text-xs text-gray-500">Pagamento adicionado</p><p className="text-xl font-semibold text-emerald-700 dark:text-emerald-400">{financeiro.demonstrativos ? financeiro.pago.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}) : 'Não informado'}</p></div>
                <div className="rounded-xl bg-white p-3 dark:bg-slate-900"><p className="text-xs text-gray-500">Movimentos novos registrados</p><p className="text-xl font-semibold dark:text-white">{financeiro.demonstrativos ? financeiro.movimentos : '—'}</p></div>
                <div className="rounded-xl bg-white p-3 dark:bg-slate-900"><p className="text-xs text-gray-500">Respostas sem demonstrativo</p><p className="text-xl font-semibold text-amber-700 dark:text-amber-400">{financeiro.incompletos}</p></div>
              </div>
            </div>
            {retornos.length > 0 && <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border p-4"><h3 className="font-semibold">Situação dos retornos</h3><div className="h-52"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={distribuicao} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} onClick={entry => setStatusFiltro(entry.status || entry.payload?.status || 'todos')}>{distribuicao.map(item => <Cell key={item.status} fill={item.color} cursor="pointer"/>)}</Pie><Tooltip/></PieChart></ResponsiveContainer></div><div className="flex flex-wrap gap-2">{distribuicao.map(item => <button type="button" key={item.status} onClick={() => setStatusFiltro(item.status)} className="rounded-lg border px-2 py-1 text-xs"><span style={{color:item.color}}>●</span> {item.name}: {item.value}</button>)}</div></div>
              <div className="rounded-2xl border p-4"><h3 className="font-semibold">Atividade por horário</h3><div className="h-64"><ResponsiveContainer width="100%" height="100%"><BarChart data={porHora}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="hora" interval={3}/><YAxis allowDecimals={false}/><Tooltip/><Bar dataKey="total" name="Retornos recebidos" fill="#6366f1" radius={[4,4,0,0]}/></BarChart></ResponsiveContainer></div></div>
            </div>}
            <p className="text-xs text-gray-600">Processado não significa pagamento confirmado. Consulte os valores efetivos da conciliação. Exibição limitada aos 500 retornos mais recentes do dia.</p>
            <div className="flex items-center justify-between text-sm text-gray-600"><span>{visiveis.length} de {retornos.length} retornos</span><button type="button" onClick={() => {setBuscaRetorno('');setStatusFiltro('todos')}} className="text-indigo-700 underline">Limpar filtros</button></div>
            {modoVisual === 'cards' && <div className="grid gap-3 lg:grid-cols-2">{visiveis.map(r => {
              const leitura = obterLeituraHumanaTiss(r)
              return <article key={r.id} className="rounded-2xl border bg-white p-4 shadow-sm transition-shadow hover:shadow-md dark:bg-slate-900 dark:border-slate-700">
                <div className="flex items-start justify-between gap-3"><div><p className="text-xs text-gray-500">{TISS_TIPO_LABELS[r.tipo_mensagem] || 'Resposta da operadora'}</p><h3 className="mt-1 font-semibold dark:text-white">{leitura.title || TISS_STATUS_HUMAN_LABELS[r.status_processamento]}</h3></div><span className={'rounded-full px-2 py-1 text-xs ' + (r.status_processamento === 'processado' ? 'bg-emerald-100 text-emerald-800' : r.status_processamento === 'erro' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800')}>{TISS_STATUS_HUMAN_LABELS[r.status_processamento]}</span></div>
                <p className="mt-3 text-sm text-gray-700 dark:text-slate-300">{leitura.summary}</p>
                <ol className="my-4 space-y-2 border-l-2 border-indigo-200 pl-4 text-xs text-gray-600 dark:text-slate-300"><li>Recebido: {new Date(r.recebido_em).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})}</li><li>{r.processado_em ? 'Processamento registrado: ' + new Date(r.processado_em).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}) : 'Processamento: ' + (TISS_STATUS_HUMAN_LABELS[r.status_processamento] || 'Não confirmado')}</li></ol>
                <p className="rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-800 dark:text-slate-200">{leitura.nextAction}</p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-gray-500">{r.numero_protocolo ? 'Protocolo: ' + r.numero_protocolo : 'Sem protocolo informado'}</span><Link to={'/integracoes/tiss/retornos/' + r.id + (r.arquivo_historico ? '?arquivo=1' : '')} className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white">Ver resultado</Link></div>
              </article>
            })}</div>}
            {modoVisual === 'tabela' && <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b text-gray-600">{['Recebimento / processamento','Mensagem / versão','Protocolo / demonstrativo','Status / tentativas','Detalhes'].map(label => <th key={label} className="p-2">{label}</th>)}</tr></thead><tbody>
              {visiveis.map(r => <tr key={r.id} className="border-b align-top"><td className="p-2">{new Date(r.recebido_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}<div className="text-xs text-gray-500">{r.processado_em ? new Date(r.processado_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : 'Não processado'}</div></td><td className="p-2">{TISS_TIPO_LABELS[r.tipo_mensagem] || 'Resposta da operadora'}</td><td className="p-2">{r.numero_protocolo || '—'}<div>{r.numero_demonstrativo || '—'}</div></td><td className="p-2"><span className={r.status_processamento === 'erro' ? 'text-red-700' : r.status_processamento === 'processado' ? 'text-emerald-700' : 'text-amber-700'}>{TISS_STATUS_HUMAN_LABELS[r.status_processamento] || 'Situação não identificada'}</span><div>{r.tentativas ?? 0} tentativa(s)</div></td><td className="p-2 max-w-md break-words">{obterLeituraHumanaTiss(r).summary}<div className="mt-1 text-xs text-gray-600">{obterLeituraHumanaTiss(r).nextAction}</div><Link to={'/integracoes/tiss/retornos/' + r.id + (r.arquivo_historico ? '?arquivo=1' : '')} className="text-indigo-700 underline">Ver resultado completo</Link>{r.conciliacao_id && <div><Link className="text-indigo-700 underline" to={'/conciliacao/detalhes/' + r.conciliacao_id}>Ver conciliação</Link></div>}<details className="text-xs"><summary>Identificador do retorno</summary>{r.id}</details></td></tr>)}
            </tbody></table></div>}
            {!visiveis.length && !monitorError && <p className="text-sm text-gray-500">Nenhum retorno encontrado ou consulta em andamento.</p>}
          </section>
        )}

        {lastResult && (
          <div className={`rounded-2xl border p-4 ${lastResult.success ? 'border-emerald-200 bg-emerald-50' : 'border-red-200 bg-red-50'}`}>
            <div className="flex items-start gap-3">
              {lastResult.success ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" /> : <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />}
              <div>
                <p className={`font-medium ${lastResult.success ? 'text-emerald-900' : 'text-red-900'}`}>{lastResult.success ? 'Resposta da consulta recebida — processamento a confirmar' : 'Falha na consulta'}</p>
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

