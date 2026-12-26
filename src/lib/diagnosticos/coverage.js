// Demonstration-only administrative coverage. Never sends requests or emits official guides.
import { latestAppointment, appointmentActionsAvailable } from './appointment.js'
const fail=code=>{throw new Error(code)}
const text=v=>typeof v==='string'&&v.trim().length>0
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v
const iso=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().replace('.000Z','Z')===v.replace('.000Z','Z')
const localDate=v=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(v))
const ROLES=Object.freeze({PARTICULAR:'FATURAMENTO',CONVENIO:'AUTORIZACAO',SUS:'REGULACAO'})
export const COVERAGE_LABELS=Object.freeze({pending:'Pendente',eligible:'Elegível (demo)',quoted:'Orçamento emitido (demo)',submitted:'Em análise (demo)',approved:'Liberado administrativamente (demo)',denied:'Negado / não aceito (demo)',revoked:'Reaberto / revogado',out_of_validity:'Fora da validade',cancelled:'Exame cancelado',unmanaged:'Sem cobertura (fixture)'})
export const COVERAGE_REASONS=Object.freeze({DOCUMENTS:'Documentos pendentes (demo)',NOT_COVERED:'Cobertura não confirmada (demo)',PATIENT_DECLINED:'Paciente não aceitou (demo)',CORRECTION:'Correção administrativa (demo)',OTHER_DEMO:'Outro motivo demonstrativo'})
export const DISCOUNT_OPTIONS=Object.freeze([0,5,10,15,20])
export function initializeCoverage(item){
  const payer=item.payer.type
  if(!Object.hasOwn(ROLES,payer)||!Number.isSafeInteger(item.billing.priceCents)||item.billing.priceCents<0)fail('COBERTURA_INVALIDA')
  if(payer==='SUS'&&!['BPA-I','BPA-C','APAC'].includes(item.billing.instrument))fail('INSTRUMENTO_DEMO_INVALIDO')
  return {payer,stage:'pending',instrument:payer==='SUS'?item.billing.instrument:null,mode:null,quote:null,eligibility:null,protocol:null,decision:null,events:[],simulated:true}
}
export function targetCoverageDate(item){
  const slot=latestAppointment(item)
  return slot?localDate(slot.startsAt):item.serviceDate
}
export function coverageStatus(item){
  if(item.status==='cancelled')return 'cancelled'
  const state=item.funding
  if(!state)return item.reception?'pending':'unmanaged'
  if(state.stage==='approved'){
    const target=targetCoverageDate(item),validity=state.decision
    if(!validity||!date(validity.validFrom)||!date(validity.validUntil)||target<validity.validFrom||target>validity.validUntil)return 'out_of_validity'
  }
  return state.stage
}
export function assertCoverageReady(item,at){
  // Pure lower-level fixtures without reception are not patient attendances.
  if(!item.reception&&!item.funding)return
  if(item.reception?.documents!=='CONFERIDO_DEMO')fail('DOCUMENTOS_PENDENTES')
  if(at&&[item.reception?.documentCheck,...(item.funding?.events??[])].filter(Boolean).some(e=>Date.parse(e.at)>Date.parse(at)))fail('EVENTO_FORA_DE_ORDEM')
  if(item.funding?.simulated!==true||item.funding.payer!==item.payer.type||coverageStatus(item)!=='approved')fail('COBERTURA_PENDENTE')
}
export function coverageActions(item){
  if(!item.funding||!appointmentActionsAvailable(item).cancel)return []
  const {payer,stage,instrument,mode}=item.funding
  const main=ROLES[payer],reopen={id:'reopen',label:'Reabrir análise',role:main}
  if(['denied','approved'].includes(stage))return [reopen]
  if(payer==='PARTICULAR'){
    if(['pending','revoked'].includes(stage))return [{id:'issue_quote',label:'Emitir orçamento',role:main}]
    if(stage==='quoted')return [{id:'decide_quote',label:'Registrar aceite / recusa',role:'RECEPCAO'},reopen]
  }
  if(payer==='CONVENIO'){
    if(['pending','revoked'].includes(stage))return [{id:'eligibility',label:'Conferir elegibilidade fictícia',role:main}]
    if(stage==='eligible')return [{id:'submit',label:'Registrar solicitação SP/SADT fictícia',role:main},reopen]
    if(stage==='submitted')return [{id:'decide',label:'Registrar retorno fictício',role:main},reopen]
  }
  if(payer==='SUS'){
    if(['pending','revoked'].includes(stage))return [{id:'assess_sus',label:'Definir fluxo SUS demonstrativo',role:main}]
    if(stage==='eligible')return mode==='record_only'?[{id:'confirm_record',label:'Conferir registro de produção (demo)',role:main},reopen]:[{id:'submit',label:instrument==='APAC'?'Registrar solicitação APAC fictícia':'Registrar solicitação de regulação fictícia',role:main},reopen]
    if(stage==='submitted')return [{id:'decide',label:'Registrar retorno de regulação (demo)',role:main},reopen]
  }
  return []
}
function validity(command,item){
  const {validFrom,validUntil}=command,target=targetCoverageDate(item)
  if(!date(validFrom)||!date(validUntil)||validFrom>validUntil||validFrom>target||validUntil<target||(Date.parse(validUntil)-Date.parse(validFrom))/86400000>90)fail('VALIDADE_COBERTURA_INVALIDA')
  return {validFrom,validUntil}
}
const decisionValue=command=>{
  if(!['approved','denied'].includes(command.outcome))fail('DECISAO_COBERTURA_INVALIDA')
  if(command.outcome==='denied'&&!Object.hasOwn(COVERAGE_REASONS,command.reason))fail('MOTIVO_COBERTURA_OBRIGATORIO')
  return command.outcome
}
const requireAccess=(ctx,req,role)=>{
  if(ctx?.simulated!==true||ctx.active!==true||ctx.enabled!==true||!text(ctx.actor)||!Array.isArray(ctx.roles)||!ctx.roles.includes(role)||!Array.isArray(ctx.unitIds)||!ctx.unitIds.includes(req.unitId)||ctx.tenantId!==req.tenantId)fail('ACESSO_COBERTURA_NEGADO')
}
const ref=(request,item,kind)=>'DEMO-'+kind+'-'+encodeURIComponent(request.id)+'-'+encodeURIComponent(item.id)+'-'+(item.funding.events.length+1)
export function updateRequestCoverage(request,command,context){
  if(request?.simulated!==true||!Number.isSafeInteger(request.revision)||request.revision!==command?.expectedRevision)fail('REVISAO_CONCORRENTE')
  const item=request.items.find(i=>i.id===command.itemId)
  if(!item||item.simulated!==true||item.tenantId!==request.tenantId||item.unitId!==request.unitId||item.funding?.simulated!==true||item.funding.payer!==item.payer.type)fail('COBERTURA_INVALIDA')
  const action=coverageActions(item).find(a=>a.id===command.action)
  if(!action)fail('TRANSICAO_COBERTURA_BLOQUEADA')
  requireAccess(context,request,action.role)
  if(command.confirmed!==true||!iso(command.at)||Date.parse(command.at)<Date.parse(request.createdAt)||[...item.events,...item.funding.events,item.reception?.documentCheck].filter(Boolean).some(e=>Date.parse(e.at)>Date.parse(command.at)))fail('ALTERACAO_COBERTURA_INVALIDA')
  const previous=structuredClone(item.funding),state=structuredClone(item.funding)
  if(command.action==='reopen'){
    if(!Object.hasOwn(COVERAGE_REASONS,command.reason))fail('MOTIVO_COBERTURA_OBRIGATORIO')
    Object.assign(state,{stage:'revoked',quote:null,eligibility:null,protocol:null,decision:null,mode:null})
  }else if(command.action==='issue_quote'){
    if(!DISCOUNT_OPTIONS.includes(command.discountPercent))fail('DESCONTO_DEMO_INVALIDO')
    const grossCents=item.billing.priceCents
    if(!Number.isSafeInteger(grossCents)||grossCents<0||grossCents>Number.MAX_SAFE_INTEGER/100)fail('VALOR_COBERTURA_INVALIDO')
    const discountCents=Math.round(grossCents*command.discountPercent/100)
    state.quote={reference:ref(request,item,'ORC'),grossCents,discountPercent:command.discountPercent,discountCents,netCents:grossCents-discountCents,...validity(command,item)}
    state.stage='quoted'
  }else if(command.action==='decide_quote'){
    const outcome=decisionValue(command)
    if(outcome==='approved'){
      const target=targetCoverageDate(item)
      if(target<state.quote.validFrom||target>state.quote.validUntil)fail('VALIDADE_COBERTURA_INVALIDA')
      state.decision={reference:state.quote.reference,validFrom:state.quote.validFrom,validUntil:state.quote.validUntil}
    }
    state.stage=outcome
  }else if(command.action==='eligibility'){
    const outcome=decisionValue(command)
    state.eligibility={reference:ref(request,item,'ELIG'),outcome}
    state.stage=outcome==='approved'?'eligible':'denied'
  }else if(command.action==='assess_sus'){
    const mode=state.instrument==='BPA-C'?'record_only':state.instrument==='APAC'?'regulation':command.mode
    if(!['record_only','regulation'].includes(mode))fail('FLUXO_SUS_INVALIDO')
    state.mode=mode;state.stage='eligible'
  }else if(command.action==='submit'){
    state.protocol={reference:ref(request,item,state.payer==='CONVENIO'?'SP-SADT':state.instrument==='APAC'?'APAC':'REG'),instrument:state.instrument}
    state.stage='submitted'
  }else if(command.action==='decide'||command.action==='confirm_record'){
    const outcome=decisionValue(command)
    if(outcome==='approved')state.decision={reference:ref(request,item,state.payer==='CONVENIO'?'AUT':command.action==='confirm_record'?'REGISTRO':'REGULACAO'),...validity(command,item)}
    state.stage=outcome
  }
  const snapshot=s=>({stage:s.stage,mode:s.mode,quote:s.quote,eligibility:s.eligibility,protocol:s.protocol,decision:s.decision})
  state.events.push({action:command.action,actor:context.actor,role:action.role,at:command.at,reason:Object.hasOwn(COVERAGE_REASONS,command.reason)?command.reason:null,before:snapshot(previous),after:structuredClone(snapshot(state)),simulated:true})
  return {...request,revision:request.revision+1,items:request.items.map(i=>i.id===item.id?{...item,funding:state}:i)}
}
export function coverageOverview(requests,context){
  if(!Array.isArray(requests)||context?.simulated!==true||context.active!==true||context.enabled!==true||!text(context.actor)||!Array.isArray(context.roles)||!context.roles.some(r=>['RECEPCAO','FATURAMENTO','AUTORIZACAO','REGULACAO'].includes(r))||!Array.isArray(context.unitIds))fail('ACESSO_COBERTURA_NEGADO')
  const ids=new Set(),rows=[]
  for(const r of requests){
    if(r?.simulated!==true||r.tenantId!==context.tenantId||!context.unitIds.includes(r.unitId)||ids.has(r.id))fail('ESCOPO_COBERTURA_INVALIDO')
    ids.add(r.id)
    for(const i of r.items){
      if(i.simulated!==true||i.tenantId!==r.tenantId||i.unitId!==r.unitId)fail('ESCOPO_COBERTURA_INVALIDO')
      rows.push({requestId:r.id,itemId:i.id,patientRef:r.patientRef,exam:i.exam.name,payer:i.payer.type,serviceDate:targetCoverageDate(i),status:coverageStatus(i),documents:i.reception?.documents??null,instrument:i.funding?.instrument??null,code:i.billing.code,priceCents:i.billing.priceCents,quote:i.funding?.quote??null})
    }
  }
  return rows
}
export function coverageTotals(rows){
  const result={pending:0,approved:0,denied:0,cancelled:0,quotedGrossCents:0,acceptedNetCents:0,acceptedDiscountCents:0}
  for(const row of rows){
    if(row.status==='cancelled'){result.cancelled++;continue}
    if(row.status==='approved')result.approved++
    else if(row.status==='denied')result.denied++
    else result.pending++
    if(row.payer==='PARTICULAR'&&row.quote){
      if(['quoted','approved','out_of_validity'].includes(row.status))result.quotedGrossCents+=row.quote.grossCents
      if(row.status==='approved'){result.acceptedNetCents+=row.quote.netCents;result.acceptedDiscountCents+=row.quote.discountCents}
    }
  }
  return result
}
export function coverageErrorMessage(error){
  const messages={COBERTURA_PENDENTE:'Conclua a cobertura administrativa demonstrativa antes do preparo, coleta ou triagem.',VALIDADE_COBERTURA_INVALIDA:'A vigência deve abranger a data do exame e ter no máximo 90 dias de intervalo.',TRANSICAO_COBERTURA_BLOQUEADA:'Esta ação não está disponível nesta etapa, ou o fluxo técnico já começou.',MOTIVO_COBERTURA_OBRIGATORIO:'Selecione um motivo demonstrativo.',REVISAO_CONCORRENTE:'O atendimento foi alterado; revise os dados antes de confirmar.'}
  return Object.hasOwn(messages,error?.message)?messages[error.message]:error?.message??String(error)
}
