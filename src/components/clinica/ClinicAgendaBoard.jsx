import { useEffect, useMemo, useState } from 'react'
import ClinicPatientLinks from './ClinicPatientLinks'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'
import { clinicConfirm } from '../../lib/clinicFeedback'
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Clock3,
  FileText,
  Filter,
  MapPin,
  Plus,
  RotateCcw,
  Search,
  Stethoscope,
  UserRound,
  WalletCards,
  XCircle,
} from 'lucide-react'
import { VinculoAutorizacaoIcon, DesvinculoIcon } from '../layout/MedSyncCoreIcons'
import { ClinicCombobox, clinicFieldClass, clinicSecondaryButtonClass } from './ClinicUI'
import { especialidadesProfissional, cboSelecionado } from '../../lib/clinica/profissionalEspecialidades'
import { ClinicDrawer, ClinicModal } from './ClinicOverlay'
import {
  buildAgendaSlots,
  formatDateKey,
  parseDateKey,
  shiftDateKey,
  visibleAgendaDays,
} from '../../lib/clinica/agendaSlots'
import {
  appointmentDurationMinutes,
  buildAgendaDayLayout,
  timelineMetrics,
  timelinePositionForDate,
} from '../../lib/clinica/agendaBoardLayout'

const statusLabel = {
  agendado: 'Agendado',
  confirmado: 'Confirmado',
  presente: 'Check-in',
  atendido: 'Concluído',
  cancelado: 'Cancelado',
  faltou: 'Faltou',
}

const statusPillClass = {
  agendado: 'bg-blue-500 text-white',
  confirmado: 'bg-indigo-600 text-white',
  presente: 'bg-violet-600 text-white',
  atendido: 'bg-emerald-600 text-white',
  cancelado: 'bg-rose-500 text-white',
  faltou: 'bg-amber-500 text-white',
}

const statusSoftClass = {
  agendado: 'border-blue-200 bg-blue-50 text-blue-800',
  confirmado: 'border-indigo-200 bg-indigo-50 text-indigo-800',
  presente: 'border-violet-200 bg-violet-50 text-violet-800',
  atendido: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  cancelado: 'border-rose-200 bg-rose-50 text-rose-800',
  faltou: 'border-amber-200 bg-amber-50 text-amber-800',
}

const appointmentTypeLabel = {
  consulta: 'Consulta',
  retorno: 'Retorno',
  terapia: 'Terapia',
  exame: 'Exame',
  procedimento: 'Procedimento',
}

const statusOrder = ['agendado', 'confirmado', 'presente', 'atendido', 'faltou', 'cancelado']

const hhmm = (dateLike) => new Date(dateLike).toLocaleTimeString('pt-BR', {
  hour: '2-digit',
  minute: '2-digit',
})

const capitalize = (value) => {
  const text = String(value || '')
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : ''
}

const shiftMonthKey = (value, amount) => {
  const date = parseDateKey(value)
  if (Number.isNaN(date.getTime())) return formatDateKey(new Date())
  const day = Math.min(date.getDate(), 28)
  date.setDate(1)
  date.setMonth(date.getMonth() + amount)
  date.setDate(day)
  return formatDateKey(date)
}

const isSameMonth = (dayKey, anchorDate) => {
  const day = parseDateKey(dayKey)
  const anchor = parseDateKey(anchorDate)
  return day.getMonth() === anchor.getMonth() && day.getFullYear() === anchor.getFullYear()
}

const formatDateTime = (value) => {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('pt-BR', { dateStyle: 'medium', timeStyle: 'short' })
}

function StatusPill({ status }) {
  return (
    <span className={'inline-flex shrink-0 items-center rounded-full px-2 py-1 text-[9px] font-extrabold leading-none shadow-sm ' + (statusPillClass[status] || 'bg-slate-500 text-white')}>
      {statusLabel[status] || status || 'Agendado'}
    </span>
  )
}

function AppointmentCard({ item, compact = false, timeline = false, durationMinutes = null, onSelect }) {
  const short = timeline && Number(durationMinutes || 0) <= 20
  const specialty = item.especialidade_atendimento || appointmentTypeLabel[item.tipo] || capitalize(item.tipo)
  const shared = Boolean(item.autorizacao_guia_compartilhada_id)
  return (
    <button
      type="button"
      onClick={() => onSelect?.(item)}
      title={[hhmm(item.inicio)+'–'+hhmm(item.fim||item.inicio),item.clinica_pacientes?.nome,specialty,item.clinica_profissionais?.nome,statusLabel[item.status],shared?'Autorização compartilhada':null].filter(Boolean).join(' · ')}
      className={
        'group w-full overflow-hidden rounded-lg border text-left transition ' +
        (timeline ? 'h-full shadow-sm hover:z-20 hover:shadow-md ' : 'shadow-[0_2px_8px_rgba(15,23,42,0.035)] hover:-translate-y-0.5 hover:shadow-md ') +
        (statusSoftClass[item.status] || 'border-slate-200 bg-white text-slate-800')
      }
    >
      <div className={timeline ? 'h-full px-2 py-1.5' : compact ? 'px-2.5 py-2' : 'px-3 py-2.5'}>
        {compact && <div className="mb-1 flex flex-wrap items-center justify-between gap-1"><span className="text-[11px] font-bold tabular-nums">{hhmm(item.inicio)}–{hhmm(item.fim || item.inicio)}</span><StatusPill status={item.status}/></div>}
        <div className="flex min-w-0 items-center justify-between gap-1.5">
          <span className={'min-w-0 flex-1 truncate font-extrabold ' + (timeline ? 'text-[11px]' : 'text-xs')}>
            {item.clinica_pacientes?.nome || 'Paciente'}
          </span>
          {!short && !compact && <StatusPill status={item.status} />}
        </div>
        {timeline ? (
          !short && (
            <div className="mt-0.5 min-w-0">
              <p className="truncate text-[9px] font-semibold opacity-80">
                {hhmm(item.inicio)}–{hhmm(item.fim || item.inicio)} · {specialty}
              </p>
              {Number(durationMinutes || 0) >= 40 && (
                <p className="mt-0.5 truncate text-[9px] opacity-70">{item.clinica_profissionais?.nome || 'Sem profissional'}</p>
              )}
            </div>
          )
        ) : compact ? (
          <p className="mt-1 flex items-center gap-1 text-[10px] font-medium opacity-85"><span className="min-w-0 truncate">{specialty} · {item.clinica_profissionais?.nome || 'Sem profissional'}</span>{shared&&<FileText className="h-3 w-3 shrink-0" aria-label="Autorização compartilhada"/>}</p>
        ) : (
          <>
            <div className="mt-1 flex items-center justify-between gap-2 text-[9px] opacity-75">
              <span className="truncate">{hhmm(item.inicio)}–{hhmm(item.fim || item.inicio)} · {specialty}</span>
              <span className="truncate">{item.clinica_profissionais?.nome || 'Sem profissional'}</span>
            </div>
            {shared && <p className="mt-1 flex items-center gap-1 text-[10px] font-semibold"><FileText className="h-3 w-3"/>Autorização compartilhada</p>}
            {item.clinica_salas?.nome && <p className="mt-0.5 truncate text-[9px] font-semibold opacity-70">Sala: {item.clinica_salas.codigo ? item.clinica_salas.codigo + ' · ' : ''}{item.clinica_salas.nome}</p>}
          </>
        )}
      </div>
    </button>
  )
}

