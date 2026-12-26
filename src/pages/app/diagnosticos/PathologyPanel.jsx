import { useState } from 'react'
import { Microscope, ShieldCheck, Layers3 } from 'lucide-react'
import { DiagnosticsPanel, diagnosticsFieldClass, diagnosticsPrimaryButtonClass, diagnosticsSecondaryButtonClass } from './DiagnosticsUI.jsx'
import { currentSpecimen } from '../../../lib/diagnosticos/laboratory.js'
import { DEMO_STAINS, pathologySummary } from '../../../lib/diagnosticos/pathology.js'

const primary=diagnosticsPrimaryButtonClass
const secondary=diagnosticsSecondaryButtonClass
const classField=diagnosticsFieldClass
const eventLabel={record_path_macro:'Registro macroscópico',create_path_block:'Criação de bloco',process_path_block:'Processamento de bloco',create_path_slide:'Vínculo de lâmina',check_path_slide:'Controle de lâmina',record_path_microscopy:'Registro microscópico'}
const checkClass='flex items-center gap-2 text-sm'
function SlideRow({slide,block,active,onAction}){
  const [corrected,setCorrected]=useState(false)
  const last=slide.checks.at(-1)
  const evidence={blockRef:block.ref,slideRef:slide.ref}
  function check(passed){
    onAction('check_path_slide','QUALIDADE',{...evidence,passed,corrected});setCorrected(false)
  }
  return <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-sm font-semibold">{slide.stain}</p><p className="break-all font-mono text-[11px] text-slate-500">{slide.ref}</p></div><span className={'rounded-full px-2 py-1 text-xs font-semibold '+(last?.passed?'bg-emerald-50 text-emerald-700':last?'bg-rose-50 text-rose-700':'bg-amber-50 text-amber-800')}>{last?.passed?'Conferida':last?'Reprovada':'Pendente'}</span></div>
    {active&&last?.passed!==true&&<>{last?.passed===false&&<label className={checkClass}><input type="checkbox" checked={corrected} onChange={e=>setCorrected(e.target.checked)}/> Correção fictícia registrada</label>}<div className="flex flex-wrap gap-2"><button type="button" className={secondary} disabled={last?.passed===false&&!corrected} onClick={()=>check(true)}><ShieldCheck size={16}/> Aprovar lâmina</button><button type="button" className={secondary} onClick={()=>check(false)}>Reprovar</button></div></>}
  </div>
}
function BlockCard({block,active,onAction}){
  const [confirmed,setConfirmed]=useState(false)
  const [stain,setStain]=useState(DEMO_STAINS[0])
  const [identity,setIdentity]=useState(false)
  return <article className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
    <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h4 className="flex items-center gap-2 font-bold"><Layers3 size={16}/> Bloco {block.ref.split(':').at(-1)}</h4><p className="mt-1 break-all font-mono text-[11px] text-slate-500">{block.ref}</p></div><span className="shrink-0 text-xs font-semibold text-slate-600">{block.process?'Processado (demo)':'Pendente'}</span></div>
    {active&&!block.process&&<div className="space-y-2"><label className={checkClass}><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Processamento fictício conferido</label><button type="button" className={primary} disabled={!confirmed} onClick={()=>onAction('process_path_block','TECNICO',{blockRef:block.ref,processConfirmed:confirmed})}>Registrar processamento</button></div>}
    {active&&block.process&&<div className="space-y-2 rounded-xl bg-white p-3"><label className="block text-sm font-medium">Categoria de coloração demonstrativa<select className={classField+' mt-1'} value={stain} onChange={e=>setStain(e.target.value)}>{DEMO_STAINS.map(s=><option key={s}>{s}</option>)}</select></label><label className={checkClass}><input type="checkbox" checked={identity} onChange={e=>setIdentity(e.target.checked)}/> Vínculo bloco–lâmina conferido</label><button type="button" className={primary} disabled={!identity||block.slides.length>=10} onClick={()=>{onAction('create_path_slide','TECNICO',{blockRef:block.ref,stain,identityConfirmed:identity});setIdentity(false)}}>+ Registrar lâmina</button></div>}
    <div className="space-y-2">{block.slides.map(s=><SlideRow key={s.ref} slide={s} block={block} active={active} onAction={onAction}/>)}</div>
  </article>
}
export default function PathologyPanel({item,onAction}){
  const sample=currentSpecimen(item)
  const state=item.pathology
  const summary=pathologySummary(item)
  const [macroCode,setMacroCode]=useState('DEMO-MACRO-A')
  const [macroIdentity,setMacroIdentity]=useState(false)
  const [blockIdentity,setBlockIdentity]=useState(false)
  const [microConfirmed,setMicroConfirmed]=useState(false)
  const active=item.status==='received'&&sample?.state==='accepted'&&Boolean(sample.bench)&&!state?.microscopy
  const slidesReady=summary.blocks>0&&summary.processed===summary.blocks&&summary.slides>0&&summary.approvedSlides===summary.slides&&state?.blocks.every(b=>b.slides.length>0)
  function act(action,role,evidence){onAction(action,role,{sampleId:sample?.id,...evidence})}
  return <DiagnosticsPanel title="Anatomia patológica · rastreabilidade histológica" description="Registros e identificadores fictícios do material, blocos e lâminas; não é protocolo histológico, interpretação clínica ou laudo real." icon={Microscope}>
    <div className="grid grid-cols-2 gap-2 md:grid-cols-4">{[['Blocos',summary.blocks],['Processados',summary.processed],['Lâminas',summary.slides],['Lâminas conferidas',summary.approvedSlides]].map(([label,count])=><div key={label} className="rounded-xl border border-slate-200 bg-slate-50 p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-xl font-bold tabular-nums">{count}</p></div>)}</div>
    {!sample?.bench&&<p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Conclua o recebimento e distribua o material aceito à bancada para iniciar.</p>}
    {active&&!state?.macro&&<div className="mt-4 space-y-3"><h3 className="font-semibold">Registro macroscópico fictício</h3><label className="block text-sm font-medium">Fixture demonstrativa<select className={classField+' mt-1'} value={macroCode} onChange={e=>setMacroCode(e.target.value)}><option>DEMO-MACRO-A</option><option>DEMO-MACRO-B</option></select></label><label className={checkClass}><input type="checkbox" checked={macroIdentity} onChange={e=>setMacroIdentity(e.target.checked)}/> Identificação do material conferida</label><button type="button" className={primary} disabled={!macroIdentity} onClick={()=>act('record_path_macro','TECNICO',{recordCode:macroCode,identityConfirmed:macroIdentity})}>Registrar macroscopia fictícia</button></div>}
    {state?.macro&&<div className="mt-4 space-y-3"><div className="rounded-xl bg-blue-50 p-3 text-sm"><p className="font-semibold text-blue-800">Registro macroscópico vinculado</p><p className="break-all font-mono text-xs text-slate-600">{state.macro.ref}</p></div>
    {active&&<div className="flex flex-wrap items-center gap-3"><label className={checkClass}><input type="checkbox" checked={blockIdentity} onChange={e=>setBlockIdentity(e.target.checked)}/> Identificação do bloco conferida</label><button type="button" className={primary} disabled={!blockIdentity||summary.blocks>=20} onClick={()=>{act('create_path_block','TECNICO',{identityConfirmed:blockIdentity});setBlockIdentity(false)}}>+ Criar bloco fictício</button></div>}
    <div className="grid gap-3 xl:grid-cols-2">{state.blocks.map(b=><BlockCard block={b} key={b.ref} active={active} onAction={act}/>)}</div>
    {active&&<div className="rounded-xl border border-slate-200 p-3"><h4 className="font-semibold">Registro microscópico</h4><p className="mt-1 text-xs text-slate-500">Todos os blocos devem estar processados e suas lâminas conferidas. Ao registrar, os vínculos desta cadeia demonstrativa não poderão ser alterados.</p><label className={checkClass+' mt-3'}><input type="checkbox" checked={microConfirmed} disabled={!slidesReady} onChange={e=>setMicroConfirmed(e.target.checked)}/> Registro microscópico fictício conferido</label><button type="button" className={primary+' mt-2'} disabled={!slidesReady||!microConfirmed} onClick={()=>act('record_path_microscopy','TECNICO',{recordConfirmed:microConfirmed})}>Registrar microscopia fictícia</button></div>}
    {summary.ready&&<div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800"><p className="font-semibold">Cadeia demonstrativa concluída</p><p className="break-all font-mono text-xs">{state.microscopy.ref}</p><p className="mt-1">Controle final da bancada continua obrigatório.</p></div>}
    </div>}
    {state?.events.length>0&&<div className="mt-4"><h4 className="text-sm font-semibold">Histórico histológico</h4><ul className="mt-2 divide-y text-xs">{state.events.map((e,i)=><li className="space-y-1 py-2" key={i}><p className="font-medium">{eventLabel[e.action]}{typeof e.detail.passed==='boolean'?' · '+(e.detail.passed?'Aprovada':'Reprovada'):''} · {e.actor} · {e.at}</p><p className="break-all text-slate-500">{e.detail.slideRef??e.detail.blockRef??e.detail.ref}</p></li>)}</ul></div>}
  </DiagnosticsPanel>
}
