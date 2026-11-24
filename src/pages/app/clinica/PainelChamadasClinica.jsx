import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Link, useLocation } from 'react-router-dom'
import { BellRing, CheckCircle2, Clock3, Maximize2, Play, Plus, RefreshCw } from 'lucide-react'
import { AtendimentoClinicoIcon as Activity, PainelChamadasIcon as Monitor, AtendimentoClinicoIcon as Stethoscope, PacienteIcon as UserRound } from '../../../components/layout/MedSyncCoreIcons'
import { supabase } from '../../../lib/supabase/client'
import { useTenant } from '../../../contexts/TenantContext'
import { useAuth } from '../../../contexts/AuthContext'
import { notify } from '../../../lib/notify'
import {
  ClinicEmptyState, ClinicLoading, ClinicMetricCard, ClinicPage, ClinicPageHeader, ClinicStatusBadge,
  clinicFieldClass, clinicPrimaryButtonClass, clinicSecondaryButtonClass,
} from '../../../components/clinica/ClinicUI'

const ACTIVE_STATUSES = ['aguardando_triagem','chamado_triagem','em_triagem','aguardando_medico','chamado_medico','em_atendimento']
const STATUS_LABEL = {
  aguardando_triagem: 'Aguardando triagem', chamado_triagem: 'Chamado para triagem', em_triagem: 'Em triagem',
  aguardando_medico: 'Aguardando médico', chamado_medico: 'Chamado para consulta', em_atendimento: 'Em atendimento',
  concluido: 'Concluído', cancelado: 'Cancelado',
}
const TONE = { aguardando_triagem:'amber', chamado_triagem:'sky', em_triagem:'violet', aguardando_medico:'amber', chamado_medico:'sky', em_atendimento:'violet', concluido:'emerald', cancelado:'rose' }
const senha = (n) => `C${String(n || 0).padStart(4, '0')}`
const hora = (v) => v ? new Date(v).toLocaleTimeString('pt-BR', { hour:'2-digit', minute:'2-digit' }) : '—'
const erroHumano = (error) => {
  if (error?.code === '23505') return new Error('Este paciente já está na fila ativa desta unidade.')
  if (['42P01','PGRST205','PGRST204'].includes(error?.code)) return new Error('A fila de chamadas ainda não foi instalada no banco. Aplique a migration da fila clínica.')
  return error
}

