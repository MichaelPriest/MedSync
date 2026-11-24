import { useEffect, useState } from 'react'
import { ClinicCombobox, clinicFieldClass, clinicSecondaryButtonClass } from './ClinicUI'
import { supabase } from '../../lib/supabase/client'
import { buscarProcedimentosTuss } from '../../services/clinicaTissRuntimeService'

// Preferir de/para contratado da operadora; TUSS 22 oficial é alternativa de catálogo,
// nunca confirmação de preço, cobertura ou autorização.
export default function ClinicProcedurePicker({tenantId,unidadeId,convenioId,value,onChange,disabled=false}){
 const [term,setTerm]=useState('')
 const [source,setSource]=useState('contrato')
 const [manual,setManual]=useState(false)
 const [result,setResult]=useState({rows:[],loading:false,error:''})
 const tabela=String(value?.tabela||'22').padStart(2,'0')
 useEffect(()=>{setTerm('');setSource('contrato');setManual(false)},[tenantId,unidadeId,convenioId,tabela])
 useEffect(()=>{
  let active=true
  setResult({rows:[],loading:false,error:''})
  if(disabled||manual||!tenantId||!convenioId||!unidadeId||!/^\d{2}$/.test(tabela))return
  if(source==='tuss'&&(tabela!=='22'||term.trim().length<2))return
  setResult({rows:[],loading:true,error:''})
  const timer=window.setTimeout(async()=>{
   try{
    let rows
    if(source==='tuss'){
     const r=await buscarProcedimentosTuss({busca:term.trim(),pagina:1})
     rows=(r.itens||[]).map(i=>({codigo:String(i.codigo),descricao:i.descricao||i.display,tabela:'22'}))
    }else{
     const {data,error}=await supabase.rpc('clinica_buscar_itens_tuss_contrato',{p_tenant_id:tenantId,p_convenio_id:convenioId,p_unidade_id:unidadeId,p_tabela_tuss:Number(tabela),p_busca:term.trim(),p_limit:50})
     if(error)throw error
     rows=(data||[]).map(i=>({codigo:String(i.codigo),descricao:i.descricao,tabela:String(i.tabela_tuss).padStart(2,'0'),tabelaNome:i.tabela_nome}))
    }
    if(active)setResult({rows:rows.filter(i=>i.codigo&&i.descricao&&i.tabela===tabela),loading:false,error:''})
   }catch(e){if(active)setResult({rows:[],loading:false,error:e.message||'Falha ao consultar o catálogo.'})}
  },250)
  return()=>{active=false;window.clearTimeout(timer)}
 },[tenantId,unidadeId,convenioId,tabela,term,source,manual,disabled])
 const selected=value?.codigo&&value?.descricao?{value:value.codigo,label:value.codigo+' · '+value.descricao}:null
 const options=result.rows.map(i=>({value:i.codigo,label:i.codigo+' · '+i.descricao,description:i.tabelaNome,row:i}))
 if(selected&&!options.some(o=>o.value===selected.value))options.unshift({...selected,description:'Registro atual'})
 const clear=()=>onChange({...value,codigo:'',descricao:''})
 return <div className="space-y-2">
  <label className="block text-xs font-semibold">Tabela de procedimento
   <select className={clinicFieldClass+' mt-1'} disabled={disabled} value={tabela} onChange={e=>onChange({...value,tabela:e.target.value,codigo:'',descricao:''})}>
    {[...new Set(['00','22',tabela])].map(t=><option key={t} value={t}>{t==='00'?'00 — Tabela própria da operadora':t==='22'?'22 — Procedimentos TUSS':t}</option>)}
   </select>
  </label>
  {disabled?<p className="rounded-lg bg-slate-50 p-2 text-xs">{value?.codigo||'—'} · {value?.descricao||'—'}</p>:<>
   {!convenioId||!unidadeId?<p className="text-xs text-amber-700">Selecione o plano e a unidade para consultar os procedimentos contratados.</p>:<>
    <div className="flex flex-wrap gap-2"><button type="button" className={clinicSecondaryButtonClass} onClick={()=>{setManual(false);setSource('contrato')}}>Tabela contratada</button>{tabela==='22'&&<button type="button" className={clinicSecondaryButtonClass} onClick={()=>{setManual(false);setSource('tuss')}}>Catálogo TUSS</button>}<button type="button" className={clinicSecondaryButtonClass} onClick={()=>setManual(v=>!v)}>{manual?'Voltar ao catálogo':'Informar código manualmente'}</button></div>
    {manual?<div className="grid gap-2 sm:grid-cols-2"><label className="text-xs font-semibold">Código<input required maxLength={30} className={clinicFieldClass+' mt-1'} value={value?.codigo||''} onChange={e=>onChange({...value,codigo:e.target.value})}/></label><label className="text-xs font-semibold">Descrição<input required maxLength={500} className={clinicFieldClass+' mt-1'} value={value?.descricao||''} onChange={e=>onChange({...value,descricao:e.target.value})}/></label><p className="sm:col-span-2 text-xs text-amber-700">Use apenas se o código constar na autorização ou documento real da operadora e não estiver no catálogo.</p></div>:<>
     <label className="block text-xs font-semibold">Buscar {source==='contrato'?'no contrato vigente':'no catálogo oficial'}<input className={clinicFieldClass+' mt-1'} value={term} onChange={e=>setTerm(e.target.value)} placeholder="Código ou descrição"/></label>
     <ClinicCombobox value={value?.codigo||''} options={options} placeholder={result.loading?'Consultando...':'Selecione o procedimento'} disabled={result.loading} onChange={(_,option)=>{if(option.row)onChange({...value,...option.row})}}/>
     {selected&&<button type="button" className="text-xs font-semibold text-blue-700" onClick={clear}>Trocar procedimento</button>}
     {result.error?<p role="alert" className="text-xs text-rose-700">{result.error}</p>:!result.loading&&!result.rows.length&&<p className="text-xs text-slate-500">{source==='tuss'&&term.trim().length<2?'Digite ao menos 2 caracteres.':'Nenhum procedimento encontrado nesta fonte.'}</p>}
     <p className="text-xs text-slate-500">O catálogo preenche código e descrição. Não confirma cobertura, quantidade autorizada ou valor.</p>
    </>}
   </>}
  </>}
 </div>
}
