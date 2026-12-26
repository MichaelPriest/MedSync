import { applyPathologyAction, pathologyQualityGuard, pathologyEvidence } from './pathology.js'
import { applyProcedureAction, procedureEvidence } from './procedure.js'
// Pure experimental reception/RBAC. Never use client-supplied grants for server authorization.
import { newOrder, advanceOrder, PAYERS } from './domain.js'
import { applyLabAction, laboratoryEvidence } from './laboratory.js'
import { applyImagingAction, imagingEvidence, validateScopedRequests } from './imaging.js'
import { activeAppointment, appointmentActionsAvailable, APPOINTMENT_REASONS } from './appointment.js'
import { assertCoverageReady } from './coverage.js'
import { assertRegistryScope } from './resources.js'
import { resolveUniversalSlot, hasUniversalConflict } from './scheduling.js'

const ROLE_ACTIONS = Object.freeze({
  RECEPCAO: Object.freeze(['create', 'scheduled','confirm_documents','reschedule','cancel']),
  COLETA: Object.freeze(['collect','dispatch']),
  TRIAGEM: Object.freeze(['received','receive_sample','accept_sample','reject_sample','prepare_study']),
  QUALIDADE: Object.freeze(['record_quality','check_study','check_procedure','check_path_slide']),
  TECNICO: Object.freeze(['executed', 'drafted','assign_bench','acquire_study','attach_manifest','capture_procedure','record_path_macro','create_path_block','process_path_block','create_path_slide','record_path_microscopy']),
  REVISOR: Object.freeze(['reviewed']),
  ADMIN_CONFIG: Object.freeze(['configure']),
  FATURAMENTO: Object.freeze(['quote']),
  AUTORIZACAO: Object.freeze([]),
  REGULACAO: Object.freeze([]),
})
export const DIAG_ROLES = Object.freeze(Object.keys(ROLE_ACTIONS))
const text = v => typeof v === 'string' && v.trim().length > 0
const fail = code => { throw new Error(code) }
function requireAccess(context, scope, action) {
  if (!context || context.simulated !== true || context.enabled !== true || context.active !== true ||
      !text(context.actor) || !text(scope?.tenantId) || !text(scope?.unitId) ||
      context.tenantId !== scope.tenantId || !Array.isArray(context.unitIds) ||
      !context.unitIds.includes(scope.unitId) || !Array.isArray(context.roles) ||
      !context.roles.some(role => Object.hasOwn(ROLE_ACTIONS, role) && ROLE_ACTIONS[role].includes(action))) {
    fail('ACESSO_DIAGNOSTICOS_NEGADO')
  }
}
const iso = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().replace('.000Z','Z') === v.replace('.000Z','Z')
const scopeOf = ({tenantId, unitId}) => ({tenantId, unitId})
export function createRequest(input, context, catalog, mappings) {
  requireAccess(context, input, 'create')
  if (![input.id,input.patientRef,input.requesterRef].every(text) || !iso(input.at) ||
      !Array.isArray(input.items) || input.items.length < 1 || input.items.length > 100 ||
      !Array.isArray(catalog)) fail('PEDIDO_INVALIDO')
  const ids = new Set()
  const exams = new Set()
  const items = input.items.map(row => {
    if (!row || !text(row.id) || ids.has(row.id) || exams.has(row.examId)) fail('ITEM_DUPLICADO_OU_INVALIDO')
    ids.add(row.id); exams.add(row.examId)
    const matches = catalog.filter(e => e.id === row.examId)
    if (matches.length !== 1) fail('CATALOGO_AMBIGUO_OU_AUSENTE')
    // All keys/codes/prices are resolved from the supplied trusted catalog and mapping, not from row.
    return newOrder({ ...scopeOf(input), id: row.id, patientRef: input.patientRef,
      exam: matches[0], payer: row.payer, serviceDate: input.serviceDate, mappings })
  })
  return { ...scopeOf(input), id: input.id, patientRef: input.patientRef, requesterRef: input.requesterRef,
    serviceDate: input.serviceDate, createdAt: input.at, createdBy: context.actor,
    revision: 1, items, simulated: true }
}
export function quoteRequest(request, context) {
  requireAccess(context, request, 'quote')
  if (request.simulated !== true) fail('PEDIDO_NAO_SIMULADO')
  const totals = Object.fromEntries(PAYERS.map(p => [p, {quantity:0, estimatedCents:0}]))
  for (const item of request.items) {
    if(item.status==='cancelled')continue
    const bucket = totals[item.payer.type]
    if (!bucket || !Number.isSafeInteger(item.billing.priceCents) || item.billing.priceCents < 0) fail('COBRANCA_INVALIDA')
    bucket.quantity += 1
    bucket.estimatedCents += item.billing.priceCents
    if (!Number.isSafeInteger(bucket.estimatedCents)) fail('TOTAL_FORA_DO_LIMITE')
  }
  return { ...totals, simulated: true, financialStatus: 'ESTIMATIVA_NAO_RECEBIDA' }
}
function hasConflict(request, selected, evidence) {
  const { startsAt, endsAt, resource } = evidence
  if (!iso(startsAt) || !iso(endsAt) || !text(resource) || Date.parse(startsAt) >= Date.parse(endsAt)) fail('INTERVALO_INVALIDO')
  const start = Date.parse(startsAt), end = Date.parse(endsAt)
  return request.items.some(item => {
    if (item.id === selected.id) return false
    const slot = activeAppointment(item)
    if (!slot) return false
    // Same patient cannot perform any parallel exam, even using another resource.
    return start < Date.parse(slot.endsAt) && Date.parse(slot.startsAt) < end
  })
}
export function advanceRequestItem(request, command, context, otherRequests = [],registry) {
  requireAccess(context, request, command?.next)
  if (request.simulated !== true || !Number.isSafeInteger(request.revision) ||
      command.expectedRevision !== request.revision) fail('REVISAO_CONCORRENTE')
  if (!iso(command.at) || Date.parse(command.at) < Date.parse(request.createdAt)) fail('EVENTO_FORA_DE_ORDEM')
  const selected = request.items.find(item => item.id === command.itemId)
  if (!selected) fail('ITEM_NAO_ENCONTRADO')
  if (command.next === 'received') assertCoverageReady(selected,command.at)
  let evidence=command.evidence
  if (command.next === 'scheduled') {
    if(registry){assertRegistryScope(registry,request);if(command.expectedResourceRevision!==registry.revision)fail('REVISAO_RECURSO_CONCORRENTE')}
    const proposed=command.evidence??{}
    if(hasConflict(request, selected, proposed))fail('CONFLITO_AGENDA_PEDIDO')
    evidence=resolveUniversalSlot(selected,proposed,command.appointmentDate??selected.serviceDate,registry)
    if(command.appointmentDate&&command.appointmentDate!==selected.serviceDate&&selected.reception)evidence.previousDocuments={documents:selected.reception.documents,documentCheck:structuredClone(selected.reception.documentCheck??null)}
    if(hasUniversalConflict(request,selected,evidence,otherRequests))fail('CONFLITO_AGENDA_UNIDADE')
  }
  if (command.next === 'reviewed' && selected.events.find(e => e.to === 'drafted')?.actor === context.actor) fail('REVISAO_EXIGE_OUTRO_ATOR')
  const item = advanceOrder(selected, { ...scopeOf(request), next: command.next,
    actor: context.actor, at: command.at, evidence: command.next==='scheduled'?evidence:pathologyEvidence(selected,command.next,command.at,procedureEvidence(selected,command.next,command.at,imagingEvidence(selected,command.next,command.at,laboratoryEvidence(selected,command.next,command.at,command.evidence)))), results: command.results })
  if(command.next==='scheduled'&&evidence.previousDocuments){item.reception={...selected.reception,documents:'PENDENTE'};delete item.reception.documentCheck}
  return { ...request, revision: request.revision + 1, items: request.items.map(row => row.id === item.id ? item : row) }
}

