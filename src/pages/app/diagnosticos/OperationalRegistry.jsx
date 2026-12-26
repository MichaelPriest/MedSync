import { useState } from 'react'
import { Building2, UsersRound, Settings, CalendarDays, Plus, Clock } from 'lucide-react'
import { DiagnosticsPanel, DiagnosticsMetricCard, diagnosticsFieldClass, diagnosticsPrimaryButtonClass, diagnosticsSecondaryButtonClass } from './DiagnosticsUI.jsx'
import { RESOURCE_KINDS, BLOCK_REASONS, DEMO_MODALITIES, localBlockInterval, operationalResources, operationalTime } from '../../../lib/diagnosticos/resources.js'
import { saoPauloDate } from '../../../lib/diagnosticos/scheduling.js'
const labels={LIS:'Laboratório',RIS:'Imagem',PATOLOGIA:'Anatomia patológica',CARDIOLOGIA:'Cardiologia',METODOS_GRAFICOS:'Métodos gráficos',ENDOSCOPIA:'Endoscopia',ESPECIALIZADOS:'Especializados'}
const weekdays=[['1','Seg'],['2','Ter'],['3','Qua'],['4','Qui'],['5','Sex'],['6','Sáb'],['0','Dom']]
const field=diagnosticsFieldClass+' mt-1'
const secondary=diagnosticsSecondaryButtonClass
const primary=diagnosticsPrimaryButtonClass
const defaultEntry=()=>({name:'',active:true,hours:{days:[0,1,2,3,4,5,6],start:'07:00',end:'19:00'},capacity:1,specialty:'LIS',modality:null,roomId:'',professionalId:''})
const kindLabel={rooms:'Salas',professionals:'Profissionais / equipes',resources:'Equipamentos / recursos',blocks:'Bloqueios'}
export default function OperationalRegistry({registry,onCommand}){
  const [tab,setTab]=useState('resources')
  const [editing,setEditing]=useState('')
  const [form,setForm]=useState(defaultEntry)
  const [query,setQuery]=useState('')
  const [confirmed,setConfirmed]=useState(false)
  const [note,setNote]=useState('')
  const [blockKind,setBlockKind]=useState('resources')
  const [blockTarget,setBlockTarget]=useState('')
  const [fromDate,setFromDate]=useState(()=>saoPauloDate(new Date()))
  const [fromTime,setFromTime]=useState('08:00')
  const [untilDate,setUntilDate]=useState(()=>saoPauloDate(new Date()))
  const [untilTime,setUntilTime]=useState('10:00')
  const [reason,setReason]=useState('')
  const [releaseId,setReleaseId]=useState('')
  const resources=operationalResources(registry)
  const activeBlocks=registry.blocks.filter(b=>b.active)
  const targetName=(kind,id)=>registry[kind]?.find(x=>x.id===id)?.name??id
  const entries=tab==='resources'?resources:registry[tab]??[]
  function reset(){setEditing('');setForm(defaultEntry());setConfirmed(false);setNote('')}
  function chooseTab(value){setTab(value);setQuery('');setReleaseId('');reset()}
  function edit(entry){setEditing(entry.id);setForm({...defaultEntry(),...entry,hours:{...entry.hours,days:[...entry.hours.days]}});setConfirmed(false);setNote('')}
  function change(patch){setForm(old=>({...old,...patch}));setConfirmed(false);setNote('')}
  function updateHours(patch){change({hours:{...form.hours,...patch}})}
  function save(e){
    e.preventDefault()
    if(onCommand({action:editing?'edit':'create',kind:tab,id:editing||undefined,...form,confirmed})){reset();setNote('Cadastro salvo nesta sessão.')}else setNote('Não foi possível salvar. Confira o motivo informado no topo da página.')
  }
  function block(e){
    e.preventDefault()
    try{const interval=localBlockInterval(fromDate,fromTime,untilDate,untilTime);if(onCommand({action:'block',kind:blockKind,id:blockTarget,...interval,reason,confirmed})){setConfirmed(false);setNote('Bloqueio registrado.')}else setNote('Bloqueio não registrado. Confira o motivo no topo.')}catch(err){setNote(err.message)}
  }
  const dates=b=>saoPauloDate(b.startsAt)+' '+operationalTime(b.startsAt)+' — '+saoPauloDate(b.endsAt)+' '+operationalTime(b.endsAt)
  return <div className="space-y-4">
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><DiagnosticsMetricCard label="Salas ativas" value={registry.rooms.filter(x=>x.active).length} tone="sky" icon={Building2}/><DiagnosticsMetricCard label="Profissionais / equipes" value={registry.professionals.filter(x=>x.active).length} tone="emerald" icon={UsersRound}/><DiagnosticsMetricCard label="Recursos ativos" value={resources.filter(x=>x.active).length} tone="violet" icon={Settings}/><DiagnosticsMetricCard label="Bloqueios ativos" value={activeBlocks.length} tone="amber" icon={CalendarDays}/></div>
    <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-2">{Object.entries(kindLabel).map(([id,label])=><button key={id} type="button" aria-pressed={tab===id} onClick={()=>chooseTab(id)} className={'rounded-lg px-4 py-2 text-sm font-semibold '+(tab===id?'bg-blue-50 text-blue-700':'text-slate-600 hover:bg-slate-50')}>{label}</button>)}</div>
    {tab==='blocks'?<div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,1fr)]">
      <DiagnosticsPanel title="Bloqueios de agenda" description="Interdições de sala, indisponibilidade de equipe ou manutenção de recurso." icon={CalendarDays}>
        {!registry.blocks.length?<p className="rounded-lg border border-dashed p-8 text-center text-sm text-slate-500">Nenhum bloqueio cadastrado.</p>:<div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b bg-slate-50 text-xs text-slate-600"><tr>{['Destino','Período (São Paulo)','Motivo','Situação','Ação'].map(x=><th className="p-3" key={x}>{x}</th>)}</tr></thead><tbody>{registry.blocks.slice().reverse().map(b=><tr className="border-b" key={b.id}><td className="p-3 font-medium">{targetName(b.kind,b.targetId)}<p className="text-xs text-slate-500">{RESOURCE_KINDS[b.kind]}</p></td><td className="p-3">{dates(b)}</td><td className="p-3">{BLOCK_REASONS[b.reason]}</td><td className="p-3">{b.active?'Ativo':'Liberado'}</td><td className="p-3">{b.active&&(releaseId===b.id?<div className="space-y-2"><button type="button" className="text-sm font-semibold text-blue-700" onClick={()=>{if(onCommand({action:'unblock',id:b.id,confirmed:true})){setReleaseId('');setNote('Bloqueio liberado.')}}}>Confirmar liberação</button><button type="button" className="block text-xs text-slate-500" onClick={()=>setReleaseId('')}>Voltar</button></div>:<button type="button" className="font-semibold text-blue-700" onClick={()=>setReleaseId(b.id)}>Liberar</button>)}</td></tr>)}</tbody></table></div>}
      </DiagnosticsPanel>
      <DiagnosticsPanel title="Novo bloqueio" description="Não é permitido bloquear períodos com reservas existentes." icon={Plus}><form className="space-y-3" onSubmit={block}>
        <label className="block text-sm font-medium">Tipo<select className={field} value={blockKind} onChange={e=>{setBlockKind(e.target.value);setBlockTarget('');setConfirmed(false)}}>{Object.entries(RESOURCE_KINDS).map(([id,label])=><option value={id} key={id}>{label}</option>)}</select></label>
        <label className="block text-sm font-medium">Destino<select className={field} value={blockTarget} required onChange={e=>{setBlockTarget(e.target.value);setConfirmed(false)}}><option value="">Selecione</option>{registry[blockKind].map(x=><option value={x.id} key={x.id}>{x.name}</option>)}</select></label>
        <div className="grid grid-cols-2 gap-2"><label className="text-sm font-medium">Início<input type="date" required className={field} value={fromDate} onChange={e=>{setFromDate(e.target.value);setConfirmed(false)}}/></label><label className="text-sm font-medium">Hora<input type="time" required className={field} value={fromTime} onChange={e=>{setFromTime(e.target.value);setConfirmed(false)}}/></label><label className="text-sm font-medium">Fim<input type="date" required className={field} value={untilDate} onChange={e=>{setUntilDate(e.target.value);setConfirmed(false)}}/></label><label className="text-sm font-medium">Hora<input type="time" required className={field} value={untilTime} onChange={e=>{setUntilTime(e.target.value);setConfirmed(false)}}/></label></div>
        <label className="block text-sm font-medium">Motivo<select className={field} value={reason} required onChange={e=>{setReason(e.target.value);setConfirmed(false)}}><option value="">Selecione</option>{Object.entries(BLOCK_REASONS).map(([id,label])=><option value={id} key={id}>{label}</option>)}</select></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Confirmo o bloqueio demonstrativo</label>
        <button type="submit" className={primary+' w-full'} disabled={!confirmed||!blockTarget||!reason}>Registrar bloqueio</button>
      </form></DiagnosticsPanel>
    </div>:<div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,1fr)]">
      <DiagnosticsPanel title={kindLabel[tab]} description="Cadastros demonstrativos por unidade; sem dados pessoais ou integração real." icon={Settings}>
        <div className="flex flex-wrap gap-2"><input aria-label="Buscar cadastro" className={diagnosticsFieldClass+' flex-1'} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar cadastro"/><button type="button" className={secondary} onClick={reset}><Plus size={16}/> Novo</button></div>
        <div className="mt-3 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b bg-slate-50 text-xs text-slate-600"><tr>{['Cadastro','Configuração','Horário','Situação','Ação'].map(x=><th key={x} className="p-3">{x}</th>)}</tr></thead><tbody>{entries.filter(x=>x.name.toLowerCase().includes(query.trim().toLowerCase())).map(x=><tr key={x.id} className={'border-b '+(editing===x.id?'bg-blue-50':'')}><td className="p-3 font-medium">{x.name}</td><td className="p-3">{tab==='rooms'?x.capacity+' simultâneo(s)':tab==='resources'?<>{labels[x.specialty]}{x.modality?' · '+x.modality:''}<p className="text-xs text-slate-500">{x.room} · {x.professional}</p></>:'Equipe exclusiva por intervalo'}</td><td className="p-3 whitespace-nowrap">{x.hours.start}–{x.hours.end}<p className="text-xs text-slate-500">{x.hours.days.length} dia(s)/semana</p></td><td className="p-3">{x.active?'Ativo':'Inativo / indisponível'}</td><td className="p-3"><button type="button" onClick={()=>edit(registry[tab].find(r=>r.id===x.id))} className="font-semibold text-blue-700">Editar</button></td></tr>)}</tbody></table></div>
      </DiagnosticsPanel>
      <DiagnosticsPanel title={editing?'Editar cadastro':'Novo cadastro'} description={RESOURCE_KINDS[tab]+' · somente nomes fictícios'} icon={Plus}><form className="space-y-3" onSubmit={save}>
        <label className="block text-sm font-medium">Nome demonstrativo<input required maxLength={65} className={field} value={form.name} placeholder="Ex.: Sala de teste B" onChange={e=>change({name:e.target.value})}/></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.active} onChange={e=>change({active:e.target.checked})}/> Cadastro ativo</label>
        {tab==='rooms'&&<label className="block text-sm font-medium">Capacidade simultânea (demo)<select className={field} value={form.capacity} onChange={e=>change({capacity:Number(e.target.value)})}>{[1,2,3,4].map(n=><option key={n}>{n}</option>)}</select><span className="text-xs text-slate-500">Cada equipamento e profissional continua exclusivo por intervalo.</span></label>}
        {tab==='resources'&&<><label className="block text-sm font-medium">Setor<select className={field} value={form.specialty} onChange={e=>change({specialty:e.target.value,modality:e.target.value==='RIS'?'RX':null})}>{Object.entries(labels).map(([id,label])=><option value={id} key={id}>{label}</option>)}</select></label>
          {!['LIS','PATOLOGIA'].includes(form.specialty)&&<label className="block text-sm font-medium">Modalidade demonstrativa<select className={field} value={form.modality??''} onChange={e=>change({modality:e.target.value||null})}>{form.specialty!=='RIS'&&<option value="">Sem modalidade de imagem</option>}{DEMO_MODALITIES.map(m=><option key={m}>{m}</option>)}</select></label>}
          <label className="block text-sm font-medium">Sala<select required className={field} value={form.roomId} onChange={e=>change({roomId:e.target.value})}><option value="">Selecione</option>{registry.rooms.map(r=><option key={r.id} value={r.id}>{r.name}{!r.active?' (inativa)':''}</option>)}</select></label>
          <label className="block text-sm font-medium">Profissional / equipe<select required className={field} value={form.professionalId} onChange={e=>change({professionalId:e.target.value})}><option value="">Selecione</option>{registry.professionals.map(p=><option key={p.id} value={p.id}>{p.name}{!p.active?' (inativo)':''}</option>)}</select></label></>}
        <fieldset className="rounded-xl border border-slate-200 p-3"><legend className="px-1 text-sm font-semibold"><Clock size={14} className="inline mr-1"/> Disponibilidade semanal</legend><div className="flex flex-wrap gap-2">{weekdays.map(([id,label])=><label className="flex items-center gap-1 text-xs" key={id}><input type="checkbox" checked={form.hours.days.includes(Number(id))} onChange={e=>updateHours({days:e.target.checked?[...form.hours.days,Number(id)]:form.hours.days.filter(d=>d!==Number(id))})}/>{label}</label>)}</div><div className="mt-3 grid grid-cols-2 gap-2"><label className="text-sm">Abertura<input type="time" required className={field} value={form.hours.start} onChange={e=>updateHours({start:e.target.value})}/></label><label className="text-sm">Encerramento<input type="time" required className={field} value={form.hours.end} onChange={e=>updateHours({end:e.target.value})}/></label></div></fieldset>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Confirmo o cadastro fictício</label><button type="submit" className={primary+' w-full'} disabled={!confirmed||!form.name.trim()}>Salvar cadastro</button>
      </form></DiagnosticsPanel>
    </div>}
    {note&&<p role="status" className="rounded-lg border bg-white p-3 text-sm">{note}</p>}
    <DiagnosticsPanel title="Histórico de configurações" description={'Revisão '+registry.revision+' · eventos somente em memória'} icon={Clock}>{registry.events.length?<ul className="divide-y text-sm">{registry.events.slice().reverse().slice(0,15).map((e,i)=><li key={i} className="py-2"><span className="font-semibold">{{create:'Cadastro criado',edit:'Cadastro alterado',block:'Bloqueio registrado',unblock:'Bloqueio liberado'}[e.action]}</span> · {e.after?.name??targetName(e.kind,e.after?.targetId??e.id)}<span className="block text-xs text-slate-500">{e.actor} · {e.at}</span></li>)}</ul>:<p className="text-sm text-slate-500">Nenhuma alteração registrada na sessão.</p>}</DiagnosticsPanel>
  </div>
}
