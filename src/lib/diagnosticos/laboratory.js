// Synthetic laboratory workflow. No clinical acceptance criteria, equipment or real specimen data.
const fail = code => { throw new Error(code) }
const text = v => typeof v === 'string' && v.trim().length > 0 && v.length <= 160
const last = item => item.lab?.specimens?.at(-1)
const clone = structuredClone
export const LAB_ACTIONS = Object.freeze(['collect','dispatch','receive_sample','accept_sample','reject_sample','assign_bench','record_quality'])
export function currentSpecimen(item) { return last(item) ? clone(last(item)) : null }
export function sampleLabel(item) {
  const specimen=last(item)
  if (!specimen) return null
  // Text preview only; no actual barcode symbology, identifiers or label printing integration.
  return { accession:specimen.id, exam:item.exam.name, material:specimen.material,
    container:specimen.container, attempt:specimen.attempt, simulated:true }
}
export function applyLabAction(item,requestId,{action,actor,at,evidence={}}) {
  if (item?.simulated!==true||item.exam.workflow!=='sample'||!text(actor)||!text(requestId)||!text(at)||!Number.isFinite(Date.parse(at))) fail('FLUXO_LAB_INVALIDO')
  if (!LAB_ACTIONS.includes(action)) fail('ACAO_LAB_INVALIDA')
  const lab=clone(item.lab??{specimens:[],events:[]})
  const previousTime=Math.max(Date.parse(item.events.at(-1)?.at??at),Date.parse(lab.events.at(-1)?.at??at))
  if(Date.parse(at)<previousTime) fail('EVENTO_LAB_FORA_DE_ORDEM')
  let sample=lab.specimens.at(-1)
  const note=()=>{if(!text(evidence.reason))fail('MOTIVO_OBRIGATORIO');return evidence.reason.trim()}
  const match=()=>{if(!sample||evidence.sampleId!==sample.id)fail('AMOSTRA_DIVERGENTE')}
  let detail={}
  if(action==='collect') {
    if(item.status!=='scheduled'||(sample&&sample.state!=='rejected'))fail('COLETA_BLOQUEADA')
    if(!text(evidence.material)||!text(evidence.container)||evidence.identityConfirmed!==true)fail('IDENTIFICACAO_COLETA_PENDENTE')
    const attempt=lab.specimens.length+1
    sample={id:'DEMO:'+encodeURIComponent(requestId)+':'+encodeURIComponent(item.id)+':'+attempt,attempt,material:evidence.material.trim(),container:evidence.container.trim(),state:'collected',bench:null,quality:[]}
    lab.specimens.push(sample)
    detail={ material:sample.material,container:sample.container,identityConfirmed:true }
  } else {
    match()
    if(action==='dispatch') {
      if(item.status!=='scheduled'||sample.state!=='collected'||!text(evidence.transportRef))fail('TRANSPORTE_BLOQUEADO')
      sample.state='in_transit'; detail={transportRef:evidence.transportRef.trim()}
    } else if(action==='receive_sample') {
      if(item.status!=='scheduled'||sample.state!=='in_transit'||evidence.identityConfirmed!==true)fail('RECEBIMENTO_AMOSTRA_BLOQUEADO')
      sample.state='received'; detail={identityConfirmed:true}
    } else if(action==='accept_sample'||action==='reject_sample') {
      if(item.status!=='scheduled'||sample.state!=='received')fail('TRIAGEM_BLOQUEADA')
      if(action==='accept_sample') {if(evidence.integrityConfirmed!==true)fail('INTEGRIDADE_PENDENTE');sample.state='accepted';detail={integrityConfirmed:true}}
      else {detail={reason:note()};sample.state='rejected';sample.rejectionReason=detail.reason}
    } else if(action==='assign_bench') {
      if(item.status!=='received'||sample.state!=='accepted'||sample.bench||!text(evidence.benchRef))fail('BANCADA_BLOQUEADA')
      sample.bench={ref:evidence.benchRef.trim(),actor,at};detail={benchRef:sample.bench.ref}
    } else if(action==='record_quality') {
      if(item.status!=='received'||sample.state!=='accepted'||!sample.bench||!text(evidence.controlRef)||typeof evidence.passed!=='boolean')fail('CONTROLE_QUALIDADE_INVALIDO')
      if(sample.bench.actor===actor)fail('QUALIDADE_EXIGE_OUTRO_ATOR')
      if(sample.quality.some(q=>q.controlRef===evidence.controlRef.trim()))fail('CONTROLE_DUPLICADO')
      const previous=sample.quality.at(-1)
      if(previous?.passed===true)fail('CONTROLE_JA_APROVADO')
      if(evidence.passed===false)detail={reason:note()}
      if(previous?.passed===false&&evidence.passed===true){if(!text(evidence.correctiveRef))fail('ACAO_CORRETIVA_OBRIGATORIA');detail.correctiveRef=evidence.correctiveRef.trim()}
      detail={...detail,controlRef:evidence.controlRef.trim(),passed:evidence.passed}
      sample.quality.push({...detail,actor,at})
    }
  }
  lab.events.push({action,sampleId:sample.id,actor,at,detail})
  return {...item,lab}
}
// Derive the old domain evidence from recorded specimen workflow, not from a UI checkbox.
export function laboratoryEvidence(item,next,at,evidence={}) {
  if(item.exam.workflow!=='sample')return evidence
  const sample=last(item), latestLab=item.lab?.events?.at(-1)
  if(latestLab&&Date.parse(at)<Date.parse(latestLab.at))fail('EVENTO_LAB_FORA_DE_ORDEM')
  if(next==='received') {
    if(sample?.state!=='accepted')fail('AMOSTRA_NAO_ACEITA')
    return {sampleId:sample.id,accepted:true}
  }
  if(next==='executed') {
    const quality=sample?.quality?.at(-1)
    if(sample?.state!=='accepted'||!sample.bench||quality?.passed!==true||!text(evidence.executionRef))fail('QUALIDADE_PENDENTE')
    return {sampleId:sample.id,benchRef:sample.bench.ref,controlRef:quality.controlRef,qualityPassed:true,executionRef:evidence.executionRef.trim()}
  }
  return evidence
}