export default function PainelChamadasClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const { user } = useAuth()
  const location = useLocation()
  const isDisplay = location.pathname.endsWith('/painel-chamadas')
  const [fila, setFila] = useState([])
  const [pacientes, setPacientes] = useState([])
  const [pacienteId, setPacienteId] = useState('')
  const [prioridade, setPrioridade] = useState('normal')
  const [etapaNova, setEtapaNova] = useState('triagem')
  const [salaNova, setSalaNova] = useState('')
  const [salaEdit, setSalaEdit] = useState({})
  const [filtro, setFiltro] = useState('todos')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState(null)
  const [somAtivo, setSomAtivo] = useState(false)
  const [relogio, setRelogio] = useState(() => new Date())
  const [ultimaAtualizacao, setUltimaAtualizacao] = useState(null)
  const navigate = useNavigate()
  const estadosAnunciados = useRef({})

  const carregar = useCallback(async ({ silencioso = false } = {}) => {
    if (!tenantAtual?.id) return
    if (!silencioso) setLoading(true)
    try {
      let query = supabase.from('clinica_fila_chamadas')
        .select('id,tenant_id,unidade_id,paciente_id,agenda_id,atendimento_id,numero_chamada,etapa,status,prioridade,sala_nome,chamado_em,iniciado_em,created_at,updated_at,clinica_pacientes(nome,nome_social)')
        .eq('tenant_id', tenantAtual.id)
        .order('created_at', { ascending: false })
        .limit(250)
      if (unidadeAtual?.id) query = query.eq('unidade_id', unidadeAtual.id)
      const [{ data, error }, { data: pacientesData, error: pacientesError }] = await Promise.all([
        query,
        isDisplay ? Promise.resolve({ data: [], error: null }) : supabase.from('clinica_pacientes')
          .select('id,nome,nome_social').eq('tenant_id', tenantAtual.id).eq('status','ativo').order('nome').limit(500),
      ])
      if (error) throw error
      if (pacientesError) throw pacientesError
      setFila((data || []).reverse())
      setUltimaAtualizacao(new Date())
      if (!isDisplay) setPacientes(pacientesData || [])
    } catch (error) {
      if (!silencioso) notify.error(erroHumano(error)?.message || 'Não foi possível carregar a fila de chamadas.')
    } finally {
      if (!silencioso) setLoading(false)
    }
  }, [tenantAtual?.id, unidadeAtual?.id, isDisplay])

  useEffect(() => { void carregar() }, [carregar])
  useEffect(() => {
    if (!isDisplay) return
    const timer = window.setInterval(() => setRelogio(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [isDisplay])
  useEffect(() => {
    const interval = window.setInterval(() => { void carregar({ silencioso: true }) }, isDisplay ? 5000 : 12000)
    return () => window.clearInterval(interval)
  }, [carregar, isDisplay])

  useEffect(() => {
    if (!isDisplay || !somAtivo || !('speechSynthesis' in window)) return
    fila.forEach((item) => {
      const previous = estadosAnunciados.current[item.id]
      if (previous && previous !== item.status && ['chamado_triagem','chamado_medico'].includes(item.status)) {
        const paciente = item.clinica_pacientes?.nome_social || item.clinica_pacientes?.nome || senha(item.numero_chamada)
        const sala = item.sala_nome ? `, sala ${item.sala_nome}` : ''
        const destino = item.status === 'chamado_triagem' ? 'triagem' : 'consulta médica'
        const utterance = new SpeechSynthesisUtterance(`${senha(item.numero_chamada)}. ${paciente}. Comparecer à ${destino}${sala}.`)
        utterance.lang = 'pt-BR'
        window.speechSynthesis.cancel()
        window.speechSynthesis.speak(utterance)
      }
      estadosAnunciados.current[item.id] = item.status
    })
  }, [fila, isDisplay, somAtivo])

  const ativos = useMemo(() => fila.filter((item) => ACTIVE_STATUSES.includes(item.status)), [fila])
  const triagem = useMemo(() => ativos.filter((item) => ['triagem','medico'].includes(item.etapa) && item.etapa === 'triagem'), [ativos])
  const medico = useMemo(() => ativos.filter((item) => item.etapa === 'medico'), [ativos])
  const recentes = useMemo(() => [...fila].filter((item) => ['concluido','cancelado','chamado_triagem','chamado_medico','em_triagem','em_atendimento'].includes(item.status)).sort((a,b) => new Date(b.updated_at)-new Date(a.updated_at)).slice(0,6), [fila])
  const aguardandoTriagem = triagem.filter((item) => ['aguardando_triagem','chamado_triagem'].includes(item.status))
  const aguardandoMedico = medico.filter((item) => ['aguardando_medico','chamado_medico'].includes(item.status))

  const falar = (item, stage) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    const pessoa = item.clinica_pacientes?.nome_social || item.clinica_pacientes?.nome || senha(item.numero_chamada)
    const sala = item.sala_nome ? `, sala ${item.sala_nome}` : ''
    const frase = stage === 'triagem'
      ? `${senha(item.numero_chamada)}. ${pessoa}. Comparecer à triagem${sala}.`
      : `${senha(item.numero_chamada)}. ${pessoa}. Comparecer à consulta médica${sala}.`
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(frase)
    utterance.lang = 'pt-BR'
    window.speechSynthesis.speak(utterance)
  }

  const executar = async (item, action) => {
    const changes = {
      chamar_triagem: { status:'chamado_triagem', etapa:'triagem', chamado_em:new Date().toISOString(), chamado_por:user?.id || null },
      iniciar_triagem: { status:'em_triagem', etapa:'triagem', iniciado_em:new Date().toISOString(), iniciado_por:user?.id || null },
      liberar_medico: { status:'aguardando_medico', etapa:'medico', chamado_em:null, chamado_por:null, iniciado_em:null, iniciado_por:null },
      chamar_medico: { status:'chamado_medico', etapa:'medico', chamado_em:new Date().toISOString(), chamado_por:user?.id || null },
      iniciar_atendimento: { status:'em_atendimento', etapa:'medico', iniciado_em:new Date().toISOString(), iniciado_por:user?.id || null },
      concluir: { status:'concluido', concluido_em:new Date().toISOString(), concluido_por:user?.id || null },
      cancelar: { status:'cancelado' },
    }
    const next = changes[action]
    if (!next) return
    setBusyId(item.id)
    try {
      const { data, error } = await supabase.from('clinica_fila_chamadas').update(next).eq('id',item.id).eq('tenant_id',tenantAtual.id).select('id').maybeSingle()
      if (error) throw error
      if (!data) throw new Error('A chamada não foi atualizada. Verifique sua permissão e atualize a fila.')
      if (action === 'chamar_triagem') falar(item,'triagem')
      if (action === 'chamar_medico') falar(item,'medico')
      await carregar({ silencioso:true })
      if (action === 'iniciar_atendimento') navigate(`/clinica/atendimentos?paciente=${encodeURIComponent(item.paciente_id)}`)
    } catch (error) {
      notify.error(erroHumano(error)?.message || 'Não foi possível atualizar a chamada.')
    } finally { setBusyId(null) }
  }

  const salvarSala = async (item) => {
    setBusyId(item.id)
    try {
      const sala = String(salaEdit[item.id] ?? item.sala_nome ?? '').trim() || null
      const { data, error } = await supabase.from('clinica_fila_chamadas')
        .update({ sala_nome: sala }).eq('id', item.id).eq('tenant_id', tenantAtual.id).select('id').maybeSingle()
      if (error) throw error
      if (!data) throw new Error('A sala não foi atualizada. Atualize a fila e tente novamente.')
      notify.success('Sala atualizada.')
      await carregar({ silencioso: true })
    } catch (error) {
      notify.error(erroHumano(error)?.message || 'Não foi possível atualizar a sala.')
    } finally { setBusyId(null) }
  }

  const adicionar = async (event) => {
    event.preventDefault()
    if (!pacienteId || !tenantAtual?.id) { notify.error('Selecione um paciente para entrar na fila.'); return }
    setSaving(true)
    try {
      const { error } = await supabase.from('clinica_fila_chamadas').insert({
        tenant_id:tenantAtual.id, unidade_id:unidadeAtual?.id || null, paciente_id:pacienteId,
        etapa:etapaNova, status:etapaNova === 'triagem' ? 'aguardando_triagem' : 'aguardando_medico',
        prioridade, sala_nome:salaNova.trim() || null, created_by:user?.id || null,
      })
      if (error) throw error
      setPacienteId(''); setPrioridade('normal'); setEtapaNova('triagem'); setSalaNova('')
      notify.success('Paciente adicionado à fila.')
      await carregar({ silencioso:true })
    } catch (error) { notify.error(erroHumano(error)?.message || 'Não foi possível adicionar o paciente à fila.') }
    finally { setSaving(false) }
  }

  const nome = (item) => item.clinica_pacientes?.nome_social || item.clinica_pacientes?.nome || 'Paciente'
  const renderCard = (item) => (
    <article key={item.id} className={`rounded-2xl border p-4 shadow-sm ${item.prioridade === 'urgente' ? 'border-rose-300 bg-rose-50' : item.prioridade === 'preferencial' ? 'border-amber-200 bg-amber-50' : 'border-slate-200 bg-white'}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-slate-900 px-3 py-1.5 text-lg font-black tracking-wider text-white">{senha(item.numero_chamada)}</span>
            <ClinicStatusBadge tone={TONE[item.status] || 'slate'}>{STATUS_LABEL[item.status] || item.status}</ClinicStatusBadge>
            {item.prioridade !== 'normal' && <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-slate-700">{item.prioridade === 'urgente' ? 'Prioridade operacional urgente' : 'Preferencial'}</span>}
          </div>
          <h3 className="mt-3 text-lg font-bold text-slate-900">{nome(item)}</h3>
          <p className="mt-1 text-xs text-slate-500">Entrada {hora(item.created_at)} · {item.etapa === 'triagem' ? 'Triagem' : 'Consulta médica'}{item.sala_nome ? ` · Sala ${item.sala_nome}` : ''}</p>
          {!isDisplay && <div className="mt-2 flex max-w-sm gap-2"><input aria-label="Sala ou consultório" value={salaEdit[item.id] ?? item.sala_nome ?? ''} onChange={(event)=>setSalaEdit((current)=>({...current,[item.id]:event.target.value}))} className={clinicFieldClass} placeholder="Sala / consultório"/><button type="button" disabled={busyId===item.id} onClick={()=>void salvarSala(item)} className={clinicSecondaryButtonClass}>Salvar sala</button></div>}
        </div>
        {!isDisplay && <div className="flex flex-wrap gap-2">
          {item.status === 'aguardando_triagem' && <button disabled={busyId===item.id} onClick={() => executar(item,'chamar_triagem')} className={clinicPrimaryButtonClass}><BellRing className="mr-2 h-4 w-4"/>Chamar</button>}
          {item.status === 'chamado_triagem' && <button disabled={busyId===item.id} onClick={() => executar(item,'iniciar_triagem')} className={clinicPrimaryButtonClass}><Play className="mr-2 h-4 w-4"/>Iniciar triagem</button>}
          {item.status === 'em_triagem' && <button disabled={busyId===item.id} onClick={() => executar(item,'liberar_medico')} className={clinicPrimaryButtonClass}><Stethoscope className="mr-2 h-4 w-4"/>Liberar para médico</button>}
          {item.status === 'aguardando_medico' && <button disabled={busyId===item.id} onClick={() => executar(item,'chamar_medico')} className={clinicPrimaryButtonClass}><BellRing className="mr-2 h-4 w-4"/>Chamar para consulta</button>}
          {item.status === 'chamado_medico' && <button disabled={busyId===item.id} onClick={() => executar(item,'iniciar_atendimento')} className={clinicPrimaryButtonClass}><Play className="mr-2 h-4 w-4"/>Iniciar atendimento</button>}
          {item.status === 'em_atendimento' && <button disabled={busyId===item.id} onClick={() => executar(item,'concluir')} className={clinicPrimaryButtonClass}><CheckCircle2 className="mr-2 h-4 w-4"/>Concluir</button>}
          {['aguardando_triagem','aguardando_medico'].includes(item.status) && <button disabled={busyId===item.id} onClick={() => executar(item,'cancelar')} className={clinicSecondaryButtonClass}>Cancelar</button>}
        </div>}
      </div>
    </article>
  )

  if (loading && !fila.length) return <ClinicLoading label="Carregando fila de chamadas..." />

  if (isDisplay) {
    const chamadasTriagem = fila.filter((item) => ['chamado_triagem','em_triagem'].includes(item.status)).sort((a,b) => new Date(b.chamado_em || b.updated_at) - new Date(a.chamado_em || a.updated_at)).slice(0, 4)
    const chamadasMedicas = fila.filter((item) => ['chamado_medico','em_atendimento'].includes(item.status)).sort((a,b) => new Date(b.chamado_em || b.updated_at) - new Date(a.chamado_em || a.updated_at)).slice(0, 4)
    const aguardando = fila.filter((item) => ['aguardando_triagem','aguardando_medico'].includes(item.status)).length
    const emAndamento = fila.filter((item) => ['em_triagem','em_atendimento'].includes(item.status)).length
    const cartaoChamada = (item, tipo) => (
      <article key={item.id} className={`relative overflow-hidden rounded-3xl border p-5 shadow-xl md:p-7 ${tipo === 'triagem' ? 'border-cyan-300/30 bg-gradient-to-br from-cyan-400/15 to-slate-900' : 'border-emerald-300/30 bg-gradient-to-br from-emerald-400/15 to-slate-900'}`}>
        <div className="flex items-start justify-between gap-4">
          <div className={`rounded-2xl px-4 py-2 text-3xl font-black tracking-wider md:text-5xl ${tipo === 'triagem' ? 'bg-cyan-300 text-slate-950' : 'bg-emerald-300 text-slate-950'}`}>{senha(item.numero_chamada)}</div>
          <span className={`rounded-full px-3 py-1.5 text-xs font-bold uppercase tracking-wide ${item.status === 'em_triagem' || item.status === 'em_atendimento' ? 'bg-white/10 text-white' : 'bg-amber-300 text-slate-950'}`}>{item.status === 'em_triagem' || item.status === 'em_atendimento' ? 'Em andamento' : 'Comparecer agora'}</span>
        </div>
        <h3 className="mt-5 break-words text-2xl font-extrabold leading-tight md:text-3xl">{nome(item)}</h3>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-300 md:text-base">
          <span className="inline-flex items-center gap-2"><Monitor className="h-4 w-4"/>{item.sala_nome || (tipo === 'triagem' ? 'Setor de triagem' : 'Consultório')}</span>
          <span className="inline-flex items-center gap-2"><Clock3 className="h-4 w-4"/>{hora(item.chamado_em || item.updated_at)}</span>
        </div>
      </article>
    )
    const secaoVazia = (texto) => <div className="flex min-h-36 flex-col items-center justify-center rounded-3xl border border-dashed border-white/15 bg-white/[0.03] p-6 text-center"><BellRing className="h-8 w-8 text-slate-500"/><p className="mt-3 text-base font-semibold text-slate-300">{texto}</p><p className="mt-1 text-sm text-slate-500">As chamadas aparecerão aqui automaticamente.</p></div>

    return (
      <main className="min-h-screen bg-[#07111f] px-4 py-5 text-white sm:px-6 lg:px-10 lg:py-8">
        <div className="mx-auto max-w-[1600px]">
          <header className="flex flex-col gap-5 border-b border-white/10 pb-6 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-4">
              <div className="hidden rounded-2xl border border-cyan-300/20 bg-cyan-300/10 p-3 sm:block"><Activity className="h-8 w-8 text-cyan-200"/></div>
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-cyan-200"><span>MedSync Clínica</span><span className="text-slate-600">/</span><span>{unidadeAtual?.nome || 'Unidade'}</span><span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/10 px-2 py-1 tracking-normal text-emerald-300"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300"/>Ao vivo</span></div>
                <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl">Painel de chamadas</h1>
                <p className="mt-2 text-sm text-slate-400">Acompanhe as chamadas de triagem e consulta em tempo real.</p>
              </div>
            </div>
            <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4 md:min-w-64 md:justify-end">
              <div><p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Horário local</p><p className="mt-1 font-mono text-3xl font-bold tabular-nums">{relogio.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit'})}</p><p className="mt-1 text-xs text-slate-500">{ultimaAtualizacao ? `Atualizado às ${hora(ultimaAtualizacao)}` : 'Conectando à fila…'}</p></div>
              <button type="button" onClick={() => setSomAtivo((v) => !v)} aria-pressed={somAtivo} className={`rounded-xl border px-3 py-3 text-sm font-bold transition ${somAtivo ? 'border-cyan-300/40 bg-cyan-300/15 text-cyan-100' : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'}`}><span className="flex items-center gap-2"><BellRing className="h-4 w-4"/><span className="hidden sm:inline">{somAtivo ? 'Voz ativada' : 'Ativar voz'}</span></span></button>
              <button type="button" onClick={() => void carregar()} aria-label="Atualizar painel" title="Atualizar agora" className="rounded-xl border border-white/15 bg-white/5 p-3 text-slate-200 transition hover:bg-white/10"><RefreshCw className="h-5 w-5"/></button>
              <button type="button" onClick={() => {
                if (document.fullscreenElement) {
                  void document.exitFullscreen().catch(() => notify.error('Não foi possível sair da tela cheia neste navegador.'))
                } else {
                  void document.documentElement.requestFullscreen().catch(() => notify.error('Não foi possível ativar a tela cheia. Tente novamente pelo botão.'))
                }
              }} aria-label="Alternar tela cheia" title="Exibir em tela cheia na TV" className="rounded-xl border border-white/15 bg-white/5 p-3 text-slate-200 transition hover:bg-white/10"><Maximize2 className="h-5 w-5"/></button>
            </div>
          </header>

          <section aria-label="Resumo da fila" className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 md:p-5"><p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Na fila</p><p className="mt-2 text-3xl font-black tabular-nums md:text-4xl">{aguardando}</p><p className="mt-1 text-sm text-slate-500">Aguardando chamada</p></div>
            <div className="rounded-2xl border border-cyan-300/20 bg-cyan-300/[0.06] p-4 md:p-5"><p className="text-xs font-semibold uppercase tracking-wider text-cyan-200">Chamadas triagem</p><p className="mt-2 text-3xl font-black tabular-nums md:text-4xl">{chamadasTriagem.length}</p><p className="mt-1 text-sm text-slate-500">Chamados ou em triagem</p></div>
            <div className="rounded-2xl border border-emerald-300/20 bg-emerald-300/[0.06] p-4 md:p-5"><p className="text-xs font-semibold uppercase tracking-wider text-emerald-200">Chamadas médicas</p><p className="mt-2 text-3xl font-black tabular-nums md:text-4xl">{chamadasMedicas.length}</p><p className="mt-1 text-sm text-slate-500">Chamados ou em consulta</p></div>
            <div className="rounded-2xl border border-violet-300/20 bg-violet-300/[0.06] p-4 md:p-5"><p className="text-xs font-semibold uppercase tracking-wider text-violet-200">Em atendimento</p><p className="mt-2 text-3xl font-black tabular-nums md:text-4xl">{emAndamento}</p><p className="mt-1 text-sm text-slate-500">Triagem ou consulta iniciada</p></div>
          </section>

          <section className="mt-8 grid gap-6 xl:grid-cols-2">
            <div className="min-w-0">
              <div className="mb-4 flex items-center justify-between gap-3"><div className="flex items-center gap-3"><div className="rounded-xl bg-cyan-300/10 p-2.5"><Activity className="h-6 w-6 text-cyan-200"/></div><div><h2 className="text-xl font-extrabold md:text-2xl">Triagem</h2><p className="text-sm text-slate-400">Chamadas recentes do setor</p></div></div><span className="rounded-full bg-cyan-300/10 px-3 py-1 text-sm font-bold text-cyan-100">{chamadasTriagem.length} ativas</span></div>
              <div className="grid gap-4">{chamadasTriagem.length ? chamadasTriagem.map((item) => cartaoChamada(item,'triagem')) : secaoVazia('Nenhuma chamada de triagem no momento')}</div>
            </div>
            <div className="min-w-0">
              <div className="mb-4 flex items-center justify-between gap-3"><div className="flex items-center gap-3"><div className="rounded-xl bg-emerald-300/10 p-2.5"><Stethoscope className="h-6 w-6 text-emerald-200"/></div><div><h2 className="text-xl font-extrabold md:text-2xl">Atendimento médico</h2><p className="text-sm text-slate-400">Chamadas recentes dos consultórios</p></div></div><span className="rounded-full bg-emerald-300/10 px-3 py-1 text-sm font-bold text-emerald-100">{chamadasMedicas.length} ativas</span></div>
              <div className="grid gap-4">{chamadasMedicas.length ? chamadasMedicas.map((item) => cartaoChamada(item,'medico')) : secaoVazia('Nenhuma chamada médica no momento')}</div>
            </div>
          </section>

          <section className="mt-8 rounded-3xl border border-white/10 bg-white/[0.035] p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-extrabold">Últimas movimentações</h2><p className="mt-1 text-sm text-slate-400">Histórico recente da fila</p></div><span className="text-xs text-slate-500">Atualização automática a cada 5 segundos</span></div>
            {recentes.length ? <div className="mt-4 grid gap-2 md:grid-cols-2 xl:grid-cols-3">{recentes.slice(0,6).map((item) => <div key={item.id} className="flex min-w-0 items-center gap-3 rounded-xl border border-white/5 bg-white/[0.035] p-3"><span className="shrink-0 rounded-lg bg-white/10 px-3 py-2 font-mono text-lg font-black">{senha(item.numero_chamada)}</span><div className="min-w-0 flex-1"><p className="truncate font-bold">{nome(item)}</p><p className="mt-0.5 text-xs text-slate-400">{STATUS_LABEL[item.status] || item.status} · {hora(item.updated_at)}</p></div><span className={`h-2 w-2 shrink-0 rounded-full ${item.status === 'concluido' ? 'bg-emerald-300' : item.status === 'cancelado' ? 'bg-rose-300' : 'bg-cyan-300'}`}/></div>)}</div> : <p className="mt-4 rounded-xl bg-white/[0.03] p-5 text-sm text-slate-400">Ainda não há movimentações para exibir.</p>}
          </section>
          <footer className="mt-6 flex flex-col gap-2 border-t border-white/10 pt-4 text-center text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:text-left"><span>MedSync Clínica · Painel operacional</span><span>Por privacidade, este painel não exibe dados clínicos ou diagnósticos.</span></footer>
        </div>
      </main>
    )
  }

  return (
    <ClinicPage>
      <ClinicPageHeader title="Fila e chamadas" description="Fluxo integrado da recepção para triagem e atendimento médico. Use “Exibir na TV” para abrir o painel limpo em outra aba, com atualização automática." actions={<Link to="/clinica/painel-chamadas" target="_blank" rel="noreferrer" className={clinicSecondaryButtonClass}><Monitor className="mr-2 h-4 w-4"/>Exibir na TV</Link>} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ClinicMetricCard label="Aguardando triagem" value={aguardandoTriagem.length} icon={Activity} />
        <ClinicMetricCard label="Em triagem" value={triagem.filter((i)=>i.status==='em_triagem').length} icon={Clock3} />
        <ClinicMetricCard label="Aguardando médico" value={aguardandoMedico.length} icon={UserRound} />
        <ClinicMetricCard label="Em atendimento" value={medico.filter((i)=>i.status==='em_atendimento').length} icon={Stethoscope} />
      </div>
      <form onSubmit={adicionar} className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900"><Plus className="h-5 w-5 text-blue-600"/>Adicionar paciente à fila</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <select required value={pacienteId} onChange={(e)=>setPacienteId(e.target.value)} className={clinicFieldClass}><option value="">Selecione o paciente</option>{pacientes.map((p)=><option key={p.id} value={p.id}>{p.nome_social || p.nome}</option>)}</select>
          <select value={etapaNova} onChange={(e)=>setEtapaNova(e.target.value)} className={clinicFieldClass}><option value="triagem">Triagem primeiro</option><option value="medico">Consulta médica direta</option></select>
          <select value={prioridade} onChange={(e)=>setPrioridade(e.target.value)} className={clinicFieldClass}><option value="normal">Prioridade normal</option><option value="preferencial">Preferencial</option><option value="urgente">Urgente</option></select>
          <input value={salaNova} onChange={(e)=>setSalaNova(e.target.value)} className={clinicFieldClass} placeholder="Sala / consultório (opcional)"/>
          <button disabled={saving} className={clinicPrimaryButtonClass}><Plus className="mr-2 h-4 w-4"/>{saving ? 'Adicionando...' : 'Adicionar à fila'}</button>
        </div>
        <p className="mt-3 text-xs text-slate-500">Para pacientes agendados, confirme a chegada na recepção. A entrada direta aqui é útil para encaixes e demandas espontâneas.</p>
      </form>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold text-slate-900">Fila operacional</h2><div className="flex gap-2"><select value={filtro} onChange={(e)=>setFiltro(e.target.value)} className={clinicFieldClass}><option value="todos">Todos os setores</option><option value="triagem">Triagem</option><option value="medico">Atendimento médico</option></select><button onClick={()=>void carregar()} className={clinicSecondaryButtonClass}><RefreshCw className="mr-2 h-4 w-4"/>Atualizar</button></div></div>
      {loading ? <ClinicLoading label="Atualizando fila..."/> : (
        <div className="mt-4 grid gap-6 xl:grid-cols-2">
          {filtro !== 'medico' && <section><h3 className="mb-3 text-lg font-bold text-slate-800">Triagem</h3><div className="grid gap-3">{triagem.length ? triagem.map((i)=>renderCard(i)) : <ClinicEmptyState title="Nenhum paciente na triagem" description="Os pacientes adicionados à fila aparecerão aqui."/>}</div></section>}
          {filtro !== 'triagem' && <section><h3 className="mb-3 text-lg font-bold text-slate-800">Atendimento médico</h3><div className="grid gap-3">{medico.length ? medico.map((i)=>renderCard(i)) : <ClinicEmptyState title="Nenhum paciente aguardando médico" description="Libere os pacientes após a triagem para que apareçam nesta fila."/>}</div></section>}
        </div>
      )}
      <section className="mt-7 rounded-2xl border border-slate-200 bg-white p-5"><h2 className="flex items-center gap-2 font-bold text-slate-900"><Clock3 className="h-4 w-4"/>Chamadas recentes</h2><div className="mt-3 flex flex-wrap gap-2">{recentes.map((i)=><span key={i.id} className="rounded-full bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700">{senha(i.numero_chamada)} · {nome(i)} · {STATUS_LABEL[i.status]}</span>)}</div></section>
    </ClinicPage>
  )
}
