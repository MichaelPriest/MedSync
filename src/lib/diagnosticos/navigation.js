import { coverageStatus } from './coverage.js'
import { latestAppointment } from './appointment.js'
import { saoPauloDate } from './scheduling.js'
import { pathologySummary } from './pathology.js'
// Navigation stays within the experimental module; no clinic/conciliation layout.
export const DIAGNOSTICS_BASE='/diagnosticos/sandbox'
export const DIAGNOSTICS_NAV=[
  {label:'GESTÃO',items:[{id:'visao-geral',label:'Visão geral',icon:'dashboard'}]},
  {label:'ATENDIMENTO',items:[{id:'pacientes',label:'Pacientes',icon:'patients'},{id:'recepcao',label:'Novo atendimento',icon:'new'},{id:'atendimentos',label:'Fila de atendimentos',icon:'queue'},{id:'agenda',label:'Agenda universal',icon:'calendar'},{id:'ris',label:'Agenda de imagem (RIS)',icon:'calendar'}]},
  {label:'SETORES DE DIAGNÓSTICO',items:[
    {id:'laboratorio',label:'Laboratório (LIS)',icon:'lab',specialty:'LIS'},
    {id:'imagem',label:'Imagem e PACS',icon:'image',specialty:'RIS'},
    {id:'patologia',label:'Anatomia patológica',icon:'microscope',specialty:'PATOLOGIA'},
    {id:'cardiologia',label:'Cardiologia',icon:'heart',specialty:'CARDIOLOGIA'},
    {id:'metodos-graficos',label:'Métodos gráficos',icon:'activity',specialty:'METODOS_GRAFICOS'},
    {id:'endoscopia',label:'Endoscopia',icon:'scope',specialty:'ENDOSCOPIA'},
    {id:'especializados',label:'Exames especializados',icon:'special',specialty:'ESPECIALIZADOS'}
  ]},
  {label:'CONTROLE',items:[{id:'central-cobertura',label:'Autorizações e orçamentos',icon:'billing'},{id:'laudos',label:'Fila de laudos',icon:'report'},{id:'faturamento',label:'Estimativas de cobrança',icon:'billing'},{id:'catalogo',label:'Catálogo e modelos',icon:'settings'},{id:'recursos',label:'Recursos e disponibilidade',icon:'resource'}]}
]
const items=DIAGNOSTICS_NAV.flatMap(g=>g.items)
export function getDiagnosticsSection(pathname){
  if(pathname===DIAGNOSTICS_BASE||pathname===DIAGNOSTICS_BASE+'/')return items[0]
  const section=items.find(i=>pathname===DIAGNOSTICS_BASE+'/'+i.id)
  return section??items[0]
}
export function diagnosticsPath(id){
  if(!items.some(i=>i.id===id))throw new Error('Área de Diagnósticos desconhecida.')
  return id==='visao-geral'?DIAGNOSTICS_BASE:DIAGNOSTICS_BASE+'/'+id
}
// Only synthetic requests already in the current module session.
export function diagnosticsWorkspaceRows(requests,sectionId){
  const section=items.find(i=>i.id===sectionId)
  if(!section?.specialty&&sectionId!=='laudos')return []
  return requests.filter(r=>r.simulated===true).flatMap(r=>r.items.filter(i=>i.simulated===true&&(sectionId==='laudos'?['executed','drafted','reviewed'].includes(i.status):i.exam.specialty===section.specialty)).map(i=>({requestId:r.id,itemId:i.id,patientRef:r.patientRef,status:i.status,exam:i.exam.name,payer:i.payer.type,serviceDate:latestAppointment(i)?saoPauloDate(latestAppointment(i).startsAt):r.serviceDate,priority:r.attendance?.priority??'Rotina',coverage:coverageStatus(i),documents:i.status==='cancelled'?'—':i.reception?.documents??'—',...(i.exam.specialty==='PATOLOGIA'?{pathology:pathologySummary(i)}:{})})))
}

const normalize=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
export function filterWorkspaceRows(rows,{status='',payer='',query=''}={},patientName=ref=>ref){
  const term=normalize(query.trim())
  return rows.filter(r=>(!status||r.status===status)&&(!payer||r.payer===payer)&&(!term||normalize([patientName(r.patientRef),r.patientRef,r.exam,r.requestId].join(' ')).includes(term))).sort((a,b)=>Number(b.priority==='Prioritário')-Number(a.priority==='Prioritário')||a.serviceDate.localeCompare(b.serviceDate)||a.requestId.localeCompare(b.requestId)||a.itemId.localeCompare(b.itemId))
}
