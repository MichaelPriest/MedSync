import { COVERAGE_LABELS } from '../../../lib/diagnosticos/coverage.js'
import { useState } from 'react'
import { CalendarDays, Clock, ClipboardList, ChevronLeft, ChevronRight, XCircle } from 'lucide-react'
import { DiagnosticsPanel, DiagnosticsMetricCard, diagnosticsFieldClass, diagnosticsSecondaryButtonClass } from './DiagnosticsUI.jsx'
import { filterAgendaRows, saoPauloDate } from '../../../lib/diagnosticos/scheduling.js'
import { BLOCK_REASONS } from '../../../lib/diagnosticos/resources.js'
import { calendarPeriod, moveCalendar } from '../../../lib/diagnosticos/calendar.js'
import { PAYMENT_LABELS } from '../../../lib/diagnosticos/attendance.js'

const labels={LIS:'Laboratório',RIS:'Imagem',PATOLOGIA:'Anatomia patológica',CARDIOLOGIA:'Cardiologia',METODOS_GRAFICOS:'Métodos gráficos',ENDOSCOPIA:'Endoscopia',ESPECIALIZADOS:'Especializados'}
const states={requested:'Pedido',scheduled:'Agendado',received:'Recepção / triagem',executed:'Executado',drafted:'Rascunho',reviewed:'Revisão simulada',cancelled:'Cancelado'}
const localTime=iso=>new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'}).format(new Date(iso))
const dateLabel=date=>new Intl.DateTimeFormat('pt-BR',{timeZone:'UTC',day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date(date+'T00:00:00Z'))
const monthLabel=date=>new Intl.DateTimeFormat('pt-BR',{timeZone:'UTC',month:'long',year:'numeric'}).format(new Date(date+'T00:00:00Z'))
const weekdays=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom']
const field=diagnosticsFieldClass+' mt-1'
const secondary=diagnosticsSecondaryButtonClass
const rowStyle=r=>r.status==='cancelled'?'border-slate-200 bg-slate-100 text-slate-600':r.status==='requested'?'border-amber-200 bg-amber-50 text-amber-900':r.status==='scheduled'?'border-blue-200 bg-blue-50 text-blue-900':'border-emerald-200 bg-emerald-50 text-emerald-900'
export default function AgendaUniversal({rows,patients,selected,onOpen,resources,registry}){
  const [date,setDate]=useState(()=>saoPauloDate(new Date()))
  const [view,setView]=useState('week')
  const [specialty,setSpecialty]=useState('')
  const [status,setStatus]=useState('')
  const [resource,setResource]=useState('')
  const [professional,setProfessional]=useState('')
  const [payer,setPayer]=useState('')
  const [query,setQuery]=useState('')
  const period=view==='list'?null:calendarPeriod(date,view)
  const patientName=ref=>patients.find(p=>p.id===ref)?.name??ref
  const term=query.trim().toLocaleLowerCase('pt-BR')
  const dayRows=filterAgendaRows(rows,{from:period?.from,until:period?.until,specialty,resource,professional,payer}).filter(r=>!term||[patientName(r.patientRef),r.exam,r.requestId].join(' ').toLocaleLowerCase('pt-BR').includes(term))
  const visible=filterAgendaRows(dayRows,{status})
  const booked=dayRows.filter(r=>r.startsAt).length
  const pending=dayRows.filter(r=>r.status==='requested').length
  const cancelled=dayRows.filter(r=>r.status==='cancelled').length
  const professionals=[...new Map(resources.filter(r=>!specialty||r.specialty===specialty).map(r=>[r.professionalId,r.professional])).entries()]
  const relevant=resources.filter(r=>(!specialty||r.specialty===specialty)&&(!resource||r.id===resource)&&(!professional||r.professionalId===professional))
  const allBlocks=registry.blocks.filter(b=>b.active&&(!period||saoPauloDate(b.startsAt)<=period.until&&saoPauloDate(Date.parse(b.endsAt)-1)>=period.from)&&(!specialty&&!resource&&!professional||relevant.some(r=>b.kind==='resources'?r.id===b.targetId:b.kind==='rooms'?r.roomId===b.targetId:r.professionalId===b.targetId)))
  const targetName=b=>registry[b.kind]?.find(x=>x.id===b.targetId)?.name??b.targetId
  const itemsByDate=new Map()
  for(const row of visible){const items=itemsByDate.get(row.serviceDate)??[];items.push(row);itemsByDate.set(row.serviceDate,items)}
  const heading=view==='month'?monthLabel(date):view==='week'?dateLabel(period.from)+' a '+dateLabel(period.until):view==='day'?dateLabel(date):'Todas as datas'
  const goDay=day=>{setDate(day);setView('day')}
  return <div className="space-y-4">
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><DiagnosticsMetricCard label="Exames no período" value={dayRows.length} icon={ClipboardList} tone="sky"/><DiagnosticsMetricCard label="Com reserva" value={booked} icon={CalendarDays} tone="emerald"/><DiagnosticsMetricCard label="Aguardando horário" value={pending} icon={Clock} tone="amber"/><DiagnosticsMetricCard label="Cancelados" value={cancelled} icon={XCircle} tone="slate"/></div>
    <DiagnosticsPanel title="Agenda de exames" description="Reservas demonstrativas por setor, recurso e profissional. Fuso de São Paulo." icon={CalendarDays}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" aria-label="Período anterior" className={secondary+' !px-2'} disabled={view==='list'} onClick={()=>setDate(moveCalendar(date,view,-1))}><ChevronLeft size={18}/></button>
          <button type="button" className={secondary} onClick={()=>{setDate(saoPauloDate(new Date()));if(view==='list')setView('day')}}>Hoje</button>
          <button type="button" aria-label="Próximo período" className={secondary+' !px-2'} disabled={view==='list'} onClick={()=>setDate(moveCalendar(date,view,1))}><ChevronRight size={18}/></button>
          <h3 className="font-semibold capitalize text-slate-800">{heading}</h3>
        </div>
        <div className="flex flex-wrap rounded-xl border border-slate-200 bg-slate-50 p-1">{[['day','Dia'],['week','Semana'],['month','Mês'],['list','Lista']].map(([id,label])=><button type="button" key={id} aria-pressed={view===id} onClick={()=>setView(id)} className={'rounded-lg px-3 py-2 text-sm font-semibold '+(view===id?'bg-white text-blue-700 shadow-sm':'text-slate-600 hover:bg-white')}>{label}</button>)}</div>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <label className="text-sm font-medium">Data de referência<input type="date" min="1900-01-01" max="2100-12-31" value={date} className={field} onChange={e=>{if(/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)&&e.target.value>='1900-01-01'&&e.target.value<='2100-12-31'){setDate(e.target.value);if(view==='list')setView('day')}}}/></label>
        <label className="text-sm font-medium">Setor<select value={specialty} className={field} onChange={e=>{setSpecialty(e.target.value);setResource('');setProfessional('')}}><option value="">Todos</option>{Object.entries(labels).map(([id,name])=><option value={id} key={id}>{name}</option>)}</select></label>
        <label className="text-sm font-medium">Situação<select className={field} value={status} onChange={e=>setStatus(e.target.value)}><option value="">Todas</option><option value="pending">Aguardando horário</option><option value="booked">Com reserva</option>{Object.entries(states).map(([id,name])=><option value={id} key={id}>{name}</option>)}</select></label>
        <label className="text-sm font-medium">Pagador<select className={field} value={payer} onChange={e=>setPayer(e.target.value)}><option value="">Todos</option>{Object.entries(PAYMENT_LABELS).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
        <label className="text-sm font-medium">Recurso<select className={field} value={resource} onChange={e=>setResource(e.target.value)}><option value="">Todos</option>{resources.filter(r=>!specialty||r.specialty===specialty).map(r=><option value={r.id} key={r.id}>{r.name}</option>)}</select></label>
        <label className="text-sm font-medium">Profissional<select className={field} value={professional} onChange={e=>setProfessional(e.target.value)}><option value="">Todos</option>{professionals.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
        <label className="text-sm font-medium sm:col-span-2">Paciente / exame<input className={field} value={query} placeholder="Buscar na agenda" onChange={e=>setQuery(e.target.value)}/></label>
      </div>
      <div className="mt-3 flex justify-between text-xs text-slate-500"><span>{visible.length} exame(s) encontrado(s)</span><button type="button" className="font-semibold text-blue-700" onClick={()=>{setSpecialty('');setStatus('');setResource('');setProfessional('');setPayer('');setQuery('')}}>Limpar filtros</button></div>
      {allBlocks.length>0&&<details className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><summary className="cursor-pointer font-semibold">{allBlocks.length} bloqueio(s) ativo(s) no período · consultar indisponibilidades</summary><ul className="mt-2 divide-y divide-amber-200">{allBlocks.map(b=><li key={b.id} className="py-2"><p className="font-semibold">{targetName(b)} · {BLOCK_REASONS[b.reason]}</p><p className="text-xs">{dateLabel(saoPauloDate(b.startsAt))} {localTime(b.startsAt)} — {dateLabel(saoPauloDate(b.endsAt))} {localTime(b.endsAt)}</p></li>)}</ul></details>}
      {['week','month'].includes(view)?<div className="mt-4 overflow-x-auto">
        <div className="min-w-[840px] rounded-xl border border-slate-200">
          <div className="grid grid-cols-7 divide-x divide-slate-200 rounded-t-xl bg-slate-50">{weekdays.map(day=><div key={day} className="p-3 text-center text-xs font-semibold uppercase text-slate-500">{day}</div>)}</div>
          <div className="grid grid-cols-7">{period.days.map(day=>{const entries=itemsByDate.get(day)??[],outside=day<period.from||day>period.until,blocks=allBlocks.filter(b=>saoPauloDate(b.startsAt)<=day&&saoPauloDate(Date.parse(b.endsAt)-1)>=day);return <div key={day} className={'min-w-0 border-r border-t border-slate-200 p-2 '+(view==='week'?'min-h-[230px]':'min-h-[125px]')+(outside?' bg-slate-50':' bg-white')}>
            <button type="button" onClick={()=>goDay(day)} aria-label={'Abrir dia '+dateLabel(day)} className={'mb-2 inline-flex h-7 min-w-7 items-center justify-center rounded-lg px-1 text-sm font-semibold '+(day===saoPauloDate(new Date())?'bg-blue-600 text-white':outside?'text-slate-400':'text-slate-800 hover:bg-blue-50')}>{day.slice(-2)}</button>
            {!outside&&blocks.length>0&&<div className="mb-1 rounded border border-amber-200 bg-amber-50 px-1 py-1 text-xs text-amber-900">{blocks.length} bloqueio(s)</div>}
            {!outside&&entries.slice(0,view==='month'?2:12).map(r=><button key={r.requestId+':'+r.itemId} type="button" className={'mb-1 block w-full rounded-md border p-2 text-left text-xs '+rowStyle(r)} onClick={()=>onOpen(r.requestId,r.itemId)} title={r.exam+' · '+patientName(r.patientRef)}><span className="block truncate font-semibold">{r.startsAt?localTime(r.startsAt):states[r.status]} · {patientName(r.patientRef)}</span><span className="block truncate">{r.exam}</span>{view==='week'&&<><span className="block truncate opacity-75">{r.room??PAYMENT_LABELS[r.payer]} · {states[r.status]}</span><span className="block truncate opacity-75">{COVERAGE_LABELS[r.coverage]}</span></>}</button>)}
            {!outside&&entries.length>(view==='month'?2:12)&&<button type="button" onClick={()=>goDay(day)} className="ml-1 text-xs font-semibold text-blue-700">+ {entries.length-(view==='month'?2:12)} exame(s)</button>}
          </div>})}</div>
        </div><div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-600">{[['bg-amber-100','Pedido'],['bg-blue-100','Agendado'],['bg-emerald-100','Em fluxo / revisado'],['bg-slate-200','Cancelado']].map(([color,label])=><span key={label} className="flex items-center gap-1.5"><i className={'h-3 w-3 rounded-sm '+color}/>{label}</span>)}</div>
      </div>:!visible.length?<p className="mt-3 rounded-lg border border-dashed p-10 text-center text-sm text-slate-500">Nenhum exame para os filtros. Registre um atendimento ou selecione outra data.</p>:<div className="mt-3 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b bg-slate-50 text-xs text-slate-600"><tr>{['Data / horário','Paciente / exame','Pagador','Sala / recurso','Profissional','Situação','Ação'].map(c=><th key={c} className="px-3 py-3">{c}</th>)}</tr></thead><tbody>{visible.map(r=><tr key={r.requestId+':'+r.itemId} className={'border-b '+(selected?.requestId===r.requestId&&selected.itemId===r.itemId?'bg-blue-50':'')}><td className="px-3 py-3 whitespace-nowrap">{dateLabel(r.serviceDate)}<p className="text-xs text-slate-500">{r.startsAt?localTime(r.startsAt)+' – '+localTime(r.endsAt):r.status==='cancelled'?'Reserva encerrada':'Sem horário'}</p></td><td className="px-3 py-3"><p className="font-medium">{patientName(r.patientRef)}</p><p className="text-xs text-slate-500">{r.exam} · {labels[r.specialty]}</p></td><td className="px-3 py-3">{PAYMENT_LABELS[r.payer]}</td><td className="px-3 py-3">{r.room??'—'}<p className="text-xs text-slate-500">{resources.find(x=>x.id===r.resource)?.name}</p></td><td className="px-3 py-3">{r.professional??'—'}</td><td className="px-3 py-3"><span className={'rounded-md border px-2 py-1 text-xs font-semibold '+rowStyle(r)}>{states[r.status]}</span><p className="mt-1 text-xs text-slate-500">{COVERAGE_LABELS[r.coverage]}</p></td><td className="px-3 py-3"><button type="button" onClick={()=>onOpen(r.requestId,r.itemId)} className="font-semibold text-blue-700 hover:underline">{r.status==='requested'?'Agendar':'Abrir exame'}</button></td></tr>)}</tbody></table></div>}
    </DiagnosticsPanel>
  </div>
}