// Administrative appointment changes are restricted to untouched items and keep immutable history.
export function manageRequestAppointment(request,command,context,otherRequests=[],registry){
  requireAccess(context,request,command?.action)
  if(request.simulated!==true||!Number.isSafeInteger(request.revision)||command.expectedRevision!==request.revision)fail('REVISAO_CONCORRENTE')
  if(!['cancel','reschedule'].includes(command.action)||command.confirmed!==true||!Object.hasOwn(APPOINTMENT_REASONS,command.reason))fail('ALTERACAO_AGENDA_INVALIDA')
  if(!iso(command.at)||Date.parse(command.at)<Date.parse(request.createdAt))fail('EVENTO_FORA_DE_ORDEM')
  const selected=request.items.find(i=>i.id===command.itemId)
  if(!selected||selected.tenantId!==request.tenantId||selected.unitId!==request.unitId||!appointmentActionsAvailable(selected)[command.action])fail('ALTERACAO_AGENDA_BLOQUEADA')
  if([...selected.events,...(selected.funding?.events??[])].some(e=>Date.parse(e.at)>Date.parse(command.at))||(selected.reception?.documentCheck&&Date.parse(selected.reception.documentCheck.at)>Date.parse(command.at)))fail('EVENTO_FORA_DE_ORDEM')
  validateScopedRequests(request,otherRequests)
  const previous=activeAppointment(selected)
  let evidence={reason:command.reason,previous:structuredClone(previous),simulated:true}
  if(command.action==='reschedule'){
    if(registry){assertRegistryScope(registry,request);if(command.expectedResourceRevision!==registry.revision)fail('REVISAO_RECURSO_CONCORRENTE')}
    const slot=resolveUniversalSlot(selected,command.evidence??{},command.appointmentDate,registry)
    if(!command.appointmentDate||slot.startsAt===previous.startsAt&&slot.endsAt===previous.endsAt&&slot.resource===previous.resource)fail('ALTERACAO_AGENDA_INVALIDA')
    if(hasConflict(request,selected,slot))fail('CONFLITO_AGENDA_PEDIDO')
    if(hasUniversalConflict(request,selected,slot,otherRequests))fail('CONFLITO_AGENDA_UNIDADE')
    evidence={...slot,...evidence}
    if(selected.reception)evidence.previousDocuments={documents:selected.reception.documents,documentCheck:structuredClone(selected.reception.documentCheck??null)}
  }
  const status=command.action==='cancel'?'cancelled':'scheduled'
  const item={...selected,status,events:[...selected.events,{action:command.action,from:selected.status,to:status,actor:context.actor,at:command.at,evidence}]}
  if(command.action==='reschedule'&&selected.reception){
    item.reception={...selected.reception,documents:'PENDENTE'}
    delete item.reception.documentCheck
  }
  return {...request,revision:request.revision+1,items:request.items.map(i=>i.id===item.id?item:i)}
}

