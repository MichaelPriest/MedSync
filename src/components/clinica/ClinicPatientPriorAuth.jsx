import { useEffect, useState } from 'react'
import ClinicProcedurePicker from './ClinicProcedurePicker'
import ClinicPriorAuthElectronic from './ClinicPriorAuthElectronic'
import { Plus, RefreshCw, FileText, Pencil, Link2, CalendarDays, Paperclip, Trash2, Ban } from 'lucide-react'
import { GuiaAutorizadaIcon } from '../layout/MedSyncTissIcons'
import { supabase } from '../../lib/supabase/client'
import { swalConfirmText, swalPromptText } from '../../lib/swal'
import { uploadAnexoClinica } from '../../services/clinicaTissRuntimeService'
import ClinicAuthorizationAttachments from './ClinicAuthorizationAttachments'
import { ClinicCombobox, ClinicEmptyState, ClinicLoading, ClinicStatusBadge, clinicFieldClass, clinicPrimaryButtonClass, clinicSecondaryButtonClass } from './ClinicUI'
const labels={rascunho:'Rascunho',solicitada:'Solicitada',retorno_registrado:'Retorno registrado',negada:'Negada',cancelada:'Cancelada',vinculada:'Vinculada ao TISS'}
const next={rascunho:['rascunho','solicitada','cancelada'],solicitada:['solicitada','retorno_registrado','negada','cancelada'],retorno_registrado:['retorno_registrado','vinculada','cancelada'],negada:['cancelada'],cancelada:[],vinculada:[]}
const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})
const date=v=>v?v.slice(0,10).split('-').reverse().join('/'):'—'
const item=()=>({tabela:'22',codigo:'',descricao:'',solicitada:'',concedida:'0'})
const fresh=()=>({beneficiario_id:'',status:'rascunho',numero_guia_operadora:'',senha_autorizacao:'',protocolo:'',solicitado_em:'',retorno_em:'',validade_ate:'',cobertura_inicio:'',cobertura_fim:'',observacoes:'',itens:[item()]})
async function read(q){const {data,error}=await q;if(error)throw error;return data||[]}
async function all(q){let rows=[];for(let i=0;;i+=500){const chunk=await read(q.range(i,i+499));rows=rows.concat(chunk);if(chunk.length<500)return rows}}
const explainPriorAuthError = (error, fallback='Não foi possível concluir a operação.') => {
 const raw=String(error?.message||error?.details||error||'').trim()
 const code=String(error?.code||'')
 const normalized=raw.toLowerCase()
 let title='Não foi possível concluir'
 let message=fallback
 if(code==='23505'||/numero_ja_registrado_conferir|duplicate key|already exists|já cadastrad/.test(normalized)){
  title='Esta guia já está cadastrada'
  message='Já existe uma autorização com este número de guia para o beneficiário/plano selecionado. Para evitar duplicidade, localize o cadastro existente na lista, confira os dados e use “Atualizar”. Se for uma nova concessão, confirme com a operadora se o número da guia realmente é diferente.'
 }else if(code==='42501'||/row-level security|permission denied|not authorized|insufficient privilege/.test(normalized)){
  title='Acesso não permitido'
  message='Seu perfil não tem permissão para executar esta alteração neste registro ou unidade. Confira a unidade selecionada e solicite a revisão da permissão ao administrador.'
 }else if(code==='23514'||/check constraint|violates check/.test(normalized)){
  title='Dados fora das regras de validação'
  message='Um ou mais campos não atendem às regras do cadastro. Confira situação, datas, quantidades e vínculo do plano antes de salvar.'
 }else if(code==='23503'||/foreign key|violates.*constraint/.test(normalized)){
  title='Vínculo relacionado não encontrado'
  message='Um dos dados relacionados (paciente, plano, unidade ou autorização TISS) não está mais disponível. Atualize a tela e confira os vínculos selecionados.'
 }else if(code==='57014'||/statement timeout|timeout|timed out/.test(normalized)){
  title='A consulta demorou demais'
  message='O banco não concluiu a operação dentro do tempo limite. Aguarde alguns instantes, atualize a lista e tente novamente. Não repita o cadastro sem antes conferir se ele já foi salvo.'
 }else if(/failed to fetch|networkerror|fetch failed|network request failed/.test(normalized)){
  title='Falha de conexão'
  message='A comunicação com o servidor foi interrompida. Verifique sua conexão, atualize a lista e confira se a operação foi concluída antes de tentar novamente.'
 }else if(/jwt|token.*expired|session.*expired/.test(normalized)){
  title='Sua sessão expirou'
  message='Entre novamente no MedSync e repita a operação. Antes, confira se o registro já foi atualizado.'
 }
 return {title,message,detail:[code,raw,error?.details,error?.hint].filter(Boolean).join(' · ')}
}
const notifyError=(setMessage,error,fallback)=>setMessage({type:'error',...explainPriorAuthError(error,fallback)})