function DetailRow({ label, value, icon: Icon }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
      <p className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
        {Icon && <Icon className="h-3.5 w-3.5" />}
        {label}
      </p>
      <p className="mt-1 text-sm font-semibold text-slate-900">{value || '—'}</p>
    </div>
  )
}

function EspecialidadeAgendaEditor({ item, profissional, codigos, onSave }) {
  const opcoes = especialidadesProfissional(profissional)
  const [escolha, setEscolha] = useState(item.cbo_atendimento || '')
  const [regraId, setRegraId] = useState(item.codigo_convenio_cbo_id || '')
  const [saving, setSaving] = useState(false)
  const cbo = cboSelecionado(profissional, escolha)
  const regras = codigos.filter((regra) => regra.convenio_id === item.convenio_id && regra.cbo === cbo && regra.tipo_agendamento === item.tipo && (!regra.unidade_id || regra.unidade_id === item.unidade_id) && regra.ativo !== false)
  const regra = regras.find((regra) => regra.id === regraId) || (regras.length === 1 ? regras[0] : null)
  if (!opcoes.length || !onSave) return null
  const salvar = async () => {
    if (!cbo || (regras.length > 1 && !regra)) return
    setSaving(true)
    try { await onSave(item.id, cbo, regra?.id || null) } finally { setSaving(false) }
  }
  return <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 space-y-3">
    <p className="text-sm font-bold text-slate-900">Especialidade do atendimento</p>
    <p className="text-xs text-slate-600">Pode ser corrigida antes do check-in. A cobrança prevista seguirá o CBO escolhido.</p>
    <select aria-label="Especialidade do atendimento" className={clinicFieldClass} value={cbo || ''} disabled={saving} onChange={(event) => { setEscolha(event.target.value); setRegraId('') }}>
      <option value="">Selecione a especialidade</option>
      {opcoes.map((opcao) => <option key={opcao.cbo} value={opcao.cbo}>{opcao.especialidade || opcao.cbo} · CBO {opcao.cbo}</option>)}
    </select>
    {regras.length > 1 && <select aria-label="Procedimento contratado" className={clinicFieldClass} value={regraId} disabled={saving} onChange={(event) => setRegraId(event.target.value)}>
      <option value="">Selecione o procedimento contratado</option>
      {regras.map((r) => <option key={r.id} value={r.id}>{r.codigo_tabela} · {r.codigo_tuss} — {r.descricao}</option>)}
    </select>}
    {regra && <p className="text-xs text-emerald-700">Cobrança prevista: {regra.codigo_tabela} · {regra.codigo_tuss} · {regra.descricao}</p>}
    <button type="button" className={clinicSecondaryButtonClass} disabled={saving || !cbo || (regras.length > 1 && !regra)} onClick={() => void salvar()}>{saving ? 'Salvando...' : 'Salvar especialidade'}</button>
  </div>
}

function AutorizacaoSessaoEditor({ tenantId, item, onSaved }) {
  const [opcoes,setOpcoes]=useState([])
  const [loading,setLoading]=useState(true)
  const [saving,setSaving]=useState(false)
  const [erro,setErro]=useState('')
  const [selecao,setSelecao]=useState(item.autorizacao_item_compartilhado_id||'')
  const [serie,setSerie]=useState(false)
  useEffect(()=>{
    let ativo=true
    setLoading(true);setErro('')
    supabase.rpc('clinica_listar_autorizacoes_sessao',{p_tenant_id:tenantId,p_agenda_id:item.id})
      .then(({data,error})=>{if(ativo){if(error)setErro(error.message);else setOpcoes(Array.isArray(data)?data:[]);setLoading(false)}})
      .catch(error=>{if(ativo){setErro(error.message||'Falha ao carregar autorizações.');setLoading(false)}})
    return ()=>{ativo=false}
  },[tenantId,item.id,item.codigo_tuss_previsto,item.codigo_tabela_previsto,item.autorizacao_item_compartilhado_id])
  const atual=opcoes.find(o=>o.item_id===selecao)
  const salvar=async(desvincular=false)=>{
    if(saving||(!desvincular&&!atual))return
    if(serie&&!desvincular){
      const confirmado=await clinicConfirm({title:'Vincular sessões da série?',text:'Serão vinculadas as sessões ainda não iniciadas, sem vínculo anterior, do mesmo procedimento e competência. Se qualquer sessão estiver fora da validade ou exceder o saldo, nenhuma será vinculada.',confirmText:'Vincular sessões',icon:'question'})
      if(!confirmado)return
    }
    setSaving(true);setErro('')
    try{
      const {data,error}=await supabase.rpc('clinica_vincular_autorizacao_sessao',{p_tenant_id:tenantId,p_agenda_id:item.id,p_guia_id:desvincular?null:atual.guia_id,p_item_id:desvincular?null:atual.item_id,p_aplicar_serie:!desvincular&&serie})
      if(error)throw error
      if(!data?.agendamento)throw new Error('O vínculo não foi confirmado.')
      setSelecao(data.agendamento.autorizacao_item_compartilhado_id||'')
      notify.success(desvincular?'Sessão desvinculada.':data.quantidade+' sessão(ões) vinculada(s) à guia autorizada.')
      await onSaved?.(data.agendamento)
    }catch(error){setErro(error.message||'Falha ao vincular autorização.')}finally{setSaving(false)}
  }
  return <section className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/40 p-4">
    <div><p className="text-sm font-bold text-slate-900">Autorização compartilhada</p><p className="mt-1 text-xs leading-relaxed text-slate-600">Reserve uma sessão na guia SP/SADT já autorizada, da mesma competência. A sessão realizada será lançada na guia principal, sem criar guia individual.</p></div>
    {item.autorizacao_item_compartilhado_id&&<p className="text-xs font-semibold text-emerald-700">Esta sessão está vinculada a uma autorização principal.</p>}
    {loading?<p className="text-xs text-slate-500">Consultando autorizações e saldo...</p>:<>
      <select aria-label="Autorização principal" className={clinicFieldClass} value={selecao} disabled={saving} onChange={e=>setSelecao(e.target.value)}>
        <option value="">Selecione uma autorização</option>
        {opcoes.map(o=><option key={o.item_id} value={o.item_id}>Guia {o.numero_guia_prestador} · Operadora {o.numero_guia_operadora} · Saldo {o.saldo}</option>)}
      </select>
      {!opcoes.length&&<p className="text-xs text-slate-500">Nenhuma guia aberta com autorização, procedimento e saldo compatíveis. Confira a autorização real na Central de Autorizações.</p>}
      {atual&&<div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[['Autorizadas',atual.autorizadas],['Utilizadas',atual.utilizadas],['Outras reservas',atual.reservadas],['Disponível para esta sessão',atual.saldo]].map(([label,v])=><div key={label} className="rounded-lg bg-white p-2"><p className="text-[10px] text-slate-500">{label}</p><p className="font-bold text-slate-900">{v}</p></div>)}</div>}
      {item.serie_id&&atual&&<label className="flex items-start gap-2 text-xs text-slate-700"><input type="checkbox" checked={serie} onChange={e=>setSerie(e.target.checked)} disabled={saving}/>Vincular também as sessões compatíveis ainda não iniciadas da mesma série e competência</label>}
      <div className="flex flex-wrap gap-2"><button type="button" className={clinicSecondaryButtonClass} disabled={saving||!atual} onClick={()=>void salvar()}><VinculoAutorizacaoIcon className="h-4 w-4"/>{saving?'Salvando...':'Vincular autorização'}</button>{item.autorizacao_item_compartilhado_id&&<button type="button" className={clinicSecondaryButtonClass} disabled={saving} onClick={()=>void salvar(true)}><DesvinculoIcon className="h-4 w-4"/>Desvincular sessão</button>}</div>
    </>}
    {erro&&<p role="alert" className="break-words rounded-lg bg-rose-50 p-2 text-xs text-rose-700">{erro}</p>}
  </section>
}

