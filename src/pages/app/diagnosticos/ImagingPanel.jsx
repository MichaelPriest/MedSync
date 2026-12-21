import { activeAppointment } from '../../../lib/diagnosticos/appointment.js'
import { diagnosticsFieldClass, diagnosticsPrimaryButtonClass } from './DiagnosticsUI.jsx'
import { useState } from 'react'
import { syntheticManifest } from '../../../lib/diagnosticos/pacs.js'

const css=diagnosticsFieldClass
const button=diagnosticsPrimaryButtonClass
const labels={prepare_study:'Preparo e segurança',acquire_study:'Aquisição',attach_manifest:'Vínculo PACS simulado',check_study:'Verificação técnica'}
export default function ImagingPanel({item,requestId,onAction}) {
  const [identity,setIdentity]=useState(false)
  const [prep,setPrep]=useState(false)
  const [safety,setSafety]=useState(false)
  const [pending,setPending]=useState(false)
  const [reason,setReason]=useState('Pendência demonstrativa')
  const [corrected,setCorrected]=useState(false)
  const slot=activeAppointment(item)
  const state=item.imaging
  const accession='DEMO-IMG:'+encodeURIComponent(requestId)+':'+encodeURIComponent(item.id)
  const passed=state?.checks?.at(-1)?.passed
  const ref='DEMO-STUDY:'+encodeURIComponent(requestId)+':'+encodeURIComponent(item.id)
  const checkRef='DEMO-CHECK-'+((state?.checks?.length??0)+1)
  function act(action,role,evidence){onAction(action,role,{accession,...evidence});setIdentity(false);setPrep(false);setSafety(false);setPending(false);setCorrected(false)}
  return <section className="space-y-3 rounded-2xl border border-sky-100 bg-sky-50 p-4 text-gray-900">
    <div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold">RIS · estudo de imagem</h3><span className="text-xs">Simulação sem imagens reais</span></div>
    <p className="text-sm">{slot?.modality} · {slot?.room} · {slot?.resource}</p>
    <div className="rounded border bg-white p-3"><p className="text-xs text-gray-500">Identificador demonstrativo do pedido de imagem</p><p className="break-all font-mono text-sm">{accession}</p><p className="text-xs">Não é accession clínico nem UID DICOM válido.</p></div>
    {item.status==='scheduled'&&<div className="space-y-2 rounded bg-white p-3"><h4 className="font-semibold">Checklist de preparo e segurança — fictício</h4>
      {[[identity,setIdentity,'Identificação simulada conferida'],[prep,setPrep,'Preparo demonstrativo revisado'],[safety,setSafety,'Questionário de segurança simulado revisado'],[pending,setPending,'Há pendência demonstrativa']].map(([value,set,label])=><label key={label} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={value} onChange={e=>set(e.target.checked)}/>{label}</label>)}
      <label className="block text-sm">Motivo quando pendente<input className={css+' block w-full'} value={reason} onChange={e=>setReason(e.target.value)} maxLength={160}/></label>
      <button className={button} onClick={()=>act('prepare_study','TRIAGEM',{identityConfirmed:identity,preparationReviewed:prep,safetyReviewed:safety,pending,reason})}>Registrar conferência simulada</button>
      {state?.preparation&&<p className={'text-sm font-medium '+(state.preparation.ready?'text-green-800':'text-red-800')}>{state.preparation.ready?'Preparo simulado concluído; elegível para fila local.':'Preparo pendente: '+state.preparation.reason}</p>}
    </div>}
    {item.status==='received'&&!state?.study&&<div className="space-y-2 rounded bg-white p-3"><h4 className="font-semibold">Aquisição simulada</h4><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={identity} onChange={e=>setIdentity(e.target.checked)}/>Identificação e pedido correspondentes</label><button className={button} disabled={!identity} onClick={()=>act('acquire_study','TECNICO',{studyRef:ref,resource:slot.resource,identityConfirmed:identity})}>Registrar estudo fictício</button></div>}
    {state?.study&&<div className="rounded border bg-white p-3"><p className="text-xs text-gray-500">Referência do estudo (não DICOM)</p><p className="break-all font-mono text-sm">{state.study.ref}</p></div>}
    {state?.study&&<div className="space-y-2 rounded border bg-white p-3"><h4 className="font-semibold">PACS · manifesto demonstrativo</h4>{state.manifest?<><p className="text-sm">{state.manifest.series.length} série · {state.manifest.series[0].instances.length} instâncias fictícias · {state.manifest.modality}</p><ul className="break-all font-mono text-xs">{state.manifest.series[0].instances.map(ref=><li key={ref}>{ref}</li>)}</ul></>:<button className={button} disabled={item.status!=='received'} onClick={()=>act('attach_manifest','TECNICO',{manifest:syntheticManifest(state.study,accession)})}>Vincular manifesto fictício</button>}<p className="text-xs">Não contém imagens nem arquivo DICOM. Nenhum envio externo.</p></div>}
    {item.status==='received'&&state?.study&&state.manifest&&passed!==true&&<div className="space-y-2 rounded bg-white p-3"><h4 className="font-semibold">Verificação técnica simulada</h4>
      {passed===false&&<label className="flex items-center gap-2 text-sm text-red-800"><input type="checkbox" checked={corrected} onChange={e=>setCorrected(e.target.checked)}/>Ação corretiva demonstrativa registrada</label>}
      <div className="flex flex-wrap gap-2"><button className={button} disabled={passed===false&&!corrected} onClick={()=>act('check_study','QUALIDADE',{studyRef:state.study.ref,checkRef,passed:true,...(corrected?{correctiveRef:'DEMO-CORRECAO'}:{})})}>Aprovar verificação</button><button className="rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800" onClick={()=>act('check_study','QUALIDADE',{studyRef:state.study.ref,checkRef,passed:false,reason:'Verificação fictícia reprovada'})}>Reprovar</button></div>
    </div>}
    {passed===true&&<p className="rounded bg-green-50 p-2 text-sm font-medium text-green-800">Verificação técnica fictícia aprovada.</p>}
    <h4 className="text-sm font-semibold">Histórico do estudo</h4><ul className="divide-y rounded bg-white px-3">{(state?.events??[]).map((e,i)=><li className="py-2 text-xs" key={i}>{labels[e.action]} · {e.actor} · {e.at}{e.detail.reason?' · '+e.detail.reason:''}</li>)}</ul>
    <p className="text-xs text-gray-600">Sem instruções clínicas de preparo, dose, contraste ou interpretação. Não há envio DICOM, PACS ou worklist real.</p>
  </section>
}