export default function ClinicPatientPriorAuth({tenantId,pacienteId,unidadeId}){
 const [state,setState]=useState({loading:true,rows:[],beneficios:[],error:''})
 const [refresh,setRefresh]=useState(0)
 const [form,setForm]=useState(null)
 const [saving,setSaving]=useState(false)
 const [message,setMessage]=useState('')
 const [anexoFile,setAnexoFile]=useState(null)
 const [filter,setFilter]=useState('abertas')
 const [searchText,setSearchText]=useState('')
 const [planFilter,setPlanFilter]=useState('todos')
 const [validityFilter,setValidityFilter]=useState('todas')
 const [links,setLinks]=useState({loading:false,rows:[],error:''})
 useEffect(()=>{
  let active=true
  if(!unidadeId)return undefined
  setState({loading:true,rows:[],beneficios:[],error:''})
  Promise.all([
   all(supabase.from('clinica_autorizacoes_previas').select('*').eq('tenant_id',tenantId).eq('paciente_id',pacienteId).eq('unidade_id',unidadeId).order('created_at',{ascending:false}).order('id')),
   read(supabase.from('clinica_beneficiarios').select('id,convenio_id,numero_carteira,plano,ativo,convenios(nome)').eq('tenant_id',tenantId).eq('paciente_id',pacienteId).or('unidade_id.is.null,unidade_id.eq.'+unidadeId).order('created_at',{ascending:false}))
  ]).then(([rows,beneficios])=>{if(active)setState({rows,beneficios,loading:false,error:''})}).catch(e=>{if(active)setState({rows:[],beneficios:[],loading:false,error:explainPriorAuthError(e,'Não foi possível carregar as autorizações.')})})
  return()=>{active=false}
 },[tenantId,pacienteId,unidadeId,refresh])
 useEffect(()=>{
  let active=true
  if(form?.status!=='vinculada'){setLinks({loading:false,rows:[],error:''});return undefined}
  setLinks({loading:true,rows:[],error:''})
  const load=async()=>{
   const episodes=await all(supabase.from('clinica_atendimentos').select('id').eq('tenant_id',tenantId).eq('paciente_id',pacienteId).eq('unidade_id',unidadeId).eq('beneficiario_id',form.beneficiario_id).order('id'))
   let rows=[]
   for(let i=0;i<episodes.length;i+=100)rows=rows.concat(await read(supabase.from('clinica_autorizacoes_tiss').select('id,numero_guia_operadora,validade_senha,status').eq('tenant_id',tenantId).in('atendimento_id',episodes.slice(i,i+100).map(a=>a.id)).eq('numero_guia_operadora',form.numero_guia_operadora).in('status',['autorizada','parcial'])))
   return rows
  }
  load().then(rows=>{if(active)setLinks({loading:false,rows,error:''})}).catch(e=>{if(active)setLinks({loading:false,rows:[],error:explainPriorAuthError(e,'Não foi possível consultar os vínculos TISS.')})})
  return()=>{active=false}
 },[tenantId,pacienteId,unidadeId,form?.status,form?.beneficiario_id,form?.numero_guia_operadora])
 const replaced=new Set(state.rows.map(r=>r.anterior_id).filter(Boolean))
 const current=state.rows.filter(r=>!replaced.has(r.id))
 const expiry=r=>r.validade_ate?Math.round((Date.parse(r.validade_ate)-Date.parse(today()))/86400000):null
 const due=current.filter(r=>['retorno_registrado','vinculada'].includes(r.status)&&expiry(r)!==null&&expiry(r)<=7)
 const normalizeSearch=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
 const rows=current.filter(r=>{
  const plan=state.beneficios.find(b=>b.id===r.beneficiario_id)
  const haystack=normalizeSearch([r.numero_guia_operadora,r.senha_autorizacao,r.protocolo,plan?.convenios?.nome,plan?.plano,plan?.numero_carteira,...(r.itens||[]).flatMap(i=>[i.codigo,i.descricao])].join(' '))
  const matchesSearch=!searchText.trim()||haystack.includes(normalizeSearch(searchText.trim()))
  const matchesPlan=planFilter==='todos'||r.beneficiario_id===planFilter
  const days=expiry(r)
  const matchesValidity=validityFilter==='todas'||validityFilter==='vencidas'&&days!==null&&days<0||validityFilter==='7dias'&&days!==null&&days>=0&&days<=7||validityFilter==='validas'&&days!==null&&days>7||validityFilter==='sem_data'&&days===null
  const matchesStatus=filter==='todas'||filter==='renovar'&&due.some(v=>v.id===r.id)||filter==='abertas'&&!['vinculada','cancelada','negada'].includes(r.status)||filter===r.status
  return matchesSearch&&matchesPlan&&matchesValidity&&matchesStatus
 })
 const activePlans=state.beneficios.filter(b=>b.ativo)
 const defaultPlan=activePlans.length===1?activePlans[0].id:''
 const selectedPlan=state.beneficios.find(b=>b.id===form?.beneficiario_id)
 const change=(k,v)=>setForm(old=>({...old,[k]:v}))
 const changePlan=v=>setForm(old=>({...old,beneficiario_id:v,itens:[item()]}))
 const changeItem=(index,k,v)=>setForm(old=>({...old,itens:old.itens.map((r,i)=>i===index?{...r,[k]:v}:r)}))
 const edit=r=>{setMessage('');setAnexoFile(null);setForm({...r,baseStatus:r.status,itens:r.itens.map(i=>({...i})),autorizacao_tiss_id:''})}
 const renew=r=>{setMessage('');setAnexoFile(null);setForm({...fresh(),beneficiario_id:r.beneficiario_id,renovacao_de_id:r.id,solicitacao_id:r.solicitacao_id,itens:r.itens.map(i=>({...i,concedida:'0'}))})}
 const cancelAuthorization=async(r)=>{
  const reason=await swalPromptText('Justificativa obrigatória para cancelar esta autorização:',{title:'Cancelar autorização',confirmText:'Confirmar cancelamento',required:true})
  if(!reason?.trim())return
  const b=state.beneficios.find(x=>x.id===r.beneficiario_id)
  if(!b){setMessage('Não foi possível localizar o plano vinculado a esta autorização. Atualize a tela e tente novamente.');return}
  setSaving(true);setMessage('')
  try{
   const payload={tenant_id:tenantId,paciente_id:pacienteId,unidade_id:unidadeId,beneficiario_id:r.beneficiario_id,convenio_id:r.convenio_id,solicitacao_id:r.solicitacao_id,versao:Number(r.versao)+1,anterior_id:r.id,renovacao_de_id:r.renovacao_de_id||null,status:'cancelada',numero_guia_operadora:r.numero_guia_operadora||null,senha_autorizacao:r.senha_autorizacao||null,protocolo:r.protocolo||null,solicitado_em:r.solicitado_em||null,retorno_em:r.retorno_em||null,validade_ate:r.validade_ate||null,cobertura_inicio:r.cobertura_inicio||null,cobertura_fim:r.cobertura_fim||null,itens:r.itens,observacoes:[r.observacoes,reason.trim()].filter(Boolean).join('\\n')}
   const {error}=await supabase.from('clinica_autorizacoes_previas').insert(payload)
   if(error)throw error
   setForm(null);setAnexoFile(null);setRefresh(x=>x+1);setMessage('Autorização cancelada. O histórico foi preservado em uma nova versão.')
  }catch(e){notifyError(setMessage,e,'Não foi possível cancelar a autorização.')}
  finally{setSaving(false)}
 }
 const save=async(e)=>{
  e.preventDefault();if(saving||!form||!unidadeId)return
  const b=state.beneficios.find(x=>x.id===form.beneficiario_id)
  if(!b){setMessage('Selecione um plano válido.');return}
  if(form.status==='cancelada'&&!String(form.observacoes||'').trim()){setMessage('Informe a justificativa do cancelamento no campo de observações.');return}
  if(form.itens.some(i=>!i.codigo?.trim()||!i.descricao?.trim())){setMessage('Selecione todos os procedimentos ou informe os códigos e descrições do documento real.');return}
  if(form.periodoEspecifico&&(!form.cobertura_inicio||!form.cobertura_fim)||Boolean(form.cobertura_inicio)!==Boolean(form.cobertura_fim)||form.cobertura_inicio&&form.cobertura_inicio>form.cobertura_fim){setMessage('Informe as duas datas do período de cobertura, em ordem válida.');return}
  if(form.status==='vinculada'&&!form.autorizacao_tiss_id){setMessage('Selecione a autorização TISS existente.');return}
  setSaving(true);setMessage('')
  try{
   const itens=form.itens.map(i=>({tabela:String(i.tabela).trim().padStart(2,'0'),codigo:String(i.codigo).trim(),descricao:String(i.descricao).trim(),solicitada:Number(i.solicitada),concedida:['retorno_registrado','vinculada','cancelada'].includes(form.status)?Number(i.concedida||0):0}))
   const payload={tenant_id:tenantId,paciente_id:pacienteId,unidade_id:unidadeId,beneficiario_id:b.id,convenio_id:b.convenio_id,solicitacao_id:form.solicitacao_id||crypto.randomUUID(),versao:(form.versao||0)+1,anterior_id:form.id||null,renovacao_de_id:form.renovacao_de_id||null,status:form.status,numero_guia_operadora:form.numero_guia_operadora?.trim()||null,senha_autorizacao:form.senha_autorizacao?.trim()||null,protocolo:form.protocolo?.trim()||null,solicitado_em:form.solicitado_em||null,retorno_em:form.retorno_em||null,validade_ate:form.validade_ate||null,cobertura_inicio:form.cobertura_inicio||null,cobertura_fim:form.cobertura_fim||null,itens,observacoes:form.observacoes||'',autorizacao_tiss_id:form.status==='vinculada'?form.autorizacao_tiss_id:null}
   const {data:created,error}=await supabase.from('clinica_autorizacoes_previas').insert(payload).select('id,solicitacao_id').single()
   if(error)throw error
   let attachmentWarning=''
   if(anexoFile){try{await uploadAnexoClinica({tenantId,pacienteId,file:anexoFile,categoria:'documento',descricao:'Documento da autorização',metadata:{tipo:'autorizacao_clinica',autorizacao_solicitacao_id:created.solicitacao_id}})}catch(uploadError){attachmentWarning=' O registro foi salvo, mas o anexo não foi enviado: '+(uploadError.message||'falha no upload')+'.'}}
   setForm(null);setAnexoFile(null);setRefresh(x=>x+1);setMessage('Registro salvo. Nenhuma cobrança ou autorização TISS foi criada ou alterada.'+attachmentWarning)
  }catch(e){notifyError(setMessage,e,'Não foi possível salvar a autorização.')}finally{setSaving(false)}
 }
 if(!unidadeId)return <ClinicEmptyState title="Selecione uma unidade" description="As solicitações antecipadas são específicas da unidade." icon={FileText}/>
 if(state.loading)return <ClinicLoading label="Carregando solicitações..."/>
 if(state.error)return <div role="alert" className="space-y-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"><p className="font-semibold">{state.error.title}</p><p>{state.error.message}</p>{state.error.detail&&<details><summary className="cursor-pointer text-xs font-semibold">Detalhes técnicos para suporte</summary><pre className="mt-1 whitespace-pre-wrap break-all text-xs">{state.error.detail}</pre></details>}</div>
 const status=form?.status
 const returned=['retorno_registrado','vinculada'].includes(status)
 const locked=status==='vinculada'||status==='cancelada'
 return <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
  <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="flex items-center gap-2 font-bold text-slate-900"><GuiaAutorizadaIcon className="h-5 w-5 text-teal-700"/>Autorizações antecipadas e renovações</h3><p className="text-xs text-slate-500">Controle administrativo por paciente e plano, antes do atendimento. Não transmite pedidos à operadora nem cria saldo faturável.</p></div><div className="flex gap-2"><button type="button" className={clinicSecondaryButtonClass} disabled={saving} onClick={()=>{setForm(null);setRefresh(x=>x+1)}}><RefreshCw className="h-4 w-4"/>Atualizar</button><button type="button" className={clinicPrimaryButtonClass} disabled={saving} onClick={()=>{setMessage('');setAnexoFile(null);setForm({...fresh(),beneficiario_id:defaultPlan})}}><Plus className="h-4 w-4"/>Nova solicitação</button><button type="button" className={clinicPrimaryButtonClass} disabled={saving} onClick={()=>{setMessage('');setAnexoFile(null);setForm({...fresh(),beneficiario_id:defaultPlan,status:'retorno_registrado',direto:true})}}><Plus className="h-4 w-4"/>Cadastrar autorização</button></div></div>
  <div className="grid gap-2 sm:grid-cols-4">{[['Rascunhos',current.filter(r=>r.status==='rascunho').length],['Aguardando retorno',current.filter(r=>r.status==='solicitada').length],['Retornos a vincular',current.filter(r=>r.status==='retorno_registrado').length],['Vencidas ou até 7 dias',due.length]].map(([l,v])=><div key={l} className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">{l}</p><p className="text-xl font-bold">{v}</p></div>)}</div>
  {message&&<div role={message?.type==='error'?'alert':'status'} aria-live="polite" className={'rounded-xl border p-3 text-sm '+(message?.type==='error'?'border-rose-200 bg-rose-50 text-rose-900':'border-blue-200 bg-blue-50 text-blue-900')}><div className="flex items-start gap-2"><span className="mt-0.5 text-base font-bold">{message?.type==='error'?'!':'✓'}</span><div className="min-w-0 flex-1"><p className="font-semibold">{typeof message==='string'?'Aviso':message.title}</p><p className="mt-1 whitespace-pre-wrap break-words">{typeof message==='string'?message:message.message}</p>{message?.detail&&<details className="mt-2"><summary className="cursor-pointer text-xs font-semibold">Detalhes técnicos para suporte</summary><pre className="mt-1 max-h-28 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-white/70 p-2 text-[11px]">{message.detail}</pre></details>}</div><button type="button" className="rounded px-2 text-lg leading-none opacity-70 hover:opacity-100" aria-label="Fechar aviso" onClick={()=>setMessage('')}>×</button></div></div>}
  {form&&<form onSubmit={save} className="space-y-3 rounded-xl border border-blue-200 p-4">
   {form.direto&&<p className="rounded-lg bg-blue-50 p-3 text-xs text-slate-700">Informe os dados efetivamente concedidos pela operadora, incluindo as datas reais. Este cadastro documenta a autorização; o saldo operacional só aparece após o vínculo TISS.</p>}<h4 className="font-bold">{form.id?'Atualizar solicitação':form.renovacao_de_id?'Renovar autorização':form.direto?'Cadastrar autorização concedida':'Nova solicitação'}</h4>
   <div className="grid gap-3 sm:grid-cols-2">
    <div><label className="text-xs font-semibold">Plano de saúde</label><ClinicCombobox required value={form.beneficiario_id} disabled={Boolean(form.id||form.renovacao_de_id)||saving} onChange={changePlan} options={state.beneficios.filter(b=>b.ativo||b.id===form.beneficiario_id).map(b=>({value:b.id,label:(b.convenios?.nome||'Convênio')+' · '+(b.plano||'Plano')+' · '+b.numero_carteira}))}/>{selectedPlan&&<p className="mt-1 text-xs text-slate-500">Carteira: {selectedPlan.numero_carteira} · {selectedPlan.plano||'Plano não informado'}</p>}</div>
    <label className="text-xs font-semibold">Situação<select className={clinicFieldClass+' mt-1'} value={status} onChange={e=>change('status',e.target.value)}>{(form.baseStatus?next[form.baseStatus]:form.direto?['retorno_registrado']:['rascunho']).map(v=><option key={v} value={v}>{labels[v]}</option>)}</select></label>
    {status!=='rascunho'&&<label className="text-xs font-semibold">Data efetiva da solicitação<input type="date" required={status!=='cancelada'} max={today()} disabled={locked} className={clinicFieldClass+' mt-1'} value={form.solicitado_em||''} onChange={e=>change('solicitado_em',e.target.value)}/></label>}
    <label className="text-xs font-semibold">Protocolo<input maxLength={200} disabled={locked} className={clinicFieldClass+' mt-1'} value={form.protocolo||''} onChange={e=>change('protocolo',e.target.value)}/></label>
    {(returned||status==='negada')&&<label className="text-xs font-semibold">Data efetiva do retorno<input type="date" required max={today()} disabled={locked} className={clinicFieldClass+' mt-1'} value={form.retorno_em||''} onChange={e=>change('retorno_em',e.target.value)}/></label>}
    {returned&&<><label className="text-xs font-semibold">Número da guia operadora<input required disabled={locked} maxLength={100} className={clinicFieldClass+' mt-1'} value={form.numero_guia_operadora||''} onChange={e=>change('numero_guia_operadora',e.target.value)}/></label><label className="text-xs font-semibold">Senha de autorização<input required={Boolean(form.direto)} disabled={locked} maxLength={100} autoComplete="off" className={clinicFieldClass+' mt-1'} value={form.senha_autorizacao||''} onChange={e=>change('senha_autorizacao',e.target.value)}/></label><label className="text-xs font-semibold">Validade informada pela operadora<input type="date" required disabled={locked} className={clinicFieldClass+' mt-1'} value={form.validade_ate||''} onChange={e=>change('validade_ate',e.target.value)}/></label></>}
   </div>
   <section className="space-y-2 rounded-xl border border-blue-200 bg-blue-50/30 p-3">
    <h4 className="font-semibold text-sm">Período de cobertura dos atendimentos</h4>
    <p className="text-xs text-slate-600">Informe o intervalo efetivamente autorizado pela operadora. Não confunda com a data do retorno ou validade da senha. O período vale para todos os procedimentos desta autorização.</p>
    <label className="text-xs font-semibold">Modalidade<select disabled={locked||saving} className={clinicFieldClass+' mt-1'} value={form.cobertura_inicio||form.cobertura_fim||form.periodoEspecifico?'periodo':'sem_periodo'} onChange={e=>setForm(old=>({...old,periodoEspecifico:e.target.value==='periodo',cobertura_inicio:'',cobertura_fim:''}))}><option value="sem_periodo">Sem período adicional informado</option><option value="periodo">Período específico</option></select></label>
    {(form.periodoEspecifico||form.cobertura_inicio||form.cobertura_fim)&&<div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold">Cobertura de<input required type="date" disabled={locked||saving} className={clinicFieldClass+' mt-1'} value={form.cobertura_inicio||''} max={form.cobertura_fim||undefined} onChange={e=>change('cobertura_inicio',e.target.value)}/></label><label className="text-xs font-semibold">Cobertura até<input required type="date" disabled={locked||saving} min={form.cobertura_inicio||undefined} className={clinicFieldClass+' mt-1'} value={form.cobertura_fim||''} onChange={e=>change('cobertura_fim',e.target.value)}/></label></div>}
   </section>
   <div className="flex items-center justify-between"><h4 className="font-semibold text-sm">Procedimentos e quantidades</h4><button type="button" disabled={locked||form.itens.length>=50} className={clinicSecondaryButtonClass} onClick={()=>change('itens',[...form.itens,item()])}><Plus className="h-4 w-4"/>Item</button></div>
   {form.itens.map((i,index)=><div key={index} className="grid gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-6"><div className="sm:col-span-4"><ClinicProcedurePicker key={index+':'+form.beneficiario_id} tenantId={tenantId} unidadeId={unidadeId} convenioId={selectedPlan?.convenio_id} value={i} disabled={locked||saving} onChange={value=>setForm(old=>({...old,itens:old.itens.map((r,n)=>n===index?{...r,...value}:r)}))}/></div><label className="text-xs font-semibold">Solicitada<input type="number" required disabled={locked} min="1" max="99999" step="1" className={clinicFieldClass+' mt-1'} value={i.solicitada} onChange={e=>changeItem(index,'solicitada',e.target.value)}/></label>{returned&&<label className="text-xs font-semibold">Concedida<input type="number" required disabled={locked} min="0" max={i.solicitada||99999} step="1" className={clinicFieldClass+' mt-1'} value={i.concedida} onChange={e=>changeItem(index,'concedida',e.target.value)}/></label>}{!locked&&form.itens.length>1&&<button type="button" className="text-xs text-rose-700" onClick={()=>change('itens',form.itens.filter((_,idx)=>idx!==index))}>Remover</button>}</div>)}
   {status==='vinculada'&&<div className="rounded-lg bg-blue-50 p-3"><p className="text-xs text-slate-600">Vincule somente uma autorização TISS já cadastrada. O banco valida paciente, plano, guia, validade e quantidades. O vínculo não gera consumo adicional.</p><select required className={clinicFieldClass+' mt-2'} value={form.autorizacao_tiss_id||''} disabled={links.loading} onChange={e=>change('autorizacao_tiss_id',e.target.value)}><option value="">{links.loading?'Consultando...':'Selecione a autorização TISS'}</option>{links.rows.map(a=><option key={a.id} value={a.id}>{a.numero_guia_operadora} · {date(a.validade_senha)} · {a.status}</option>)}</select>{links.error&&<div role="alert" className="mt-2 rounded-lg border border-rose-200 bg-rose-50 p-2 text-xs text-rose-800"><p className="font-semibold">{links.error.title}</p><p>{links.error.message}</p>{links.error.detail&&<details className="mt-1"><summary className="cursor-pointer">Detalhes técnicos</summary><p className="mt-1 break-all">{links.error.detail}</p></details>}</div>}{!links.loading&&!links.rows.length&&<p className="text-xs text-amber-700">Nenhuma autorização TISS correspondente. Registre-a no fluxo existente após o atendimento.</p>}</div>}
   <div className="rounded-lg border border-dashed border-slate-300 p-3"><label className="flex items-center gap-2 text-xs font-semibold"><Paperclip className="h-4 w-4"/>Anexo da autorização (PDF ou imagem)<input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/*" disabled={saving} className="ml-auto max-w-[220px] text-xs" onChange={e=>setAnexoFile(e.target.files?.[0]||null)}/></label>{anexoFile&&<p className="mt-2 text-xs text-slate-500">Arquivo selecionado: {anexoFile.name}</p>}</div>
   <label className="block text-xs font-semibold">Observações / referência do retorno<textarea maxLength={6000} rows={3} className={clinicFieldClass+' mt-1'} value={form.observacoes||''} onChange={e=>change('observacoes',e.target.value)}/></label>
   <div className="flex justify-end gap-2"><button type="button" disabled={saving} className={clinicSecondaryButtonClass} onClick={()=>{setForm(null);setAnexoFile(null)}}>Cancelar</button><button disabled={saving} type="submit" className={clinicPrimaryButtonClass}>{saving?'Salvando...':form.direto?'Salvar autorização':'Salvar registro'}</button></div>
  </form>}
  <section aria-label="Filtros de autorizações" className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
   <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="text-sm font-semibold text-slate-800">Localizar autorização</h4><span className="text-xs text-slate-500">{rows.length} de {current.length} registro(s) atual(is)</span></div>
   <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
    <label className="text-xs font-semibold sm:col-span-2">Buscar por guia, senha, protocolo, convênio ou procedimento<input type="search" placeholder="Digite número, código ou descrição..." className={clinicFieldClass+' mt-1'} value={searchText} onChange={e=>setSearchText(e.target.value)}/></label>
    <label className="text-xs font-semibold">Plano<select className={clinicFieldClass+' mt-1'} value={planFilter} onChange={e=>setPlanFilter(e.target.value)}><option value="todos">Todos os planos</option>{state.beneficios.map(b=><option key={b.id} value={b.id}>{b.convenios?.nome||'Convênio'} · {b.numero_carteira}</option>)}</select></label>
    <label className="text-xs font-semibold">Validade<select className={clinicFieldClass+' mt-1'} value={validityFilter} onChange={e=>setValidityFilter(e.target.value)}><option value="todas">Todas</option><option value="vencidas">Vencidas</option><option value="7dias">Vencem em até 7 dias</option><option value="validas">Válidas por mais de 7 dias</option><option value="sem_data">Sem validade informada</option></select></label>
    <label className="text-xs font-semibold">Situação<select aria-label="Filtrar solicitações por situação" className={clinicFieldClass+' mt-1'} value={filter} onChange={e=>setFilter(e.target.value)}><option value="abertas">Em acompanhamento</option><option value="renovar">Vencidas ou a vencer em 7 dias</option><option value="todas">Todas</option>{Object.entries(labels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
    <div className="flex items-end"><button type="button" className={clinicSecondaryButtonClass+' w-full'} onClick={()=>{setSearchText('');setPlanFilter('todos');setValidityFilter('todas');setFilter('abertas')}}>Limpar filtros</button></div>
   </div>
  </section>
  {rows.length?rows.map(r=><article key={r.id} className="space-y-3 rounded-xl border border-slate-200 p-3"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{state.beneficios.find(b=>b.id===r.beneficiario_id)?.convenios?.nome||'Convênio'} · {state.beneficios.find(b=>b.id===r.beneficiario_id)?.plano||'Plano não informado'}</p><p className="mt-1 break-all text-lg font-bold text-slate-900">Guia {r.numero_guia_operadora||'Sem número'}</p><p className="text-xs text-slate-500">Carteira: {state.beneficios.find(b=>b.id===r.beneficiario_id)?.numero_carteira||'—'} · Versão {r.versao}</p></div><ClinicStatusBadge tone={r.status==='vinculada'?'emerald':r.status==='negada'||r.status==='cancelada'?'rose':'amber'}>{labels[r.status]}</ClinicStatusBadge></div>
   <details className="group">
    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"><span>Ver detalhes, procedimentos e ações</span><span className="transition-transform group-open:rotate-180">⌄</span></summary>
    <div className="mt-3 space-y-3">
   <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-3 text-xs sm:grid-cols-3 xl:grid-cols-6">
    <div><p className="text-slate-500">Solicitação</p><p className="mt-1 font-semibold">{date(r.solicitado_em)}</p></div>
    <div><p className="text-slate-500">Retorno</p><p className="mt-1 font-semibold">{date(r.retorno_em)}</p></div>
    <div><p className="text-slate-500">Validade da senha</p><p className="mt-1 font-semibold">{date(r.validade_ate)}</p></div>
    <div><p className="text-slate-500">Cobertura inicial</p><p className="mt-1 font-semibold">{date(r.cobertura_inicio)}</p></div>
    <div><p className="text-slate-500">Cobertura final</p><p className="mt-1 font-semibold">{date(r.cobertura_fim)}</p></div>
    <div><p className="text-slate-500">Senha</p><p className="mt-1 break-all font-semibold">{r.senha_autorizacao||'—'}</p></div>
   </div>
   <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500"><span>Protocolo: <strong className="text-slate-700">{r.protocolo||'—'}</strong></span><span>Criada em: <strong className="text-slate-700">{new Date(r.created_at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})}</strong></span></div>
   {due.some(v=>v.id===r.id)&&<p className="text-xs text-amber-700">{expiry(r)<0?'Validade vencida':'Validade próxima: '+expiry(r)+' dia(s)'}</p>}
   <div className="overflow-x-auto"><table className="w-full text-xs"><thead><tr className="bg-slate-50 text-left"><th className="p-2">Procedimento</th><th className="p-2">Solicitada</th><th className="p-2">Concedida (registro)</th></tr></thead><tbody>{r.itens.map(i=><tr key={i.tabela+':'+i.codigo} className="border-t"><td className="p-2">{i.tabela} · {i.codigo} — {i.descricao}</td><td className="p-2">{i.solicitada}</td><td className="p-2">{i.concedida}</td></tr>)}</tbody></table></div>
   <ClinicPriorAuthElectronic previa={r} tenantId={tenantId}/>
   <ClinicAuthorizationAttachments tenantId={tenantId} pacienteId={pacienteId} metadata={{tipo:'autorizacao_clinica',autorizacao_solicitacao_id:r.solicitacao_id}} title="Anexos da autorização" compact/>
   <div className="flex flex-wrap gap-2">{next[r.status].length>0&&<button type="button" className={clinicSecondaryButtonClass} disabled={saving} onClick={()=>edit(r)}><Pencil className="h-4 w-4"/>Atualizar</button>}{['retorno_registrado','vinculada'].includes(r.status)&&<button type="button" className={clinicSecondaryButtonClass} disabled={saving} onClick={()=>renew(r)}><CalendarDays className="h-4 w-4"/>Renovar</button>}{next[r.status].includes('cancelada')&&<button type="button" className={clinicSecondaryButtonClass+' text-rose-700'} disabled={saving} onClick={()=>void cancelAuthorization(r)}><Ban className="h-4 w-4"/>Cancelar</button>}{r.status==='rascunho'&&!state.rows.some(v=>v.anterior_id===r.id)&&!state.rows.some(v=>v.renovacao_de_id===r.id)&&<button type="button" className={clinicSecondaryButtonClass+' text-rose-700'} disabled={saving} onClick={async()=>{const reason=await swalPromptText('Justificativa para excluir este rascunho:',{title:'Excluir rascunho',confirmText:'Continuar',required:true});if(!reason?.trim())return;if(!await swalConfirmText('Excluir definitivamente este rascunho sem vínculos?',{title:'Confirmar exclusão',confirmText:'Excluir',danger:true}))return;setSaving(true);try{const {error}=await supabase.rpc('clinica_excluir_rascunho_autorizacao_previa',{p_tenant_id:tenantId,p_autorizacao_previa_id:r.id,p_justificativa:reason.trim()});if(error)throw error;setRefresh(x=>x+1);setMessage('Rascunho excluído. A operação foi registrada na auditoria.')}catch(e){notifyError(setMessage,e,'Não foi possível excluir o rascunho.')}finally{setSaving(false)}}}><Trash2 className="h-4 w-4"/>Excluir rascunho</button>}</div>
   <details><summary className="cursor-pointer text-xs font-semibold">Histórico de versões</summary>{state.rows.filter(v=>v.solicitacao_id===r.solicitacao_id).map(v=><p key={v.id} className="mt-1 text-xs text-slate-500">v{v.versao} · {labels[v.status]} · {date(v.created_at)} · Cobertura {v.cobertura_inicio?date(v.cobertura_inicio)+' a '+date(v.cobertura_fim):'não informada'} · {v.itens.map(i=>i.codigo+': '+i.solicitada+'/'+i.concedida).join('; ')}</p>)}</details>
    </div>
   </details>
  </article>):<ClinicEmptyState title="Nenhuma solicitação neste filtro" icon={FileText}/>}
 </section>
}