export default function ClinicAgendaBoard({
  tenantId,
  patientContext='',
  onClearPatientContext,
  onAutorizacaoAlterada,
  agenda = [],
  pacientes = [],
  profissionais = [],
  unidadeAtual = null,
  agendaConfig,
  loading = false,
  anchorDate,
  setAnchorDate,
  viewMode,
  setViewMode,
  onCreate,
  onCreateAt,
  onStatus,
  onCheckin,
  onEspecialidade,
  codigosCobranca = [],
}) {
  const [patientFilter, setPatientFilter] = useState('todos')
  const [typeFilter, setTypeFilter] = useState('todos')
  const [professionalFilter, setProfessionalFilter] = useState('todos')
  const [convenioFilter, setConvenioFilter] = useState('todos')
  const [unitFilter, setUnitFilter] = useState('todos')
  const [statusFilter, setStatusFilter] = useState('todos')
  const [search, setSearch] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [specialtyFilter, setSpecialtyFilter] = useState('todos')
  const [authFilter, setAuthFilter] = useState('todos')
  const [dayDetail, setDayDetail] = useState(null)
  const [timeDetail,setTimeDetail] = useState(null)
  const [monthDensity, setMonthDensity] = useState('compact')
  const [actionBusy, setActionBusy] = useState(false)
  const cardLimit = monthDensity==='expanded' ? 4 : 2
  const normalizeSearch = v => String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  const specialties = useMemo(()=>[...new Set(agenda.map(a=>a.especialidade_atendimento).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR')),[agenda])
  useEffect(()=>{setDayDetail(null);setTimeDetail(null);setSelectedAppointment(null)},[tenantId,unidadeAtual?.id,anchorDate,viewMode])
  useEffect(()=>{setUnitFilter('todos')},[unidadeAtual?.id])
  const [selectedAppointment, setSelectedAppointment] = useState(null)
  const [cancelTarget, setCancelTarget] = useState(null)
  const [cancelReason, setCancelReason] = useState('')

  const visibleDays = useMemo(() => visibleAgendaDays(anchorDate, viewMode), [anchorDate, viewMode])
  const slots = useMemo(
    () => buildAgendaSlots(
      agendaConfig.agendaHoraInicio,
      agendaConfig.agendaHoraFim,
      agendaConfig.agendaIntervaloMinutos,
      agendaConfig.agendaIntervaloMinutos,
    ),
    [agendaConfig],
  )
  const metrics = useMemo(
    () => timelineMetrics(agendaConfig.agendaHoraInicio, agendaConfig.agendaHoraFim, agendaConfig.agendaIntervaloMinutos),
    [agendaConfig],
  )

  const convenioOptions = useMemo(() => {
    const map = new Map()
    for (const item of agenda) {
      if (item.convenio_id && item.convenios?.nome) map.set(String(item.convenio_id), item.convenios.nome)
    }
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'))
  }, [agenda])

  const unitOptions = useMemo(() => {
    const map = new Map()
    for (const item of agenda) {
      if (item.unidade_id && item.unidades?.nome) map.set(String(item.unidade_id), item.unidades.nome)
    }
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'))
  }, [agenda])

  const filteredAgenda = useMemo(() => {
    const term = normalizeSearch(search.trim())
    return agenda.filter((item) => {
      if (patientContext && item.paciente_id!==patientContext) return false
      if (patientFilter !== 'todos' && String(item.paciente_id || '') !== patientFilter) return false
      if (typeFilter !== 'todos' && String(item.tipo || '') !== typeFilter) return false
      if (professionalFilter !== 'todos' && String(item.profissional_id || '') !== professionalFilter) return false
      if (convenioFilter !== 'todos' && String(item.convenio_id || '') !== convenioFilter) return false
      if (unitFilter !== 'todos' && String(item.unidade_id || '') !== unitFilter) return false
      if (statusFilter !== 'todos' && String(item.status || '') !== statusFilter) return false
      if (specialtyFilter !== 'todos' && item.especialidade_atendimento !== specialtyFilter) return false
      if (authFilter === 'vinculada' && !item.autorizacao_guia_compartilhada_id) return false
      if (authFilter === 'sem_vinculo' && (item.tipo !== 'terapia' || item.autorizacao_guia_compartilhada_id)) return false
      if (!term) return true

      const haystack = [
        item.clinica_pacientes?.nome,
        item.clinica_pacientes?.cpf,
        item.clinica_profissionais?.nome,
        item.convenios?.nome,
        item.unidades?.nome,
        item.observacao,
        item.especialidade_atendimento,
        item.codigo_tuss_previsto,
        item.clinica_salas?.nome,
        appointmentTypeLabel[item.tipo],
        statusLabel[item.status],
      ].filter(Boolean).join(' ')

      return normalizeSearch(haystack).includes(term)
    })
  }, [agenda, patientContext, patientFilter, typeFilter, professionalFilter, convenioFilter, unitFilter, statusFilter, specialtyFilter, authFilter, search])

  const appointmentsByDay = useMemo(() => {
    const map = new Map()
    for (const item of filteredAgenda) {
      const day = formatDateKey(new Date(item.inicio))
      if (!map.has(day)) map.set(day, [])
      map.get(day).push(item)
    }
    for (const items of map.values()) items.sort((a, b) => new Date(a.inicio) - new Date(b.inicio))
    return map
  }, [filteredAgenda])

  // Interseção de intervalos: inclui atendimentos iniciados antes da faixa que ainda estão ocorrendo.
  const slotAppointments = (dayKey, slot) => {
    const start = new Date(dayKey+'T'+slot+':00').getTime()
    const end = start+Number(agendaConfig.agendaIntervaloMinutos||30)*60000
    return (appointmentsByDay.get(dayKey)||[]).filter(item=>{
      const begin=new Date(item.inicio).getTime()
      const finish=new Date(item.fim||item.inicio).getTime()
      return begin<end && Math.max(finish,begin+60000)>start
    })
  }
  // Horários ocupados no mês: cada faixa que contém início de sessão,
  // inclusive horários fora da grade. O contador usa a mesma consulta do painel.
  const monthTimeGroups = useMemo(() => {
    const groups = new Map()
    const interval = Number(agendaConfig.agendaIntervaloMinutos)||30
    const minutes = label => {const [h,m]=label.split(':').map(Number);return h*60+m}
    const slotMinutes = slots.map(label=>({label,start:minutes(label)}))
    for(const [day,items] of appointmentsByDay){
      const occupied = new Set()
      for(const item of items){
        const label=hhmm(item.inicio)
        const start=minutes(label)
        const bucket=[...slotMinutes].reverse().find(s=>s.start<=start && start<s.start+interval)
        occupied.add(bucket?.label||label)
      }
      groups.set(day,[...occupied].sort().map(slot=>({slot,items:slotAppointments(day,slot)})).filter(g=>g.items.length))
    }
    return groups
  }, [appointmentsByDay,slots,agendaConfig.agendaIntervaloMinutos])
  const timeDays = timeDetail ? (timeDetail.day?[timeDetail.day]:visibleDays).map(day=>({day,items:slotAppointments(day,timeDetail.slot)})) : []
  const timeCount = timeDays.reduce((n,d)=>n+d.items.length,0)
  const openTime = (slot,day=null) => {setDayDetail(null);setTimeDetail({slot,day})}
  const layoutsByDay = useMemo(() => {
    const map = new Map()
    for (const dayKey of visibleDays) {
      map.set(dayKey, buildAgendaDayLayout(appointmentsByDay.get(dayKey) || [], {
        startLabel: agendaConfig.agendaHoraInicio,
        endLabel: agendaConfig.agendaHoraFim,
        intervalMinutes: agendaConfig.agendaIntervaloMinutos,
      }))
    }
    return map
  }, [visibleDays, appointmentsByDay, agendaConfig])

  const rangeTitle = useMemo(() => {
    const anchor = parseDateKey(anchorDate)
    if (Number.isNaN(anchor.getTime())) return ''
    return capitalize(anchor.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }))
  }, [anchorDate])

  const rangeSubtitle = useMemo(() => {
    if (!visibleDays.length) return ''
    if (viewMode === 'month') return 'Visão mensal'
    if (viewMode === 'day') {
      const day = parseDateKey(visibleDays[0])
      return capitalize(day.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' }))
    }
    const first = parseDateKey(visibleDays[0])
    const last = parseDateKey(visibleDays[visibleDays.length - 1])
    return first.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }) + ' - ' +
      last.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
  }, [visibleDays, viewMode])

  const navigatePeriod = (direction) => {
    if (viewMode === 'month') {
      setAnchorDate(shiftMonthKey(anchorDate, direction))
      return
    }
    const amount = viewMode === 'day' ? 1 : 7
    setAnchorDate(shiftDateKey(anchorDate, direction * amount))
  }

  const onSlotClick = (dayKey, slot) => {
    onCreateAt?.(
      dayKey,
      slot,
      professionalFilter === 'todos' ? '' : professionalFilter,
      patientContext || (patientFilter==='todos'?'':patientFilter),
    )
  }

  const filteredPatients = useMemo(
    () => [...pacientes].sort((a, b) => String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR')),
    [pacientes],
  )
  const filteredProfessionals = useMemo(
    () => [...profissionais].sort((a, b) => String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR')),
    [profissionais],
  )

  const activeFilterCount = [
    patientFilter,
    typeFilter,
    professionalFilter,
    convenioFilter,
    unitFilter,
    statusFilter,
    specialtyFilter,
    authFilter,
  ].filter((value) => value !== 'todos').length + (search.trim() ? 1 : 0)

  const clearFilters = () => {
    setPatientFilter('todos')
    setTypeFilter('todos')
    setProfessionalFilter('todos')
    setConvenioFilter('todos')
    setUnitFilter('todos')
    setStatusFilter('todos')
    setSpecialtyFilter('todos')
    setAuthFilter('todos')
    setSearch('')
  }

  const performStatus = async (item, status, motivoCancelamento = null) => {
    if(actionBusy)return
    setActionBusy(true)
    try { const ok=await onStatus?.(item.id, status, motivoCancelamento);if(ok!==false)setSelectedAppointment(null) } finally {setActionBusy(false)}
  }

  const performCheckin = async (item) => {
    if(actionBusy)return
    setActionBusy(true)
    try { const ok=await onCheckin?.(item.id);if(ok!==false)setSelectedAppointment(null) } finally {setActionBusy(false)}
  }

  const openCancel = (item) => {
    setSelectedAppointment(null)
    setCancelTarget(item)
    setCancelReason('')
  }

  const confirmCancel = async () => {
    if (!cancelTarget || actionBusy) return
    setActionBusy(true)
    try {const ok=await onStatus?.(cancelTarget.id, 'cancelado', cancelReason.trim() || null);if(ok!==false){setCancelTarget(null);setCancelReason('')}}finally{setActionBusy(false)}
  }

  const currentPosition = timelinePositionForDate(
    new Date(),
    agendaConfig.agendaHoraInicio,
    agendaConfig.agendaHoraFim,
  )

  const canConfirm = selectedAppointment?.status === 'agendado'
  const profissionalSelecionado = profissionais.find((item) => item.id === selectedAppointment?.profissional_id)
  const especialidadePendente = especialidadesProfissional(profissionalSelecionado).length > 1 && !selectedAppointment?.cbo_atendimento
  const canCheckin = selectedAppointment?.status === 'confirmado' && !especialidadePendente
  const canConclude = selectedAppointment?.status === 'presente'
  const canMiss = ['agendado', 'confirmado'].includes(selectedAppointment?.status)
  const canCancel = ['agendado', 'confirmado'].includes(selectedAppointment?.status)

  return (
    <>
      <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_12px_36px_rgba(15,23,42,0.06)]">
        <div className="border-b border-slate-200 bg-gradient-to-r from-white via-white to-blue-50/40 px-4 py-4 lg:px-5">
          <div className="grid gap-4 xl:grid-cols-[1fr_auto_1fr] xl:items-center">
            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1 justify-self-start">
              {[
                ['list', 'Lista'],
                ['day', 'Dia'],
                ['week', 'Semana'],
                ['month', 'Mês'],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setViewMode(value)}
                  className={'rounded-lg px-3 py-2 text-xs font-bold transition ' + (viewMode === value
                    ? 'bg-white text-blue-700 shadow-sm ring-1 ring-slate-200'
                    : 'text-slate-500 hover:bg-white/70 hover:text-slate-700')}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-center gap-2">
              <button type="button" onClick={() => navigatePeriod(-1)} className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700" aria-label="Período anterior">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => setAnchorDate(formatDateKey(new Date()))} className="min-w-[190px] rounded-xl px-3 py-1.5 text-center transition hover:bg-slate-50">
                <span className="block text-sm font-extrabold text-indigo-950">{rangeTitle}</span>
                <span className="mt-0.5 block text-[10px] font-semibold text-slate-400">{rangeSubtitle}</span>
              </button>
              <button type="button" onClick={() => navigatePeriod(1)} className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700" aria-label="Próximo período">
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setFiltersOpen((value) => !value)}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-50"
              >
                <Filter className="h-4 w-4" />
                Filtros
                {activeFilterCount > 0 && <span className="rounded-full bg-blue-600 px-1.5 py-0.5 text-[9px] text-white">{activeFilterCount}</span>}
                <ChevronDown className={'h-3.5 w-3.5 transition ' + (filtersOpen ? 'rotate-180' : '')} />
              </button>
              <button
                type="button"
                onClick={() => onCreate?.(patientContext || (patientFilter==='todos'?'':patientFilter))}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-[#0757f2] to-[#356df3] px-4 py-2.5 text-xs font-extrabold text-white shadow-[0_6px_18px_rgba(7,87,242,0.18)] transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <Plus className="h-4 w-4" />
                Novo Agendamento
              </button>
            </div>
          </div>

          {patientContext&&<div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm"><span className="font-semibold text-blue-800">Agenda do paciente: {pacientes.find(p=>p.id===patientContext)?.nome||'Paciente selecionado'}</span><button type="button" className={clinicSecondaryButtonClass} onClick={()=>{setPatientFilter('todos');onClearPatientContext?.()}}>Ver todos os pacientes</button><ClinicPatientLinks pacienteId={patientContext} exclude={['agenda']} compact/></div>}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <label className="relative min-w-[220px] flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"/><input aria-label="Buscar agenda" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Paciente, CPF, profissional, convênio, especialidade..." className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-blue-400"/></label>
            <input type="date" aria-label="Ir para data" className={clinicFieldClass+' max-w-[165px]'} value={anchorDate} onChange={e=>{if(e.target.value)setAnchorDate(e.target.value)}}/>
            <button type="button" className={clinicSecondaryButtonClass} onClick={()=>setAnchorDate(formatDateKey(new Date()))}>Hoje</button>
            {viewMode==='month'&&<select aria-label="Densidade do calendário" className={clinicFieldClass+' max-w-[160px]'} value={monthDensity} onChange={e=>setMonthDensity(e.target.value)}><option value="compact">Compacta</option><option value="expanded">Detalhada</option></select>}
            {activeFilterCount>0&&<button type="button" className={clinicSecondaryButtonClass} onClick={clearFilters}><RotateCcw className="h-4 w-4"/>Limpar filtros ({activeFilterCount})</button>}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
            {[['Todos',filteredAgenda.length,'todos'],...statusOrder.map(status=>[statusLabel[status],filteredAgenda.filter(a=>a.status===status).length,status])].map(([label,count,status])=><button type="button" key={status} onClick={()=>setStatusFilter(statusFilter===status?'todos':status)} aria-pressed={statusFilter===status} className={'rounded-xl border px-3 py-2 text-left transition '+(statusFilter===status?'border-blue-300 bg-blue-50':'border-slate-200 bg-white hover:bg-slate-50')}><span className="block text-[11px] font-semibold text-slate-500">{label}</span><span className="mt-1 flex items-center gap-2 text-lg font-bold tabular-nums text-slate-900">{status!=='todos'&&<span className={'h-2.5 w-2.5 rounded-full '+statusPillClass[status]}/>}{count}</span></button>)}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] font-semibold text-slate-500">
            <span className="font-bold text-indigo-950">Legenda:</span>
            {statusOrder.map((status) => (
              <button
                type="button"
                key={status}
                onClick={() => setStatusFilter(statusFilter === status ? 'todos' : status)}
                className={'inline-flex items-center gap-1.5 rounded-full px-2 py-1 transition ' + (statusFilter === status ? 'bg-slate-100 ring-1 ring-slate-200' : 'hover:bg-slate-50')}
              >
                <span className={'h-2.5 w-2.5 rounded-full ' + (statusPillClass[status] || 'bg-slate-500')} />
                {statusLabel[status]}
              </button>
            ))}
            <span className="ml-auto inline-flex items-center gap-1.5 text-slate-400">
              <CircleDot className="h-3.5 w-3.5 text-blue-500" />
              {unidadeAtual?.nome || 'Todas as unidades'}
            </span>
          </div>

          {filtersOpen && (
            <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <ClinicCombobox value={specialtyFilter} onChange={setSpecialtyFilter} searchPlaceholder="Buscar especialidade..." options={[{value:'todos',label:'Especialidades (todas)'},...specialties.map(v=>({value:v,label:v}))]}/>
                <ClinicCombobox value={authFilter} onChange={setAuthFilter} options={[{value:'todos',label:'Vínculo de autorização (todos)'},{value:'vinculada',label:'Autorização compartilhada vinculada'},{value:'sem_vinculo',label:'Terapias sem vínculo compartilhado'}]}/>

                <ClinicCombobox
                  value={patientFilter}
                  onChange={setPatientFilter}
                  searchPlaceholder="Digite nome do paciente..."
                  options={[{ value:'todos', label:'Pacientes (todos)' }, ...filteredPatients.map((item)=>({ value:String(item.id), label:item.nome }))]}
                />

                <ClinicCombobox
                  value={professionalFilter}
                  onChange={setProfessionalFilter}
                  searchPlaceholder="Digite nome do profissional..."
                  options={[{ value:'todos', label:'Profissional (todos)' }, ...filteredProfessionals.map((item)=>({ value:String(item.id), label:item.nome }))]}
                />

                <ClinicCombobox
                  value={typeFilter}
                  onChange={setTypeFilter}
                  searchPlaceholder="Digite o tipo de serviço..."
                  options={[{ value:'todos', label:'Serviços / tipos (todos)' }, ...Object.entries(appointmentTypeLabel).map(([value,label])=>({ value, label }))]}
                />

                <ClinicCombobox
                  value={convenioFilter}
                  onChange={setConvenioFilter}
                  searchPlaceholder="Digite o convênio..."
                  options={[{ value:'todos', label:'Operadoras / convênios (todos)' }, ...convenioOptions.map(([id,nome])=>({ value:id, label:nome }))]}
                />

                {!unidadeAtual?.id && (
                  <ClinicCombobox
                    value={unitFilter}
                    onChange={setUnitFilter}
                    searchPlaceholder="Digite a unidade..."
                    options={[{ value:'todos', label:'Unidade (todas)' }, ...unitOptions.map(([id,nome])=>({ value:id, label:nome }))]}
                  />
                )}

                <ClinicCombobox
                  value={statusFilter}
                  onChange={setStatusFilter}
                  searchPlaceholder="Digite o status..."
                  options={[{ value:'todos', label:'Status (todos)' }, ...statusOrder.map((status)=>({ value:status, label:statusLabel[status] }))]}
                />
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[10px] font-semibold text-slate-500">
                  Exibindo <strong className="text-slate-800">{filteredAgenda.length}</strong> de {agenda.length} agendamento(s) carregados.
                </p>
                {activeFilterCount > 0 && (
                  <button type="button" onClick={clearFilters} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[10px] font-bold text-slate-600 hover:bg-white">
                    <RotateCcw className="h-3.5 w-3.5" />Limpar filtros
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {loading ? (
          <div className="flex min-h-[360px] items-center justify-center text-sm font-semibold text-slate-400">
            Carregando agenda...
          </div>
        ) : viewMode === 'month' ? (
          <div className="max-h-[72vh] min-h-[350px] overflow-auto">
            <div className="min-w-[1050px]">
              <div className="sticky top-0 z-30 grid grid-cols-7 border-b border-slate-200 bg-slate-50 shadow-sm">
                {['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'].map((label) => (
                  <div key={label} className="border-r border-slate-200 px-3 py-2 text-center text-[10px] font-extrabold tracking-wider text-indigo-950 last:border-r-0">
                    {label}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7">
                {visibleDays.map((dayKey) => {
                  const day = parseDateKey(dayKey)
                  const items = appointmentsByDay.get(dayKey) || []
                  const timeGroups = monthTimeGroups.get(dayKey)||[]
                  const previewLimit=monthDensity==='expanded'?2:1
                  const shownIds=new Set(timeGroups.slice(0,cardLimit).flatMap(group=>group.items.slice(0,previewLimit).map(item=>item.id)))
                  const hiddenAppointments=items.filter(item=>!shownIds.has(item.id)).length
                  const currentMonth = isSameMonth(dayKey, anchorDate)
                  const today = dayKey === formatDateKey(new Date())
                  return (
                    <div key={dayKey} className={'min-w-0 min-h-[120px] border-b border-r border-slate-200 p-2 ' + (today?'bg-blue-50/40':currentMonth ? 'bg-white' : 'bg-slate-50/70')}>
                      <div className="flex items-center justify-between gap-1"><button type="button" onClick={() => setDayDetail(dayKey)} className={'mb-2 flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold ' + (today ? 'bg-blue-500 text-white' : currentMonth ? 'text-slate-700 hover:bg-slate-100' : 'text-slate-400')}>
                        {day.getDate()}
                      </button><div className="flex items-center gap-1">{items.length>0&&<button type="button" className="rounded-md px-1.5 py-1 text-[10px] font-semibold text-slate-600 hover:bg-slate-100" onClick={()=>setDayDetail(dayKey)} title="Ver todos os agendamentos">{items.length} sessão(ões)</button>}<button type="button" aria-label={'Novo agendamento em '+dayKey} title="Novo agendamento" className="rounded-md p-1 text-slate-500 hover:bg-blue-100 hover:text-blue-700" onClick={()=>onSlotClick(dayKey,slots[0]||agendaConfig.agendaHoraInicio)}><Plus className="h-3.5 w-3.5"/></button></div></div>
                      <div className="space-y-1">
                        {timeGroups.slice(0,cardLimit).map(({slot,items:groupItems})=>(
                          <button key={slot} type="button" onClick={()=>openTime(slot,dayKey)} title={'Ver todos os '+groupItems.length+' atendimentos na faixa de '+slot} aria-label={'Ver '+groupItems.length+' atendimentos em '+dayKey+' às '+slot} className="w-full rounded-lg border border-blue-100 bg-blue-50/60 p-2 text-left hover:border-blue-300 hover:bg-blue-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500">
                            <span className="flex flex-wrap items-center justify-between gap-1"><span className="flex items-center gap-1 text-xs font-extrabold tabular-nums text-blue-800"><Clock3 className="h-3 w-3"/>{slot}</span><span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] font-bold text-blue-700">{groupItems.length} {'atend.'}</span></span>
                            {groupItems.slice(0,previewLimit).map(item=><span key={item.id} className="mt-1 flex min-w-0 items-center gap-1"><span className={'h-2 w-2 shrink-0 rounded-full '+(statusPillClass[item.status]||'bg-slate-400')}/><span className="truncate text-[11px] font-semibold text-slate-700">{item.clinica_pacientes?.nome||'Paciente'}</span></span>)}
                            {groupItems.length>previewLimit&&<span className="mt-1 block text-[10px] font-medium text-blue-600">Ver todos nesta faixa</span>}
                          </button>
                        ))}
                        {hiddenAppointments>0&&<button type="button" className="w-full rounded-lg bg-blue-50 px-2 py-2 text-left text-xs font-bold text-blue-700 hover:bg-blue-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500" title="Ver todos os agendamentos desta data" aria-label={'Ver todos os '+items.length+' agendamentos de '+dayKey} onClick={()=>setDayDetail(dayKey)}>+ {hiddenAppointments} agendamento(s)</button>}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        ) : viewMode === 'list' ? (
          <div className="divide-y divide-slate-100">
            {visibleDays.map((dayKey) => {
              const day = parseDateKey(dayKey)
              const items = appointmentsByDay.get(dayKey) || []
              return (
                <div key={dayKey} className="grid gap-3 px-4 py-4 lg:grid-cols-[180px_minmax(0,1fr)] lg:px-5">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wider text-indigo-950">
                      {capitalize(day.toLocaleDateString('pt-BR', { weekday: 'long' }))}
                    </p>
                    <p className="mt-1 text-[11px] font-semibold text-slate-400">{day.toLocaleDateString('pt-BR')}</p>
                  </div>
                  <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                    {items.map((item) => <AppointmentCard key={item.id} item={item} onSelect={setSelectedAppointment} />)}
                    {!items.length && <div className="rounded-lg border border-dashed border-slate-200 px-4 py-4 text-xs font-semibold text-slate-400">Nenhum agendamento.</div>}
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <div className="max-h-[72vh] min-h-[350px] overflow-auto">
            <div className={viewMode === 'week' ? 'min-w-[1240px]' : 'min-w-[680px]'}>
              <div
                className="sticky top-0 z-30 grid border-b border-slate-200 bg-white"
                style={{ gridTemplateColumns: '76px repeat(' + visibleDays.length + ', minmax(170px, 1fr))' }}
              >
                <div className="sticky left-0 z-40 border-r border-slate-200 bg-white p-3 text-center text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Hora
                </div>
                {visibleDays.map((dayKey) => {
                  const day = parseDateKey(dayKey)
                  const today = dayKey === formatDateKey(new Date())
                  return (
                    <div key={dayKey} className={'border-r border-slate-200 px-3 py-2.5 text-center ' + (today ? 'bg-cyan-50' : 'bg-white')}>
                      <div className="flex items-center justify-center gap-2">
                        <button type="button" onClick={()=>setDayDetail(dayKey)} className={'rounded px-2 py-1 text-sm font-extrabold hover:bg-blue-100 ' + (today ? 'text-cyan-700' : 'text-indigo-950')}>{day.getDate()} <span className="text-[10px] text-slate-500">({(appointmentsByDay.get(dayKey)||[]).length})</span></button>
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                          {day.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')}
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>

              <div
                className="grid"
                style={{ gridTemplateColumns: '76px repeat(' + visibleDays.length + ', minmax(170px, 1fr))' }}
              >
                <div className="sticky left-0 z-20 border-r border-slate-200 bg-white" style={{ height: metrics.height }}>
                  {slots.map((slot, index) => (
                    <div
                      key={slot}
                      className="absolute left-0 right-0 border-t border-slate-200"
                      style={{ top: index * metrics.slotHeight, height: metrics.slotHeight }}
                    >
                      <button type="button" className="flex h-full w-full flex-col items-center justify-start gap-0.5 pt-1 text-[11px] font-bold text-indigo-950 hover:bg-blue-50 hover:text-blue-700" onClick={()=>openTime(slot)} title={'Ver todos os atendimentos da faixa '+slot} aria-label={'Ver todos os atendimentos da faixa '+slot}>
                        {slot}<span className="text-[9px] text-blue-600">{visibleDays.reduce((n,d)=>n+slotAppointments(d,slot).length,0)||''}</span>
                      </button>
                    </div>
                  ))}
                </div>

                {visibleDays.map((dayKey) => {
                  const today = dayKey === formatDateKey(new Date())
                  const layout = layoutsByDay.get(dayKey)
                  return (
                    <div
                      key={dayKey}
                      className={'relative border-r border-slate-200 ' + (today ? 'bg-cyan-50/20' : 'bg-white')}
                      style={{ height: metrics.height }}
                    >
                      {slots.map((slot, index) => (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => slotAppointments(dayKey,slot).length?openTime(slot,dayKey):onSlotClick(dayKey,slot)}
                          className="absolute left-0 right-0 border-t border-slate-200 text-left transition hover:bg-cyan-50/50"
                          style={{ top: index * metrics.slotHeight, height: metrics.slotHeight }}
                          title={slotAppointments(dayKey,slot).length?'Ver atendimentos nesta faixa · '+slot:'Clique para agendar neste horário · '+slot}
                          aria-label={(slotAppointments(dayKey,slot).length?'Ver atendimentos em ':'Criar agendamento em ') + dayKey + ' às ' + slot}
                        />
                      ))}

                      {today && currentPosition && (
                        <div
                          className="pointer-events-none absolute left-0 right-0 z-20 flex items-center"
                          style={{ top: currentPosition.offsetMinutes * metrics.pixelsPerMinute }}
                        >
                          <span className="h-2.5 w-2.5 -translate-x-1 rounded-full bg-rose-500 shadow-sm" />
                          <span className="h-px flex-1 bg-rose-400" />
                        </div>
                      )}

                      {slots.map((slot,index)=>{
                        const count=slotAppointments(dayKey,slot).length
                        return count>1?<button key={'count-'+slot} type="button" title={count+' atendimentos simultâneos · '+slot} aria-label={'Ver '+count+' atendimentos em '+dayKey+' às '+slot} className="absolute right-0.5 z-[25] min-w-[22px] rounded-md border border-blue-200 bg-white px-1 py-0.5 text-[10px] font-bold text-blue-700 shadow-sm hover:bg-blue-100" style={{top:index*metrics.slotHeight+2}} onClick={()=>openTime(slot,dayKey)}>{count}</button>:null
                      })}
                      {(layout?.items || []).map((entry) => (
                        <div
                          key={entry.item.id}
                          className="absolute z-10 px-1"
                          style={{
                            top: entry.top + 2,
                            height: entry.height,
                            left: `calc(${entry.leftPercent}% + 1px)`,
                            width: `calc(${entry.widthPercent}% - 2px)`,
                          }}
                        >
                          <AppointmentCard
                            item={entry.item}
                            timeline
                            durationMinutes={entry.durationMinutes}
                            onSelect={setSelectedAppointment}
                          />
                        </div>
                      ))}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/60 px-4 py-2.5 text-[10px] font-semibold text-slate-400 lg:px-5">
          <span>{filteredAgenda.length} agendamento(s) no período · Grade {agendaConfig.agendaHoraInicio}–{agendaConfig.agendaHoraFim} · {agendaConfig.agendaIntervaloMinutos} min</span>
          <span>
            {viewMode === 'week' || viewMode === 'day'
              ? 'Clique no horário ou no contador de atendimentos simultâneos para ver todos. Os cartões abrem os detalhes.'
              : 'Clique em um agendamento para abrir os detalhes e ações.'}
          </span>
        </div>
      </section>

      <ClinicDrawer open={Boolean(timeDetail)} onOpenChange={open=>{if(!open)setTimeDetail(null)}} title={timeDetail?'Atendimentos às '+timeDetail.slot:'Atendimentos por horário'} description={timeCount+' agendamento(s) que intersectam a faixa de '+agendaConfig.agendaIntervaloMinutos+' minutos · filtros atuais'} width="max-w-[1000px]">
        <div className="space-y-4">{timeDays.map(({day,items})=><section key={day} className="rounded-xl border border-slate-200 p-3">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-bold text-slate-900">{parseDateKey(day).toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'2-digit'})}</h3><p className="text-xs text-slate-500">{items.length} atendimento(s)</p></div><button type="button" className={clinicSecondaryButtonClass} onClick={()=>{const slot=timeDetail.slot;setTimeDetail(null);onSlotClick(day,slot)}}><Plus className="h-4 w-4"/>Agendar neste horário</button></div>
          <div className="space-y-2">{items.map(item=><AppointmentCard key={item.id} item={item} onSelect={row=>{setTimeDetail(null);setSelectedAppointment(row)}}/>)}{!items.length&&<p className="text-xs text-slate-500">Nenhum atendimento nos filtros atuais.</p>}</div>
        </section>)}</div>
      </ClinicDrawer>
      <ClinicModal open={Boolean(dayDetail)} onOpenChange={open=>{if(!open)setDayDetail(null)}} title={dayDetail?'Agenda de '+parseDateKey(dayDetail).toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long',year:'numeric'}):'Agenda do dia'} description={(appointmentsByDay.get(dayDetail)||[]).length+' agendamento(s) nesta data · todos os horários nos filtros atuais'} size="xl" footer={<div className="flex flex-wrap gap-2 justify-end"><button type="button" className={clinicSecondaryButtonClass} onClick={()=>{const day=dayDetail;setDayDetail(null);setAnchorDate(day);setViewMode('day')}}>Abrir grade de horários</button><button type="button" className={clinicSecondaryButtonClass} onClick={()=>{const day=dayDetail;setDayDetail(null);onSlotClick(day,slots[0]||agendaConfig.agendaHoraInicio)}}><Plus className="h-4 w-4"/>Novo agendamento</button></div>}>
        <div className="space-y-4">{(monthTimeGroups.get(dayDetail)||[]).length>0&&<section className="rounded-xl border border-blue-100 bg-blue-50/40 p-3"><h3 className="mb-2 text-sm font-bold text-slate-800">Horários do dia</h3><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{(monthTimeGroups.get(dayDetail)||[]).map(({slot,items})=><button key={slot} type="button" className="flex items-center justify-between gap-2 rounded-lg border border-blue-200 bg-white p-2 text-xs font-semibold text-blue-700 hover:bg-blue-100" onClick={()=>openTime(slot,dayDetail)}><span>{slot}</span><span>{items.length} atend.</span></button>)}</div><p className="mt-2 text-[11px] text-slate-500">Clique em um horário para ver todos os atendimentos na faixa, inclusive os que já estavam em andamento.</p></section>}{(appointmentsByDay.get(dayDetail)||[]).length>0&&<section><h3 className="mb-3 text-sm font-bold text-slate-900">Todos os agendamentos do dia</h3><div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full min-w-[720px] text-left text-xs"><thead className="bg-slate-50 text-slate-600"><tr>{['Horário','Paciente','Especialidade','Profissional','Status','Ação'].map(label=><th key={label} scope="col" className="px-3 py-3 font-semibold">{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{(appointmentsByDay.get(dayDetail)||[]).map(item=><tr key={item.id} className="hover:bg-blue-50/40"><td className="whitespace-nowrap px-3 py-3 font-bold tabular-nums text-slate-800">{hhmm(item.inicio)}–{hhmm(item.fim||item.inicio)}</td><td className="px-3 py-3 font-semibold text-slate-900">{item.clinica_pacientes?.nome||'Paciente não informado'}{item.unidades?.nome&&<p className="mt-1 text-[10px] font-normal text-slate-500">{item.unidades.nome}</p>}</td><td className="px-3 py-3">{item.especialidade_atendimento||appointmentTypeLabel[item.tipo]||capitalize(item.tipo)}</td><td className="px-3 py-3">{item.clinica_profissionais?.nome||'—'}</td><td className="px-3 py-3"><StatusPill status={item.status}/></td><td className="px-3 py-3"><button type="button" className="rounded-lg border border-slate-200 px-3 py-2 font-semibold text-blue-700 hover:bg-blue-50" onClick={()=>{setDayDetail(null);setSelectedAppointment(item)}}>Abrir</button></td></tr>)}</tbody></table></div></section>}{!(appointmentsByDay.get(dayDetail)||[]).length&&<p className="rounded-xl border border-dashed p-5 text-sm text-slate-500">Nenhum agendamento nos filtros atuais.</p>}</div>
      </ClinicModal>
      <ClinicDrawer
        open={Boolean(selectedAppointment)}
        onOpenChange={(open) => !open && setSelectedAppointment(null)}
        title={selectedAppointment?.clinica_pacientes?.nome || 'Detalhes do agendamento'}
        description={selectedAppointment ? `${appointmentTypeLabel[selectedAppointment.tipo] || capitalize(selectedAppointment.tipo)} · ${formatDateTime(selectedAppointment.inicio)}` : ''}
        width="max-w-[1000px]"
        footer={selectedAppointment && (
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <button type="button" onClick={() => setSelectedAppointment(null)} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-50">
              Fechar
            </button>
            <div className="flex flex-wrap gap-2">
              {canConfirm && <button type="button" disabled={actionBusy} onClick={() => void performStatus(selectedAppointment, 'confirmado')} className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white">Confirmar</button>}
              {canCheckin && <button type="button" disabled={actionBusy} onClick={() => void performCheckin(selectedAppointment)} className="rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-bold text-white">Fazer check-in</button>}
              {canConclude && <button type="button" disabled={actionBusy} onClick={() => void performStatus(selectedAppointment, 'atendido')} className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white">Concluir</button>}
              {canMiss && <button type="button" disabled={actionBusy} onClick={() => void performStatus(selectedAppointment, 'faltou')} className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-bold text-amber-700">Marcar falta</button>}
              {canCancel && <button type="button" onClick={() => openCancel(selectedAppointment)} className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-bold text-rose-700">Cancelar</button>}
            </div>
          </div>
        )}
      >
        {selectedAppointment && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill status={selectedAppointment.status} />
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-600">
                {appointmentDurationMinutes(selectedAppointment, agendaConfig.agendaIntervaloMinutos)} min
              </span>
              <span className="rounded-full bg-sky-50 px-2.5 py-1 text-[10px] font-bold text-sky-700">
                {appointmentTypeLabel[selectedAppointment.tipo] || capitalize(selectedAppointment.tipo)}
              </span>
            </div>

            <ClinicPatientLinks pacienteId={selectedAppointment.paciente_id} exclude={['agenda']} compact/>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <DetailRow label="Paciente" value={selectedAppointment.clinica_pacientes?.nome} icon={UserRound} />
              <DetailRow label="CPF" value={selectedAppointment.clinica_pacientes?.cpf || 'Não informado'} icon={UserRound} />
              <DetailRow label="Profissional" value={selectedAppointment.clinica_profissionais?.nome || 'Não definido'} icon={Stethoscope} />
              <DetailRow label="Especialidade" value={[selectedAppointment.especialidade_atendimento, selectedAppointment.cbo_atendimento ? `CBO ${selectedAppointment.cbo_atendimento}` : null].filter(Boolean).join(" · ") || "Não registrada"} icon={Stethoscope} />
              <DetailRow label="Início" value={formatDateTime(selectedAppointment.inicio)} icon={Clock3} />
              <DetailRow label="Término" value={formatDateTime(selectedAppointment.fim || selectedAppointment.inicio)} icon={Clock3} />
              <DetailRow label="Unidade" value={selectedAppointment.unidades?.nome || 'Não definida'} icon={MapPin} />
              <DetailRow label="Sala / consultório" value={selectedAppointment.clinica_salas?.nome ? [selectedAppointment.clinica_salas.codigo, selectedAppointment.clinica_salas.nome].filter(Boolean).join(' · ') : 'Sem sala específica'} icon={MapPin} />
              <DetailRow label="Convênio" value={selectedAppointment.convenios?.nome || 'Particular / não informado'} icon={WalletCards} />
              <DetailRow label="Confirmação" value={formatDateTime(selectedAppointment.confirmado_em)} icon={CheckCircle2} />
              <DetailRow label="Check-in" value={formatDateTime(selectedAppointment.checkin_em)} icon={CircleDot} />
              <DetailRow label="Cobrança prevista" value={selectedAppointment.codigo_tuss_previsto ? selectedAppointment.codigo_tuss_previsto + ' · ' + (selectedAppointment.descricao_procedimento_previsto || 'Procedimento TUSS') : 'Sem procedimento vinculado'} icon={FileText} />
              <DetailRow label="Procedimento lançado" value={selectedAppointment.procedimento_executado_id ? 'Registrado no atendimento' : selectedAppointment.status === 'atendido' ? 'Pendente — conferir código e faturamento' : 'Aguardando sessão concluída'} icon={CheckCircle2} />
              {selectedAppointment.serie_id && <DetailRow label="Série de agendamentos" value="Sessões agrupadas do mesmo mês" icon={CalendarDays} />}
            </div>

            {['agendado', 'confirmado'].includes(selectedAppointment.status) && !selectedAppointment.checkin_em && <EspecialidadeAgendaEditor key={selectedAppointment.id} item={selectedAppointment} profissional={profissionalSelecionado} codigos={codigosCobranca} onSave={async (...args) => {
              const atualizado = await onEspecialidade?.(...args)
              if (atualizado) setSelectedAppointment((current) => current?.id === atualizado.id ? { ...current, ...atualizado } : current)
            }}/>}
            {tenantId && selectedAppointment.tipo==='terapia' && ['agendado','confirmado'].includes(selectedAppointment.status) && !selectedAppointment.checkin_em && (selectedAppointment.codigo_tuss_previsto||selectedAppointment.autorizacao_item_compartilhado_id) && <AutorizacaoSessaoEditor key={selectedAppointment.id+':'+selectedAppointment.codigo_tuss_previsto} tenantId={tenantId} item={selectedAppointment} onSaved={async(atualizado)=>{setSelectedAppointment(current=>current?.id===atualizado.id?{...current,...atualizado}:current);await onAutorizacaoAlterada?.()}}/>}
            {selectedAppointment.autorizacao_guia_compartilhada_id && !['agendado','confirmado'].includes(selectedAppointment.status) && <p className="rounded-xl bg-blue-50 p-3 text-xs font-semibold text-blue-700">Sessão vinculada à guia principal da autorização.</p>}
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Observações</p>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                {selectedAppointment.observacao || 'Nenhuma observação registrada neste agendamento.'}
              </p>
            </div>

            {selectedAppointment.motivo_cancelamento && (
              <div className="rounded-2xl border border-rose-100 bg-rose-50 p-4">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-rose-500">Motivo do cancelamento</p>
                <p className="mt-2 text-sm text-rose-800">{selectedAppointment.motivo_cancelamento}</p>
              </div>
            )}
          </div>
        )}
      </ClinicDrawer>

      <ClinicModal
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setCancelTarget(null)
            setCancelReason('')
          }
        }}
        title="Cancelar agendamento"
        description={cancelTarget ? `${cancelTarget.clinica_pacientes?.nome || 'Paciente'} · ${formatDateTime(cancelTarget.inicio)}` : ''}
        size="sm"
        footer={
          <div className="flex w-full items-center justify-end gap-2">
            <button type="button" onClick={() => { setCancelTarget(null); setCancelReason('') }} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-600">Voltar</button>
            <button type="button" disabled={actionBusy} onClick={() => void confirmCancel()} className="rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white">Confirmar cancelamento</button>
          </div>
        }
      >
        <div>
          <label className="text-xs font-bold text-slate-700">Motivo do cancelamento</label>
          <textarea
            rows={4}
            value={cancelReason}
            onChange={(event) => setCancelReason(event.target.value)}
            placeholder="Informe o motivo para manter o histórico do agendamento."
            className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-rose-300 focus:ring-4 focus:ring-rose-50"
          />
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-100 bg-amber-50 p-3 text-xs text-amber-800">
            <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
            O agendamento permanecerá no histórico com status cancelado e o motivo informado.
          </div>
        </div>
      </ClinicModal>
    </>
  )
}
