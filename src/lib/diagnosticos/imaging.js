import { activeAppointment } from './appointment.js'
import { verifyManifest } from './pacs.js'
// RIS simulation only. No DICOM dataset, UID creation, medical safety assessment or network traffic.
const fail=code=>{throw new Error(code)}
const text=v=>typeof v==='string'&&v.trim().length>0&&v.length<=160
export const DEMO_IMAGING_RESOURCES=Object.freeze([
  Object.freeze({id:'demo-xr',room:'Sala RX demo',modality:'RX',name:'Radiografia demo'}),
  Object.freeze({id:'demo-ct',room:'Sala TC demo',modality:'CT',name:'Tomografia demo'}),
  Object.freeze({id:'demo-mr',room:'Sala RM demo',modality:'MR',name:'Ressonância demo'}),
  Object.freeze({id:'demo-us',room:'Sala US demo',modality:'US',name:'Ultrassonografia demo'}),
  Object.freeze({id:'demo-mg',room:'Sala MG demo',modality:'MG',name:'Mamografia demo'}),
  Object.freeze({id:'demo-dx',room:'Sala DX demo',modality:'DX',name:'Densitometria / outro demo'}),
])
const scheduled=activeAppointment
const accession=(requestId,itemId)=>'DEMO-IMG:'+encodeURIComponent(requestId)+':'+encodeURIComponent(itemId)
export function imagingSchedule(item,evidence) {
  if(item.exam.workflow!=='study')return evidence
  const resource=DEMO_IMAGING_RESOURCES.find(r=>r.id===evidence?.resource)
  if(!resource)fail('EQUIPAMENTO_IMAGEM_INVALIDO')
  // Room and modality are derived from registry, not user-provided claims.
  return {startsAt:evidence.startsAt,endsAt:evidence.endsAt,resource:resource.id,room:resource.room,modality:resource.modality}
}
export function validateScopedRequests(request,others) {
  if(!Array.isArray(others))fail('AGENDA_INVALIDA')
  const ids=new Set([request.id])
  for(const other of others) {
    if(other?.simulated!==true||other.tenantId!==request.tenantId||other.unitId!==request.unitId||!text(other.id)||ids.has(other.id))fail('ESCOPO_AGENDA_INVALIDO')
    ids.add(other.id)
  }
}
export function imagingConflict(request,item,evidence,others) {
  validateScopedRequests(request,others)
  const start=Date.parse(evidence.startsAt), end=Date.parse(evidence.endsAt)
  return others.some(other=>{
    return other.items.some(row=>{
      const slot=scheduled(row)
      if(!slot||!(start<Date.parse(slot.endsAt)&&Date.parse(slot.startsAt)<end))return false
      // For all modalities check patient; resource/room are specific to image appointments.
      return other.patientRef===request.patientRef||(item.exam.workflow==='study'&&row.exam.workflow==='study'&&(evidence.resource===slot.resource||evidence.room===slot.room))
    })
  })
}
export function imagingOverview(requests,context) {
  if(!Array.isArray(requests)|| context?.simulated!==true||!text(context.actor)||context.active!==true||context.enabled!==true||!Array.isArray(context.unitIds)||!Array.isArray(context.roles)||!context.roles.some(r=>['RECEPCAO','TRIAGEM','TECNICO','QUALIDADE','REVISOR'].includes(r)))fail('ACESSO_RIS_NEGADO')
  const ids=new Set()
  const rows=[]
  for(const request of requests) {
    if(request?.simulated!==true||request.tenantId!==context.tenantId||!context.unitIds.includes(request.unitId)||ids.has(request.id))fail('ESCOPO_AGENDA_INVALIDO')
    ids.add(request.id)
    for(const item of request.items) {
      if(item.exam.workflow!=='study')continue
      const slot=scheduled(item)
      rows.push({requestId:request.id,itemId:item.id,exam:item.exam.name,accession:accession(request.id,item.id),state:item.status,
        modality:slot?.modality??null,room:slot?.room??null,resource:slot?.resource??null,startsAt:slot?.startsAt??null,endsAt:slot?.endsAt??null,
        prepared:item.imaging?.preparation?.ready===true,studyRef:item.imaging?.study?.ref??null,technicalPassed:item.imaging?.checks?.at(-1)?.passed===true,
        worklistReady:Boolean(slot&&item.imaging?.preparation?.ready===true&&['scheduled','received'].includes(item.status)&&!item.imaging?.study),
        reportPending:['executed','drafted'].includes(item.status),simulated:true})
    }
  }
  return rows.sort((a,b)=>(a.startsAt??'z').localeCompare(b.startsAt??'z'))
}
export function applyImagingAction(item,requestId,{action,actor,at,evidence={}}) {
  if(item?.simulated!==true||item.exam.workflow!=='study'||!text(actor)||!text(requestId)||!Number.isFinite(Date.parse(at)))fail('FLUXO_IMAGEM_INVALIDO')
  const slot=scheduled(item)
  if(!slot?.modality)fail('AGENDA_IMAGEM_OBRIGATORIA')
  const state=structuredClone(item.imaging??{accession:accession(requestId,item.id),preparation:null,study:null,checks:[],events:[]})
  const expected=state.accession
  if(evidence.accession!==expected)fail('ACCESSION_DIVERGENTE')
  if(Date.parse(at)<Math.max(Date.parse(item.events.at(-1)?.at??at),Date.parse(state.events.at(-1)?.at??at)))fail('EVENTO_IMAGEM_FORA_DE_ORDEM')
  let detail={}
  if(action==='prepare_study') {
    if(item.status!=='scheduled'||state.study)fail('PREPARO_BLOQUEADO')
    const {identityConfirmed,preparationReviewed,safetyReviewed,pending}=evidence
    if(![identityConfirmed,preparationReviewed,safetyReviewed,pending].every(v=>typeof v==='boolean'))fail('CHECKLIST_IMAGEM_INVALIDO')
    const ready=identityConfirmed&&preparationReviewed&&safetyReviewed&&!pending
    if(!ready&&!text(evidence.reason))fail('PENDENCIA_IMAGEM_EXIGE_MOTIVO')
    detail={identityConfirmed,preparationReviewed,safetyReviewed,pending,ready,...(!ready?{reason:evidence.reason.trim()}:{})}
    state.preparation={...detail,actor,at}
  } else if(action==='acquire_study') {
    if(item.status!=='received'||state.preparation?.ready!==true||state.study||evidence.resource!==slot.resource||evidence.identityConfirmed!==true||!text(evidence.studyRef)||!evidence.studyRef.startsWith('DEMO-'))fail('AQUISICAO_IMAGEM_BLOQUEADA')
    detail={ref:evidence.studyRef.trim(),resource:slot.resource,modality:slot.modality,identityConfirmed:true}
    state.study={...detail,actor,at}
  } else if(action==='attach_manifest') {
    if(item.status!=='received'||!state.study||state.manifest||state.checks.length)fail('PACS_VINCULO_BLOQUEADO')
    detail=verifyManifest(state.study,expected,evidence.manifest)
    state.manifest={...detail,actor,at}
  } else if(action==='check_study') {
    if(item.status!=='received'||!state.study||evidence.studyRef!==state.study.ref||typeof evidence.passed!=='boolean'||!text(evidence.checkRef))fail('VERIFICACAO_IMAGEM_INVALIDA')
    if(!state.manifest)fail('PACS_MANIFESTO_OBRIGATORIO')
    if(state.study.actor===actor)fail('VERIFICACAO_EXIGE_OUTRO_ATOR')
    if(state.checks.some(c=>c.checkRef===evidence.checkRef.trim()))fail('VERIFICACAO_DUPLICADA')
    const previous=state.checks.at(-1)
    if(previous?.passed===true)fail('VERIFICACAO_JA_APROVADA')
    if(!evidence.passed&&!text(evidence.reason))fail('MOTIVO_OBRIGATORIO')
    if(previous?.passed===false&&evidence.passed&&!text(evidence.correctiveRef))fail('ACAO_CORRETIVA_OBRIGATORIA')
    detail={passed:evidence.passed,checkRef:evidence.checkRef.trim(),...(!evidence.passed?{reason:evidence.reason.trim()}:previous?.passed===false?{correctiveRef:evidence.correctiveRef.trim()}:{})}
    state.checks.push({...detail,actor,at})
  } else fail('ACAO_IMAGEM_INVALIDA')
  state.events.push({action,actor,at,detail})
  return {...item,imaging:state}
}
export function imagingEvidence(item,next,at,evidence) {
  if(item.exam.workflow!=='study')return evidence
  if(next==='scheduled')return imagingSchedule(item,evidence)
  const state=item.imaging
  if(state?.events?.length&&Date.parse(at)<Date.parse(state.events.at(-1).at))fail('EVENTO_IMAGEM_FORA_DE_ORDEM')
  if(next==='received') {
    if(state?.preparation?.ready!==true)fail('PREPARO_IMAGEM_PENDENTE')
    return {accession:state.accession,prepared:true}
  }
  if(next==='executed') {
    if(!state?.study||!state.manifest||state.checks?.at(-1)?.passed!==true)fail('QUALIDADE_IMAGEM_PENDENTE')
    return {accession:state.accession,studyRef:state.study.ref,executionRef:state.study.ref,qualityPassed:true,checkRef:state.checks.at(-1).checkRef}
  }
  return evidence
}
