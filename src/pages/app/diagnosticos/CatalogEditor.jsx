import { diagnosticsFieldClass, diagnosticsPrimaryButtonClass, diagnosticsSecondaryButtonClass } from './DiagnosticsUI.jsx'
import { useState } from 'react'
import { FIELD_TYPES, SPECIALTIES } from '../../../lib/diagnosticos/domain.js'
import { approveCatalogDraft, listCatalog, saveCatalogDraft } from '../../../lib/diagnosticos/catalog.js'
import ResultFields from './ResultFields.jsx'

const fieldClass=diagnosticsFieldClass
const button=diagnosticsSecondaryButtonClass
const primary=diagnosticsPrimaryButtonClass
const TYPES={text:'Texto curto',textarea:'Texto longo',number:'Número',choice:'Seleção única',multichoice:'Seleção múltipla',boolean:'Sim / Não'}
const initial=()=>({id:'',name:'',specialty:'LIS',workflow:'sample',fields:[{id:'campo1',label:'',type:'text',required:true}],prices:{PARTICULAR:1000,CONVENIO:1000,SUS:1000}})
export default function CatalogEditor({state,onChange,context}) {
  const [draft,setDraft]=useState(initial)
  const [editing,setEditing]=useState(false)
  const [preview,setPreview]=useState({})
  const [message,setMessage]=useState('')
  const [error,setError]=useState('')
  const entries=listCatalog(state,context('ADMIN_CONFIG'))
  const patch=values=>{setDraft(old=>({...old,...values}));setPreview({});setMessage('')}
  function edit(entry) {
    const v=entry.versions.at(-1),ex=v.exam
    setDraft({id:ex.id,name:ex.name,specialty:ex.specialty,workflow:ex.workflow,fields:structuredClone(ex.template.fields),prices:{...v.prices}})
    setEditing(true);setPreview({});setError('');setMessage('')
  }
  function reset(){setDraft(initial());setEditing(false);setPreview({});setError('');setMessage('')}
  function save(){
    if(!editing&&entries.some(e=>e.id===draft.id)){setError('Identificador já utilizado. Selecione o exame existente para editar.');return}
    try { const next=saveCatalogDraft(state,draft,context('ADMIN_CONFIG'),state.revision);onChange(next);setEditing(true);setMessage('Rascunho salvo. O modelo precisa de uma revisão simulada independente.');setError('') }
    catch(e){setError(e.message);setMessage('')}
  }
  function approve(id){
    try{onChange(approveCatalogDraft(state,id,context('REVISOR'),state.revision));setMessage('Versão salva aprovada para uso exclusivamente demonstrativo na recepção.');setError('')}
    catch(e){setError(e.message);setMessage('')}
  }
  function updateField(index,values){patch({fields:draft.fields.map((f,i)=>i===index?{...f,...values}:f)})}
  function move(index,delta){const fields=[...draft.fields];const other=index+delta;if(other<0||other>=fields.length)return;[fields[index],fields[other]]=[fields[other],fields[index]];patch({fields})}
  function addField(){let n=1;while(draft.fields.some(f=>f.id==='campo'+n))n++;patch({fields:[...draft.fields,{id:'campo'+n,label:'',type:'text',required:true}]})}
  return <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 text-gray-900">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-semibold">Catálogo e editor de modelos</h2><button className={button} onClick={reset}>Novo exame</button></div>
    <p className="text-sm text-gray-600">Somente configurações fictícias. Não cadastre parâmetros clínicos reais. A aprovação aqui é uma simulação, não assinatura profissional.</p>
    <div className="grid gap-5 lg:grid-cols-3">
      <aside className="space-y-2"><h3 className="font-semibold">Exames cadastrados ({entries.length})</h3>{entries.map(e=>{const v=e.versions.at(-1);return <div className="rounded border p-3 text-sm" key={e.id}><button className="block w-full text-left font-medium text-blue-800" onClick={()=>edit(e)}>{v.exam.name}</button><p>{v.exam.specialty} · v{v.exam.catalogVersion} · {v.status==='draft'?'Rascunho':'Demo aprovada'}</p><p className="text-xs text-gray-500">{e.versions.map(x=>'v'+x.exam.catalogVersion+' '+(x.status==='draft'?'rascunho':'demo')).join(' · ')}</p>{v.status==='draft'&&<button type="button" className={button+' mt-2'} onClick={()=>approve(e.id)}>Revisar versão salva (simulação)</button>}</div>})}</aside>
      <div className="space-y-4 lg:col-span-2">
        <div className="grid gap-3 sm:grid-cols-2">
          <label>Identificador<input className={fieldClass} maxLength={56} disabled={editing} value={draft.id} placeholder="exame-demo" onChange={e=>patch({id:e.target.value})}/></label>
          <label>Nome do exame<input className={fieldClass} value={draft.name} maxLength={160} onChange={e=>patch({name:e.target.value})}/></label>
          <label>Especialidade<select className={fieldClass} disabled={editing} value={draft.specialty} onChange={e=>{const specialty=e.target.value;patch({specialty,workflow:['LIS','PATOLOGIA'].includes(specialty)?'sample':specialty==='RIS'?'study':'procedure'})}}>{SPECIALTIES.map(s=><option key={s}>{s}</option>)}</select></label>
          <label>Fluxo<select className={fieldClass} value={draft.workflow} onChange={e=>patch({workflow:e.target.value})}><option value="sample">Amostra</option><option value="study">Estudo de imagem</option><option value="procedure">Procedimento</option></select></label>
        </div>
        <div className="grid gap-2 sm:grid-cols-3">{Object.entries(draft.prices).map(([payer,cents])=><label key={payer} className="text-sm">{payer} (centavos fictícios)<input className={fieldClass} type="number" min="0" step="1" value={cents} onChange={e=>patch({prices:{...draft.prices,[payer]:e.target.value===''?'':Number(e.target.value)}})}/></label>)}</div>
        <div className="flex items-center justify-between"><h3 className="font-semibold">Campos do formulário</h3><button className={button} onClick={addField} disabled={draft.fields.length>=80}>Adicionar campo</button></div>
        {draft.fields.map((f,i)=><div className="space-y-2 rounded border p-3" key={i}>
          <div className="grid gap-2 sm:grid-cols-2"><label className="text-sm">Identificador<input className={fieldClass} value={f.id} onChange={e=>updateField(i,{id:e.target.value})}/></label><label className="text-sm">Rótulo<input className={fieldClass} value={f.label} onChange={e=>updateField(i,{label:e.target.value})}/></label></div>
          <label className="text-sm">Tipo<select className={fieldClass} value={f.type} onChange={e=>updateField(i,{type:e.target.value,options:['Opção A','Opção B'],unit:''})}>{FIELD_TYPES.map(type=><option key={type} value={type}>{TYPES[type]}</option>)}</select></label>
          {['choice','multichoice'].includes(f.type)&&<label className="block text-sm">Opções (uma por linha)<textarea className={fieldClass} rows={3} value={(f.options??[]).join('\n')} onChange={e=>updateField(i,{options:e.target.value.split('\n')})}/></label>}
          {f.type==='number'&&<label className="block text-sm">Unidade demonstrativa<input className={fieldClass} maxLength={40} value={f.unit??''} onChange={e=>updateField(i,{unit:e.target.value})}/></label>}
          <div className="flex flex-wrap items-center gap-2"><label className="mr-auto flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(f.required)} onChange={e=>updateField(i,{required:e.target.checked})}/>Obrigatório</label><button className={button} disabled={i===0} onClick={()=>move(i,-1)}>Subir</button><button className={button} disabled={i===draft.fields.length-1} onClick={()=>move(i,1)}>Descer</button><button className={button+' text-red-700'} onClick={()=>patch({fields:draft.fields.filter((_,j)=>i!==j)})}>Excluir</button></div>
        </div>)}
        <button className={primary} onClick={save}>Salvar rascunho</button>
        {error&&<p role="alert" className="rounded bg-red-50 p-2 text-sm text-red-900">{error}</p>}
        {message&&<p role="status" className="rounded bg-blue-50 p-2 text-sm text-blue-900">{message}</p>}
        <div className="space-y-3 rounded-2xl border border-blue-100 bg-blue-50 p-4"><h3 className="font-semibold">Prévia interativa do formulário</h3><ResultFields fields={draft.fields.filter((f,i,a)=>f.id&&a.findIndex(x=>x.id===f.id)===i)} values={preview} onChange={(id,v)=>setPreview(old=>({...old,[id]:v}))}/><p className="text-xs text-gray-600">Prévia sem laudo ou resultado persistido.</p></div>
      </div>
    </div>
  </section>
}
