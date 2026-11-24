import { Link } from 'react-router-dom'
import { CalendarDays, UserRound, BookOpen, Stethoscope, ShieldCheck, FileText } from 'lucide-react'
import { useEntitlements } from '../../contexts/EntitlementsContext'
import { clinicSecondaryButtonClass } from './ClinicUI'
export const clinicPatientLink=(path,pacienteId,extra={})=>path+'?'+new URLSearchParams({paciente:String(pacienteId),...extra}).toString()
export default function ClinicPatientLinks({pacienteId,exclude=[],date,compact=false}){
 const {hasFeature}=useEntitlements()
 if(!pacienteId)return null
 const links=[
 ['pacientes','Central do paciente','clinica_pacientes','/clinica/pacientes',UserRound],
 ['agenda','Agenda','clinica_agenda','/clinica/agenda',CalendarDays],
 ['atendimentos','Atendimentos','clinica_atendimentos','/clinica/atendimentos',Stethoscope],
 ['prontuario','Prontuário','clinica_prontuario','/clinica/prontuario',BookOpen],
 ['autorizacoes','Autorizações','clinica_autorizacoes','/clinica/autorizacoes',ShieldCheck],
 ['faturamento','Faturamento','clinica_faturamento_tiss','/clinica/faturamento-tiss',FileText]
 ].filter(([key,,feature])=>!exclude.includes(key)&&hasFeature(feature))
 if(!links.length)return null
 return <nav aria-label="Módulos do paciente" className="flex flex-wrap items-center gap-2">{links.map(([key,label,,path,Icon])=><Link key={key} className={clinicSecondaryButtonClass+(compact?' !min-h-8 !px-2 !py-1.5 !text-[11px]':'')} to={clinicPatientLink(path,pacienteId,key==='agenda'&&date?{data:date}: {})}><Icon className="h-4 w-4"/>{label}</Link>)}</nav>
}
