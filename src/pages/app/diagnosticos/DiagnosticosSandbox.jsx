import { Activity, ClipboardList, FlaskConical, FileCheck2, AlertTriangle, Plus } from 'lucide-react'
import { DiagnosticsPage, DiagnosticsPageHeader, DiagnosticsMetricCard, diagnosticsFieldClass, diagnosticsPrimaryButtonClass, diagnosticsCardClass } from './DiagnosticsUI.jsx'
import { useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { getDiagnosticsSection, diagnosticsPath } from '../../../lib/diagnosticos/navigation.js'
import DiagnosticosLayout from './DiagnosticosLayout.jsx'
import { DiagnosticsOverview, DiagnosticsSector, DiagnosticsBilling } from './DiagnosticsWorkspace.jsx'
import { validateResults } from '../../../lib/diagnosticos/domain.js'
import { advanceRequestItem, quoteRequest, recordLabAction, recordImagingAction, confirmAttendanceDocuments, recordProcedureAction, recordPathologyAction, manageRequestAppointment } from '../../../lib/diagnosticos/reception.js'
import { DEMO_PAYERS } from '../../../lib/diagnosticos/demo.js'
import { initializeCatalog, getReceptionCatalog } from '../../../lib/diagnosticos/catalog.js'
import { createAttendance, summarizeAttendance, DEMO_REQUESTERS, PAYMENT_LABELS } from '../../../lib/diagnosticos/attendance.js'
import AttendanceForm from './AttendanceForm.jsx'
import PatientRegistry from './PatientRegistry.jsx'
import AgendaUniversal from './AgendaUniversal.jsx'
import AppointmentManagement from './AppointmentManagement.jsx'
import OperationalRegistry from './OperationalRegistry.jsx'
import { initializeOperationalRegistry, updateOperationalRegistry, operationalResources, operationalErrorMessage } from '../../../lib/diagnosticos/resources.js'
import { APPOINTMENT_REASONS } from '../../../lib/diagnosticos/appointment.js'
import { initializePatientRegistry, listPatients, registerDemoPatient, setDemoPatientActive } from '../../../lib/diagnosticos/patients.js'
import { resourcesForExam, localSlotEvidence, universalAgendaOverview } from '../../../lib/diagnosticos/scheduling.js'
import CatalogEditor from './CatalogEditor.jsx'
import ResultFields from './ResultFields.jsx'
import LaboratoryPanel from './LaboratoryPanel.jsx'
import PathologyPanel from './PathologyPanel.jsx'
import { pathologySummary } from '../../../lib/diagnosticos/pathology.js'
import ProcedurePanel from './ProcedurePanel.jsx'
import ImagingPanel from './ImagingPanel.jsx'
import { imagingOverview } from '../../../lib/diagnosticos/imaging.js'
import { CoverageCenter, CoveragePanel } from './CoverageCenter.jsx'
import { coverageOverview, coverageStatus, coverageErrorMessage, updateRequestCoverage } from '../../../lib/diagnosticos/coverage.js'
import { currentSpecimen } from '../../../lib/diagnosticos/laboratory.js'

const LABELS = { requested: 'Pedido', scheduled: 'Agendado', received: 'Recepção / triagem', executed: 'Executado', drafted: 'Rascunho', reviewed: 'Revisão simulada', cancelled:'Cancelado' }
const NEXT = { requested: 'scheduled', scheduled: 'received', received: 'executed', executed: 'drafted', drafted: 'reviewed' }
const ROLES = { scheduled:'RECEPCAO', received:'TRIAGEM', executed:'TECNICO', drafted:'TECNICO', reviewed:'REVISOR' }
const fieldClass = diagnosticsFieldClass
const buttonClass = diagnosticsPrimaryButtonClass
const scope = { tenantId: 'sandbox-tenant', unitId: 'sandbox-unit' }
const context = role => ({ tenantId:scope.tenantId, unitIds:[scope.unitId], actor:'sandbox-'+role, roles:[role], simulated:true, active:true, enabled:true })
const money = cents => new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(cents/100)
export default function DiagnosticosSandbox() {
  const [catalogState,setCatalogState]=useState(()=>initializeCatalog(scope))
  const [operationalRegistry,setOperationalRegistry]=useState(()=>initializeOperationalRegistry(scope))
  const location=useLocation()
  const navigate=useNavigate()
  const section=getDiagnosticsSection(location.pathname)
  const tab=section.id
  const setTab=id=>{setError('');navigate(diagnosticsPath(id))}
  const {catalog,mappings}=getReceptionCatalog(catalogState,context('RECEPCAO'))
  const [request, setRequest] = useState(null)
  const [archived,setArchived]=useState([])
  const [resourceId,setResourceId]=useState('')
  const [slotTime,setSlotTime]=useState('')
  const [slotDate,setSlotDate]=useState('')
  const [duration,setDuration]=useState(30)
  const [patientRegistry,setPatientRegistry]=useState(()=>initializePatientRegistry(scope))
  const [patientSelection,setPatientSelection]=useState(null)
  const patients=listPatients(patientRegistry,context('RECEPCAO'))
  const orderPanelRef=useRef(null)
  const [selectedId, setSelectedId] = useState('')
  const [drafts,setDrafts]=useState({})
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState('')
  const order = request?.items.find(i=>i.id===selectedId)
  const resources=order?resourcesForExam(order.exam,operationalRegistry):[]
  const selectedResource=resources.find(r=>r.id===resourceId)??resources[0]
  const results=drafts[request?.id]?.[selectedId]??{}
  const quote = request ? quoteRequest(request,context('FATURAMENTO')) : null
  const allRequests=request?[request,...archived]:archived
  const agendaRows=universalAgendaOverview(allRequests,context('RECEPCAO'))
  const coverageRows=coverageOverview(allRequests,context('RECEPCAO'))
  const risRows=imagingOverview(allRequests,context('RECEPCAO'))
  const summary=summarizeAttendance(allRequests)
  function registerPatient(form){
    try{setPatientRegistry(registerDemoPatient(patientRegistry,{...form,at:new Date().toISOString(),expectedRevision:patientRegistry.revision},context('RECEPCAO')));setError('');return true}
    catch(e){setError(operationalErrorMessage(e));return false}
  }
  function togglePatient(patientId,active){
    try{setPatientRegistry(setDemoPatientActive(patientRegistry,{patientId,active,confirmed:true,at:new Date().toISOString(),expectedRevision:patientRegistry.revision},context('RECEPCAO')));setError('')}
    catch(e){setError(e.message)}
  }
  function startPatientAttendance(id){setPatientSelection({id,token:crypto.randomUUID()});setTab('recepcao')}
  function start(form) {
    try {
      const r=createAttendance({...form,...scope,id:'sandbox-'+crypto.randomUUID(),at:new Date().toISOString()},context('RECEPCAO'),catalog,mappings,patientRegistry)
      if(request)setArchived(old=>[...old,request])
      setRequest(r); setSelectedId(r.items[0].id); setSlotTime('');setSlotDate('');setResourceId('');setDuration(30); setError(''); setConfirmed(false)
      setTab('atendimentos')
      return true
    } catch(e) { setError(e.message); return false }
  }
  function select(id) { setSelectedId(id); setSlotTime('');setSlotDate('');setResourceId('');setDuration(30); setConfirmed(false); setError('') }
  function openRequest(id,itemId,destination='atendimentos') {
    if(['agenda','central-cobertura'].includes(destination))requestAnimationFrame(()=>orderPanelRef.current?.scrollIntoView({behavior:'smooth',block:'start'}))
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
    const evidence=next==='scheduled'?localSlotEvidence(slotDate||request.serviceDate,slotTime,duration,selectedResource?.id)
      :next==='received'?{}
      :next==='executed'?{qualityPassed:confirmed,executionRef:'execucao-simulada'}
      :next==='reviewed'?{reviewRef:'revisao-simulada',criticalPending:!confirmed}:{}
      setRequest(advanceRequestItem(request,{itemId:order.id,next,expectedRevision:request.revision,at,evidence,results,...(next==='scheduled'?{appointmentDate:slotDate||request.serviceDate,expectedResourceRevision:operationalRegistry.revision}:{})},context(ROLES[next]),archived,operationalRegistry))
      setConfirmed(false); setError('')
    } catch(e) { setError(e.message==='COBERTURA_PENDENTE'?coverageErrorMessage(e):operationalErrorMessage(e)) }
  }
  function manageAppointment(command){
    try{setRequest(manageRequestAppointment(request,{...command,expectedResourceRevision:operationalRegistry.revision,itemId:order.id,at:new Date().toISOString(),expectedRevision:request.revision},context('RECEPCAO'),archived,operationalRegistry));setError('');return true}
    catch(e){setError(operationalErrorMessage(e));return false}
  }
  function configureOperational(command){
    try{setOperationalRegistry(updateOperationalRegistry(operationalRegistry,{...command,at:new Date().toISOString(),expectedRevision:operationalRegistry.revision},context('ADMIN_CONFIG'),allRequests));setError('');return true}
    catch(e){setError(operationalErrorMessage(e));return false}
  }
  function coverageCommand(command,role){
    try{setRequest(updateRequestCoverage(request,{...command,itemId:order.id,at:new Date().toISOString(),expectedRevision:request.revision},context(role)));setError('');return true}
    catch(e){setError(coverageErrorMessage(e));return false}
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
  const coverageBlocked=order?.status==='scheduled'&&coverageStatus(order)!=='approved'
  const docsBlocked=order?.status==='scheduled'&&order.reception?.documents==='PENDENTE'
  function confirmDocs(){try{setRequest(confirmAttendanceDocuments(request,{itemId:order.id,expectedRevision:request.revision,at:new Date().toISOString(),confirmed:true},context('RECEPCAO')));setError('')}catch(e){setError(e.message)}}
  const needsConfirm=order?.status==='drafted'
  const resultsBlocked=order?.status==='executed'&&validateResults(order.exam.template,results).length>0
  const showOrder=order&&(tab==='atendimentos'||tab==='agenda'||tab==='central-cobertura'||(section.specialty===order.exam.specialty)||(tab==='laudos'&&['executed','drafted','reviewed'].includes(order.status)))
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
    <div hidden={tab!=='recepcao'}><AttendanceForm catalog={catalog} onRegister={start} patients={patients} patientSelection={patientSelection}/></div>
    {tab==='pacientes'&&<PatientRegistry patients={patients} requests={allRequests} onRegister={registerPatient} onSetActive={togglePatient} onAttendance={startPatientAttendance}/>}
    {tab==='recursos'&&<OperationalRegistry registry={operationalRegistry} onCommand={configureOperational}/>}
    {tab==='agenda'&&<AgendaUniversal registry={operationalRegistry} resources={operationalResources(operationalRegistry)} rows={agendaRows} patients={patients} selected={order?{requestId:request.id,itemId:order.id}:null} onOpen={(id,itemId)=>openRequest(id,itemId,'agenda')}/>}
    {tab==='visao-geral'&&<DiagnosticsOverview requests={allRequests} summary={summary} onNavigate={setTab} patients={patients}/>}
    {(section.specialty||tab==='laudos')&&<DiagnosticsSector key={section.id} section={section} requests={allRequests} patients={patients} selected={order?{requestId:request.id,itemId:order.id}:null} onOpen={(id,itemId)=>openRequest(id,itemId,tab)}/>}
    {tab==='central-cobertura'&&<CoverageCenter rows={coverageRows} patients={patients} selected={order?{requestId:request.id,itemId:order.id}:null} onOpen={(id,itemId)=>openRequest(id,itemId,'central-cobertura')}/>}
    {tab==='faturamento'&&<DiagnosticsBilling requests={allRequests} context={context}/>}
    {tab==='catalogo'?<CatalogEditor state={catalogState} onChange={setCatalogState} context={context}/>:tab==='ris'?<section className={diagnosticsCardClass+' space-y-4'}><h2 className="text-xl font-semibold">Agenda e fila de exames de imagem</h2><div className="grid gap-2 sm:grid-cols-3">{[['Agendados',risRows.filter(r=>r.startsAt).length],['Worklist local',risRows.filter(r=>r.worklistReady).length],['Laudos pendentes',risRows.filter(r=>r.reportPending).length]].map(([label,count])=><div className="rounded border p-3" key={label}><p className="text-sm">{label}</p><p className="text-xl font-semibold">{count}</p></div>)}</div><p className="text-sm">Pedidos em memória nesta unidade. Lista demonstrativa, sem serviço DICOM.</p>{risRows.length===0?<p className="text-sm text-gray-600">Nenhum exame de imagem foi incluído.</p>:<ul className="divide-y">{risRows.map(r=><li className="flex flex-wrap items-center justify-between gap-2 py-3" key={r.requestId+':'+r.itemId}><div><p className="font-medium">{r.exam} · {LABELS[r.state]}</p><p className="text-sm">{r.room??'Sem reserva'} · {r.startsAt??'Sem horário'}</p><p className="text-xs text-gray-600">{r.worklistReady?'Preparado para lista local':r.reportPending?'Laudo pendente':''}</p></div><button className={buttonClass} onClick={()=>openRequest(r.requestId,r.itemId)}>Abrir exame</button></li>)}</ul>}</section>:tab==='atendimentos'?<>
    <section className={diagnosticsCardClass+' space-y-3'}>
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-lg font-semibold">Fila de atendimentos</h2><p className="text-sm text-slate-500">Registros desta sessão de teste, sem persistência.</p></div><button className={buttonClass} onClick={()=>setTab('recepcao')}>+ Novo atendimento</button></div>
      {!allRequests.length?<div className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-600">Nenhum atendimento registrado. Abra um novo atendimento para iniciar.</div>:<div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b bg-slate-50 text-xs text-slate-600"><tr>{['Atendimento / paciente','Data','Origem','Exames','Pendências','Ação'].map(c=><th key={c} className="px-3 py-3">{c}</th>)}</tr></thead><tbody>{allRequests.map(r=><tr key={r.id} className={'border-b '+(request?.id===r.id?'bg-blue-50':'')}><td className="px-3 py-3"><p className="font-medium">{patients.find(p=>p.id===r.patientRef)?.name??r.patientRef}</p><p className="text-xs text-slate-500">{r.attendance?.patientRecord??'DEMO'} · {r.id.slice(-8)}</p></td><td className="px-3 py-3">{r.serviceDate}</td><td className="px-3 py-3">{r.attendance?.origin??'—'}</td><td className="px-3 py-3 tabular-nums">{r.items.length}</td><td className="px-3 py-3 tabular-nums">{r.items.filter(i=>i.status!=='cancelled'&&i.reception?.documents==='PENDENTE').length}</td><td className="px-3 py-3"><button className="font-semibold text-blue-700 hover:underline" onClick={()=>openRequest(r.id,r.items[0].id)}>Abrir</button></td></tr>)}</tbody></table></div>}
    </section>
    {request && <section className={diagnosticsCardClass+' space-y-4'}>
      <div><h2 className="text-lg font-semibold">{patients.find(p=>p.id===request.patientRef)?.name??request.patientRef}</h2><p className="text-sm text-slate-600">Atendimento {request.id.slice(-8)} · Revisão {request.revision} · {request.attendance?.origin} · {request.attendance?.priority}</p><p className="text-sm text-slate-600">Solicitante: {DEMO_REQUESTERS.find(p=>p.id===request.requesterRef)?.name??request.requesterRef}</p></div>
      <div className="grid gap-2 md:grid-cols-3">{Object.keys(DEMO_PAYERS).map(p=><div key={p} className="rounded border p-3"><p className="text-xs text-gray-600">{p} · {quote[p].quantity} exame(s)</p><p className="text-lg font-semibold">{money(quote[p].estimatedCents)}</p></div>)}</div>
      <p className="text-sm text-gray-600">Valores fictícios da data original do pedido, excluídos os cancelados. Não constituem cobrança real.</p>
      <div className="grid gap-2 md:grid-cols-2">{request.items.map(i=><button type="button" aria-pressed={i.id===selectedId} key={i.id} className={'rounded border p-3 text-left '+(i.id===selectedId?'border-blue-500 bg-blue-50':'border-gray-200')} onClick={()=>select(i.id)}><span className="block font-medium">{i.exam.name}</span><span className="text-sm">{PAYMENT_LABELS[i.payer.type]} · {LABELS[i.status]}</span></button>)}</div>
    </section>}
    </>:null}
    {showOrder && <section ref={orderPanelRef} className={diagnosticsCardClass+' space-y-4'}>
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-semibold">{order.exam.name}</h2><p className="mt-1 text-sm text-slate-500">{patients.find(p=>p.id===request.patientRef)?.name??request.patientRef} · {request.serviceDate} · {request.id.slice(-8)}</p></div><span className="rounded bg-blue-100 px-3 py-1 text-blue-900">{LABELS[order.status]}</span></div>
      <p className="text-sm">{PAYMENT_LABELS[order.payer.type]} · {order.exam.specialty} · Modelo v{order.exam.template.version}</p>{order.reception&&order.status!=='cancelled'&&<div className="rounded-lg bg-slate-50 p-3 text-sm"><span className="font-semibold">{order.reception.coverage.label}</span> · {order.reception.coverage.reference} · {order.reception.documents==='PENDENTE'?'Documentos pendentes':'Documentos conferidos (demo)'}{order.reception.documents==='PENDENTE'&&['requested','scheduled'].includes(order.status)&&<div className="mt-2"><button type="button" className="rounded border border-blue-300 bg-white px-3 py-2 text-sm font-semibold text-blue-800" onClick={confirmDocs}>Conferir documentação fictícia</button><p className="mt-1 text-xs text-slate-500">Necessário antes da recepção/triagem. Não é autorização clínica ou financeira.</p></div>}</div>}
      <CoveragePanel key={request.id+':'+order.id+':'+request.revision} item={order} onCommand={coverageCommand}/>
      {tab==='central-cobertura'?<button type="button" className={buttonClass} onClick={()=>setTab('atendimentos')}>Abrir atendimento completo</button>:<>
      <ol className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">{Object.entries(LABELS).filter(([k])=>k!=='cancelled').map(([k,label],i)=><li className={'rounded border p-2 text-sm '+(order.status!=='cancelled'&&i<=Object.keys(NEXT).concat('reviewed').indexOf(order.status)?'border-blue-300 bg-blue-50':'border-gray-200')} key={k}>{label}</li>)}</ol>
      {order.status==='requested'&&<div className="grid gap-3 rounded-lg border border-slate-200 p-4 md:grid-cols-2">
        <label className="text-sm font-medium">Data do exame<input type="date" min="1900-01-01" max="2100-12-31" className={fieldClass+' mt-1'} value={slotDate||request.serviceDate} onChange={e=>setSlotDate(e.target.value)}/></label>
        <label className="text-sm font-medium">Recurso / equipe<select className={fieldClass+' mt-1'} value={selectedResource?.id??''} onChange={e=>setResourceId(e.target.value)}>{resources.map(r=><option value={r.id} key={r.id}>{r.name} · {r.room}</option>)}</select></label>
        <label className="text-sm font-medium">Horário local (São Paulo)<input type="time" required className={fieldClass+' mt-1'} value={slotTime} onChange={e=>setSlotTime(e.target.value)}/></label>
        <label className="text-sm font-medium">Duração demonstrativa<select className={fieldClass+' mt-1'} value={duration} onChange={e=>setDuration(Number(e.target.value))}>{[15,30,45,60,90,120,180].map(n=><option value={n} key={n}>{n} min</option>)}</select></label>
        <p className="text-xs text-slate-600 md:col-span-2">{selectedResource?.professional??'Sem recurso disponível'} · Se a data do exame diferir do pedido, confira novamente os documentos. A estimativa original é preservada; capacidade e duração são demonstrativas.</p>
      </div>}
      {order.status!=='cancelled'&&<AppointmentManagement key={request.id+':'+order.id+':'+request.revision} item={order} registry={operationalRegistry} onManage={manageAppointment}/>}
      {(docsBlocked||coverageBlocked)&&<p className="rounded bg-amber-50 p-3 text-sm text-amber-900">Conclua a documentação e a cobertura administrativa demonstrativa antes da coleta, preparo ou triagem.</p>}
      {isImage&&!docsBlocked&&!coverageBlocked&&!['requested','cancelled'].includes(order.status)&&<ImagingPanel key={request.id+order.id} item={order} requestId={request.id} onAction={imageAction}/>}
      {isSample&&!docsBlocked&&!coverageBlocked&&!['requested','cancelled'].includes(order.status)&&<LaboratoryPanel key={request.id+order.id} item={order} onAction={labAction} qualityReady={!isPathology||histologyReady}/>}
      {isPathology&&['received','executed','drafted','reviewed'].includes(order.status)&&<PathologyPanel key={request.id+'path'+order.id} item={order} onAction={pathologyAction}/>}
      {isProcedure&&['received','executed','drafted','reviewed'].includes(order.status)&&<ProcedurePanel key={request.id+order.id} item={order} requestId={request.id} onAction={procedureAction}/>}
      {order.status==='executed' && <div className="space-y-3"><h3 className="font-semibold">Formulário dinâmico demonstrativo</h3><ResultFields fields={order.exam.template.fields} values={results} onChange={fieldValue}/><p className="text-sm">{validateResults(order.exam.template,results).length} campo(s) pendente(s) ou inválido(s)</p></div>}
      {['drafted','reviewed'].includes(order.status)&&<div className="rounded-xl border border-slate-200 bg-slate-50 p-4"><h3 className="mb-3 font-semibold">Resultado registrado · somente leitura · não clínico</h3><ResultFields fields={order.exam.template.fields} values={order.results??{}} prefix="review-" readOnly/></div>}
      {needsConfirm && <label className="flex items-center gap-2"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>{order.status==='received'?'Controle simulado aprovado':'Revisão simulada sem pendência crítica'}</label>}
      {NEXT[order.status] ? <button className={buttonClass} onClick={advance} disabled={Boolean((order.status==='requested'&&(!slotTime||!selectedResource))||docsBlocked||coverageBlocked||labBlocked||imageBlocked||procedureBlocked||pathologyBlocked||resultsBlocked||(needsConfirm&&!confirmed))}>Avançar para {LABELS[NEXT[order.status]]} · {ROLES[NEXT[order.status]]}</button> : <p className="rounded bg-amber-50 p-3 font-medium text-amber-900">{order.status==='cancelled'?'Exame cancelado. Não é possível avançar o fluxo ou faturar este item.':'Fim da simulação. Assinatura, liberação clínica, faturamento real e transmissão bloqueados.'}</p>}
      <h3 className="font-semibold">Rastreabilidade</h3><ul className="space-y-1 text-sm">{order.events.map((e,i)=><li className="border-b py-2" key={i}>{e.action==='reschedule'?'Remarcação':e.action==='cancel'?'Cancelamento':LABELS[e.from]+' → '+LABELS[e.to]} · {e.actor} · {e.at}{e.action&&<p className="text-xs text-slate-500">{APPOINTMENT_REASONS[e.evidence.reason]}{e.evidence.previous?' · Reserva anterior: '+e.evidence.previous.startsAt+' / '+e.evidence.previous.room:''}{e.action==='reschedule'?' · Nova reserva: '+e.evidence.startsAt+' / '+e.evidence.room:''}</p>}</li>)}</ul>
      </>}
    </section>}
  </DiagnosticsPage></DiagnosticosLayout>
}
