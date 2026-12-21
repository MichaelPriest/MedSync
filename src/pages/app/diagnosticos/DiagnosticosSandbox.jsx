import { Activity, ClipboardList, FlaskConical, FileCheck2, AlertTriangle, Plus } from 'lucide-react'
import { DiagnosticsPage, DiagnosticsPageHeader, DiagnosticsMetricCard, diagnosticsFieldClass, diagnosticsPrimaryButtonClass, diagnosticsCardClass } from './DiagnosticsUI.jsx'
import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { getDiagnosticsSection, diagnosticsPath } from '../../../lib/diagnosticos/navigation.js'
import DiagnosticosLayout from './DiagnosticosLayout.jsx'
import { DiagnosticsOverview, DiagnosticsSector, DiagnosticsBilling } from './DiagnosticsWorkspace.jsx'
import { validateResults } from '../../../lib/diagnosticos/domain.js'
import { advanceRequestItem, quoteRequest, recordLabAction, recordImagingAction, confirmAttendanceDocuments, recordProcedureAction, recordPathologyAction } from '../../../lib/diagnosticos/reception.js'
import { DEMO_PAYERS } from '../../../lib/diagnosticos/demo.js'
import { initializeCatalog, getReceptionCatalog } from '../../../lib/diagnosticos/catalog.js'
import { createAttendance, summarizeAttendance, DEMO_PATIENTS, DEMO_REQUESTERS, PAYMENT_LABELS } from '../../../lib/diagnosticos/attendance.js'
import AttendanceForm from './AttendanceForm.jsx'
import CatalogEditor from './CatalogEditor.jsx'
import ResultFields from './ResultFields.jsx'
import LaboratoryPanel from './LaboratoryPanel.jsx'
import PathologyPanel from './PathologyPanel.jsx'
import { pathologySummary } from '../../../lib/diagnosticos/pathology.js'
import ProcedurePanel from './ProcedurePanel.jsx'
import ImagingPanel from './ImagingPanel.jsx'
import { DEMO_IMAGING_RESOURCES, imagingOverview } from '../../../lib/diagnosticos/imaging.js'
import { currentSpecimen } from '../../../lib/diagnosticos/laboratory.js'

