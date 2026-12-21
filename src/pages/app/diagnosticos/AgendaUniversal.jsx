import { useState } from 'react'
import { CalendarDays, Clock, ClipboardList } from 'lucide-react'
import { DiagnosticsPanel, DiagnosticsMetricCard, diagnosticsFieldClass } from './DiagnosticsUI.jsx'
import { DEMO_APPOINTMENT_RESOURCES, filterAgendaRows, saoPauloDate } from '../../../lib/diagnosticos/scheduling.js'
import { PAYMENT_LABELS } from '../../../lib/diagnosticos/attendance.js'
const labels={LIS:'Laboratório',RIS:'Imagem',PATOLOGIA:'Anatomia patológica',CARDIOLOGIA:'Cardiologia',METODOS_GRAFICOS:'Métodos gráficos',ENDOSCOPIA:'Endoscopia',ESPECIALIZADOS:'Especializados'}
const states={requested:'Pedido',scheduled:'Agendado',received:'Recepção / triagem',executed:'Executado',drafted:'Rascunho',reviewed:'Revisão simulada'}
const localTime=iso=>new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'}).format(new Date(iso))
const field=diagnosticsFieldClass+' mt-1'
export default function AgendaUniversal({rows,patients,selected,onOpen}){
  const [date,setDate]=useState(()=>saoPauloDate(new Date()))
  const [specialty,setSpecialty]=useState('')
  const [status,setStatus]=useState('')
  const [resource,setResource]=useState('')
  const [professional,setProfessional]=useState('')
  const dayRows=filterAgendaRows(rows,{date,specialty,resource,professional})
  const visible=filterAgendaRows(dayRows,{status})
  const booked=dayRows.filter(r=>r.startsAt).length
  const professionals=[...new Set(DEMO_APPOINTMENT_RESOURCES.map(r=>r.professional))]
  return <div className="space-y-4">
    <div className="grid gap-3 sm:grid-cols-3"><DiagnosticsMetricCard label="Exames no período" value={dayRows.length} icon={ClipboardList} tone="sky"/><DiagnosticsMetricCard label="Com reserva" value={booked} icon={CalendarDays} tone="emerald"/><DiagnosticsMetricCard label="Aguardando horário" value={dayRows.length-booked} icon={Clock} tone="amber"/></div>
    <DiagnosticsPanel title="Agenda de exames" description="Reservas demonstrativas por setor, recurso e profissional. Fuso de São Paulo." icon={CalendarDays}>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <label className="text-sm font-medium">Data<input type="date" value={date} className={field} onChange={e=>setDate(e.target.value)}/></label>
        <label className="text-sm font-medium">Setor<select value={specialty} className={field} onChange={e=>{setSpecialty(e.target.value);setResource('');setProfessional('')}}><option value="">Todos</option>{Object.entries(labels).map(([id,name])=><option value={id} key={id}>{name}</option>)}</select></label>
        <label className="text-sm font-medium">Situação<select className={field} value={status} onChange={e=>setStatus(e.target.value)}><option value="">Todas</option><option value="pending">Aguardando horário</option><option value="booked">Com reserva</option>{Object.entries(states).map(([id,name])=><option value={id} key={id}>{name}</option>)}</select></label>
        <label className="text-sm font-medium">Recurso<select className={field} value={resource} onChange={e=>setResource(e.target.value)}><option value="">Todos</option>{DEMO_APPOINTMENT_RESOURCES.filter(r=>!specialty||r.specialty===specialty).map(r=><option value={r.id} key={r.id}>{r.name}</option>)}</select></label>
        <label className="text-sm font-medium">Profissional<select className={field} value={professional} onChange={e=>setProfessional(e.target.value)}><option value="">Todos</option>{professionals.map(p=><option key={p}>{p}</option>)}</select></label>
      </div>
      <div className="mt-3 flex justify-between text-xs text-slate-500"><span>{visible.length} exame(s) encontrado(s)</span><button type="button" className="font-semibold text-blue-700" onClick={()=>{setDate('');setSpecialty('');setStatus('');setResource('');setProfessional('')}}>Limpar filtros · todas as datas</button></div>
      {!visible.length?<p className="mt-3 rounded-lg border border-dashed p-10 text-center text-sm text-slate-500">Nenhum exame para os filtros. Registre um atendimento ou selecione outra data.</p>:<div className="mt-3 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b bg-slate-50 text-xs text-slate-600"><tr>{['Data / horário','Paciente / exame','Pagador','Sala / recurso','Profissional','Situação','Ação'].map(c=><th key={c} className="px-3 py-3">{c}</th>)}</tr></thead><tbody>{visible.map(r=><tr key={r.requestId+':'+r.itemId} className={'border-b '+(selected?.requestId===r.requestId&&selected.itemId===r.itemId?'bg-blue-50':'')}><td className="px-3 py-3 whitespace-nowrap">{r.serviceDate}<p className="text-xs text-slate-500">{r.startsAt?localTime(r.startsAt)+' – '+localTime(r.endsAt):'Sem horário'}</p></td><td className="px-3 py-3"><p className="font-medium">{patients.find(p=>p.id===r.patientRef)?.name??r.patientRef}</p><p className="text-xs text-slate-500">{r.exam} · {labels[r.specialty]}</p></td><td className="px-3 py-3">{PAYMENT_LABELS[r.payer]}</td><td className="px-3 py-3">{r.room??'—'}<p className="text-xs text-slate-500">{DEMO_APPOINTMENT_RESOURCES.find(x=>x.id===r.resource)?.name}</p></td><td className="px-3 py-3">{r.professional??'—'}</td><td className="px-3 py-3">{states[r.status]}</td><td className="px-3 py-3"><button type="button" onClick={()=>onOpen(r.requestId,r.itemId)} className="font-semibold text-blue-700 hover:underline">{r.startsAt?'Abrir exame':'Agendar'}</button></td></tr>)}</tbody></table></div>}
    </DiagnosticsPanel>
  </div>
}
