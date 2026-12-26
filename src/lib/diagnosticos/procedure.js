// Generic non-image/non-specimen technical workflow in the synthetic workspace.
// No actual device acquisition, medical protocol, procedure safety assessment or clinical release.
const fail=code=>{throw new Error(code)}
const kinds=Object.freeze({CARDIOLOGIA:'Traçado/registro cardíaco fictício',METODOS_GRAFICOS:'Registro gráfico fictício',ENDOSCOPIA:'Registro endoscópico fictício',ESPECIALIZADOS:'Registro técnico fictício'})
export function procedureFixture(requestId,item){
  if(item?.simulated!==true||item.exam.workflow!=='procedure')fail('FLUXO_PROCEDIMENTO_INVALIDO')
  return {ref:'DEMO-PROC:'+encodeURIComponent(requestId)+':'+encodeURIComponent(item.id),kind:kinds[item.exam.specialty]??'Registro técnico fictício',simulated:true}
}
export function applyProcedureAction(item,requestId,{action,actor,at,evidence={}}){
  if(item?.simulated!==true||item.exam.workflow!=='procedure'||item.status!=='received')fail('PROCEDIMENTO_BLOQUEADO')
  const state=structuredClone(item.procedure??{capture:null,checks:[],events:[]})
  const fixture=procedureFixture(requestId,item)
  if(Date.parse(at)<Math.max(Date.parse(item.events.at(-1)?.at??at),Date.parse(state.events.at(-1)?.at??at)))fail('EVENTO_PROCEDIMENTO_FORA_DE_ORDEM')
  let detail
  if(action==='capture_procedure'){
    if(state.capture||evidence.ref!==fixture.ref||evidence.identityConfirmed!==true||evidence.recordComplete!==true)fail('CAPTURA_PROCEDIMENTO_INVALIDA')
    detail=fixture
    state.capture={...fixture,actor,at}
  }else if(action==='check_procedure'){
    if(!state.capture||evidence.ref!==fixture.ref||typeof evidence.passed!=='boolean'||state.checks.at(-1)?.passed===true)fail('CONTROLE_PROCEDIMENTO_INVALIDO')
    if(state.capture.actor===actor)fail('CONTROLE_EXIGE_OUTRO_ATOR')
    if(state.checks.at(-1)?.passed===false&&evidence.passed&&evidence.corrected!==true)fail('ACAO_CORRETIVA_OBRIGATORIA')
    detail={ref:fixture.ref,passed:evidence.passed,sequence:state.checks.length+1,...(evidence.passed&&state.checks.at(-1)?.passed===false?{corrected:true}:{})}
    state.checks.push({...detail,actor,at})
  }else fail('ACAO_PROCEDIMENTO_INVALIDA')
  state.events.push({action,actor,at,detail})
  return {...item,procedure:state}
}
export function procedureEvidence(item,next,at,evidence){
  if(item.exam.workflow!=='procedure'||next!=='executed')return evidence
  const state=item.procedure
  if(!state?.capture||state.checks.at(-1)?.passed!==true)fail('QUALIDADE_PROCEDIMENTO_PENDENTE')
  if(Date.parse(at)<Date.parse(state.events.at(-1).at))fail('EVENTO_PROCEDIMENTO_FORA_DE_ORDEM')
  return {executionRef:state.capture.ref,qualityPassed:true,checkSequence:state.checks.at(-1).sequence,simulated:true}
}
