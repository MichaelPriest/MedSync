import { diagnosticsFieldClass, diagnosticsPrimaryButtonClass } from './DiagnosticsUI.jsx'
import { useState } from 'react'
import { currentSpecimen, sampleLabel } from '../../../lib/diagnosticos/laboratory.js'

const labels={collected:'Coletada',in_transit:'Em transporte',received:'Recebida',accepted:'Aceita',rejected:'Rejeitada'}
const events={collect:'Coleta',dispatch:'Expedição',receive_sample:'Recebimento',accept_sample:'Aceite',reject_sample:'Rejeição',assign_bench:'Bancada',record_quality:'Controle de qualidade'}
const control=diagnosticsFieldClass
const button=diagnosticsPrimaryButtonClass
export default function LaboratoryPanel({item,onAction,qualityReady=true}) {
  const [material,setMaterial]=useState('Material demonstrativo A')
  const [container,setContainer]=useState('Recipiente demonstrativo A')
  const [checked,setChecked]=useState(false)
  const [reason,setReason]=useState('Identificação divergente (simulação)')
  const [bench,setBench]=useState('Bancada A (simulação)')
  const [corrective,setCorrective]=useState(false)
  const sample=currentSpecimen(item),label=sampleLabel(item)
  const quality=sample?.quality.at(-1), history=item.lab?.events??[]
  function action(name,role,evidence){onAction(name,role,evidence);setChecked(false);setCorrective(false)}
  const sampleEvidence={sampleId:sample?.id}
  const qualityRef='DEMO-CQ-'+(sample?.attempt??0)+'-'+((sample?.quality.length??0)+1)
  return <section className="space-y-4 rounded-2xl border border-blue-100 bg-blue-50 p-4 text-gray-900">
    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{item.exam.specialty==='PATOLOGIA'?'Anatomia patológica · material e bancada':'Central laboratorial · coleta e bancada'}</h3><span className="rounded bg-white px-2 py-1 text-xs">{sample?labels[sample.state]:'Sem amostra'}</span></div>
    <p className="text-xs">Fluxo exclusivamente fictício: não define recipientes, condições de transporte ou critérios de aceite clínicos.</p>
    {item.status==='scheduled'&&(!sample||sample.state==='rejected')&&<div className="space-y-2 rounded bg-white p-3">
      <h4 className="font-medium">{sample?'Registrar recoleta':'Registrar coleta'}</h4>
      <div className="grid gap-2 sm:grid-cols-2"><label className="text-sm">Material<select className={control+' block w-full'} value={material} onChange={e=>setMaterial(e.target.value)}><option>Material demonstrativo A</option><option>Material demonstrativo B</option></select></label><label className="text-sm">Recipiente<select className={control+' block w-full'} value={container} onChange={e=>setContainer(e.target.value)}><option>Recipiente demonstrativo A</option><option>Recipiente demonstrativo B</option></select></label></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)}/>Identificação simulada conferida</label>
      <button className={button} disabled={!checked} onClick={()=>action('collect','COLETA',{material,container,identityConfirmed:checked})}>{sample?'Coletar nova amostra':'Coletar e identificar'}</button>
    </div>}
    {label&&<div className="rounded border border-gray-300 bg-white p-3"><p className="text-xs font-semibold uppercase text-gray-500">Prévia textual de etiqueta — não escaneável</p><p className="break-all font-mono text-sm font-semibold">{label.accession}</p><p className="text-sm">{label.exam} · Tentativa {label.attempt}</p><p className="text-xs">{label.material} / {label.container}</p></div>}
    {item.status==='scheduled'&&sample?.state==='collected'&&<button className={button} onClick={()=>action('dispatch','COLETA',{...sampleEvidence,transportRef:'DEMO-TRANSPORTE'})}>Expedir amostra (simulação)</button>}
    {item.status==='scheduled'&&sample?.state==='in_transit'&&<div className="space-y-2"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)}/>Conferir identificação no recebimento</label><button className={button} disabled={!checked} onClick={()=>action('receive_sample','TRIAGEM',{...sampleEvidence,identityConfirmed:checked})}>Receber amostra</button></div>}
    {item.status==='scheduled'&&sample?.state==='received'&&<div className="space-y-3 rounded bg-white p-3"><p className="font-medium">Triagem da amostra</p><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)}/>Conferência fictícia de integridade</label><button className={button} disabled={!checked} onClick={()=>action('accept_sample','TRIAGEM',{...sampleEvidence,integrityConfirmed:checked})}>Aceitar amostra</button><div className="flex flex-wrap gap-2"><select className={control} aria-label="Motivo de rejeição" value={reason} onChange={e=>setReason(e.target.value)}><option>Identificação divergente (simulação)</option><option>Integridade não confirmada (simulação)</option><option>Outro motivo demonstrativo</option></select><button className="rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800" onClick={()=>action('reject_sample','TRIAGEM',{...sampleEvidence,reason})}>Rejeitar e solicitar recoleta</button></div></div>}
    {item.status==='received'&&sample?.state==='accepted'&&!sample.bench&&<div className="flex flex-wrap items-end gap-2"><label className="text-sm">Bancada<select className={control+' block'} value={bench} onChange={e=>setBench(e.target.value)}><option>Bancada A (simulação)</option><option>Bancada B (simulação)</option></select></label><button className={button} onClick={()=>action('assign_bench','TECNICO',{...sampleEvidence,benchRef:bench})}>Distribuir à bancada</button></div>}
    {sample?.bench&&<p className="text-sm">Bancada: {sample.bench.ref}</p>}
    {item.status==='received'&&sample?.bench&&!qualityReady&&<p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Controle final bloqueado até concluir a cadeia histológica demonstrativa abaixo.</p>}
    {item.status==='received'&&sample?.bench&&qualityReady&&quality?.passed!==true&&<div className="space-y-2 rounded bg-white p-3"><h4 className="font-medium">Controle de qualidade fictício</h4>{quality?.passed===false&&<><p className="text-sm text-red-800">Controle reprovado. Execução bloqueada até nova avaliação simulada.</p><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={corrective} onChange={e=>setCorrective(e.target.checked)}/>Ação corretiva demonstrativa registrada</label></>}<div className="flex flex-wrap gap-2"><button className={button} disabled={quality?.passed===false&&!corrective} onClick={()=>action('record_quality','QUALIDADE',{...sampleEvidence,controlRef:qualityRef,passed:true,...(corrective?{correctiveRef:'DEMO-CORRETIVA'}:{})})}>Aprovar controle</button><button className="rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800" onClick={()=>action('record_quality','QUALIDADE',{...sampleEvidence,controlRef:qualityRef,passed:false,reason:'Controle fictício reprovado'})}>Reprovar controle</button></div></div>}
    {quality?.passed===true&&<p className="rounded bg-green-50 p-2 text-sm font-medium text-green-900">Controle fictício aprovado · {quality.controlRef}</p>}
    <div><h4 className="font-medium">Cadeia de custódia e qualidade</h4>{history.length===0?<p className="text-sm text-gray-600">Nenhum evento de amostra.</p>:<ul className="divide-y rounded bg-white px-3">{history.map((e,i)=><li className="py-2 text-xs" key={i}><span className="font-medium">{events[e.action]}</span> · {e.actor} · {e.at}<p className="break-all">{e.sampleId}{e.detail.reason?' · '+e.detail.reason:''}</p></li>)}</ul>}</div>
  </section>
}
