import { useEffect, useState } from 'react'
import { Search, Loader2, X } from 'lucide-react'
import { clinicFieldClass, clinicSecondaryButtonClass } from './ClinicUI'
import { supabase } from '../../lib/supabase/client'
import { buscarProcedimentosTuss } from '../../services/clinicaTissRuntimeService'

const tableLabel=t=>t==='00'?'00 · Própria da operadora':t==='22'?'22 · TUSS':t
const tableCode=v=>String(v??'22').padStart(2,'0')
const keyOf=r=>tableCode(r.tabela)+':'+r.codigo+':'+String(r.descricao||'').trim().toLowerCase()
export default function ClinicProcedurePicker({tenantId,unidadeId,convenioId,value,onChange,disabled=false}){
 const [term,setTerm]=useState('')
 const [source,setSource]=useState('contrato')
 const [filter,setFilter]=useState('todas')
 const [manual,setManual]=useState(false)
 const [result,setResult]=useState({rows:[],loading:false,error:''})
 const tabela=tableCode(value?.tabela)
 const selected=Boolean(value?.codigo&&value?.descricao)
 useEffect(()=>{setTerm('');setSource('contrato');setFilter('todas');setManual(false)},[tenantId,unidadeId,convenioId])
 useEffect(()=>{
  let active=true
  setResult({rows:[],loading:false,error:''})
  if(disabled||manual||selected||!tenantId||!convenioId||!unidadeId)return
  if(source==='tuss'&&term.trim().length<2)return
  setResult({rows:[],loading:true,error:''})
  const timer=window.setTimeout(async()=>{
   try{
    let rows
    if(source==='tuss'){
     const r=await buscarProcedimentosTuss({busca:term.trim(),pagina:1})
     rows=(r.itens||[]).map(i=>({codigo:String(i.codigo),descricao:i.descricao||i.display,tabela:'22'}))
    }else{
     const tables=filter==='todas'?['00','22']:[filter]
     const responses=await Promise.all(tables.map(async t=>{
      const {data,error}=await supabase.rpc('clinica_buscar_itens_tuss_contrato',{p_tenant_id:tenantId,p_convenio_id:convenioId,p_unidade_id:unidadeId,p_tabela_tuss:Number(t),p_busca:term.trim(),p_limit:50})
      if(error)throw error
      return (data||[]).filter(i=>tableCode(i.tabela_tuss)===t).map(i=>({codigo:String(i.codigo),descricao:i.descricao,tabela:t,tabelaNome:i.tabela_nome}))
     }))
     // Os códigos operacionais de sessões são cadastrados por convênio/CBO,
     // fora do catálogo comercial de precificação. Incluí-los na mesma busca
     // permite registrar a autorização sem duplicar o de-para comercial.
     const {data:sessionCodes,error:sessionCodesError}=await supabase
      .from('clinica_convenio_cbo_codigos')
      .select('cbo,tipo_agendamento,codigo_tabela,codigo_tuss,descricao')
      .eq('tenant_id',tenantId)
      .eq('convenio_id',convenioId)
      .or(`unidade_id.is.null,unidade_id.eq.${unidadeId}`)
      .eq('tipo_agendamento','terapia')
      .eq('ativo',true)
     if(sessionCodesError)throw sessionCodesError
     const search=term.trim().toLocaleLowerCase('pt-BR')
     const configured=(sessionCodes||[])
      .filter(i=>i.codigo_tuss&&i.descricao&&tables.includes(tableCode(i.codigo_tabela)))
      .filter(i=>!search||String(i.codigo_tuss).toLocaleLowerCase('pt-BR').includes(search)||String(i.descricao).toLocaleLowerCase('pt-BR').includes(search)||String(i.cbo||'').includes(search))
      .map(i=>({codigo:String(i.codigo_tuss),descricao:i.descricao,tabela:tableCode(i.codigo_tabela),tabelaNome:'Código de sessão · CBO '+i.cbo}))
     rows=[...responses.flat(),...configured]
    }
    if(active)setResult({rows:[...new Map(rows.filter(i=>i.codigo&&i.descricao).map(i=>[keyOf(i),i])).values()],loading:false,error:''})
   }catch(e){if(active)setResult({rows:[],loading:false,error:e.message||'Falha ao consultar o catálogo.'})}
  },250)
  return()=>{active=false;window.clearTimeout(timer)}
 },[tenantId,unidadeId,convenioId,term,source,filter,manual,selected,disabled])
 const clear=()=>{onChange({...value,codigo:'',descricao:''});setTerm('');setManual(false)}
 const choose=row=>{onChange({...value,tabela:row.tabela,codigo:row.codigo,descricao:row.descricao});setTerm('')}
 if(disabled)return <div className="rounded-lg bg-slate-50 p-2 text-xs"><p className="font-semibold">{tableLabel(tabela)} · {value?.codigo||'—'}</p><p>{value?.descricao||'—'}</p></div>
 if(!convenioId||!unidadeId)return <p className="text-xs text-amber-700">Selecione o plano e a unidade para carregar os procedimentos.</p>
 return <div className="space-y-2">
  {selected&&!manual?<div className="flex items-start justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50/40 p-3"><div><p className="text-xs font-bold text-blue-800">{tableLabel(tabela)} · {value.codigo}</p><p className="mt-1 text-sm font-semibold">{value.descricao}</p></div><button type="button" onClick={clear} className={clinicSecondaryButtonClass} aria-label="Trocar procedimento"><X className="h-4 w-4"/>Trocar</button></div>:<>
  <div className="flex flex-wrap items-center gap-2">
   <button type="button" className={clinicSecondaryButtonClass+(source==='contrato'&&!manual?' !border-blue-300 !text-blue-700':'')} onClick={()=>{setManual(false);setSource('contrato')}}>Procedimentos do contrato</button>
   <button type="button" className={clinicSecondaryButtonClass+(source==='tuss'&&!manual?' !border-blue-300 !text-blue-700':'')} onClick={()=>{setManual(false);setSource('tuss')}}>Catálogo TUSS</button>
   <button type="button" className="text-xs font-semibold text-slate-600 underline" onClick={()=>setManual(v=>!v)}>{manual?'Voltar à busca':'Código externo'}</button>
  </div>
  {manual?<div className="grid gap-2 sm:grid-cols-3"><label className="text-xs font-semibold">Tabela<select className={clinicFieldClass+' mt-1'} value={tabela} onChange={e=>onChange({...value,tabela:e.target.value,codigo:'',descricao:''})}>{[...new Set(['00','22',tabela])].map(t=><option key={t} value={t}>{tableLabel(t)}</option>)}</select></label><label className="text-xs font-semibold">Código<input required maxLength={30} className={clinicFieldClass+' mt-1'} value={value?.codigo||''} onChange={e=>onChange({...value,codigo:e.target.value})}/></label><label className="text-xs font-semibold">Descrição<input required maxLength={500} className={clinicFieldClass+' mt-1'} value={value?.descricao||''} onChange={e=>onChange({...value,descricao:e.target.value})}/></label><p className="sm:col-span-3 text-xs text-amber-700">Use somente código e descrição do documento real da operadora.</p></div>:<>
   <div className="flex flex-wrap gap-2"><label className="relative min-w-[160px] flex-1"><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400"/><input aria-label="Buscar procedimento por código ou descrição" className={clinicFieldClass+' pl-9'} value={term} onChange={e=>setTerm(e.target.value)} placeholder="Buscar código ou descrição..."/></label>{source==='contrato'&&<select aria-label="Filtrar tabela" className={clinicFieldClass+' max-w-[180px]'} value={filter} onChange={e=>setFilter(e.target.value)}><option value="todas">Todas (00 e 22)</option><option value="00">00 — Própria</option><option value="22">22 — TUSS</option></select>}</div>
   {result.loading?<p className="flex items-center gap-2 text-xs text-slate-500"><Loader2 className="h-4 w-4 animate-spin"/>Consultando procedimentos...</p>:result.error?<p role="alert" className="text-xs text-rose-700">{result.error}</p>:result.rows.length?<div className="max-h-52 overflow-y-auto rounded-lg border border-slate-200 bg-white">{result.rows.map(row=><button type="button" key={keyOf(row)} onClick={()=>choose(row)} className="block w-full border-b border-slate-100 px-3 py-2 text-left last:border-0 hover:bg-blue-50 focus-visible:bg-blue-50"><span className="text-[11px] font-bold text-blue-700">{tableLabel(row.tabela)} · {row.codigo}</span><span className="block text-xs font-semibold text-slate-800">{row.descricao}</span>{row.tabelaNome&&<span className="block text-[10px] text-slate-500">{row.tabelaNome}</span>}</button>)}</div>:<p className="text-xs text-slate-500">{source==='tuss'&&term.trim().length<2?'Digite ao menos 2 caracteres.':'Nenhum procedimento encontrado. Confira o contrato ou utilize outra fonte.'}</p>}
   {result.rows.length>=50&&<p className="text-xs text-slate-500">Refine a busca por código ou descrição para encontrar outros itens.</p>}
   <p className="text-xs text-slate-500">Código, tabela e descrição são preenchidos ao selecionar. Isso não confirma cobertura nem quantidade autorizada.</p>
  </>}
  </>}
 </div>
}