// Same optimistic aggregate revision for all specimen and examination commands.
export function recordLabAction(request,command,context) {
  requireAccess(context,request,command?.action)
  if(request.simulated!==true||!Number.isSafeInteger(request.revision)||command.expectedRevision!==request.revision)fail('REVISAO_CONCORRENTE')
  if(!iso(command.at)||Date.parse(command.at)<Date.parse(request.createdAt))fail('EVENTO_FORA_DE_ORDEM')
  const selected=request.items.find(item=>item.id===command.itemId)
  if(!selected)fail('ITEM_NAO_ENCONTRADO')
  if(command.action==='collect')assertCoverageReady(selected,command.at)
  if(command.action==='record_quality')pathologyQualityGuard(selected,command.at)
  const item=applyLabAction(selected,request.id,{action:command.action,actor:context.actor,at:command.at,evidence:command.evidence})
  return {...request,revision:request.revision+1,items:request.items.map(row=>row.id===item.id?item:row)}
}


export function recordImagingAction(request,command,context,otherRequests=[]) {
  requireAccess(context,request,command?.action)
  if(request.simulated!==true||!Number.isSafeInteger(request.revision)||command.expectedRevision!==request.revision)fail('REVISAO_CONCORRENTE')
  if(!iso(command.at)||Date.parse(command.at)<Date.parse(request.createdAt))fail('EVENTO_FORA_DE_ORDEM')
  const selected=request.items.find(item=>item.id===command.itemId)
  if(!selected)fail('ITEM_NAO_ENCONTRADO')
  if(command.action==='prepare_study')assertCoverageReady(selected,command.at)
  validateScopedRequests(request,otherRequests)
  const item=applyImagingAction(selected,request.id,{action:command.action,actor:context.actor,at:command.at,evidence:command.evidence})
  if(item.imaging.study&&(request.items.some(i=>i.id!==item.id&&i.imaging?.study?.ref===item.imaging.study.ref)||otherRequests.some(r=>r.items.some(i=>i.imaging?.study?.ref===item.imaging.study.ref))))fail('ESTUDO_DUPLICADO')
  return {...request,revision:request.revision+1,items:request.items.map(row=>row.id===item.id?item:row)}
}

