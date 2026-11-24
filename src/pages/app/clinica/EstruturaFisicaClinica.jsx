import { useCallback,useEffect,useMemo,useState } from 'react'
import { MapPin, Plus, RefreshCw } from 'lucide-react'
import { UnidadeClinicaIcon as Building2, EstruturaClinicaIcon as DoorOpen } from '../../../components/layout/MedSyncCoreIcons'
import { LoteGuiasIcon as Layers3 } from '../../../components/layout/MedSyncTissIcons'
import { supabase } from '../../../lib/supabase/client'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { ClinicPage,ClinicPageHeader,ClinicLoading,clinicPrimaryButtonClass,clinicSecondaryButtonClass } from '../../../components/clinica/ClinicUI'
import ClinicDataTable from '../../../components/clinica/ClinicDataTable'

const TABS=[{id:'predios',label:'Prédios e blocos',icon:Building2},{id:'andares',label:'Andares',icon:Layers3},{id:'setores',label:'Setores',icon:MapPin},{id:'salas',label:'Salas e consultórios',icon:DoorOpen}]
const TABLES={predios:'clinica_predios',andares:'clinica_andares',setores:'clinica_setores_fisicos',salas:'clinica_salas'}
const EMPTY={predios:{unidade_id:'',codigo:'',nome:'',endereco:''},andares:{unidade_id:'',predio_id:'',codigo:'',nome:'',nivel:0},setores:{unidade_id:'',andar_id:'',codigo:'',nome:'',tipo:'assistencial',descricao:''},salas:{unidade_id:'',setor_id:'',andar_id:'',codigo:'',nome:'',tipo:'consultorio',capacidade:1,acessivel:false,equipamentos:'',observacoes:''}}
const SECTORS=[['recepcao','Recepção'],['administrativo','Administrativo'],['assistencial','Assistencial'],['exames','Exames'],['procedimentos','Procedimentos'],['apoio','Apoio'],['estoque','Estoque'],['outro','Outro']]
const ROOMS=[['consultorio','Consultório'],['exames','Exames'],['procedimentos','Procedimentos'],['coleta','Coleta'],['terapia','Terapia'],['reuniao','Reunião'],['estoque','Estoque'],['administrativa','Administrativa'],['outro','Outro']]
const input='w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'
const label='mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200'

