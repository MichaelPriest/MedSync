// Versioned synthetic catalog. Not a clinical approval mechanism or a server authorization layer.
import { validateExam, PAYERS } from './domain.js'
import { DEMO_EXAMS, DEMO_MAPPINGS, DEMO_PAYERS } from './demo.js'

const fail = code => { throw new Error(code) }
const text = v => typeof v === 'string' && v.trim().length > 0
const access = (state, context, role) => {
  if (!state?.simulated || context?.simulated !== true || context.enabled !== true || context.active !== true ||
      !text(context.actor) || state.tenantId !== context.tenantId ||
      !Array.isArray(context.unitIds) || !context.unitIds.includes(state.unitId) || !Array.isArray(context.roles) || !context.roles.includes(role)) fail('ACESSO_CATALOGO_NEGADO')
}
const revision = (state, expected) => {
  if (expected !== state.revision) fail('REVISAO_CATALOGO_CONCORRENTE')
}
const copy = structuredClone
function freeze(value) {
  if (value && typeof value === 'object') { for (const child of Object.values(value)) freeze(child); Object.freeze(value) }
  return value
}
const snapshot = value => freeze(copy(value))
const pricesFromSeed = examId => Object.fromEntries(PAYERS.map(p => [p, DEMO_MAPPINGS.find(m => m.examId === examId && m.type === p).priceCents]))

export function initializeCatalog({tenantId,unitId}) {
  if (!text(tenantId) || !text(unitId)) fail('ESCOPO_CATALOGO_INVALIDO')
  return snapshot({ tenantId, unitId, simulated:true, revision:1,
    entries:DEMO_EXAMS.map((exam,index)=>({ id:exam.id, index, versions:[{exam:{...exam, catalogVersion:1}, prices:pricesFromSeed(exam.id), status:'demo_approved',author:'seed',reviewer:'seed-reviewer'}]})) })
}
export function listCatalog(state, context) {
  access(state,context,'ADMIN_CONFIG')
  return copy(state.entries)
}
export function getReceptionCatalog(state, context) {
  access(state,context,'RECEPCAO')
  const catalog=[], mappings=[]
  for (const entry of state.entries) {
    const latest=entry.versions.filter(v=>v.status==='demo_approved').at(-1)
    if(!latest) continue
    catalog.push(copy(latest.exam))
    for (const p of PAYERS) {
      // Numeric placeholders for format tests only. Never send these to TISS/SUS.
      const code=p==='PARTICULAR'?entry.id:String(entry.index).padStart(p==='SUS'?10:8,'0')
      mappings.push({...DEMO_PAYERS[p],examId:entry.id,from:'2026-01-01',until:null,version:'DEMO-'+latest.exam.catalogVersion,code,priceCents:latest.prices[p],...(p==='SUS'?{instrument:'BPA-I'}:{})})
    }
  }
  return {catalog,mappings}
}
function validatePrices(prices) {
  if (!prices || Object.keys(prices).length !== PAYERS.length || !PAYERS.every(p=>Object.hasOwn(prices,p)&&Number.isSafeInteger(prices[p])&&prices[p]>=0&&prices[p]<=100000000)) fail('PRECO_DEMO_INVALIDO')
  return Object.fromEntries(PAYERS.map(p=>[p,prices[p]]))
}
function draftExam(input,version) {
  if(!input || !text(input.id) || !text(input.name) || input.name.length>160 || !Array.isArray(input.fields) || input.fields.length<1 || input.fields.length>80) fail('EXAME_INVALIDO')
  const exam={ id:input.id, name:input.name.trim(), specialty:input.specialty, workflow:input.workflow, catalogVersion:version,
    template:{id:'modelo-'+input.id, name:input.name.trim(), version, fields:input.fields.map(f=>({
      id:f.id,label:typeof f.label==='string'?f.label.trim():f.label,type:f.type,required:f.required,
      ...(['choice','multichoice'].includes(f.type)?{options:Array.isArray(f.options)?f.options.map(o=>typeof o==='string'?o.trim():o):f.options}:{}),
      ...(f.type==='number'&&text(f.unit)?{unit:f.unit.trim()}:{}),
    }))} }
  validateExam(exam)
  return exam
}
export function saveCatalogDraft(state,input,context,expectedRevision) {
  access(state,context,'ADMIN_CONFIG'); revision(state,expectedRevision)
  const stateCopy=copy(state)
  let entry=stateCopy.entries.find(e=>e.id===input?.id)
  if(!entry) {
    if(stateCopy.entries.length>=500) fail('LIMITE_CATALOGO')
    entry={ id:input?.id, index:stateCopy.entries.length,versions:[] }
    stateCopy.entries.push(entry)
  }
  const previous=entry.versions.at(-1)
  if(previous?.status==='draft'&&previous.author!==context.actor) fail('RASCUNHO_DE_OUTRO_AUTOR')
  const version=previous?.status==='draft'?previous.exam.catalogVersion:(previous?.exam.catalogVersion||0)+1
  const exam=draftExam(input,version), prices=validatePrices(input.prices)
  if(previous&&previous.exam.specialty!==exam.specialty) fail('ESPECIALIDADE_IMUTAVEL')
  const draft={exam,prices,status:'draft',author:context.actor,reviewer:null}
  if(previous?.status==='draft') entry.versions[entry.versions.length-1]=draft
  else entry.versions.push(draft)
  stateCopy.revision+=1
  return snapshot(stateCopy)
}
export function approveCatalogDraft(state,id,context,expectedRevision) {
  access(state,context,'REVISOR'); revision(state,expectedRevision)
  const updated=copy(state), entry=updated.entries.find(e=>e.id===id), draft=entry?.versions.at(-1)
  if(draft?.status!=='draft') fail('SEM_RASCUNHO_PARA_REVISAO')
  if(draft.author===context.actor) fail('REVISAO_EXIGE_OUTRO_ATOR')
  validateExam(draft.exam); validatePrices(draft.prices)
  draft.status='demo_approved'; draft.reviewer=context.actor
  updated.revision+=1
  return snapshot(updated)
}