const LABELS = { requested: 'Pedido', scheduled: 'Agendado', received: 'Recepção / triagem', executed: 'Executado', drafted: 'Rascunho', reviewed: 'Revisão simulada' }
const NEXT = { requested: 'scheduled', scheduled: 'received', received: 'executed', executed: 'drafted', drafted: 'reviewed' }
const ROLES = { scheduled:'RECEPCAO', received:'TRIAGEM', executed:'TECNICO', drafted:'TECNICO', reviewed:'REVISOR' }
const fieldClass = diagnosticsFieldClass
const buttonClass = diagnosticsPrimaryButtonClass
const scope = { tenantId: 'sandbox-tenant', unitId: 'sandbox-unit' }
const context = role => ({ tenantId:scope.tenantId, unitIds:[scope.unitId], actor:'sandbox-'+role, roles:[role], simulated:true, active:true, enabled:true })
const money = cents => new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(cents/100)
export default function DiagnosticosSandbox() {
  const [catalogState,setCatalogState]=useState(()=>initializeCatalog(scope))
  const location=useLocation()
  const navigate=useNavigate()
  const section=getDiagnosticsSection(location.pathname)
  const tab=section.id
  const setTab=id=>{setError('');navigate(diagnosticsPath(id))}
  const {catalog,mappings}=getReceptionCatalog(catalogState,context('RECEPCAO'))
  const [request, setRequest] = useState(null)
  const [archived,setArchived]=useState([])
  const [imageResource,setImageResource]=useState(DEMO_IMAGING_RESOURCES[0].id)
  const [slotDate,setSlotDate]=useState('')
  const [selectedId, setSelectedId] = useState('')
  const [drafts,setDrafts]=useState({})
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState('')
  const order = request?.items.find(i=>i.id===selectedId)
  const results=drafts[request?.id]?.[selectedId]??{}
  const quote = request ? quoteRequest(request,context('FATURAMENTO')) : null
  const allRequests=request?[request,...archived]:archived
  const risRows=imagingOverview(allRequests,context('RECEPCAO'))
  const summary=summarizeAttendance(allRequests)
  function start(form) {
    try {
      const r=createAttendance({...form,...scope,id:'sandbox-'+crypto.randomUUID(),at:new Date().toISOString()},context('RECEPCAO'),catalog,mappings)
      if(request)setArchived(old=>[...old,request])
      setRequest(r); setSelectedId(r.items[0].id); setSlotDate(''); setError(''); setConfirmed(false)
      setTab('atendimentos')
      return true
    } catch(e) { setError(e.message); return false }
  }
  function select(id) { setSelectedId(id); setSlotDate(''); setConfirmed(false); setError('') }
  function openRequest(id,itemId,destination='atendimentos') {
    if(request?.id===id){select(itemId);if(tab!==destination)setTab(destination);return}
    const other=archived.find(r=>r.id===id)
    if(!other)return
    setArchived(old=>[...old.filter(r=>r.id!==id),...(request?[request]:[])])
    setRequest(other);select(itemId);if(tab!==destination)setTab(destination)
  }
  function advance() {
    if(!order) return
    try {
    const next=NEXT[order.status], at=new Date().toISOString()
    const index=request.items.findIndex(i=>i.id===order.id)
    const startsAt=slotDate?new Date(slotDate).toISOString():new Date(Date.parse(request.createdAt)+index*3600000).toISOString()
    const endsAt=new Date(Date.parse(startsAt)+1800000).toISOString()
    const evidence=next==='scheduled'?{resource:order.exam.workflow==='study'?imageResource:'recurso-simulado',startsAt,endsAt}
      :next==='received'?{}
      :next==='executed'?{qualityPassed:confirmed,executionRef:'execucao-simulada'}
      :next==='reviewed'?{reviewRef:'revisao-simulada',criticalPending:!confirmed}:{}
      setRequest(advanceRequestItem(request,{itemId:order.id,next,expectedRevision:request.revision,at,evidence,results},context(ROLES[next]),archived))
      setConfirmed(false); setError('')
    } catch(e) { setError(e.message) }
  }
  function labAction(action,role,evidence) {
    try {
      setRequest(recordLabAction(request,{itemId:order.id,action,evidence,at:new Date().toISOString(),expectedRevision:request.revision},context(role)))
      setError('')
    } catch(e){setError(e.message)}
  }
  function imageAction(action,role,evidence) {
    try {setRequest(recordImagingAction(request,{itemId:order.id,action,evidence,at:new Date().toISOString(),expectedRevision:request.revision},context(role),archived));setError('')}
    catch(e){setError(e.message)}
  }
  function procedureAction(action,role,evidence){try{setRequest(recordProcedureAction(request,{itemId:order.id,action,evidence,at:new Date().toISOString(),expectedRevision:request.revision},context(role)));setError('')}catch(e){setError(e.message)}}
  function pathologyAction(action,role,evidence){try{setRequest(recordPathologyAction(request,{itemId:order.id,action,evidence,at:new Date().toISOString(),expectedRevision:request.revision},context(role)));setError('')}catch(e){setError(e.message)}}
  const isPathology=order?.exam.specialty==='PATOLOGIA'
  const histologyReady=isPathology&&pathologySummary(order).ready
  const pathologyBlocked=isPathology&&order.status==='received'&&!histologyReady
  const isProcedure=order?.exam.workflow==='procedure'
  const procedureBlocked=isProcedure&&order.status==='received'&&order.procedure?.checks.at(-1)?.passed!==true
  const isImage=order?.exam.workflow==='study'
  const imageBlocked=isImage&&((order.status==='scheduled'&&order.imaging?.preparation?.ready!==true)||(order.status==='received'&&order.imaging?.checks?.at(-1)?.passed!==true))
  const isSample=order?.exam.workflow==='sample'
  const specimen=isSample?currentSpecimen(order):null
  const labBlocked=isSample&&((order.status==='scheduled'&&specimen?.state!=='accepted')||(order.status==='received'&&specimen?.quality.at(-1)?.passed!==true))
  const docsBlocked=order?.status==='scheduled'&&order.reception?.documents==='PENDENTE'
  function confirmDocs(){try{setRequest(confirmAttendanceDocuments(request,{itemId:order.id,expectedRevision:request.revision,at:new Date().toISOString(),confirmed:true},context('RECEPCAO')));setError('')}catch(e){setError(e.message)}}
  const needsConfirm=order?.status==='drafted'
  const resultsBlocked=order?.status==='executed'&&validateResults(order.exam.template,results).length>0
  const showOrder=order&&(tab==='atendimentos'||(section.specialty===order.exam.specialty)||(tab==='laudos'&&['executed','drafted','reviewed'].includes(order.status)))
  const fieldValue=(id,v)=>setDrafts(old=>({...old,[request.id]:{...old[request.id],[selectedId]:{...old[request.id]?.[selectedId],[id]:v}}}))
  return <DiagnosticosLayout section={section} onNavigate={setTab}><DiagnosticsPage>
    <DiagnosticsPageHeader eyebrow="MedSync Diagnósticos" title={section.label} icon={Activity} actions={tab!=='recepcao'?<button type="button" className={buttonClass} onClick={()=>setTab('recepcao')}><Plus size={17}/> Novo atendimento</button>:undefined}/>
    {tab==='visao-geral'&&<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <DiagnosticsMetricCard label="Atendimentos" value={summary.attendances} icon={ClipboardList} tone="sky"/>
      <DiagnosticsMetricCard label="Exames solicitados" value={summary.exams} icon={FlaskConical} tone="violet"/>
      <DiagnosticsMetricCard label="Documentos pendentes" value={summary.pending} icon={AlertTriangle} tone="amber"/>
      <DiagnosticsMetricCard label="Exames revisados (demo)" value={summary.reviewed} icon={FileCheck2} tone="emerald"/>
    </div>}
    {error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-red-900">{error}</p>}
    <div hidden={tab!=='recepcao'}><AttendanceForm catalog={catalog} onRegister={start}/></div>
    {tab==='visao-geral'&&<DiagnosticsOverview requests={allRequests} summary={summary} onNavigate={setTab}/>}
    {(section.specialty||tab==='laudos')&&<DiagnosticsSector key={section.id} section={section} requests={allRequests} selected={order?{requestId:request.id,itemId:order.id}:null} onOpen={(id,itemId)=>openRequest(id,itemId,tab)}/>}
    {tab==='faturamento'&&<DiagnosticsBilling requests={allRequests} context={context}/>}
    {tab==='catalogo'?<CatalogEditor state={catalogState} onChange={setCatalogState} context={context}/>:tab==='ris'?<section className={diagnosticsCardClass+' space-y-4'}><h2 className="text-xl font-semibold">Agenda e fila de exames de imagem</h2><div className="grid gap-2 sm:grid-cols-3">{[['Agendados',risRows.filter(r=>r.startsAt).length],['Worklist local',risRows.filter(r=>r.worklistReady).length],['Laudos pendentes',risRows.filter(r=>r.reportPending).length]].map(([label,count])=><div className="rounded border p-3" key={label}><p className="text-sm">{label}</p><p className="text-xl font-semibold">{count}</p></div>)}</div><p className="text-sm">Pedidos em memória nesta unidade. Lista demonstrativa, sem serviço DICOM.</p>{risRows.length===0?<p className="text-sm text-gray-600">Nenhum exame de imagem foi incluído.</p>:<ul className="divide-y">{risRows.map(r=><li className="flex flex-wrap items-center justify-between gap-2 py-3" key={r.requestId+':'+r.itemId}><div><p className="font-medium">{r.exam} · {LABELS[r.state]}</p><p className="text-sm">{r.room??'Sem reserva'} · {r.startsAt??'Sem horário'}</p><p className="text-xs text-gray-600">{r.worklistReady?'Preparado para lista local':r.reportPending?'Laudo pendente':''}</p></div><button className={buttonClass} onClick={()=>openRequest(r.requestId,r.itemId)}>Abrir exame</button></li>)}</ul>}</section>:tab==='atendimentos'?<>
    <section className={diagnosticsCardClass+' space-y-3'}>
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-lg font-semibold">Fila de atendimentos</h2><p className="text-sm text-slate-500">Registros desta sessão de teste, sem persistência.</p></div><button className={buttonClass} onClick={()=>setTab('recepcao')}>+ Novo atendimento</button></div>
      {!allRequests.length?<div className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-600">Nenhum atendimento registrado. Abra um novo atendimento para iniciar.</div>:<div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b bg-slate-50 text-xs text-slate-600"><tr>{['Atendimento / paciente','Data','Origem','Exames','Pendências','Ação'].map(c=><th key={c} className="px-3 py-3">{c}</th>)}</tr></thead><tbody>{allRequests.map(r=><tr key={r.id} className={'border-b '+(request?.id===r.id?'bg-blue-50':'')}><td className="px-3 py-3"><p className="font-medium">{DEMO_PATIENTS.find(p=>p.id===r.patientRef)?.name??r.patientRef}</p><p className="text-xs text-slate-500">{r.attendance?.patientRecord??'DEMO'} · {r.id.slice(-8)}</p></td><td className="px-3 py-3">{r.serviceDate}</td><td className="px-3 py-3">{r.attendance?.origin??'—'}</td><td className="px-3 py-3 tabular-nums">{r.items.length}</td><td className="px-3 py-3 tabular-nums">{r.items.filter(i=>i.reception?.documents==='PENDENTE').length}</td><td className="px-3 py-3"><button className="font-semibold text-blue-700 hover:underline" onClick={()=>openRequest(r.id,r.items[0].id)}>Abrir</button></td></tr>)}</tbody></table></div>}
    </section>
    {request && <section className={diagnosticsCardClass+' space-y-4'}>
      <div><h2 className="text-lg font-semibold">{DEMO_PATIENTS.find(p=>p.id===request.patientRef)?.name??request.patientRef}</h2><p className="text-sm text-slate-600">Atendimento {request.id.slice(-8)} · Revisão {request.revision} · {request.attendance?.origin} · {request.attendance?.priority}</p><p className="text-sm text-slate-600">Solicitante: {DEMO_REQUESTERS.find(p=>p.id===request.requesterRef)?.name??request.requesterRef}</p></div>
      <div className="grid gap-2 md:grid-cols-3">{Object.keys(DEMO_PAYERS).map(p=><div key={p} className="rounded border p-3"><p className="text-xs text-gray-600">{p} · {quote[p].quantity} exame(s)</p><p className="text-lg font-semibold">{money(quote[p].estimatedCents)}</p></div>)}</div>
      <p className="text-sm text-gray-600">Valores fictícios, estimados e não recebidos. Não constituem cobrança real.</p>
      <div className="grid gap-2 md:grid-cols-2">{request.items.map(i=><button type="button" aria-pressed={i.id===selectedId} key={i.id} className={'rounded border p-3 text-left '+(i.id===selectedId?'border-blue-500 bg-blue-50':'border-gray-200')} onClick={()=>select(i.id)}><span className="block font-medium">{i.exam.name}</span><span className="text-sm">{PAYMENT_LABELS[i.payer.type]} · {LABELS[i.status]}</span></button>)}</div>
    </section>}
    </>:null}
    {showOrder && <section className={diagnosticsCardClass+' space-y-4'}>
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-semibold">{order.exam.name}</h2><p className="mt-1 text-sm text-slate-500">{DEMO_PATIENTS.find(p=>p.id===request.patientRef)?.name??request.patientRef} · {request.serviceDate} · {request.id.slice(-8)}</p></div><span className="rounded bg-blue-100 px-3 py-1 text-blue-900">{LABELS[order.status]}</span></div>
      <p className="text-sm">{PAYMENT_LABELS[order.payer.type]} · {order.exam.specialty} · Modelo v{order.exam.template.version}</p>{order.reception&&<div className="rounded-lg bg-slate-50 p-3 text-sm"><span className="font-semibold">{order.reception.coverage.label}</span> · {order.reception.coverage.reference} · {order.reception.documents==='PENDENTE'?'Documentos pendentes':'Documentos conferidos (demo)'}{order.reception.documents==='PENDENTE'&&['requested','scheduled'].includes(order.status)&&<div className="mt-2"><button type="button" className="rounded border border-blue-300 bg-white px-3 py-2 text-sm font-semibold text-blue-800" onClick={confirmDocs}>Conferir documentação fictícia</button><p className="mt-1 text-xs text-slate-500">Necessário antes da recepção/triagem. Não é autorização clínica ou financeira.</p></div>}</div>}
      <ol className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">{Object.entries(LABELS).map(([k,label],i)=><li className={'rounded border p-2 text-sm '+(i<=order.events.length?'border-blue-300 bg-blue-50':'border-gray-200')} key={k}>{label}</li>)}</ol>
      {order.status==='requested'&&<div className="grid gap-3 rounded border p-3 md:grid-cols-2">{isImage&&<label>Equipamento / sala<select className={fieldClass} value={imageResource} onChange={e=>setImageResource(e.target.value)}>{DEMO_IMAGING_RESOURCES.map(r=><option value={r.id} key={r.id}>{r.name} · {r.room}</option>)}</select></label>}<label>Horário local (opcional)<input type="datetime-local" className={fieldClass} value={slotDate} onChange={e=>setSlotDate(e.target.value)}/></label><p className="text-xs text-gray-600">Reserva demonstrativa de 30 minutos. Sem horário informado, será usada a sequência automática do pedido.</p></div>}
      {isImage&&order.status!=='requested'&&<ImagingPanel key={request.id+order.id} item={order} requestId={request.id} onAction={imageAction}/>}
      {isSample&&order.status!=='requested'&&<LaboratoryPanel key={request.id+order.id} item={order} onAction={labAction} qualityReady={!isPathology||histologyReady}/>}
      {isPathology&&['received','executed','drafted','reviewed'].includes(order.status)&&<PathologyPanel key={request.id+'path'+order.id} item={order} onAction={pathologyAction}/>}
      {isProcedure&&['received','executed','drafted','reviewed'].includes(order.status)&&<ProcedurePanel key={request.id+order.id} item={order} requestId={request.id} onAction={procedureAction}/>}
      {order.status==='executed' && <div className="space-y-3"><h3 className="font-semibold">Formulário dinâmico demonstrativo</h3><ResultFields fields={order.exam.template.fields} values={results} onChange={fieldValue}/><p className="text-sm">{validateResults(order.exam.template,results).length} campo(s) pendente(s) ou inválido(s)</p></div>}
      {['drafted','reviewed'].includes(order.status)&&<div className="rounded-xl border border-slate-200 bg-slate-50 p-4"><h3 className="mb-3 font-semibold">Resultado registrado · somente leitura · não clínico</h3><ResultFields fields={order.exam.template.fields} values={order.results??{}} prefix="review-" readOnly/></div>}
      {needsConfirm && <label className="flex items-center gap-2"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>{order.status==='received'?'Controle simulado aprovado':'Revisão simulada sem pendência crítica'}</label>}
      {NEXT[order.status] ? <button className={buttonClass} onClick={advance} disabled={Boolean(docsBlocked||labBlocked||imageBlocked||procedureBlocked||pathologyBlocked||resultsBlocked||(needsConfirm&&!confirmed))}>Avançar para {LABELS[NEXT[order.status]]} · {ROLES[NEXT[order.status]]}</button> : <p className="rounded bg-amber-50 p-3 font-medium text-amber-900">Fim da simulação. Assinatura, liberação clínica, faturamento real e transmissão bloqueados.</p>}
      <h3 className="font-semibold">Rastreabilidade</h3><ul className="space-y-1 text-sm">{order.events.map((e,i)=><li className="border-b py-2" key={i}>{LABELS[e.from]} → {LABELS[e.to]} · {e.actor} · {e.at}</li>)}</ul>
    </section>}
  </DiagnosticsPage></DiagnosticosLayout>
}
