import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { swalConfirm } from '../../lib/swal'
import { integracaoTissService } from '../../services/integracaoTissService'
import { AlertTriangle, Clock3, RefreshCw } from 'lucide-react'
import { AutomacaoTissIcon as Bot, GuiaAutorizadaIcon as ShieldCheck, AutomacaoTissIcon } from '../../components/layout/MedSyncTissIcons'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import { resumirAutomacoesTiss } from '../../lib/operacao/automacaoTiss'

const ROTULOS = {
  nao_configurado: 'Não configurado',
  inativo: 'Integração inativa',
  manual: 'Somente manual',
  erro: 'Erro na última sincronização',
  aguardando_configuracao: 'Aguardando configuração',
  devido: 'Sincronização devida',
  em_dia: 'Em dia',
}

const formatarData = (value) => value ? new Date(value).toLocaleString('pt-BR') : '—'

export default function AutomacaoTiss() {
  const { tenantAtual } = useTenant()
  const [loading, setLoading] = useState(false)
  const [configs, setConfigs] = useState([])
  const [falha, setFalha] = useState('')
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState('todos')
  const [ultimaLeitura, setUltimaLeitura] = useState(null)

  const [historico, setHistorico] = useState([])
  const [erroHistorico, setErroHistorico] = useState(false)
  const [autoAtualizar, setAutoAtualizar] = useState(true)
  const [pausando, setPausando] = useState('')
  const [agora, setAgora] = useState(() => new Date())
  const requestRef = useRef(0)
  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) { setLoading(false); return }
    const request = ++requestRef.current
    setLoading(true)
    setFalha('')
    try {
      const campos = 'id,convenio_id,ativo,sincronizacao_automatica,intervalo_sincronizacao_minutos,tipos_demonstrativos,tipo_demonstrativo_pagamento_auto,ultima_sincronizacao_em,ultima_sincronizacao_status,ultima_sincronizacao_detalhes'
      const [padrao, especificas, operadoras, unidades, retornos] = await Promise.all([
        supabase.from('convenios_integracao').select(campos + ',convenios!inner(id,nome,tenant_id)').eq('convenios.tenant_id', tenantAtual.id),
        supabase.from('convenios_integracao_unidades').select(campos + ',unidade_id').eq('tenant_id', tenantAtual.id),
        supabase.from('convenios').select('id,nome').eq('tenant_id', tenantAtual.id).order('nome'),
        supabase.from('unidades').select('id,nome').eq('tenant_id', tenantAtual.id),
        supabase.from('tiss_mensagens_recebidas')
          .select('id,convenio_id,tipo_mensagem,status_processamento,recebido_em,processado_em,metadata')
          .eq('tenant_id', tenantAtual.id).contains('metadata', { coleta_automatica: true })
          .gte('recebido_em', new Date(Date.now() - 7 * 86400000).toISOString())
          .order('recebido_em', { ascending: false }).limit(500),
      ])
      if (request !== requestRef.current) return
      if (padrao.error || especificas.error || operadoras.error || unidades.error) {
        setFalha('Não foi possível consultar todas as configurações. Tente novamente.')
        setConfigs([])
      } else {
        const lista = padrao.data || []
        const overrides = (especificas.data || []).map(item => ({
          ...item,
          convenios: (operadoras.data || []).find(c => c.id === item.convenio_id),
          unidade_nome: (unidades.data || []).find(u => u.id === item.unidade_id)?.nome || 'Unidade',
        }))
        setConfigs([...lista, ...overrides])
        setUltimaLeitura(new Date())
      }
      setErroHistorico(Boolean(retornos.error))
      setHistorico(retornos.data || [])
    } catch {
      if (request !== requestRef.current) return
      setFalha('Falha de comunicação. Atualize o painel para tentar novamente.')
      setErroHistorico(true)
      setConfigs([])
      setHistorico([])
    } finally {
      if (request === requestRef.current) setLoading(false)
    }
  }, [tenantAtual?.id])

  useEffect(() => { setConfigs([]); setHistorico([]); setUltimaLeitura(null); carregar(); return () => { requestRef.current++ } }, [carregar])
  useEffect(() => {
    const timer = setInterval(() => setAgora(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    if (!tenantAtual?.id || !autoAtualizar || loading) return
    const timer = setTimeout(carregar, 30000)
    return () => clearTimeout(timer)
  }, [tenantAtual?.id, autoAtualizar, loading, carregar])
  const pausar = async (item) => {
    const escopo = item.unidade_id ? item.unidade_nome : 'configuração padrão (unidades que herdam o padrão)'
    if (!await swalConfirm({ title: 'Pausar automação TISS?', text: 'Pausar as próximas coletas de ' + item.convenios?.nome + ' — ' + escopo + '? Consultas já iniciadas podem terminar.', confirmText: 'Pausar automação', icon: 'warning' })) return
    setPausando(item.id)
    try {
      await integracaoTissService.pausarAutomacao(item.convenio_id, item.unidade_id)
      toast.success('Automação pausada neste escopo.')
      await carregar()
    } catch (error) {
      toast.error(error.message || 'Não foi possível pausar.')
    } finally {
      setPausando('')
    }
  }
  const resumo = useMemo(() => resumirAutomacoesTiss(configs, agora), [configs, agora])
  const visiveis = resumo.itens.filter(item => (filtro === 'todos' || item.diagnostico.estado === filtro) && ((item.convenios?.nome || '') + ' ' + (item.unidade_nome || '')).toLowerCase().includes(busca.toLowerCase()))

  return <div className="min-h-screen bg-gray-50 p-4 md:p-6">
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2"><Bot className="h-6 w-6 text-indigo-600" /><h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2"><AutomacaoTissIcon className="h-7 w-7 shrink-0 text-blue-700 dark:text-blue-300"/>Automação TISS</h1></div>
          <p className="mt-1 text-sm text-gray-500">Monitore as coletas, pause a automação por configuração e acesse as consultas manuais.</p>
        </div>
        <button data-manual-id="automacao-atualizar" type="button" onClick={carregar} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Atualizar painel</button>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <Link to="/configuracoes/integracao" className="rounded-xl border bg-white p-4 hover:border-indigo-500"><strong>Configurar automações</strong><p className="text-sm text-gray-500">Ativar, definir intervalo e tipos de retorno. Acesso administrativo.</p></Link>
        <Link to="/integracoes/tiss/atualizacao" className="rounded-xl border bg-white p-4 hover:border-indigo-500"><strong>Consultar operadora agora</strong><p className="text-sm text-gray-500">Executar consultas manuais sem esperar o agendamento.</p></Link>
        <Link to="/integracoes/tiss/retornos" className="rounded-xl border bg-white p-4 hover:border-indigo-500"><strong>Conferir resultados</strong><p className="text-sm text-gray-500">Ver documentos recebidos e efeitos financeiros.</p></Link>
      </div>
      {falha && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">{falha}</div>}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={autoAtualizar} onChange={e=>setAutoAtualizar(e.target.checked)}/>Atualizar painel automaticamente a cada 30 segundos</label>
      <div className="text-xs text-gray-500">Última leitura do painel: {formatarData(ultimaLeitura)}. A leitura não executa o worker. Unidades sem configuração própria herdam o padrão.</div>
      <div data-manual-id="automacao-resumo" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border bg-white p-4 shadow-sm"><p className="text-xs font-medium uppercase tracking-wide text-gray-500">Configurações</p><p className="mt-1 text-3xl font-bold text-gray-900">{resumo.total}</p></div>
        <div className="rounded-2xl border border-indigo-100 bg-indigo-50 p-4"><p className="text-xs font-medium uppercase tracking-wide text-indigo-600">Automáticas</p><p className="mt-1 text-3xl font-bold text-indigo-700">{resumo.automaticas}</p></div>
        <div className="rounded-2xl border border-amber-100 bg-amber-50 p-4"><p className="text-xs font-medium uppercase tracking-wide text-amber-600">Devidas</p><p className="mt-1 text-3xl font-bold text-amber-700">{resumo.devidas}</p></div>
        <div className="rounded-2xl border border-rose-100 bg-rose-50 p-4"><p className="text-xs font-medium uppercase tracking-wide text-rose-600">Com erro</p><p className="mt-1 text-3xl font-bold text-rose-700">{resumo.erros}</p></div>
      </div>

      <div className="flex flex-wrap gap-3"><input aria-label="Buscar operadora ou unidade" placeholder="Buscar operadora ou unidade" value={busca} onChange={e => setBusca(e.target.value)} className="rounded-xl border p-2"/><select aria-label="Filtrar situação" value={filtro} onChange={e => setFiltro(e.target.value)} className="rounded-xl border p-2"><option value="todos">Todas as situações</option>{Object.entries(ROTULOS).map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select></div>
      <div data-manual-id="automacao-integracoes" className="space-y-3">
        {visiveis.map((item) => {
          const diagnostico = item.diagnostico
          const erro = diagnostico.estado === 'erro'
          const alerta = diagnostico.devido || diagnostico.estado === 'aguardando_configuracao'
          return <div key={item.id} className="rounded-2xl border bg-white p-4 shadow-sm">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-gray-900">{item.convenios?.nome || 'Convênio'} · {item.unidade_nome || 'Padrão da operadora'}</p>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${erro ? 'bg-rose-100 text-rose-700' : alerta ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>{ROTULOS[diagnostico.estado] || diagnostico.estado}</span>
                  {erro || alerta ? <AlertTriangle className="h-4 w-4 text-amber-500" /> : <ShieldCheck className="h-4 w-4 text-emerald-500" />}
                </div>
                <p className="mt-2 text-sm text-gray-500">Tipos: {(item.tipos_demonstrativos || []).join(', ') || '—'} · intervalo mínimo {Math.max(15, Number(item.intervalo_sincronizacao_minutos || 60))} min</p>
              </div>
              <div className="grid gap-2 text-sm sm:grid-cols-2 lg:min-w-[470px]">
                <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-400">Última sincronização</p><p className="mt-1 font-medium text-gray-800">{formatarData(item.ultima_sincronizacao_em)}</p></div>
                <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-400">Próxima referência</p><p className="mt-1 font-medium text-gray-800">{formatarData(diagnostico.proxima_execucao_em)}</p>{diagnostico.proxima_execucao_em && <p className="text-xs text-gray-500">{diagnostico.devido ? 'Intervalo atingido' : 'Em aproximadamente '+Math.max(0,Math.ceil((Date.parse(diagnostico.proxima_execucao_em)-agora.getTime())/60000))+' min'}</p>}</div>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2"><Link className="rounded-lg border px-3 py-2 text-sm" to={'/configuracoes/integracao?convenio='+encodeURIComponent(item.convenio_id)+(item.unidade_id?'&unidade='+encodeURIComponent(item.unidade_id):'')}>{item.sincronizacao_automatica ? 'Configurar' : 'Configurar / ativar'}</Link><Link className="rounded-lg border px-3 py-2 text-sm" to={'/integracoes/tiss/atualizacao?convenio='+encodeURIComponent(item.convenio_id)+(item.unidade_id?'&unidade='+encodeURIComponent(item.unidade_id):'')}>Consultar agora</Link>{item.sincronizacao_automatica && <button type="button" disabled={Boolean(pausando) || loading} onClick={() => pausar(item)} className="rounded-lg border border-amber-300 px-3 py-2 text-sm text-amber-800 disabled:opacity-50">{pausando===item.id?'Pausando...':'Pausar automação'}</button>}</div>
            {item.ultima_sincronizacao_detalhes?.erro && <div className="mt-3 rounded-xl border border-rose-100 bg-rose-50 p-3 text-xs text-rose-700">{String(item.ultima_sincronizacao_detalhes.erro)}</div>}
          </div>
        })}
        {!loading && !visiveis.length && <div className="rounded-2xl border bg-white p-10 text-center text-sm text-gray-500"><Clock3 className="mx-auto mb-3 h-8 w-8 text-gray-300" />Nenhuma integração corresponde à consulta.</div>}
      </div>

      <section className="rounded-2xl border bg-white p-4 shadow-sm">
        <h2 className="font-semibold">Documentos recebidos automaticamente</h2>
        <p className="text-xs text-gray-500">Últimos 7 dias, até 500 documentos automáticos mais recentes. Não representa todas as execuções do agendador.</p>
        {erroHistorico ? <p role="alert">Não foi possível carregar o histórico.</p> : <>
          <div className="my-4 grid gap-3 sm:grid-cols-4">{[['Recebidos',historico.length],['Processados',historico.filter(m=>m.status_processamento==='processado').length],['Aguardando',historico.filter(m=>['pendente','processando'].includes(m.status_processamento)).length],['Com erro',historico.filter(m=>m.status_processamento==='erro').length]].map(([label,value])=><div key={label} className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">{label}</p><p className="text-2xl font-bold">{value}</p></div>)}</div>
          <div className="space-y-2">{historico.slice(0,20).map(m=><Link key={m.id} to={'/integracoes/tiss/retornos/'+m.id} className="flex flex-wrap justify-between gap-2 rounded-lg border p-3 text-sm"><span>{configs.find(c=>c.convenio_id===m.convenio_id)?.convenios?.nome || 'Operadora'} · {formatarData(m.recebido_em)}</span><span>{({processado:'Processado',pendente:'Aguardando',processando:'Processando',erro:'Precisa de atenção',ignorado:'Arquivado'})[m.status_processamento] || 'Situação não informada'} · Ver retorno</span></Link>)}</div>
          {!historico.length && <p className="text-sm text-gray-500">Nenhum documento automático encontrado nesta amostra.</p>}
        </>}
      </section>
      <div className="rounded-2xl border border-sky-100 bg-sky-50 p-4 text-sm text-sky-800">A sequência automática permanece a do worker existente: análise de conta → pagamento → recurso de glosa. A pausa afeta somente a configuração selecionada e não interrompe consultas em andamento. Para reativar, revise e salve a configuração. O painel não dispara o worker.</div>
    </div>
  </div>
}
