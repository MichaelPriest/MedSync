import { useEffect, useMemo, useState } from 'react'
import { Ban, Pencil, RefreshCw, Save, Trash2, ShieldCheck } from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { swalConfirmText, swalPromptText } from '../../lib/swal'
import { ClinicLoading, ClinicEmptyState, ClinicStatusBadge, clinicFieldClass, clinicPrimaryButtonClass, clinicSecondaryButtonClass } from './ClinicUI'

const date=v=>v?String(v).slice(0,10):''
const displayDate=v=>v?date(v).split('-').reverse().join('/'):'—'
const labels={autorizada:'Autorizada',parcial:'Parcial',cancelada:'Cancelada',autorizado:'Autorizado',pendente:'Pendente',negado:'Negado',cancelado:'Cancelado'}
async function read(q){const {data,error}=await q;if(error)throw error;return data||[]}

export default function ClinicPatientTissAuthorizationManager({tenantId,pacienteId,unidadeId}){
 const [state,setState]=useState({loading:true,rows:[],items:[],events:[],error:''})
 const [refresh,setRefresh]=useState(0)
 const [form,setForm]=useState(null)
 const [busy,setBusy]=useState(false)
 const [message,setMessage]=useState('')
 useEffect(()=>{
  let active=true
  const load=async()=>{
   setState({loading:true,rows:[],items:[],events:[],error:''})
   const events=await read(supabase.from('clinica_autorizacoes_eventos').select('id,autorizacao_id,tipo,justificativa,actor_id,created_at').eq('tenant_id',tenantId).eq('paciente_id',pacienteId).order('created_at',{ascending:false}).limit(50))
   let q=supabase.from('clinica_atendimentos').select('id').eq('tenant_id',tenantId).eq('paciente_id',pacienteId)
   if(unidadeId)q=q.eq('unidade_id',unidadeId)
   const episodes=await read(q)
   if(!episodes.length)return {rows:[],items:[],events}
   const ids=episodes.map(x=>x.id)
   let rows=[]
   for(let i=0;i<ids.length;i+=100)rows=rows.concat(await read(supabase.from('clinica_autorizacoes_tiss').select('id,atendimento_id,numero_guia_operadora,senha_autorizacao,validade_senha,status,cobertura_inicio,cobertura_fim,created_at,updated_at').eq('tenant_id',tenantId).in('atendimento_id',ids.slice(i,i+100)).order('created_at',{ascending:false})))
   let items=[]
   for(let i=0;i<rows.length;i+=100)items=items.concat(await read(supabase.from('clinica_autorizacao_itens').select('id,autorizacao_id,codigo_tabela,codigo_procedimento,descricao,quantidade_solicitada,quantidade_autorizada,quantidade_utilizada,status,validade_ate').eq('tenant_id',tenantId).in('autorizacao_id',rows.slice(i,i+100).map(x=>x.id)).order('sequencia')))
   return {rows,items,events}
  }
  load().then(v=>{if(active)setState({...v,loading:false,error:''})}).catch(e=>{if(active)setState({loading:false,rows:[],items:[],events:[],error:e.message||'Falha ao carregar autorizações TISS.'})})
  return()=>{active=false}
 },[tenantId,pacienteId,unidadeId,refresh])
 const grouped=useMemo(()=>state.rows.map(a=>({...a,itens:state.items.filter(i=>i.autorizacao_id===a.id)})),[state])
 const startEdit=a=>{setMessage('');setForm({...a,itens:a.itens.map(i=>({...i}))})}
 const setItem=(id,key,value)=>setForm(old=>({...old,itens:old.itens.map(i=>i.id===id?{...i,[key]:value}:i)}))
 const save=async e=>{
  e.preventDefault();if(!form||busy)return
  if(form.cobertura_inicio&&form.cobertura_fim&&form.cobertura_inicio>form.cobertura_fim){setMessage('O início da cobertura não pode ser posterior ao fim.');return}
  if(form.itens.some(i=>Number(i.quantidade_autorizada)<Number(i.quantidade_utilizada))){setMessage('A quantidade autorizada não pode ser menor que a já utilizada.');return}
  setBusy(true);setMessage('')
  try{
   const {error}=await supabase.rpc('clinica_gerenciar_autorizacao_tiss',{p_tenant_id:tenantId,p_autorizacao_id:form.id,p_acao:'atualizar',p_dados:{numero_guia_operadora:form.numero_guia_operadora||'',senha_autorizacao:form.senha_autorizacao||'',validade_senha:form.validade_senha||'',cobertura_inicio:form.cobertura_inicio||'',cobertura_fim:form.cobertura_fim||'',itens:form.itens.map(i=>({id:i.id,quantidade_autorizada:Number(i.quantidade_autorizada),validade_ate:i.validade_ate||'',status:i.status,descricao:i.descricao||''}))}})
   if(error)throw error
   setForm(null);setRefresh(x=>x+1);setMessage('Autorização atualizada. A alteração foi registrada na auditoria.')
  }catch(e){setMessage(e.message||'Não foi possível atualizar a autorização.')}finally{setBusy(false)}
 }
 const action=async(a,acao)=>{
  const reason=await swalPromptText(acao==='cancelar'?'Justificativa obrigatória para cancelar a autorização:':'Justificativa obrigatória para excluir a autorização:',{title:acao==='cancelar'?'Cancelar autorização':'Excluir autorização',confirmText:'Continuar',required:true})
  if(!reason?.trim())return
  if(acao==='excluir'&&!await swalConfirmText('Excluir definitivamente esta autorização? Só será permitido se não houver itens ou vínculos.',{title:'Confirmar exclusão',confirmText:'Excluir',danger:true}))return
  setBusy(true);setMessage('')
  try{
   const {error}=await supabase.rpc('clinica_gerenciar_autorizacao_tiss',{p_tenant_id:tenantId,p_autorizacao_id:a.id,p_acao:acao,p_dados:{justificativa:reason.trim()}})
   if(error)throw error
   setRefresh(x=>x+1);setMessage(acao==='cancelar'?'Autorização cancelada.':'Autorização excluída.')
  }catch(e){setMessage(e.message||'A operação não foi concluída. Verifique os vínculos e o histórico.')}finally{setBusy(false)}
 }
 if(state.loading)return <ClinicLoading label="Carregando autorizações TISS para gestão..."/>
 return <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
  <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-bold text-slate-900">Gestão das autorizações TISS</h3><p className="text-xs text-slate-500">Atualize dados e itens, cancele ou exclua somente quando não houver movimentação assistencial ou financeira.</p></div><button type="button" className={clinicSecondaryButtonClass} disabled={busy} onClick={()=>setRefresh(x=>x+1)}><RefreshCw className="h-4 w-4"/>Atualizar</button></div>
  {message&&<p role="status" className="rounded-lg bg-blue-50 p-3 text-sm break-words">{message}</p>}
  {state.error?<p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{state.error}</p>:!grouped.length?<ClinicEmptyState title="Nenhuma autorização TISS encontrada" description="As autorizações vinculadas aos atendimentos deste paciente aparecerão aqui."/>:grouped.map(a=><article key={a.id} className="space-y-3 rounded-lg border border-slate-200 p-3">
   <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="font-semibold text-sm">Guia {a.numero_guia_operadora||'sem número informado'}</p><p className="text-xs text-slate-500">Validade: {displayDate(a.validade_senha)} · Cobertura: {a.cobertura_inicio?displayDate(a.cobertura_inicio)+' a '+displayDate(a.cobertura_fim):'não informada'}</p></div><ClinicStatusBadge tone={a.status==='autorizada'?'emerald':a.status==='parcial'?'amber':'rose'}>{labels[a.status]||a.status}</ClinicStatusBadge></div>
   <div className="overflow-x-auto"><table className="w-full text-xs"><thead><tr className="bg-slate-50 text-left"><th className="p-2">Procedimento</th><th className="p-2">Solicitada</th><th className="p-2">Autorizada</th><th className="p-2">Utilizada</th><th className="p-2">Status</th></tr></thead><tbody>{a.itens.map(i=><tr key={i.id} className="border-t"><td className="p-2">{i.codigo_tabela} · {i.codigo_procedimento} — {i.descricao||'—'}</td><td className="p-2">{i.quantidade_solicitada}</td><td className="p-2">{i.quantidade_autorizada}</td><td className="p-2">{i.quantidade_utilizada}</td><td className="p-2">{labels[i.status]||i.status}</td></tr>)}</tbody></table></div>
   <div className="flex flex-wrap gap-2">{['autorizada','parcial'].includes(a.status)&&<><button type="button" className={clinicSecondaryButtonClass} disabled={busy} onClick={()=>startEdit(a)}><Pencil className="h-4 w-4"/>Atualizar</button><button type="button" className={clinicSecondaryButtonClass+' text-rose-700'} disabled={busy} onClick={()=>void action(a,'cancelar')}><Ban className="h-4 w-4"/>Cancelar</button></>}{!a.itens.length&&<button type="button" className={clinicSecondaryButtonClass+' text-rose-700'} disabled={busy} onClick={()=>void action(a,'excluir')}><Trash2 className="h-4 w-4"/>Excluir</button>}</div>
  </article>)}
  {form&&<form onSubmit={save} className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/30 p-4">
   <h4 className="font-semibold">Atualizar autorização TISS</h4>
   <div className="grid gap-3 sm:grid-cols-2">
    <label className="text-xs font-semibold">Número da guia operadora<input className={clinicFieldClass+' mt-1'} maxLength={100} value={form.numero_guia_operadora||''} onChange={e=>setForm(v=>({...v,numero_guia_operadora:e.target.value}))}/></label>
    <label className="text-xs font-semibold">Senha de autorização<input className={clinicFieldClass+' mt-1'} maxLength={100} value={form.senha_autorizacao||''} onChange={e=>setForm(v=>({...v,senha_autorizacao:e.target.value}))}/></label>
    <label className="text-xs font-semibold">Validade da senha<input type="date" className={clinicFieldClass+' mt-1'} value={date(form.validade_senha)} onChange={e=>setForm(v=>({...v,validade_senha:e.target.value}))}/></label>
    <label className="text-xs font-semibold">Cobertura inicial<input type="date" className={clinicFieldClass+' mt-1'} value={date(form.cobertura_inicio)} onChange={e=>setForm(v=>({...v,cobertura_inicio:e.target.value}))}/></label>
    <label className="text-xs font-semibold">Cobertura final<input type="date" className={clinicFieldClass+' mt-1'} value={date(form.cobertura_fim)} onChange={e=>setForm(v=>({...v,cobertura_fim:e.target.value}))}/></label>
   </div>
   {form.itens.map(i=><div key={i.id} className="grid gap-2 rounded-lg border border-slate-200 bg-white p-3 sm:grid-cols-4"><div className="sm:col-span-2"><p className="text-xs font-semibold">{i.codigo_tabela} · {i.codigo_procedimento}</p><p className="text-xs text-slate-500">{i.descricao}</p><p className="text-[11px] text-slate-500">Utilizada: {i.quantidade_utilizada} · Solicitada: {i.quantidade_solicitada}</p></div><label className="text-xs font-semibold">Quantidade autorizada<input type="number" min={i.quantidade_utilizada} max={i.quantidade_solicitada} step="1" className={clinicFieldClass+' mt-1'} value={i.quantidade_autorizada} onChange={e=>setItem(i.id,'quantidade_autorizada',e.target.value)}/></label><label className="text-xs font-semibold">Validade do item<input type="date" className={clinicFieldClass+' mt-1'} value={date(i.validade_ate)} onChange={e=>setItem(i.id,'validade_ate',e.target.value)}/></label></div>)}
   <div className="flex justify-end gap-2"><button type="button" className={clinicSecondaryButtonClass} disabled={busy} onClick={()=>setForm(null)}>Fechar</button><button type="submit" className={clinicPrimaryButtonClass} disabled={busy}><Save className="h-4 w-4"/>{busy?'Salvando...':'Salvar alterações'}</button></div>
  </form>}
  {state.events.length>0&&<details className="rounded-lg border border-slate-200 p-3"><summary className="cursor-pointer text-sm font-semibold">Histórico de alterações ({state.events.length})</summary><div className="mt-2 space-y-2">{state.events.map(ev=><div key={ev.id} className="border-t border-slate-100 pt-2 text-xs"><p className="font-semibold">{({tiss_atualizada:'Autorização TISS atualizada',tiss_cancelada:'Autorização TISS cancelada',tiss_excluida:'Autorização TISS excluída',previa_excluida:'Rascunho de autorização prévia excluído'})[ev.tipo]||ev.tipo} · {new Date(ev.created_at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})}</p><p className="text-slate-500">Responsável: {ev.actor_id} · ID: {ev.autorizacao_id}</p>{ev.justificativa&&<p className="mt-1">Justificativa: {ev.justificativa}</p>}</div>)}</div></details>}
  <p className="text-xs text-slate-500 flex items-start gap-2"><ShieldCheck className="h-4 w-4 shrink-0"/>O banco bloqueia alterações que reduzam saldo reservado, removam procedimentos já utilizados ou afetem guias e faturamento. Exclusão definitiva fica disponível apenas para autorizações sem itens ou vínculos.</p>
 </section>
}
