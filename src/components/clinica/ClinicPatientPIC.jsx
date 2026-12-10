import { useEffect, useState } from 'react'
import { Plus, Pencil, ClipboardCheck, RefreshCw, FileText } from 'lucide-react'
import { PlanoPicIcon } from '../layout/MedSyncCoreIcons'
import { supabase } from '../../lib/supabase/client'
import { useAuth } from '../../contexts/AuthContext'
import { swalConfirmText } from '../../lib/swal'
import { notify } from '../../lib/notify'
import { ClinicLoading, ClinicEmptyState, ClinicStatusBadge, clinicFieldClass, clinicPrimaryButtonClass, clinicSecondaryButtonClass } from './ClinicUI'
import ClinicDataTable from './ClinicDataTable'

const date=(v)=>v?new Date(v).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'—'
const blank=()=>({titulo:'',objetivos:'',estrategias:'',revisao_prevista:'',metas:[]})
const statuses={rascunho:'Rascunho',ativo:'Validado',encerrado:'Encerrado'}
const current=(rows)=>[...new Map([...rows].sort((a,b)=>a.versao-b.versao).map(r=>[r.plano_id,r])).values()]
async function get(q){const {data,error}=await q;if(error)throw error;return data||[]}
export default function ClinicPatientPIC({tab,tenantId,pacienteId,unidadeId,atendimentoId=null}){
 const {user,profile}=useAuth()
 const [state,setState]=useState({loading:true,plans:[],executions:[],professionals:[],atds:[],error:''})
 const [reload,setReload]=useState(0)
 const [selected,setSelected]=useState('')
 const [form,setForm]=useState(null)
 const [exec,setExec]=useState(null)
 const [saving,setSaving]=useState(false)
 const [history,setHistory]=useState(false)
 const [notice,setNotice]=useState('')
 useEffect(()=>{
  let active=true
  if(!tenantId||!pacienteId||!unidadeId||!user?.id)return undefined
  setState({loading:true,plans:[],executions:[],professionals:[],atds:[],error:''})
  const scope=q=>q.eq('tenant_id',tenantId).eq('paciente_id',pacienteId).eq('unidade_id',unidadeId)
  const load=async()=>{
   const [plans,executions,professionals]=await Promise.all([
    get(scope(supabase.from('clinica_pic_versoes').select('*')).order('created_at',{ascending:false}).limit(1000)),
    get(scope(supabase.from('clinica_pic_execucoes').select('*')).order('created_at',{ascending:false}).limit(1000)),
    get(supabase.from('clinica_profissionais').select('id,nome,numero_conselho').eq('tenant_id',tenantId).eq('auth_user_id',user.id).eq('ativo',true))
   ])
   const ids=professionals.map(p=>p.id)
   const atds=ids.length?await get(scope(supabase.from('clinica_atendimentos').select('id,profissional_id,data_entrada,status,numero_atendimento')).in('profissional_id',ids).in('status',['aberto','em_atendimento','aguardando_autorizacao','pronto_faturar','encerrado']).order('data_entrada',{ascending:false}).limit(100)):[]
   return {plans,executions,professionals,atds}
  }
  load().then(r=>{if(active)setState({...r,loading:false,error:''})}).catch(e=>{if(active)setState({loading:false,plans:[],executions:[],professionals:[],atds:[],error:e.message||'Falha na consulta.'})})
  return()=>{active=false}
 },[tenantId,pacienteId,unidadeId,user?.id,reload])
 const plans=current(state.plans)
 const plan=plans.find(p=>p.plano_id===selected)||plans[0]
 const admin=profile?.tenant_id===tenantId&&(profile?.role==='admin_grupo'||profile?.is_tenant_admin===true)
 const canWrite=admin||state.atds.length>0
 const episodeOptions=state.atds.filter(a=>['em_atendimento','pronto_faturar','encerrado'].includes(a.status)&&(!atendimentoId||a.id===atendimentoId))
 const validators=state.professionals.filter(p=>p.numero_conselho&&state.atds.some(a=>a.profissional_id===p.id))
 const validator=validators.length===1?validators[0]:null
 const change=(key,value)=>setForm(old=>({...old,[key]:value}))
 const changeMeta=(id,k,v)=>setForm(old=>({...old,metas:old.metas.map(m=>m.id===id?{...m,[k]:v}:m)}))
 const draft=()=>{setNotice('');setForm(plan?{...plan,metas:plan.metas.map(m=>({...m})),revisao_prevista:plan.revisao_prevista||''}:blank())}
 const newPlan=()=>{setNotice('');setForm(blank())}
 const saveVersion=async(source,status,professionalId=null)=>{
  if(saving||!source||!canWrite)return
  setSaving(true);setNotice('')
  try{
   const base=source.id?state.plans.find(p=>p.id===source.id):null
   if(source.id&&!base)throw new Error('Versão indisponível. Atualize a página.')
   const payload={tenant_id:tenantId,paciente_id:pacienteId,unidade_id:unidadeId,plano_id:base?.plano_id||crypto.randomUUID(),versao:(base?.versao||0)+1,anterior_id:base?.id||null,status,titulo:source.titulo.trim(),objetivos:source.objetivos||'',estrategias:source.estrategias||'',revisao_prevista:source.revisao_prevista||null,metas:source.metas,profissional_validacao_id:professionalId}
   const {data,error}=await supabase.from('clinica_pic_versoes').insert(payload).select('id,plano_id').single()
   if(error)throw error
   setSelected(data.plano_id);setForm(null);setExec(null);setReload(v=>v+1)
   setNotice(status==='ativo'?'Plano validado pelo profissional identificado. Não equivale à assinatura digital.':status==='encerrado'?'Plano encerrado. Histórico preservado.':'Nova versão de rascunho registrada.')
  }catch(e){setNotice(e.message||'Falha ao salvar versão.')}finally{setSaving(false)}
 }
 const saveExecution=async(e)=>{
  e.preventDefault()
  if(!exec||saving||plan?.status!=='ativo')return
  const a=episodeOptions.find(v=>v.id===exec.atendimento_id)
  if(!a||!exec.meta_id||!Number.isInteger(Number(exec.tentativas))||!Number.isInteger(Number(exec.acertos))||Number(exec.tentativas)<1||Number(exec.acertos)<0||Number(exec.acertos)>Number(exec.tentativas)){setNotice('Confira atendimento, meta, tentativas e acertos.');return}
  setSaving(true);setNotice('')
  try{
   const {error}=await supabase.from('clinica_pic_execucoes').insert({tenant_id:tenantId,paciente_id:pacienteId,unidade_id:unidadeId,plano_id:plan.plano_id,versao_id:plan.id,meta_id:exec.meta_id,atendimento_id:a.id,profissional_id:a.profissional_id,tentativas:Number(exec.tentativas),acertos:Number(exec.acertos),observacoes:exec.observacoes||''})
   if(error)throw error
   setExec(null);setReload(v=>v+1);setNotice('Execução registrada sem alterar a cobrança do atendimento.')
  }catch(e){setNotice(e.message||'Falha ao registrar execução.')}finally{setSaving(false)}
 }
 if(!unidadeId)return <ClinicEmptyState title="Selecione uma unidade" description="O PIC e as execuções são vinculados a uma unidade específica." icon={FileText}/>
 if(state.loading)return <ClinicLoading label="Carregando plano terapêutico..."/>
 if(state.error)return <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{state.error}</p>
 const versionMap=new Map(state.plans.map(p=>[p.id,p]))
 const executions=state.executions.filter(r=>r.plano_id===plan?.plano_id)
 const visibleExecutions=atendimentoId?executions.filter(r=>r.atendimento_id===atendimentoId):executions
 const summary=plan?(plan.metas||[]).map(m=>{const rows=executions.filter(e=>e.versao_id===plan.id&&e.meta_id===m.id);const attempts=rows.reduce((s,r)=>s+r.tentativas,0),hits=rows.reduce((s,r)=>s+r.acertos,0);return {...m,rows:rows.length,tentativas:attempts,acertos:hits,percentual:attempts?100*hits/attempts:null}}):[]
 const editable=tab==='pic'||tab==='protocolos'
 return <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
  <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="flex items-center gap-2 font-bold text-slate-900"><PlanoPicIcon className="h-5 w-5 text-cyan-700"/>{({pic:'Plano de intervenção comportamental',protocolos:'Programas e metas',execucoes:'Execuções de programa',performance:'Performance de protocolos'})[tab]}</h3><p className="text-xs text-slate-500">Registros vinculados ao paciente e à unidade. Não alteram a agenda ou a cobrança.</p></div><div className="flex gap-2"><button type="button" className={clinicSecondaryButtonClass} onClick={()=>{setForm(null);setExec(null);setReload(v=>v+1)}}><RefreshCw className="h-4 w-4"/>Atualizar</button>{editable&&canWrite&&<button type="button" className={clinicPrimaryButtonClass} onClick={newPlan}><Plus className="h-4 w-4"/>Novo PIC</button>}</div></div>
  {notice&&<p role="status" className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-slate-700">{notice}</p>}
  {plans.length>0&&<label className="block text-xs font-semibold">Plano<select className={clinicFieldClass+' mt-1'} value={plan?.plano_id||''} onChange={e=>{setSelected(e.target.value);setForm(null);setExec(null);setNotice('')}}>{plans.map(p=><option key={p.plano_id} value={p.plano_id}>{p.titulo} · v{p.versao} · {statuses[p.status]}</option>)}</select></label>}
  {!plan&&!form&&<ClinicEmptyState title="Nenhum plano disponível" description="O profissional ou administrador autorizado pode iniciar um rascunho. Os rascunhos administrativos antigos permanecem separados." icon={FileText}/>}
  {editable&&plan&&<div className="rounded-xl border border-slate-200 p-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="font-bold">{plan.titulo}</p><p className="text-xs text-slate-500">Versão {plan.versao} · {date(plan.created_at)}</p></div><ClinicStatusBadge tone={plan.status==='ativo'?'emerald':plan.status==='rascunho'?'amber':'slate'}>{statuses[plan.status]}</ClinicStatusBadge></div>
    <div className="mt-3 space-y-3 text-sm"><div><p className="text-xs font-semibold text-slate-500">Objetivos</p><p className="whitespace-pre-wrap break-words">{plan.objetivos||'—'}</p></div><div><p className="text-xs font-semibold text-slate-500">Estratégias</p><p className="whitespace-pre-wrap break-words">{plan.estrategias||'—'}</p></div><p>Revisão prevista: {plan.revisao_prevista?plan.revisao_prevista.split('-').reverse().join('/'):'—'}</p></div>
    <div className="mt-3 space-y-2">{plan.metas.map(m=><div key={m.id} className="rounded-lg bg-slate-50 p-3"><p className="font-semibold text-sm">{m.titulo}</p><p className="text-xs whitespace-pre-wrap break-words">{m.criterio||'Sem critério informado'}</p><p className="mt-1 text-xs text-slate-500">Meta de acertos: {m.alvo}%</p></div>)}</div>
    <div className="mt-4 flex flex-wrap gap-2">{canWrite&&plan.status!=='encerrado'&&<button type="button" className={clinicSecondaryButtonClass} onClick={draft}><Pencil className="h-4 w-4"/>Criar revisão</button>}
      {validator&&plan.status==='rascunho'&&!form&&<button type="button" disabled={saving} className={clinicPrimaryButtonClass} onClick={async()=>{if(await swalConfirmText('Validar esta versão como profissional responsável? Esta validação não equivale a assinatura digital.'))void saveVersion(plan,'ativo',validator.id)}}><ClipboardCheck className="h-4 w-4"/>Validar plano</button>}
      {validator&&plan.status==='ativo'&&!form&&<button type="button" disabled={saving} className={clinicSecondaryButtonClass} onClick={async()=>{if(await notify.confirm('Encerrar este plano? O histórico será preservado.'))void saveVersion(plan,'encerrado',validator.id)}}>Encerrar plano</button>}
    </div>
    {plan.status==='rascunho'&&!validator&&<p className="mt-2 text-xs text-slate-500">Validação requer conta de profissional ativo, registro de conselho e atendimento vinculado. Administrador não valida em nome de outro profissional.</p>}
    {validators.length>1&&<p className="mt-2 text-xs text-amber-700">Há mais de um cadastro profissional associado à sua conta. Regularize o vínculo antes da validação.</p>}
  </div>}
  {form&&<form className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/30 p-4" onSubmit={e=>{e.preventDefault();void saveVersion(form,'rascunho')}}>
    <h4 className="font-bold">{form.id?'Revisão do PIC':'Novo PIC'}</h4>{form.status==='ativo'&&<p className="text-xs text-amber-700">Salvar esta revisão coloca o plano em rascunho até nova validação, sem excluir execuções anteriores.</p>}
    <label className="block text-xs font-semibold">Título<input required maxLength={200} className={clinicFieldClass+' mt-1'} value={form.titulo} onChange={e=>change('titulo',e.target.value)}/></label>
    {['objetivos','estrategias'].map(k=><label key={k} className="block text-xs font-semibold">{k==='objetivos'?'Objetivos terapêuticos':'Estratégias propostas'}<textarea rows={4} maxLength={10000} className={clinicFieldClass+' mt-1'} value={form[k]} onChange={e=>change(k,e.target.value)}/></label>)}
    <label className="block text-xs font-semibold">Revisão prevista<input type="date" className={clinicFieldClass+' mt-1'} value={form.revisao_prevista} onChange={e=>change('revisao_prevista',e.target.value)}/></label>
    <div className="flex items-center justify-between"><h4 className="font-bold text-sm">Programas e metas</h4><button type="button" disabled={form.metas.length>=50} className={clinicSecondaryButtonClass} onClick={()=>change('metas',[...form.metas,{id:crypto.randomUUID(),titulo:'',criterio:'',alvo:''}])}><Plus className="h-4 w-4"/>Adicionar meta</button></div>
    {form.metas.map(m=><div key={m.id} className="space-y-2 rounded-lg border border-slate-200 bg-white p-3"><label className="block text-xs font-semibold">Programa / meta<input required maxLength={200} className={clinicFieldClass+' mt-1'} value={m.titulo} onChange={e=>changeMeta(m.id,'titulo',e.target.value)}/></label><label className="block text-xs font-semibold">Critério de observação<textarea maxLength={3000} rows={3} className={clinicFieldClass+' mt-1'} value={m.criterio} onChange={e=>changeMeta(m.id,'criterio',e.target.value)}/></label><label className="block text-xs font-semibold">Meta de acertos (%)<input type="number" required min="0" max="100" step="1" className={clinicFieldClass+' mt-1'} value={m.alvo} onChange={e=>changeMeta(m.id,'alvo',e.target.value)}/></label><button type="button" className="text-xs font-semibold text-rose-700" onClick={()=>change('metas',form.metas.filter(v=>v.id!==m.id))}>Remover da nova versão</button></div>)}
    <div className="flex justify-end gap-2"><button type="button" disabled={saving} className={clinicSecondaryButtonClass} onClick={()=>setForm(null)}>Cancelar</button><button type="submit" disabled={saving} className={clinicPrimaryButtonClass}>{saving?'Salvando...':'Salvar rascunho'}</button></div>
  </form>}
  {editable&&plan&&<><label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={history} onChange={e=>setHistory(e.target.checked)}/>Histórico de versões</label>{history&&state.plans.filter(p=>p.plano_id===plan.plano_id).map(p=><details key={p.id} className="rounded-lg border border-slate-200 p-3"><summary className="cursor-pointer text-sm font-semibold">Versão {p.versao} · {statuses[p.status]} · {date(p.created_at)}</summary><p className="mt-2 text-sm whitespace-pre-wrap break-words">{p.objetivos}</p><p className="mt-1 text-xs whitespace-pre-wrap break-words">{p.estrategias}</p>{p.metas.map(m=><p key={m.id} className="mt-1 text-xs">{m.titulo} · {m.alvo}%</p>)}</details>)}</>}
  {tab==='execucoes'&&plan&&<>
    {plan.status==='ativo'&&episodeOptions.length>0&&<button type="button" className={clinicPrimaryButtonClass} onClick={()=>setExec({meta_id:'',atendimento_id:atendimentoId||'',tentativas:'',acertos:'',observacoes:''})}><Plus className="h-4 w-4"/>Registrar execução</button>}
    {exec&&<form onSubmit={saveExecution} className="space-y-3 rounded-xl border border-blue-200 p-4"><label className="block text-xs font-semibold">Meta<select required className={clinicFieldClass+' mt-1'} value={exec.meta_id} onChange={e=>setExec({...exec,meta_id:e.target.value})}><option value="">Selecione</option>{plan.metas.map(m=><option key={m.id} value={m.id}>{m.titulo}</option>)}</select></label><label className="block text-xs font-semibold">Atendimento próprio<select required className={clinicFieldClass+' mt-1'} value={exec.atendimento_id} disabled={Boolean(atendimentoId)} onChange={e=>setExec({...exec,atendimento_id:e.target.value})}><option value="">Selecione</option>{episodeOptions.map(a=><option key={a.id} value={a.id}>{a.numero_atendimento||'Atendimento'} · {date(a.data_entrada)}</option>)}</select></label><div className="grid gap-3 sm:grid-cols-2">{[['tentativas','Tentativas'],['acertos','Acertos']].map(([k,l])=><label key={k} className="block text-xs font-semibold">{l}<input type="number" required min={k==='acertos'?0:1} max="10000" step="1" className={clinicFieldClass+' mt-1'} value={exec[k]} onChange={e=>setExec({...exec,[k]:e.target.value})}/></label>)}</div><label className="block text-xs font-semibold">Observações<textarea rows={3} maxLength={6000} className={clinicFieldClass+' mt-1'} value={exec.observacoes} onChange={e=>setExec({...exec,observacoes:e.target.value})}/></label><div className="flex justify-end gap-2"><button type="button" className={clinicSecondaryButtonClass} onClick={()=>setExec(null)}>Cancelar</button><button disabled={saving} className={clinicPrimaryButtonClass}>Registrar</button></div></form>}
    <ClinicDataTable data={visibleExecutions} pageSize={10} minWidth="650px" emptyTitle="Nenhuma execução registrada" columns={[{key:'created_at',header:'Registro',cell:r=>date(r.created_at)},{key:'meta',header:'Meta',cell:r=>versionMap.get(r.versao_id)?.metas.find(m=>m.id===r.meta_id)?.titulo||'Meta histórica'},{key:'versao_id',header:'Versão',cell:r=>versionMap.get(r.versao_id)?.versao||'—'},{key:'tentativas',header:'Tentativas'},{key:'acertos',header:'Acertos'},{key:'observacoes',header:'Observações'}]}/>
  </>}
  {tab==='performance'&&plan&&<div className="space-y-3"><p className="text-xs text-slate-500">Versão atual: {plan.versao}. Indicadores descritivos por tentativas registradas; não representam avaliação clínica automática nem incluem versões anteriores.</p>{summary.length?summary.map(m=><div key={m.id} className="rounded-xl border border-slate-200 p-3"><div className="flex justify-between gap-2"><p className="font-semibold">{m.titulo}</p><p className="font-bold text-blue-700">{m.percentual==null?'Sem dados':m.percentual.toFixed(1)+'%'}</p></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-600" style={{width:(m.percentual||0)+'%'}}/></div><p className="mt-2 text-xs text-slate-500">{m.acertos} acertos / {m.tentativas} tentativas · {m.rows} registro(s) · Meta {m.alvo}%</p></div>):<ClinicEmptyState title="Nenhuma meta disponível" icon={FileText}/>}</div>}
  {(state.plans.length===1000||state.executions.length===1000)&&<p className="text-xs text-amber-700">A consulta está limitada aos 1.000 registros mais recentes; indicadores podem ser parciais.</p>}
 </section>
}
