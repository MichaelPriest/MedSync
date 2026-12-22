import { useState } from 'react'
import { CalendarDays, XCircle } from 'lucide-react'
import { activeAppointment, appointmentActionsAvailable, APPOINTMENT_REASONS } from '../../../lib/diagnosticos/appointment.js'
import { resourcesForExam, saoPauloDate, localSlotEvidence } from '../../../lib/diagnosticos/scheduling.js'
import { diagnosticsFieldClass, diagnosticsPrimaryButtonClass, diagnosticsSecondaryButtonClass } from './DiagnosticsUI.jsx'

const localTime=iso=>new Intl.DateTimeFormat('en-GB',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(iso))
const field=diagnosticsFieldClass+' mt-1'
export default function AppointmentManagement({item,onManage,registry}){
  const slot=activeAppointment(item),available=appointmentActionsAvailable(item),resources=resourcesForExam(item.exam,registry)
  const [mode,setMode]=useState('')
  const [date,setDate]=useState(()=>slot?saoPauloDate(slot.startsAt):item.serviceDate)
  const [time,setTime]=useState(()=>slot?localTime(slot.startsAt):'')
  const [minutes,setMinutes]=useState(()=>slot?(Date.parse(slot.endsAt)-Date.parse(slot.startsAt))/60000:30)
  const [resourceId,setResourceId]=useState(slot?.resource??resources[0]?.id??'')
  const [reason,setReason]=useState('')
  const [confirmed,setConfirmed]=useState(false)
  const [formError,setFormError]=useState('')
  const resource=resources.find(r=>r.id===resourceId)
  const durationOptions=[...new Set([15,30,45,60,90,120,180,minutes])].sort((a,b)=>a-b)
  function choose(next){setMode(next);setReason('');setConfirmed(false);setFormError('')}
  function submit(){
    try{
      const command={action:mode,reason,confirmed}
      if(mode==='reschedule'){command.appointmentDate=date;command.evidence=localSlotEvidence(date,time,minutes,resourceId)}
      if(onManage(command))choose('')
    }catch(e){setFormError(e.message)}
  }
  if(!slot&&!available.cancel)return null
  return <div className="rounded-xl border border-slate-200 p-4 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="flex items-center gap-2 font-semibold"><CalendarDays size={18}/> Reserva de agenda</h3>{slot?<p className="mt-1 text-sm text-slate-600">{saoPauloDate(slot.startsAt)} · {localTime(slot.startsAt)}–{localTime(slot.endsAt)} · {slot.room} · {slot.professional}</p>:<p className="mt-1 text-sm text-slate-600">Pedido ainda sem reserva.</p>}</div><div className="flex flex-wrap gap-2">{available.reschedule&&<button type="button" className={diagnosticsSecondaryButtonClass} onClick={()=>choose('reschedule')}>Remarcar</button>}{available.cancel&&<button type="button" className="inline-flex items-center gap-2 rounded-lg border border-red-300 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50" onClick={()=>choose('cancel')}><XCircle size={16}/> Cancelar exame</button>}</div></div>
    {!available.cancel&&slot&&<p className="text-xs text-slate-500">Alterações administrativas bloqueadas após o início do preparo, coleta ou fluxo técnico.</p>}
    {mode&&<div className="rounded-xl bg-slate-50 p-4 space-y-3">
      <h4 className="font-semibold">{mode==='reschedule'?'Remarcar reserva':'Confirmar cancelamento do exame'}</h4>
      {mode==='reschedule'&&<div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">Nova data<input type="date" min="1900-01-01" max="2100-12-31" className={field} value={date} onChange={e=>{setDate(e.target.value);setConfirmed(false)}}/></label>
        <label className="text-sm font-medium">Horário local<input type="time" className={field} value={time} onChange={e=>{setTime(e.target.value);setConfirmed(false)}}/></label>
        <label className="text-sm font-medium">Duração (demo)<select className={field} value={minutes} onChange={e=>{setMinutes(Number(e.target.value));setConfirmed(false)}}>{durationOptions.map(n=><option key={n} value={n}>{n} min</option>)}</select></label>
        <label className="text-sm font-medium">Recurso<select className={field} value={resourceId} onChange={e=>{setResourceId(e.target.value);setConfirmed(false)}}>{resources.map(r=><option value={r.id} key={r.id}>{r.name} · {r.room}</option>)}</select></label>
        <p className="text-xs text-slate-500 sm:col-span-2">{resource?.professional} · A data do pedido e o orçamento original serão preservados. Documentação voltará a ficar pendente.</p>
      </div>}
      {mode==='cancel'&&<p className="text-sm text-red-800">O exame será encerrado, o horário ficará disponível e a estimativa ativa deixará de incluí-lo. O pedido e o histórico serão preservados. Não existe reversão nesta simulação.</p>}
      <label className="block text-sm font-medium">Motivo<select className={field} value={reason} onChange={e=>{setReason(e.target.value);setConfirmed(false)}}><option value="">Selecione o motivo</option>{Object.entries(APPOINTMENT_REASONS).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Confirmo a alteração demonstrativa para este exame.</label>
      {formError&&<p role="alert" className="text-sm text-red-700">{formError}</p>}
      <div className="flex flex-wrap gap-2"><button type="button" disabled={!confirmed||!reason||(mode==='reschedule'&&(!date||!time||!resource))} className={diagnosticsPrimaryButtonClass} onClick={submit}>{mode==='reschedule'?'Salvar remarcação':'Confirmar cancelamento'}</button><button type="button" className={diagnosticsSecondaryButtonClass} onClick={()=>choose('')}>Voltar</button></div>
    </div>}
  </div>
}
