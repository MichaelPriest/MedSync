import { useState } from 'react'
import { Activity, ShieldCheck } from 'lucide-react'
import { DiagnosticsPanel, diagnosticsPrimaryButtonClass, diagnosticsSecondaryButtonClass } from './DiagnosticsUI.jsx'
import { procedureFixture } from '../../../lib/diagnosticos/procedure.js'

export default function ProcedurePanel({item,requestId,onAction}){
  const [identity,setIdentity]=useState(false)
  const [complete,setComplete]=useState(false)
  const [corrected,setCorrected]=useState(false)
  const fixture=procedureFixture(requestId,item)
  const state=item.procedure,last=state?.checks.at(-1)
  const active=item.status==='received'
  return <DiagnosticsPanel title="Bancada de procedimento" description="Registro e controle técnico fictícios. Não há captura, dispositivo ou avaliação clínica real." icon={Activity}>
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm"><p className="font-semibold">{fixture.kind}</p><p className="mt-1 break-all font-mono text-xs text-slate-500">{fixture.ref}</p></div>
    {active&&!state?.capture&&<div className="mt-4 space-y-3"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={identity} onChange={e=>setIdentity(e.target.checked)}/> Identidade demonstrativa conferida</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={complete} onChange={e=>setComplete(e.target.checked)}/> Registro fictício completo</label><button type="button" className={diagnosticsPrimaryButtonClass} disabled={!identity||!complete} onClick={()=>onAction('capture_procedure','TECNICO',{ref:fixture.ref,identityConfirmed:identity,recordComplete:complete})}>Registrar captura simulada</button></div>}
    {state?.capture&&<div className="mt-4 space-y-3"><div className="flex items-center gap-2 text-sm font-semibold text-blue-700"><ShieldCheck size={17}/> Controle independente: {last?.passed?'Aprovado (demo)':last?'Reprovado (demo)':'Pendente'}</div>
    {active&&last?.passed!==true&&<>{last?.passed===false&&<label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={corrected} onChange={e=>setCorrected(e.target.checked)}/> Correção fictícia registrada</label>}<div className="flex flex-wrap gap-2"><button type="button" className={diagnosticsPrimaryButtonClass} disabled={last?.passed===false&&!corrected} onClick={()=>{onAction('check_procedure','QUALIDADE',{ref:fixture.ref,passed:true,corrected});setCorrected(false)}}>Aprovar controle fictício</button><button type="button" className={diagnosticsSecondaryButtonClass} onClick={()=>{onAction('check_procedure','QUALIDADE',{ref:fixture.ref,passed:false});setCorrected(false)}}>Reprovar</button></div></>}
    <ul className="divide-y text-xs text-slate-600">{state.events.map((e,i)=><li className="py-2" key={i}>{e.action==='capture_procedure'?'Captura fictícia':e.detail.passed?'Controle aprovado':'Controle reprovado'} · {e.actor} · {e.at}</li>)}</ul></div>}
  </DiagnosticsPanel>
}