export function confirmAttendanceDocuments(request,command,context) {
  requireAccess(context,request,'confirm_documents')
  if(request.simulated!==true||request.attendance?.simulated!==true||!Number.isSafeInteger(request.revision)||command?.expectedRevision!==request.revision)fail('REVISAO_CONCORRENTE')
  if(!iso(command.at)||Date.parse(command.at)<Date.parse(request.createdAt)||command.confirmed!==true)fail('CONFERENCIA_INVALIDA')
  const selected=request.items.find(i=>i.id===command.itemId)
  if(!selected||!['requested','scheduled'].includes(selected.status)||selected.reception?.documents!=='PENDENTE')fail('CONFERENCIA_BLOQUEADA')
  if([...selected.events,...(selected.funding?.events??[])].some(e=>Date.parse(e.at)>Date.parse(command.at)))fail('EVENTO_FORA_DE_ORDEM')
  const item={...selected,reception:{...selected.reception,documents:'CONFERIDO_DEMO',documentCheck:{actor:context.actor,at:command.at,simulated:true}}}
  return {...request,revision:request.revision+1,items:request.items.map(i=>i.id===item.id?item:i)}
}

export function recordProcedureAction(request,command,context){
  requireAccess(context,request,command?.action)
  if(request.simulated!==true||!Number.isSafeInteger(request.revision)||command.expectedRevision!==request.revision)fail('REVISAO_CONCORRENTE')
  if(!iso(command.at)||Date.parse(command.at)<Date.parse(request.createdAt))fail('EVENTO_FORA_DE_ORDEM')
  const selected=request.items.find(item=>item.id===command.itemId)
  if(!selected)fail('ITEM_NAO_ENCONTRADO')
  const item=applyProcedureAction(selected,request.id,{action:command.action,actor:context.actor,at:command.at,evidence:command.evidence})
  return {...request,revision:request.revision+1,items:request.items.map(row=>row.id===item.id?item:row)}
}

export function recordPathologyAction(request,command,context){
  requireAccess(context,request,command?.action)
  if(request.simulated!==true||!Number.isSafeInteger(request.revision)||command.expectedRevision!==request.revision)fail('REVISAO_CONCORRENTE')
  if(!iso(command.at)||Date.parse(command.at)<Date.parse(request.createdAt))fail('EVENTO_FORA_DE_ORDEM')
  const selected=request.items.find(item=>item.id===command.itemId)
  if(!selected)fail('ITEM_NAO_ENCONTRADO')
  const item=applyPathologyAction(selected,{action:command.action,actor:context.actor,at:command.at,evidence:command.evidence})
  return {...request,revision:request.revision+1,items:request.items.map(row=>row.id===item.id?item:row)}
}