export default function EstruturaFisicaClinica(){
 const {tenantAtual,unidadeAtual}=useTenant()
 const [tab,setTab]=useState('predios'),[unidades,setUnidades]=useState([]),[dados,setDados]=useState({predios:[],andares:[],setores:[],salas:[]})
 const [form,setForm]=useState(EMPTY.predios),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[editing,setEditing]=useState(null),[showForm,setShowForm]=useState(false)
 const carregar=useCallback(async()=>{
  if(!tenantAtual?.id){setLoading(false);return} setLoading(true)
  try{
   const [u,p,a,s,r]=await Promise.all([
    supabase.from('unidades').select('id,nome').eq('tenant_id',tenantAtual.id).order('nome'),
    supabase.from(TABLES.predios).select('*,unidades(nome)').eq('tenant_id',tenantAtual.id).order('nome'),
    supabase.from(TABLES.andares).select('*,clinica_predios(nome,codigo)').eq('tenant_id',tenantAtual.id).order('nivel'),
    supabase.from(TABLES.setores).select('*,clinica_andares(nome,codigo)').eq('tenant_id',tenantAtual.id).order('nome'),
    supabase.from(TABLES.salas).select('*,clinica_setores_fisicos(nome,codigo),clinica_andares(nome,codigo)').eq('tenant_id',tenantAtual.id).order('nome')])
   for(const x of [u,p,a,s,r])if(x.error)throw x.error
   setUnidades(u.data||[]);setDados({predios:p.data||[],andares:a.data||[],setores:s.data||[],salas:r.data||[]})
  }catch(e){notify.error(e.message||'Não foi possível carregar a estrutura física.')}finally{setLoading(false)}
 },[tenantAtual?.id])
 useEffect(()=>{void carregar()},[carregar])
 useEffect(()=>{setForm({...EMPTY[tab],unidade_id:unidadeAtual?.id||''});setEditing(null);setShowForm(false)},[tab,unidadeAtual?.id])
 const counts=useMemo(()=>Object.fromEntries(Object.entries(dados).map(([k,v])=>[k,v.length])),[dados])
 const scoped=rows=>rows.filter(x=>!form.unidade_id||x.unidade_id===form.unidade_id)
 const predios=scoped(dados.predios),andares=scoped(dados.andares),setores=scoped(dados.setores),rows=dados[tab]
 const setValue=(key,value)=>setForm(old=>{const next={...old,[key]:value};if(key==='unidade_id'){if(tab==='andares')next.predio_id='';if(tab==='setores')next.andar_id='';if(tab==='salas'){next.setor_id='';next.andar_id=''}}return next})
 function novo(){setForm({...EMPTY[tab],unidade_id:unidadeAtual?.id||unidades[0]?.id||''});setEditing(null);setShowForm(true)}
 function editar(row){const next={...EMPTY[tab],...row};if(tab==='salas')next.equipamentos=(row.equipamentos||[]).join(', ');setForm(next);setEditing(row.id);setShowForm(true)}
 async function salvar(e){e.preventDefault();if(!tenantAtual?.id||!form.unidade_id){notify.error('Selecione a unidade.');return}setSaving(true)
  try{const payload={...form,tenant_id:tenantAtual.id,updated_at:new Date().toISOString()}
   if(tab==='andares')payload.nivel=Number(payload.nivel||0)
   if(tab==='salas'){payload.capacidade=Number(payload.capacidade||1);payload.equipamentos=String(payload.equipamentos||'').split(',').map(x=>x.trim()).filter(Boolean)}
   for(const k of ['id','created_at','created_by','unidades','clinica_predios','clinica_andares','clinica_setores_fisicos'])delete payload[k]
   const q=supabase.from(TABLES[tab]);const result=editing?await q.update(payload).eq('id',editing).eq('tenant_id',tenantAtual.id).select('id').single():await q.insert(payload).select('id').single()
   if(result.error)throw result.error;notify.success(editing?'Cadastro atualizado.':'Cadastro criado.');setShowForm(false);setEditing(null);await carregar()
  }catch(e2){notify.error(e2.message||'Não foi possível salvar. Confira os vínculos selecionados.')}finally{setSaving(false)}
 }
 async function status(row){try{const r=await supabase.from(TABLES[tab]).update({ativo:!row.ativo,updated_at:new Date().toISOString()}).eq('id',row.id).eq('tenant_id',tenantAtual.id);if(r.error)throw r.error;notify.success(row.ativo?'Cadastro desativado.':'Cadastro reativado.');await carregar()}catch(e){notify.error(e.message||'Não foi possível alterar o status.')}}
 const columns={
  predios:[{key:'codigo',header:'Código'},{key:'nome',header:'Prédio / bloco'},{key:'unidade',header:'Unidade',accessor:r=>r.unidades?.nome||'—'},{key:'endereco',header:'Endereço'},{key:'ativo',header:'Status',accessor:r=>r.ativo?'Ativo':'Inativo'}],
  andares:[{key:'codigo',header:'Código'},{key:'nome',header:'Andar'},{key:'predio',header:'Prédio',accessor:r=>r.clinica_predios?.nome||'—'},{key:'nivel',header:'Nível'},{key:'ativo',header:'Status',accessor:r=>r.ativo?'Ativo':'Inativo'}],
  setores:[{key:'codigo',header:'Código'},{key:'nome',header:'Setor'},{key:'tipo',header:'Tipo'},{key:'andar',header:'Andar',accessor:r=>r.clinica_andares?.nome||'—'},{key:'ativo',header:'Status',accessor:r=>r.ativo?'Ativo':'Inativo'}],
  salas:[{key:'codigo',header:'Código'},{key:'nome',header:'Sala / consultório'},{key:'tipo',header:'Tipo'},{key:'setor',header:'Setor',accessor:r=>r.clinica_setores_fisicos?.nome||'—'},{key:'capacidade',header:'Capacidade'},{key:'acessivel',header:'Acessível',accessor:r=>r.acessivel?'Sim':'Não'},{key:'ativo',header:'Status',accessor:r=>r.ativo?'Ativo':'Inativo'}]}[tab]
 if(loading)return <ClinicPage><ClinicLoading/></ClinicPage>
 return <ClinicPage><ClinicPageHeader title="Estrutura física" description="Cadastre prédios, andares, setores e salas por unidade." actions={<button onClick={carregar} className={clinicSecondaryButtonClass}><RefreshCw size={16}/> Atualizar</button>}/>
  <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{TABS.map(x=><button key={x.id} onClick={()=>setTab(x.id)} className={`rounded-2xl border p-4 text-left ${tab===x.id?'border-sky-500 bg-sky-50 dark:bg-sky-950/30':'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'}`}><div className="flex items-center justify-between"><x.icon size={20}/><b className="text-xl">{counts[x.id]}</b></div><div className="mt-2 text-sm font-medium">{x.label}</div></button>)}</div>
  <div className="mt-5 flex justify-end"><button onClick={novo} className={clinicPrimaryButtonClass}><Plus size={16}/> Novo cadastro</button></div>
  {showForm&&<form onSubmit={salvar} className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"><h2 className="mb-4 text-lg font-semibold">{editing?'Editar':'Novo'} — {TABS.find(x=>x.id===tab)?.label}</h2><div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
   <label><span className={label}>Unidade *</span><select className={input} value={form.unidade_id||''} onChange={e=>setValue('unidade_id',e.target.value)} required><option value="">Selecione</option>{unidades.map(x=><option key={x.id} value={x.id}>{x.nome}</option>)}</select></label>
   {(tab==='andares'||tab==='setores'||tab==='salas')&&<label><span className={label}>{tab==='andares'?'Prédio / bloco *':'Andar (opcional)'}</span><select className={input} value={tab==='andares'?form.predio_id||'':form.andar_id||''} onChange={e=>setValue(tab==='andares'?'predio_id':'andar_id',e.target.value)} required={tab==='andares'}><option value="">{tab==='andares'?'Selecione':'Sem andar definido'}</option>{(tab==='andares'?predios:andares).map(x=><option key={x.id} value={x.id}>{x.codigo} — {x.nome}</option>)}</select></label>}
   {tab==='salas'&&<label><span className={label}>Setor *</span><select className={input} value={form.setor_id||''} onChange={e=>setValue('setor_id',e.target.value)} required><option value="">Selecione</option>{setores.map(x=><option key={x.id} value={x.id}>{x.codigo} — {x.nome}</option>)}</select></label>}
   <label><span className={label}>Código *</span><input className={input} value={form.codigo||''} onChange={e=>setValue('codigo',e.target.value)} required maxLength={40}/></label><label><span className={label}>Nome *</span><input className={input} value={form.nome||''} onChange={e=>setValue('nome',e.target.value)} required maxLength={160}/></label>
   {tab==='predios'&&<label><span className={label}>Endereço / referência</span><input className={input} value={form.endereco||''} onChange={e=>setValue('endereco',e.target.value)}/></label>}
   {tab==='andares'&&<label><span className={label}>Nível numérico</span><input className={input} type="number" value={form.nivel??0} onChange={e=>setValue('nivel',e.target.value)}/></label>}
   {tab==='setores'&&<><label><span className={label}>Tipo *</span><select className={input} value={form.tipo} onChange={e=>setValue('tipo',e.target.value)}>{SECTORS.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label><label><span className={label}>Descrição</span><input className={input} value={form.descricao||''} onChange={e=>setValue('descricao',e.target.value)}/></label></>}
   {tab==='salas'&&<><label><span className={label}>Tipo *</span><select className={input} value={form.tipo} onChange={e=>setValue('tipo',e.target.value)}>{ROOMS.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label><label><span className={label}>Capacidade *</span><input className={input} type="number" min="1" max="500" value={form.capacidade} onChange={e=>setValue('capacidade',e.target.value)} required/></label><label className="flex items-center gap-2 pt-7"><input type="checkbox" checked={!!form.acessivel} onChange={e=>setValue('acessivel',e.target.checked)}/> Acessível</label><label className="md:col-span-2"><span className={label}>Equipamentos (separados por vírgula)</span><input className={input} value={form.equipamentos||''} onChange={e=>setValue('equipamentos',e.target.value)} placeholder="Maca, balança, aparelho de ECG"/></label><label className="md:col-span-2"><span className={label}>Observações</span><input className={input} value={form.observacoes||''} onChange={e=>setValue('observacoes',e.target.value)}/></label></>}
  </div><div className="mt-5 flex justify-end gap-2"><button type="button" className={clinicSecondaryButtonClass} onClick={()=>setShowForm(false)}>Cancelar</button><button type="submit" disabled={saving} className={clinicPrimaryButtonClass}>{saving?'Salvando…':'Salvar cadastro'}</button></div></form>}
  <div className="mt-4"><ClinicDataTable data={rows} columns={columns} emptyTitle="Nenhum cadastro encontrado" emptyDescription="Crie o primeiro registro para esta unidade."/></div>
  {rows.length>0&&<div className="mt-3 flex flex-wrap gap-2">{rows.map(r=><div key={r.id} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-900"><span className="max-w-48 truncate">{r.codigo} — {r.nome}</span><button className="text-sky-700 hover:underline" onClick={()=>editar(r)}>Editar</button><button className="text-rose-700 hover:underline" onClick={()=>status(r)}>{r.ativo?'Desativar':'Reativar'}</button></div>)}</div>}
  <p className="mt-4 text-xs text-slate-500">A estrutura é isolada por organização. Desativar preserva o histórico. A sala do agendamento fica opcional para manter compatibilidade com agenda existente.</p>
 </ClinicPage>
}