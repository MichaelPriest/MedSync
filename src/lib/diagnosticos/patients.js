// Isolated patient registry for the demonstration only. All identifiers are deliberately invalid for real CPF/CNS.
const fail=code=>{throw new Error(code)}
const text=value=>typeof value==='string'&&value.trim().length>0
export const DEMO_PATIENTS=Object.freeze([
  Object.freeze({id:'demo-patient-001',name:'Paciente demonstrativo A',record:'DEMO-0001',birth:'1990-01-01',document:'Documento fictício A',card:'CARTEIRA-DEMO-A',cns:'CNS-DEMO-A'}),
  Object.freeze({id:'demo-patient-002',name:'Paciente demonstrativo B',record:'DEMO-0002',birth:'1985-06-15',document:'Documento fictício B',card:'CARTEIRA-DEMO-B',cns:'CNS-DEMO-B'}),
  Object.freeze({id:'demo-patient-003',name:'Paciente demonstrativo C',record:'DEMO-0003',birth:'2010-03-20',document:'Documento fictício C',card:'CARTEIRA-DEMO-C',cns:'CNS-DEMO-C'})
])
export const DEMO_BIRTH_OPTIONS=Object.freeze(['1990-01-01','1985-06-15','2010-03-20','1960-02-10'])
export const DEMO_SEX_OPTIONS=Object.freeze(['Não informado','Feminino','Masculino'])
function access(registry,context){
  if(registry?.simulated!==true||context?.simulated!==true||context.enabled!==true||context.active!==true||!text(context.actor)||registry.tenantId!==context.tenantId||!Array.isArray(context.unitIds)||!context.unitIds.includes(registry.unitId)||!Array.isArray(context.roles)||!context.roles.includes('RECEPCAO'))fail('ACESSO_CADASTRO_NEGADO')
}
export function initializePatientRegistry(scope){
  if(!text(scope?.tenantId)||!text(scope?.unitId))fail('ESCOPO_CADASTRO_INVALIDO')
  return {tenantId:scope.tenantId,unitId:scope.unitId,revision:1,nextNumber:4,simulated:true,records:DEMO_PATIENTS.map(p=>({...p,active:true,sex:'Não informado',contact:'CONTATO-DEMO',address:'ENDEREÇO-DEMO',simulated:true,events:[]}))}
}
export function listPatients(registry,context){
  access(registry,context)
  return structuredClone(registry.records)
}
function validateCommand(registry,command,context){
  access(registry,context)
  if(!Number.isSafeInteger(registry.revision)||registry.revision!==command?.expectedRevision)fail('REVISAO_CONCORRENTE')
  if(!text(command.at)||!Number.isFinite(Date.parse(command.at)))fail('DATA_CADASTRO_INVALIDA')
}
export function registerDemoPatient(registry,command,context){
  validateCommand(registry,command,context)
  if(!DEMO_BIRTH_OPTIONS.includes(command.birth)||!DEMO_SEX_OPTIONS.includes(command.sex)||command.confirmed!==true||registry.records.length>=200)fail('CADASTRO_DEMO_INVALIDO')
  const num=String(registry.nextNumber).padStart(4,'0'), id='demo-patient-'+num
  if(registry.records.some(p=>p.id===id||p.record==='DEMO-'+num))fail('CADASTRO_DUPLICADO')
  const patient={id,name:'Paciente demonstrativo '+num,record:'DEMO-'+num,birth:command.birth,sex:command.sex,document:'DOC-DEMO-'+num,cns:'CNS-DEMO-'+num,card:'CARTEIRA-DEMO-'+num,contact:'CONTATO-DEMO-'+num,address:'ENDEREÇO-DEMO-'+num,active:true,simulated:true,events:[{action:'registered',actor:context.actor,at:command.at}]}
  return {...registry,revision:registry.revision+1,nextNumber:registry.nextNumber+1,records:[...registry.records,patient]}
}
export function setDemoPatientActive(registry,command,context){
  validateCommand(registry,command,context)
  const patient=registry.records.find(p=>p.id===command.patientId)
  if(!patient||typeof command.active!=='boolean'||command.active===patient.active||command.confirmed!==true)fail('STATUS_CADASTRO_INVALIDO')
  if(patient.events.length&&Date.parse(command.at)<Date.parse(patient.events.at(-1).at))fail('EVENTO_CADASTRO_FORA_DE_ORDEM')
  return {...registry,revision:registry.revision+1,records:registry.records.map(p=>p.id===patient.id?{...p,active:command.active,events:[...p.events,{action:command.active?'activated':'inactivated',actor:context.actor,at:command.at}]}:p)}
}
