// Synthetic anatomic pathology traceability. No clinical grossing, histology,
// staining, microscopy interpretation, real material or medical instructions.
import { currentSpecimen } from './laboratory.js'
const fail=code=>{throw new Error(code)}
export const PATHOLOGY_ACTIONS=Object.freeze(['record_path_macro','create_path_block','process_path_block','create_path_slide','check_path_slide','record_path_microscopy'])
export const DEMO_STAINS=Object.freeze(['DEMO-COLORACAO-A','DEMO-COLORACAO-B'])
const isPath=item=>item?.simulated===true&&item.exam?.specialty==='PATOLOGIA'&&item.exam.workflow==='sample'
const blockComplete=b=>Boolean(b.process&&b.slides.length&&b.slides.every(s=>s.checks.at(-1)?.passed===true))
export function pathologySummary(item){
  const state=isPath(item)?item.pathology:null
  const blocks=state?.blocks??[]
  const slides=blocks.flatMap(b=>b.slides)
  return {blocks:blocks.length,processed:blocks.filter(b=>b.process).length,slides:slides.length,approvedSlides:slides.filter(s=>s.checks.at(-1)?.passed===true).length,
    macroRecorded:Boolean(state?.macro),microscopyRecorded:Boolean(state?.microscopy),ready:Boolean(state?.macro&&state?.microscopy&&blocks.length&&blocks.every(blockComplete))}
}
export function applyPathologyAction(item,{action,actor,at,evidence={}}){
  if(!isPath(item)||item.status!=='received'||!PATHOLOGY_ACTIONS.includes(action))fail('FLUXO_PATOLOGIA_INVALIDO')
  const sample=currentSpecimen(item)
  if(sample?.state!=='accepted'||!sample.bench||evidence.sampleId!==sample.id)fail('MATERIAL_PATOLOGIA_DIVERGENTE')
  if(sample.quality.length)fail('PATOLOGIA_CONTROLE_FINAL_INICIADO')
  const state=structuredClone(item.pathology??{sampleId:sample.id,macro:null,blocks:[],microscopy:null,events:[]})
  if(state.sampleId!==sample.id)fail('MATERIAL_PATOLOGIA_DIVERGENTE')
  if(!actor||!Number.isFinite(Date.parse(at))||Date.parse(at)<Math.max(Date.parse(item.events.at(-1)?.at??at),Date.parse(item.lab.events.at(-1)?.at??at),Date.parse(state.events.at(-1)?.at??at)))fail('EVENTO_PATOLOGIA_FORA_DE_ORDEM')
  if(state.microscopy)fail('PATOLOGIA_MICROSCOPIA_REGISTRADA')
  let detail
  if(action==='record_path_macro'){
    if(state.macro||evidence.identityConfirmed!==true||!['DEMO-MACRO-A','DEMO-MACRO-B'].includes(evidence.recordCode))fail('MACROSCOPIA_INVALIDA')
    detail={ref:sample.id+':MACRO',recordCode:evidence.recordCode}
    state.macro={...detail,actor,at}
  }else{
    if(!state.macro)fail('MACROSCOPIA_OBRIGATORIA')
    if(action==='create_path_block'){
      if(state.blocks.length>=20||evidence.identityConfirmed!==true)fail('BLOCO_INVALIDO')
      detail={blockRef:sample.id+':B'+(state.blocks.length+1)}
      state.blocks.push({ref:detail.blockRef,actor,at,process:null,slides:[]})
    }else if(action==='record_path_microscopy'){
      if(!state.blocks.length||!state.blocks.every(blockComplete)||evidence.recordConfirmed!==true)fail('LAMINAS_PENDENTES')
      detail={ref:sample.id+':MICRO',blocks:state.blocks.length,slides:state.blocks.reduce((n,b)=>n+b.slides.length,0)}
      state.microscopy={...detail,actor,at}
    }else{
      const block=state.blocks.find(b=>b.ref===evidence.blockRef)
      if(!block)fail('BLOCO_DIVERGENTE')
      if(action==='process_path_block'){
        if(block.process||evidence.processConfirmed!==true)fail('PROCESSAMENTO_INVALIDO')
        detail={blockRef:block.ref}
        block.process={...detail,actor,at}
      }else if(action==='create_path_slide'){
        if(!block.process||block.slides.length>=10||!DEMO_STAINS.includes(evidence.stain)||evidence.identityConfirmed!==true)fail('LAMINA_INVALIDA')
        detail={blockRef:block.ref,slideRef:block.ref+':L'+(block.slides.length+1),stain:evidence.stain}
        block.slides.push({ref:detail.slideRef,stain:detail.stain,actor,at,checks:[]})
      }else if(action==='check_path_slide'){
        const slide=block.slides.find(s=>s.ref===evidence.slideRef)
        if(!slide||typeof evidence.passed!=='boolean'||slide.checks.at(-1)?.passed===true)fail('CONTROLE_LAMINA_INVALIDO')
        if([slide.actor,block.actor,block.process?.actor].includes(actor))fail('CONTROLE_LAMINA_EXIGE_OUTRO_ATOR')
        if(slide.checks.at(-1)?.passed===false&&evidence.passed&&evidence.corrected!==true)fail('ACAO_CORRETIVA_LAMINA_OBRIGATORIA')
        detail={blockRef:block.ref,slideRef:slide.ref,passed:evidence.passed,sequence:slide.checks.length+1,...(slide.checks.at(-1)?.passed===false&&evidence.passed?{corrected:true}:{})}
        slide.checks.push({...detail,actor,at})
      }else fail('ACAO_PATOLOGIA_INVALIDA')
    }
  }
  state.events.push({action,sampleId:sample.id,actor,at,detail})
  return {...item,pathology:state}
}
export function pathologyQualityGuard(item,at){
  if(!isPath(item))return
  if(!pathologySummary(item).ready||item.pathology.sampleId!==currentSpecimen(item)?.id)fail('CADEIA_PATOLOGIA_PENDENTE')
  if(Date.parse(at)<Date.parse(item.pathology.events.at(-1).at))fail('EVENTO_PATOLOGIA_FORA_DE_ORDEM')
}
export function pathologyEvidence(item,next,at,evidence){
  if(!isPath(item)||next!=='executed')return evidence
  pathologyQualityGuard(item,at)
  const summary=pathologySummary(item)
  return {...evidence,executionRef:item.pathology.microscopy.ref,pathology:{sampleId:item.pathology.sampleId,macroRef:item.pathology.macro.ref,microscopyRef:item.pathology.microscopy.ref,blocks:summary.blocks,slides:summary.slides,simulated:true}}
}
