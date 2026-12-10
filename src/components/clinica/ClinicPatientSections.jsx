import { PacienteIcon, ResponsavelIcon, EscolaIcon, RelatorioClinicoIcon, ProfissionalClinicoIcon, UnidadeClinicaIcon, DocumentoClinicoIcon, ConsentimentoIcon, AnamneseIcon, PlanoPicIcon, AgendaClinicaIcon, AtendimentoClinicoIcon, EvolucaoIcon, FinanceiroClinicoIcon, NotaFiscalIcon, ConteudoIcon, FeedIcon, FaltasIcon, NpsIcon, VinculoAutorizacaoIcon, ProntuarioClinicoIcon } from '../layout/MedSyncCoreIcons'
import { ConvenioCardIcon, ContratoConvenioIcon, GuiaAutorizadaIcon, GuiaFaturamentoIcon } from '../layout/MedSyncTissIcons'
import { useEffect, useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { ChevronDown, RefreshCw, Plus, Pencil, CalendarDays, FileText, Download } from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { listarAnexosClinica, criarUrlAssinadaAnexoClinica } from '../../services/clinicaTissRuntimeService'
import { useAuth } from '../../contexts/AuthContext'
import { useEntitlements } from '../../contexts/EntitlementsContext'
import { ClinicCombobox, ClinicLoading, ClinicEmptyState, ClinicStatusBadge, clinicFieldClass, clinicPrimaryButtonClass, clinicSecondaryButtonClass } from './ClinicUI'
import ClinicDataTable from './ClinicDataTable'
import ClinicPatientPIC from './ClinicPatientPIC'
import ClinicPatientPriorAuth from './ClinicPatientPriorAuth'\nimport ClinicPatientTissAuthorizationManager from './ClinicPatientTissAuthorizationManager'
import ClinicAuthorizationAttachments from './ClinicAuthorizationAttachments'
import ClinicProcedurePicker from './ClinicProcedurePicker'
import { especialidadesProfissional } from '../../lib/clinica/profissionalEspecialidades'

export const patientGroups = [
  {label:'Dados pessoais',items:[['geral','Dados pessoais'],['responsaveis','Dados dos responsáveis'],['escola','Dados da escola'],['convenios','Plano de saúde'],['relatorios','Relatórios','clinica_prontuario'],['equipe','Responsáveis clínicos','clinica_agenda'],['unidades','Unidades','clinica_agenda'],['documentos','Documentos'],['anexos','Anexos','clinica_prontuario'],['resumo','Resumo'],['contratos','Contratos'],['laudos','Laudo médico','clinica_prontuario'],['privacidade','Consentimentos']]},
  {label:'Anamneses',items:[['prontuario','Resumo clínico','clinica_prontuario'],['pre_anamnese','Pré-anamnese','clinica_prontuario'],['anamnese','Anamnese geral','clinica_prontuario'],['anamnese_clinica','Anamnese clínica','clinica_prontuario'],['externo','Externo','clinica_prontuario']]},
  {label:'PIC',items:[['pic','Plano de intervenção comportamental','clinica_prontuario'],['protocolos','Protocolos','clinica_prontuario']]},
  {label:'Mapa de horas',items:[['mapa','Padrão de agenda','clinica_agenda'],['disponibilidade','Disponibilidade do paciente','clinica_agenda']]},
  {label:'Atendimentos',items:[['atendimentos','Geral','clinica_atendimentos'],['cancelamentos','Cancelamentos','clinica_agenda'],['execucoes','Execuções de programa','clinica_atendimentos'],['performance','Performance de protocolos','clinica_atendimentos']]},
  {label:'Evolução',items:[['evolucao','Evolução','clinica_prontuario']]},
  {label:'Financeiro',items:[['contratos','Contratos'],['autorizacoes','Autorizações','clinica_faturamento_tiss'],['autorizacoes_previas','Solicitações e renovações','clinica_faturamento_tiss'],['padrao_autorizacao','Padrão de autorizações','clinica_faturamento_tiss'],['guias','Faturamento','clinica_faturamento_tiss'],['notas','Notas fiscais','clinica_faturamento_tiss'],['titulos','Títulos financeiros','clinica_faturamento_tiss']]},
  {label:'Conteúdos',items:[['conteudos','Conteúdos'],['feed','Feed']]},
  {label:'Faltas',items:[['faltas','Faltas','clinica_agenda']]},
  {label:'NPS',items:[['nps','NPS']]},
]
const sectionIcons = { geral: PacienteIcon, responsaveis: ResponsavelIcon, escola: EscolaIcon, convenios: ConvenioCardIcon, relatorios: RelatorioClinicoIcon, equipe: ProfissionalClinicoIcon, unidades: UnidadeClinicaIcon, documentos: DocumentoClinicoIcon, anexos: DocumentoClinicoIcon, cancelamentos: AgendaClinicaIcon, resumo: ProntuarioClinicoIcon, contratos: ContratoConvenioIcon, laudos: DocumentoClinicoIcon, privacidade: ConsentimentoIcon, prontuario: ProntuarioClinicoIcon, pre_anamnese: AnamneseIcon, anamnese: AnamneseIcon, anamnese_clinica: AnamneseIcon, externo: DocumentoClinicoIcon, pic: PlanoPicIcon, protocolos: PlanoPicIcon, mapa: AgendaClinicaIcon, disponibilidade: AgendaClinicaIcon, atendimentos: AtendimentoClinicoIcon, execucoes: PlanoPicIcon, performance: EvolucaoIcon, evolucao: EvolucaoIcon, autorizacoes: GuiaAutorizadaIcon, autorizacoes_previas: GuiaAutorizadaIcon, padrao_autorizacao: VinculoAutorizacaoIcon, guias: GuiaFaturamentoIcon, notas: NotaFiscalIcon, titulos: FinanceiroClinicoIcon, conteudos: ConteudoIcon, feed: FeedIcon, faltas: FaltasIcon, nps: NpsIcon }
export function PatientSectionIcon({section,className='h-4 w-4 shrink-0'}) { const Icon=sectionIcons[section]||DocumentoClinicoIcon;return <Icon className={className}/> }
export function PatientSectionNav({value,onChange,hasFeature}){
 const [open,setOpen]=useState('')
 const groups=patientGroups.map(g=>({...g,items:g.items.filter(([, ,feature])=>!feature||hasFeature(feature))})).filter(g=>g.items.length)
 return <nav aria-label="Seções do paciente" className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-2">
   {groups.map(g=>{
     const active=g.items.some(([id])=>id===value)
     const cls='flex min-h-10 items-center gap-1 rounded-lg px-3 text-xs font-bold '+(active?'bg-blue-50 text-blue-700':'text-slate-600 hover:bg-slate-50')
     return g.items.length===1?<button key={g.label} type="button" className={cls} onClick={()=>{setOpen('');onChange(g.items[0][0])}}><PatientSectionIcon section={g.items[0][0]}/>{g.label}</button>:<Popover.Root key={g.label} open={open===g.label} onOpenChange={v=>setOpen(v?g.label:'')}>
        <Popover.Trigger asChild><button type="button" className={cls}><PatientSectionIcon section={g.items[0][0]}/>{g.label}<ChevronDown className="h-3.5 w-3.5"/></button></Popover.Trigger>
        <Popover.Portal><Popover.Content align="start" sideOffset={5} collisionPadding={10} className="z-[120] w-64 max-h-[var(--radix-popover-content-available-height)] overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
          {g.items.map(([id,label])=><button key={id} type="button" className={'flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-semibold '+(id===value?'bg-blue-50 text-blue-700':'text-slate-600 hover:bg-slate-50')} onClick={()=>{onChange(id);setOpen('')}}><PatientSectionIcon section={id}/>{label}</button>)}
        </Popover.Content></Popover.Portal>
     </Popover.Root>
   })}
 </nav>
}

const recordConfigs = {
 responsaveis:{categoria:'responsavel',title:'Responsáveis adicionais',fields:[['nome','Nome'],['parentesco','Parentesco'],['telefone','Telefone'],['email','E-mail'],['legal','Responsabilidade legal / referência']]},
 escola:{categoria:'escola',title:'Dados da escola',fields:[['escola','Escola'],['ano','Ano / turma'],['turno','Turno'],['contato','Contato da escola'],['telefone','Telefone'],['observacoes','Observações','textarea']]},
 mapa:{categoria:'padrao_agenda',title:'Padrão semanal de agenda',fields:[['dia','Dia da semana','weekday'],['inicio','Início','time'],['fim','Fim','time'],['especialidade','Especialidade'],['profissional','Profissional de referência'],['situacao','Situação','active'],['observacoes','Observações','textarea']],hint:'Planejamento recorrente por unidade. Não cria agendamentos nem reserva autorização automaticamente.'},
 disponibilidade:{categoria:'disponibilidade',title:'Disponibilidade do paciente',fields:[['dia','Dia da semana','weekday'],['inicio','Início','time'],['fim','Fim','time'],['observacoes','Observações','textarea']]},
 equipe:{categoria:'equipe_referencia',title:'Responsáveis clínicos de referência',fields:[['nome','Profissional de referência'],['especialidade','Especialidade'],['papel','Papel / função'],['observacoes','Observações','textarea']]},
 contratos:{categoria:'contrato_referencia',title:'Contratos individuais — referências',fields:[['numero','Número / referência do contrato'],['inicio','Vigência inicial','date'],['fim','Vigência final','date'],['referencia','Referência documental'],['condicoes','Condições registradas','textarea']],hint:'Referência administrativa; não altera contrato comercial, preço ou cobertura.'},
 padrao_autorizacao:{categoria:'padrao_autorizacao',title:'Padrão de autorizações',fields:[['convenio','Operadora'],['tabela','Tabela TISS'],['codigo','Código do procedimento'],['quantidade','Quantidade de referência','number'],['periodicidade','Periodicidade'],['observacoes','Orientações','textarea']],hint:'Modelo de referência; não representa uma autorização concedida nem reserva saldo.'},
 conteudos:{categoria:'conteudo',title:'Conteúdos internos',fields:[['tipo','Tipo de conteúdo'],['referencia','Referência'],['texto','Descrição / orientação','textarea']],hint:'Material de referência interno. Não envia ao paciente.'},
 feed:{categoria:'feed',title:'Feed interno do paciente',fields:[['texto','Registro / comunicado interno','textarea']],hint:'Não é uma rede social nem envia notificações externas.'},
 nps:{categoria:'nps',title:'NPS — respostas registradas',fields:[['nota','Nota de 0 a 10','score'],['data','Data da resposta','date'],['respondente','Respondente / vínculo'],['comentario','Comentário','textarea']],hint:'Registre apenas uma resposta efetivamente recebida. Não dispara pesquisa.'},
 observacoes:{categoria:'observacao',title:'Observações administrativas',fields:[['texto','Observação','textarea']]},
 pre_anamnese:{categoria:'pre_anamnese',title:'Pré-anamnese — informações preliminares',fields:[['fonte','Fonte das informações'],['motivo','Motivo relatado','textarea'],['historico','Histórico relatado','textarea']],hint:'Registro preliminar não assinado; não substitui a anamnese do prontuário.'},
 externo:{categoria:'externo',title:'Documentos externos — referências',fields:[['origem','Origem'],['data','Data','date'],['referencia','Referência do documento'],['resumo','Resumo informado','textarea']],hint:'Referência sem upload de arquivo ou validação de autenticidade.'},
 pic:{categoria:'pic_rascunho',title:'Plano de intervenção comportamental — rascunhos',fields:[['responsavel','Responsável indicado'],['objetivos','Objetivos propostos','textarea'],['estrategias','Estratégias propostas','textarea'],['revisao','Data prevista de revisão','date']],hint:'Rascunho administrativo, sem assinatura clínica ou aplicação automática. Não substitui plano terapêutico aprovado.'},
 protocolos:{categoria:'protocolo_rascunho',title:'Protocolos — rascunhos',fields:[['referencia','Referência do protocolo'],['objetivo','Objetivo','textarea'],['criterios','Critérios propostos','textarea']],hint:'Cadastro preliminar; execução e avaliação clínica ainda não implementadas.'},
}
const date=(v)=>v?String(v).slice(0,10).split('-').reverse().join('/'):'—'
const dateTime=(v)=>v?new Date(v).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'—'
const money=(v)=>v==null?'—':Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const textValue=(v)=>v==null||v===''?'—':String(v)
const weekdays=['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado']
const range=(from,to)=>({from:from+'T00:00:00-03:00',to:to+'T00:00:00-03:00'})
const scoped=(table,cols,tenantId,pacienteId)=>supabase.from(table).select(cols).eq('tenant_id',tenantId).eq('paciente_id',pacienteId)
async function read(query){const {data,error}=await query;if(error)throw error;return data||[]}

function PatientRecords({config,tenantId,pacienteId,unidadeId,paciente}){
 const {profile}=useAuth()
 const allowed=profile?.tenant_id===tenantId&&(profile?.role==='admin_grupo'||profile?.is_tenant_admin===true)
 const [result,setResult]=useState({rows:[],loading:true,error:''})
 const [refresh,setRefresh]=useState(0)
 const [form,setForm]=useState(null)
 const [saving,setSaving]=useState(false)
 const [history,setHistory]=useState(false)
 const [references,setReferences]=useState({professionals:[],plans:[],contracts:[],loading:false,error:''})
 const professionalCategory=['padrao_agenda','equipe_referencia','pic_rascunho'].includes(config.categoria)
 const planCategory=['padrao_autorizacao','contrato_referencia'].includes(config.categoria)
 const editingUnit=form?.id?form.unidade_id:unidadeId
 useEffect(()=>{
  if(!allowed||!form||(!professionalCategory&&!planCategory))return
  let alive=true
  setReferences({professionals:[],plans:[],contracts:[],loading:true,error:''})
  const load=async()=>{
   let professionals=[],plans=[],contracts=[]
   if(professionalCategory){let q=supabase.from('clinica_profissionais').select('id,nome,cbo,especialidade,especialidades_adicionais,ativo,unidade_id').eq('tenant_id',tenantId).eq('ativo',true).order('nome');if(editingUnit)q=q.or('unidade_id.is.null,unidade_id.eq.'+editingUnit);professionals=await read(q)}
   if(planCategory){let q=scoped('clinica_beneficiarios','id,convenio_id,numero_carteira,plano,ativo,unidade_id,convenios(nome)',tenantId,pacienteId).eq('ativo',true);if(editingUnit)q=q.or('unidade_id.is.null,unidade_id.eq.'+editingUnit);plans=await read(q)}
   if(config.categoria==='contrato_referencia'&&plans.length){let q=supabase.from('clinica_contratos_precificacao').select('id,convenio_id,unidade_id,nome,numero_contrato,vigencia_inicio,vigencia_fim,status').eq('tenant_id',tenantId).in('convenio_id',[...new Set(plans.map(b=>b.convenio_id))]).order('vigencia_inicio',{ascending:false});if(editingUnit)q=q.or('unidade_id.is.null,unidade_id.eq.'+editingUnit);contracts=await read(q)}
   return {professionals,plans,contracts,loading:false,error:''}
  }
  load().then(v=>{if(alive)setReferences(v)}).catch(e=>{if(alive)setReferences({professionals:[],plans:[],contracts:[],loading:false,error:e.message||'Falha ao consultar cadastros.'})})
  return()=>{alive=false}
 },[allowed,Boolean(form),editingUnit,tenantId,pacienteId,config.categoria])
 const updateDados=values=>setForm(old=>({...old,dados:{...old.dados,...values}}))
 const prof=references.professionals.find(p=>p.id===form?.dados.profissional_id)
 const plan=references.plans.find(p=>p.id===form?.dados.beneficiario_id)
 const profField=config.categoria==='equipe_referencia'?'nome':config.categoria==='pic_rascunho'?'responsavel':'profissional'
 const profOptions=references.professionals.map(p=>({value:p.id,label:p.nome,description:p.especialidade||''}))
 const chooseProf=id=>{const p=references.professionals.find(v=>v.id===id);const specs=especialidadesProfissional(p);updateDados({profissional_id:id,[profField]:p?.nome||'',cbo:specs.length===1?specs[0].cbo:'',especialidade:specs.length===1?specs[0].especialidade:''})}
 const choosePlan=id=>{const b=references.plans.find(v=>v.id===id);updateDados({beneficiario_id:id,convenio_id:b?.convenio_id||'',convenio:b?.convenios?.nome||'',tabela:'22',codigo:'',descricao:''})}
 const chooseContract=id=>{const c=references.contracts.find(v=>v.id===id);if(c)updateDados({contrato_id:c.id,numero:c.numero_contrato||c.nome,inicio:c.vigencia_inicio||'',fim:c.vigencia_fim||'',referencia:c.nome})}
 useEffect(()=>{
  let active=true
  if(!allowed)return undefined
  setResult({rows:[],loading:true,error:''})
  let q=scoped('clinica_paciente_registros_complementares','id,unidade_id,categoria,titulo,dados,substitui_id,created_at',tenantId,pacienteId).in('categoria',config.categoria==='padrao_agenda'?['padrao_agenda','disponibilidade']:[config.categoria]).order('created_at',{ascending:false})
  q=unidadeId?q.or('unidade_id.is.null,unidade_id.eq.'+unidadeId):q
  read(q).then(rows=>{if(active)setResult({rows,loading:false,error:''})}).catch(e=>{if(active)setResult({rows:[],loading:false,error:e.message})})
  return()=>{active=false}
 },[allowed,tenantId,pacienteId,unidadeId,config.categoria,refresh])
 const replaced=new Set(result.rows.map(r=>r.substitui_id).filter(Boolean))
 const current=result.rows.filter(r=>r.categoria===config.categoria&&!replaced.has(r.id))
 const availability=result.rows.filter(r=>r.categoria==='disponibilidade'&&!replaced.has(r.id))
 const plans=current.filter(r=>r.dados?.situacao==='ativo')
 const minutes=(v)=>{const [h,m]=String(v||'').split(':').map(Number);return h*60+m}
 const weekly=plans.reduce((s,r)=>s+Math.max(0,minutes(r.dados.fim)-minutes(r.dados.inicio)),0)/60
 const availabilityStatus=(r)=>{const windows=availability.filter(v=>!v.unidade_id||v.unidade_id===r.unidade_id);if(!windows.length)return 'Disponibilidade não cadastrada';return windows.some(v=>v.dados.dia===r.dados.dia&&v.dados.inicio<=r.dados.inicio&&v.dados.fim>=r.dados.fim)?'Dentro da disponibilidade':'Conferir disponibilidade'}
 const save=async(e)=>{
  e.preventDefault();if(!form||saving||!allowed)return
  if(!form.titulo.trim()){setResult(r=>({...r,error:'Informe um título.'}));return}
  if(config.categoria==='padrao_agenda'&&!form.id&&!unidadeId){setResult(r=>({...r,error:'Selecione uma unidade antes de cadastrar o padrão.'}));return}
  if(['disponibilidade','padrao_agenda'].includes(config.categoria)&&(!form.dados.dia||!form.dados.inicio||!form.dados.fim||form.dados.fim<=form.dados.inicio)){setResult(r=>({...r,error:'Informe dia e horário final posterior ao inicial.'}));return}
  if(professionalCategory&&(!prof||((config.categoria==='padrao_agenda'||config.categoria==='equipe_referencia')&&!especialidadesProfissional(prof).some(e=>e.cbo===form.dados.cbo)))){setResult(r=>({...r,error:'Selecione um profissional ativo e, quando aplicável, sua especialidade cadastrada.'}));return}
  if(config.categoria==='padrao_autorizacao'&&(!plan||!form.dados.codigo||!form.dados.descricao)){setResult(r=>({...r,error:'Selecione o plano e o procedimento de referência.'}));return}
  if(config.categoria==='nps'&&!/^(10|[0-9])$/.test(form.dados.nota||'')){setResult(r=>({...r,error:'Informe uma nota inteira entre 0 e 10.'}));return}
  setSaving(true)
  try{
    const {error}=await supabase.from('clinica_paciente_registros_complementares').insert({tenant_id:tenantId,paciente_id:pacienteId,unidade_id:form.id?form.unidade_id:unidadeId||null,categoria:config.categoria,titulo:form.titulo.trim(),dados:form.dados,substitui_id:form.id||null})
    if(error)throw error
    setForm(null);setRefresh(v=>v+1)
  }catch(error){setResult(r=>({...r,error:error.message||'Não foi possível salvar.'}))}finally{setSaving(false)}
 }
 return <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
   <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-bold text-slate-900">{config.title}</h3><p className="mt-1 text-xs text-slate-500">{config.hint||'Registros internos vinculados ao paciente. Edições preservam as versões anteriores.'}</p></div>{allowed&&<button type="button" className={clinicPrimaryButtonClass} onClick={()=>setForm({titulo:'',dados:config.categoria==='padrao_agenda'?{situacao:'ativo'}:{}})}><Plus className="h-4 w-4"/>Novo registro</button>}</div>
   {!allowed?<p className="text-sm text-slate-500">A gestão destes registros está disponível inicialmente para administradores da organização.</p>:<>
   {result.error&&<p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{result.error}</p>}
   {form&&<form className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/30 p-4" onSubmit={save}>
     <label className="block text-xs font-semibold">Título<input className={clinicFieldClass+' mt-1'} required maxLength={200} value={form.titulo} onChange={e=>setForm({...form,titulo:e.target.value})}/></label>
     {references.error&&<p role="alert" className="text-xs text-rose-700">{references.error}</p>}
     {references.loading&&<p className="text-xs text-slate-500">Consultando cadastros existentes...</p>}
     {professionalCategory&&<div className="grid gap-3 sm:grid-cols-2"><div><label className="text-xs font-semibold">Profissional cadastrado</label><ClinicCombobox required value={form.dados.profissional_id||''} options={profOptions} onChange={chooseProf} disabled={saving||references.loading} placeholder="Selecione o profissional"/>{!prof&&form.dados[profField]&&<p className="text-xs text-amber-700">Registro anterior: {form.dados[profField]}. Selecione o vínculo atual.</p>}</div>{config.categoria!=='pic_rascunho'&&<div><label className="text-xs font-semibold">Especialidade / CBO</label><ClinicCombobox required value={form.dados.cbo||''} options={especialidadesProfissional(prof).map(e=>({value:e.cbo,label:e.especialidade+' · '+e.cbo}))} disabled={!prof||saving} onChange={v=>{const e=especialidadesProfissional(prof).find(x=>x.cbo===v);updateDados({cbo:v,especialidade:e?.especialidade||''})}}/></div>}</div>}
     {config.categoria==='padrao_autorizacao'&&<div className="space-y-3"><label className="text-xs font-semibold">Plano de saúde do paciente</label><ClinicCombobox required value={form.dados.beneficiario_id||''} options={references.plans.map(b=>({value:b.id,label:(b.convenios?.nome||'Convênio')+' · '+b.numero_carteira,description:b.plano}))} onChange={choosePlan} disabled={saving||references.loading}/><ClinicProcedurePicker tenantId={tenantId} unidadeId={editingUnit} convenioId={plan?.convenio_id} value={form.dados} onChange={updateDados} disabled={saving}/></div>}
     {config.categoria==='contrato_referencia'&&<div><label className="text-xs font-semibold">Importar referência de contrato comercial existente (opcional)</label><ClinicCombobox value={form.dados.contrato_id||''} options={references.contracts.map(c=>({value:c.id,label:c.nome+' · '+(c.numero_contrato||'Sem número'),description:c.status+' · '+date(c.vigencia_inicio)+' a '+date(c.vigencia_fim)}))} onChange={chooseContract} disabled={saving||references.loading}/><p className="text-xs text-slate-500">A referência comercial preenche número, vigência e nome; não é um contrato individual do paciente.</p></div>}
     {config.categoria==='nps'&&paciente&&<div className="flex flex-wrap gap-2">{[paciente.nome,paciente.responsavel_nome].filter(Boolean).map((nome,i)=><button key={i} type="button" className={clinicSecondaryButtonClass} onClick={()=>updateDados({respondente:nome})}>Usar {i===0?'paciente':'responsável'} cadastrado</button>)}</div>}
     <div className="grid gap-3 sm:grid-cols-2">{config.fields.filter(([k])=>!(professionalCategory&&[profField,'especialidade'].includes(k))&&!(config.categoria==='padrao_autorizacao'&&['convenio','tabela','codigo'].includes(k))).map(([k,l,type])=><label key={k} className={'block text-xs font-semibold '+(type==='textarea'?'sm:col-span-2':'')}>{l}
       {type==='textarea'?<textarea rows={4} maxLength={6000} className={clinicFieldClass+' mt-1'} value={form.dados[k]||''} onChange={e=>setForm({...form,dados:{...form.dados,[k]:e.target.value}})}/>:type==='active'?<select className={clinicFieldClass+' mt-1'} value={form.dados[k]||'ativo'} onChange={e=>setForm({...form,dados:{...form.dados,[k]:e.target.value}})}><option value="ativo">Ativo</option><option value="inativo">Inativo</option></select>:type==='weekday'?<select className={clinicFieldClass+' mt-1'} value={form.dados[k]||''} onChange={e=>setForm({...form,dados:{...form.dados,[k]:e.target.value}})}><option value="">Selecione</option>{weekdays.map(d=><option key={d}>{d}</option>)}</select>:<input type={type==='score'?'number':type||'text'} min={type==='score'?0:type==='number'?1:undefined} max={type==='score'?10:undefined} step={type==='score'?1:undefined} required={type==='score'} maxLength={type?undefined:400} className={clinicFieldClass+' mt-1'} value={form.dados[k]??''} onChange={e=>setForm({...form,dados:{...form.dados,[k]:e.target.value}})}/>}
     </label>)}</div>
     <div className="flex justify-end gap-2"><button type="button" disabled={saving} className={clinicSecondaryButtonClass} onClick={()=>setForm(null)}>Cancelar</button><button disabled={saving||references.loading} className={clinicPrimaryButtonClass} type="submit">{saving?'Salvando...':'Salvar registro'}</button></div>
   </form>}
   <label className="flex items-center gap-2 text-xs text-slate-500"><input type="checkbox" checked={history} onChange={e=>setHistory(e.target.checked)}/>Exibir versões anteriores</label>
   {config.categoria==='nps'&&current.length>0&&<p className="text-sm font-semibold text-slate-800">{current.length} resposta(s) · média {(current.reduce((n,r)=>n+Number(r.dados.nota),0)/current.length).toFixed(1)} · NPS do conjunto {Math.round(100*(current.filter(r=>Number(r.dados.nota)>=9).length-current.filter(r=>Number(r.dados.nota)<=6).length)/current.length)}</p>}
   {config.categoria==='padrao_agenda'&&!result.loading&&<div className="space-y-2 rounded-xl bg-slate-50 p-3"><p className="font-semibold text-sm">{weekly.toFixed(1)} horas previstas por semana (soma dos horários cadastrados)</p><div className="grid gap-2 sm:grid-cols-4 xl:grid-cols-7">{[1,2,3,4,5,6,0].map(i=><div key={i} className="rounded-lg bg-white p-2"><p className="font-semibold text-xs">{weekdays[i]}</p>{plans.filter(r=>r.dados.dia===weekdays[i]).sort((a,b)=>a.dados.inicio.localeCompare(b.dados.inicio)).map(r=><div key={r.id} className="mt-2 rounded border border-slate-200 p-2 text-xs"><p className="font-semibold">{r.dados.inicio} – {r.dados.fim}</p><p className="break-words">{r.dados.especialidade||r.titulo}</p><p className={availabilityStatus(r)==='Dentro da disponibilidade'?'text-emerald-700':'text-amber-700'}>{availabilityStatus(r)}</p></div>)}</div>)}</div><p className="text-xs text-slate-500">A comparação usa somente janelas cadastradas; não valida conflitos de profissionais, feriados ou autorizações.</p></div>}
   {result.loading?<ClinicLoading label="Carregando registros..."/>:(history?result.rows.filter(r=>r.categoria===config.categoria):current).length?(history?result.rows.filter(r=>r.categoria===config.categoria):current).map(r=><article key={r.id} className="rounded-xl border border-slate-200 p-3">
     <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="font-semibold text-slate-900">{r.titulo}</p><p className="text-xs text-slate-500">{dateTime(r.created_at)} · {r.unidade_id?'Unidade vinculada':'Organização'} {replaced.has(r.id)?'· Versão anterior':''}</p></div>{!replaced.has(r.id)&&<button type="button" className={clinicSecondaryButtonClass} onClick={()=>setForm({...r,dados:{...r.dados}})}><Pencil className="h-4 w-4"/>Editar</button>}</div>
     <dl className="mt-3 grid gap-3 sm:grid-cols-2">{config.fields.filter(([k])=>r.dados?.[k]!=null&&r.dados[k]!=='').map(([k,l])=><div key={k}><dt className="text-xs text-slate-500">{l}</dt><dd className="whitespace-pre-wrap break-words text-sm">{textValue(r.dados[k])}</dd></div>)}</dl>
   </article>):<ClinicEmptyState title="Nenhum registro cadastrado" description="Adicione informações reais do paciente quando disponíveis." icon={FileText}/>}
   </>}
 </section>
}

const queryLabels={anexos:'Anexos do paciente',cancelamentos:'Agendamentos cancelados',mapa:'Mapa de horas',faltas:'Faltas',equipe:'Equipe de atendimento registrada',unidades:'Unidades vinculadas por plano ou atendimento',anamnese:'Anamnese geral',anamnese_clinica:'Anamnese clínica',evolucao:'Evoluções',relatorios:'Documentos e relatórios clínicos',laudos:'Laudos e documentos médicos',autorizacoes:'Autorizações e saldo por procedimento',titulos:'Títulos financeiros',execucoes:'Procedimentos executados'}
const dateCols=[{key:'inicio',header:'Início',cell:r=>dateTime(r.inicio)},{key:'fim',header:'Fim',cell:r=>dateTime(r.fim)},{key:'profissional',header:'Profissional',cell:r=>r.clinica_profissionais?.nome||'—'},{key:'especialidade',header:'Especialidade',cell:r=>r.especialidade_atendimento||'—'},{key:'status',header:'Status'}]
function PatientQuery({tab,tenantId,pacienteId,unidadeId}){
 const [result,setResult]=useState({loading:true,rows:[],error:''})
 const [refresh,setRefresh]=useState(0)
 const [month,setMonth]=useState(()=>new Date().toISOString().slice(0,7))
 const [week,setWeek]=useState(()=>new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'}))
 const monday=new Date((week||'2026-01-01')+'T12:00:00Z');monday.setUTCDate(monday.getUTCDate()-(monday.getUTCDay()+6)%7)
 const weekDates=Array.from({length:7},(_,i)=>{const d=new Date(monday);d.setUTCDate(d.getUTCDate()+i);return d.toISOString().slice(0,10)})
 useEffect(()=>{
  let active=true
  setResult({loading:true,rows:[],error:''})
  const load=async()=>{
   const unit=q=>unidadeId?q.eq('unidade_id',unidadeId):q
   const atds=()=>read(unit(scoped('clinica_atendimentos','id,unidade_id,profissional_id,clinica_profissionais(nome,especialidade),unidades(nome)',tenantId,pacienteId)))
   if(tab==='anexos')return listarAnexosClinica({tenantId,pacienteId})
   if(['mapa','faltas','cancelamentos','equipe','unidades'].includes(tab)) {
    let q=unit(scoped('clinica_agenda','*,clinica_profissionais(nome,especialidade),unidades(nome)',tenantId,pacienteId)).order('inicio',{ascending:false})
    if(tab==='mapa'){
     const next=new Date(monday);next.setUTCDate(next.getUTCDate()+7);const r=range(weekDates[0],next.toISOString().slice(0,10));q=q.gte('inicio',r.from).lt('inicio',r.to)
    }
    if(tab==='faltas'){
     const [y,m]=month.split('-').map(Number)
     if(!y||!m)return []
     const next=new Date(Date.UTC(y,m,1)).toISOString().slice(0,10)
     const r=range(month+'-01',next)
     q=q.gte('inicio',r.from).lt('inicio',r.to)
     if(tab==='faltas')q=q.eq('status','faltou')
    }
    if(tab==='cancelamentos')q=q.eq('status','cancelado')
    const rows=await read(q)
    if(tab==='equipe')return [...new Map(rows.filter(r=>r.profissional_id).map(r=>[r.profissional_id,{id:r.profissional_id,nome:r.clinica_profissionais?.nome,especialidade:r.especialidade_atendimento||r.clinica_profissionais?.especialidade}])).values()]
    if(tab==='unidades'){
      const beneficios=await read(unit(scoped('clinica_beneficiarios','id,unidade_id,unidades(nome)',tenantId,pacienteId)))
      const episodios=await atds()
      return [...new Map([...rows,...beneficios,...episodios].filter(r=>r.unidade_id).map(r=>[r.unidade_id,{id:r.unidade_id,nome:r.unidades?.nome||'Unidade vinculada'}])).values()]
    }
    return rows
   }
   if(tab==='titulos')return read(unit(scoped('clinica_financeiro_titulos','id,descricao,numero_documento,competencia,vencimento_em,valor_liquido,saldo,status',tenantId,pacienteId)).order('vencimento_em',{ascending:false}))
   const ids=(await atds()).map(r=>r.id)
   if(!ids.length)return []
   // Fracionar consultas por episódio evita URLs excessivas.
   const byIds=async(table,columns)=>{
    let rows=[]
    for(let i=0;i<ids.length;i+=100)rows=rows.concat(await read(supabase.from(table).select(columns).eq('tenant_id',tenantId).in('atendimento_id',ids.slice(i,i+100))))
    return rows
   }
   if(tab==='autorizacoes'){
    const {data,error}=await supabase.rpc('clinica_saldos_autorizacao_paciente',{p_tenant_id:tenantId,p_paciente_id:pacienteId,p_unidade_id:unidadeId||null})
    if(error)throw error
    return Array.isArray(data)?data:[]
   }
   if(tab==='anamnese'||tab==='anamnese_clinica')return (await byIds('clinica_anamneses','id,queixa_principal,historia_doenca_atual,antecedentes_pessoais,antecedentes_familiares,hipotese_diagnostica,conduta_inicial,assinado_em,created_at')).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)))
   if(tab==='evolucao')return (await byIds('clinica_prontuario_evolucoes','id,titulo,tipo,conteudo,assinado_em,created_at,clinica_profissionais(nome)')).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)))
   if(tab==='relatorios'||tab==='laudos')return (await byIds('clinica_documentos_clinicos','id,titulo,tipo_documento,status,emitido_em,assinado_em')).filter(r=>tab==='relatorios'||/laudo|atestado|relat[oó]rio/i.test(r.tipo_documento||'')).sort((a,b)=>String(b.emitido_em).localeCompare(String(a.emitido_em)))
   if(tab==='execucoes')return (await byIds('clinica_procedimentos_executados','id,codigo_tabela,codigo_tuss,descricao,executado_em,quantidade,status,clinica_profissionais(nome)')).sort((a,b)=>String(b.executado_em).localeCompare(String(a.executado_em)))
   return []
  }
  load().then(rows=>{if(active)setResult({loading:false,rows,error:''})}).catch(e=>{if(active)setResult({loading:false,rows:[],error:e.message||'Falha na consulta.'})})
  return()=>{active=false}
 },[tab,tenantId,pacienteId,unidadeId,refresh,month,week])
 const rows=result.rows
 const [abrindoAnexo,setAbrindoAnexo]=useState(null)
 const abrirAnexo=async(anexo)=>{const janela=window.open('about:blank','_blank');setAbrindoAnexo(anexo.id);try{const url=await criarUrlAssinadaAnexoClinica({storagePath:anexo.storage_path,expiresIn:300});if(janela)janela.location.href=url;else window.location.href=url}catch(error){if(janela)janela.close();setResult(r=>({...r,error:error.message||'Não foi possível abrir o anexo.'}))}finally{setAbrindoAnexo(null)}}
 const cols=tab==='anexos'?[{key:'nome_arquivo',header:'Arquivo',cell:r=><div className="min-w-0"><p className="truncate font-semibold">{r.nome_arquivo||'Arquivo sem nome'}</p><p className="text-xs text-slate-500">{r.descricao||r.categoria||'Anexo do paciente'}</p></div>},{key:'categoria',header:'Categoria'},{key:'created_at',header:'Incluído em',cell:r=>dateTime(r.created_at)},{key:'abrir',header:'Ação',sortable:false,cell:r=><button type="button" disabled={abrindoAnexo===r.id} onClick={()=>void abrirAnexo(r)} className={clinicSecondaryButtonClass}><Download className="h-4 w-4"/>Abrir</button>}]:tab==='autorizacoes'?[{key:'numero',header:'Guia operadora'},{key:'codigo_procedimento',header:'Código',cell:r=>[r.codigo_tabela,r.codigo_procedimento].filter(Boolean).join(' · ')||'—'},{key:'descricao',header:'Descrição'},{key:'quantidade_autorizada',header:'Autorizadas'},{key:'quantidade_utilizada',header:'Utilizadas'},{key:'reservadas',header:'Reservadas'},{key:'saldo',header:'Saldo disponível',cell:r=>r.saldo??'—'},{key:'validade_ate',header:'Validade',cell:r=>date(r.validade_ate)},{key:'headerStatus',header:'Autorização'},{key:'status',header:'Item'}]:tab==='titulos'?[{key:'descricao',header:'Título'},{key:'numero_documento',header:'Documento'},{key:'vencimento_em',header:'Vencimento',cell:r=>date(r.vencimento_em)},{key:'valor_liquido',header:'Valor',cell:r=>money(r.valor_liquido)},{key:'saldo',header:'Saldo',cell:r=>money(r.saldo)},{key:'status',header:'Status'}]:tab==='equipe'?[{key:'nome',header:'Profissional'},{key:'especialidade',header:'Especialidade'}]:tab==='unidades'?[{key:'nome',header:'Unidade'}]:['mapa','faltas','cancelamentos'].includes(tab)?(tab==='cancelamentos'?[{key:'inicio',header:'Data e horário agendados',cell:r=>dateTime(r.inicio)},{key:'cancelado_em',header:'Cancelado em',cell:r=>dateTime(r.cancelado_em)},{key:'fim',header:'Fim previsto',cell:r=>dateTime(r.fim)},{key:'profissional',header:'Profissional',cell:r=>r.clinica_profissionais?.nome||'—'},{key:'especialidade_atendimento',header:'Especialidade',cell:r=>r.especialidade_atendimento||'—'},{key:'motivo_cancelamento',header:'Motivo',cell:r=>r.motivo_cancelamento||r.justificativa_cancelamento||r.observacoes_cancelamento||'Não informado'},{key:'status',header:'Status',cell:()=> <ClinicStatusBadge tone="rose">Cancelado</ClinicStatusBadge>}]:dateCols):tab==='execucoes'?[{key:'executado_em',header:'Execução',cell:r=>dateTime(r.executado_em)},{key:'codigo_tuss',header:'Código'},{key:'descricao',header:'Procedimento'},{key:'quantidade',header:'Qtd.'},{key:'status',header:'Status'}]:[{key:'titulo',header:'Documento'},{key:'tipo_documento',header:'Tipo'},{key:'emitido_em',header:'Emissão',cell:r=>date(r.emitido_em)},{key:'status',header:'Status'}]
 const anamnese=['anamnese','anamnese_clinica','evolucao'].includes(tab)
 const hours=rows.filter(r=>!['cancelado','faltou'].includes(r.status)).reduce((s,r)=>s+Math.max(0,(new Date(r.fim)-new Date(r.inicio))/3600000),0)
 return <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
  <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-bold text-slate-900">{queryLabels[tab]}</h3><p className="text-xs text-slate-500">Consulta dos registros existentes do paciente{unidadeId?' na unidade selecionada':''}.</p></div><button type="button" className={clinicSecondaryButtonClass} onClick={()=>setRefresh(v=>v+1)}><RefreshCw className="h-4 w-4"/>Atualizar</button></div>
  {tab==='faltas'&&<div className="flex flex-wrap items-center gap-3"><input aria-label="Competência" type="month" className={clinicFieldClass+' max-w-48'} value={month} onChange={e=>setMonth(e.target.value)}/><span className="text-sm font-semibold">{rows.length} falta(s)</span></div>}
  {tab==='mapa'&&<><div className="flex flex-wrap items-center gap-3"><label className="text-xs font-semibold">Semana de referência<input aria-label="Data da semana" type="date" className={clinicFieldClass+' mt-1'} value={week} onChange={e=>{if(e.target.value)setWeek(e.target.value)}}/></label><span className="text-sm font-semibold">{hours.toFixed(1)} h agendadas na semana, excluindo faltas e cancelamentos</span></div><div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">{weekDates.map((day,i)=>{const sessions=rows.filter(r=>new Date(r.inicio).toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})===day).sort((a,b)=>a.inicio.localeCompare(b.inicio));return <div key={day} className="rounded-lg border border-slate-200 p-2"><p className="font-semibold text-xs">{weekdays[(i+1)%7]} · {day.slice(8,10)}/{day.slice(5,7)}</p>{sessions.length?sessions.map(r=><div key={r.id} className="mt-2 rounded-lg bg-slate-50 p-2 text-xs"><p className="font-semibold">{new Date(r.inicio).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:'America/Sao_Paulo'})} – {new Date(r.fim).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:'America/Sao_Paulo'})}</p><p className="break-words">{r.especialidade_atendimento||r.clinica_profissionais?.especialidade||'Atendimento'}</p><p className="text-slate-500">{r.clinica_profissionais?.nome||'—'}</p><p className="text-slate-500">{r.status}</p></div>):<p className="mt-2 text-xs text-slate-400">Sem sessões</p>}</div>})}</div></>}
  {tab==='autorizacoes'&&<p className="text-xs text-slate-500">Saldo por item após deduzir sessões utilizadas e reservas da agenda. O saldo não confirma validade ou elegibilidade; autorizações duplicadas não devem ser somadas.</p>}
  {tab==='autorizacoes'&&[...new Map(rows.filter(r=>r.autorizacao_id).map(r=>[r.autorizacao_id,r])).values()].map(r=><ClinicAuthorizationAttachments key={r.autorizacao_id} tenantId={tenantId} pacienteId={pacienteId} metadata={{tipo:'autorizacao_clinica',autorizacao_tiss_id:r.autorizacao_id}} title={'Anexos · Guia '+(r.numero||'sem número')} compact/>)}
  {tab==='execucoes'&&<p className="text-xs text-slate-500">Procedimentos executados no atendimento. O registro de execução das metas PIC é apresentado separadamente acima.</p>}
  {['anamnese','anamnese_clinica'].includes(tab)&&<p className="text-xs text-slate-500">Consulta do mesmo histórico de anamnese existente; o sistema ainda não possui modelos separados por tipo.</p>}
  {tab==='cancelamentos'&&<p className="text-xs text-slate-500">Histórico de sessões canceladas deste paciente. Os agendamentos permanecem preservados para consulta; nenhum horário é reativado ou alterado aqui.</p>}{tab==='anexos'&&<p className="text-xs text-slate-500">Arquivos vinculados diretamente ao cadastro e aos atendimentos deste paciente. O acesso usa link temporário seguro.</p>}{result.error?<p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{result.error}</p>:result.loading?<ClinicLoading label="Carregando registros do paciente..."/>:anamnese?rows.length?rows.map(r=><details key={r.id} className="rounded-xl border border-slate-200 p-3"><summary className="cursor-pointer font-semibold text-sm">{r.titulo||r.queixa_principal||'Anamnese'} · {dateTime(r.created_at)} <ClinicStatusBadge tone={r.assinado_em?'emerald':'amber'}>{r.assinado_em?'Assinado':'Não assinado'}</ClinicStatusBadge></summary><dl className="mt-3 space-y-3">{[['queixa_principal','Queixa principal'],['historia_doenca_atual','História atual'],['antecedentes_pessoais','Antecedentes pessoais'],['antecedentes_familiares','Antecedentes familiares'],['hipotese_diagnostica','Hipótese diagnóstica'],['conduta_inicial','Conduta inicial'],['conteudo','Evolução']].filter(([k])=>r[k]).map(([k,l])=><div key={k}><dt className="text-xs font-semibold text-slate-500">{l}</dt><dd className="whitespace-pre-wrap break-words text-sm">{textValue(r[k])}</dd></div>)}</dl></details>):<ClinicEmptyState title="Nenhum registro disponível" icon={FileText}/>:<ClinicDataTable data={rows} columns={cols} minWidth={tab==='autorizacoes'?'950px':'600px'} pageSize={10} emptyTitle="Nenhum registro encontrado"/>}
 </section>
}

export default function ClinicPatientSections({tab,tenantId,paciente,unidadeId}){
 const {hasFeature}=useEntitlements()
 const {profile}=useAuth()
 const admin=profile?.tenant_id===tenantId&&(profile?.role==='admin_grupo'||profile?.is_tenant_admin===true)
 const config=recordConfigs[tab]
 const query=queryLabels[tab]
 const feature=patientGroups.flatMap(g=>g.items).find(([id])=>id===tab)?.[2]
 if(feature&&!hasFeature(feature))return null
 const key=tenantId+':'+paciente.id+':'+(unidadeId||'')+':'+tab
 if(['pic','protocolos','execucoes','performance'].includes(tab)){
   if(!hasFeature('clinica_prontuario'))return <ClinicEmptyState title="Prontuário necessário" description="A gestão dos planos e indicadores requer acesso ao prontuário." icon={FileText}/>
   return <div className="space-y-3"><ClinicPatientPIC key={key} tab={tab} tenantId={tenantId} pacienteId={paciente.id} unidadeId={unidadeId}/>{['pic','protocolos'].includes(tab)&&admin&&config&&<details className="rounded-xl border border-slate-200 p-3"><summary className="cursor-pointer text-sm font-semibold">Rascunhos administrativos anteriores</summary><div className="mt-3"><PatientRecords key={key+':rascunhos'} config={config} tenantId={tenantId} pacienteId={paciente.id} unidadeId={unidadeId} paciente={paciente}/></div></details>}{tab==='execucoes'&&admin&&<PatientQuery key={key+':procedimentos'} tab="execucoes" tenantId={tenantId} pacienteId={paciente.id} unidadeId={unidadeId}/>}</div>
 }
 if(tab==='autorizacoes'&&admin)return <div className="space-y-3"><ClinicPatientPriorAuth key={key+':cadastro'} tenantId={tenantId} pacienteId={paciente.id} unidadeId={unidadeId}/><ClinicPatientTissAuthorizationManager key={key+':tiss-gestao'} tenantId={tenantId} pacienteId={paciente.id} unidadeId={unidadeId}/><PatientQuery key={key+':saldo'} tab="autorizacoes" tenantId={tenantId} pacienteId={paciente.id} unidadeId={unidadeId}/></div>
 if(['anexos','cancelamentos'].includes(tab))return <PatientQuery key={key} tab={tab} tenantId={tenantId} pacienteId={paciente.id} unidadeId={unidadeId}/>
 if(tab==='autorizacoes_previas')return admin?<ClinicPatientPriorAuth key={key} tenantId={tenantId} pacienteId={paciente.id} unidadeId={unidadeId}/>:<ClinicEmptyState title="Acesso restrito" description="Solicitações antecipadas disponíveis inicialmente para administradores da organização." icon={FileText}/>
 if(tab==='notas')return <ClinicEmptyState title="Notas fiscais" description="Emissão e histórico de notas fiscais por paciente ainda precisam de integração fiscal. Consulte os títulos e guias existentes." icon={FileText}/>
 if(tab==='resumo')return <div className="grid gap-3 sm:grid-cols-2">{[['Prontuário',paciente.numero_prontuario],['Responsável',paciente.responsavel_nome],['Telefone',paciente.telefone],['Status',paciente.status],['Planos cadastrados',paciente.clinica_beneficiarios?.length||0],['Observações cadastrais',paciente.observacoes_cadastrais]].map(([l,v])=><div key={l} className="rounded-xl border border-slate-200 p-3"><p className="text-xs text-slate-500">{l}</p><p className="mt-1 whitespace-pre-wrap break-words font-semibold text-sm">{textValue(v)}</p></div>)}</div>
 return <div className="space-y-3">
  {tab==='responsaveis'&&<section className="rounded-xl border border-slate-200 p-4"><h3 className="font-bold">Responsável do cadastro</h3><dl className="mt-3 grid gap-3 sm:grid-cols-2">{[['Nome',paciente.responsavel_nome],['Parentesco',paciente.responsavel_parentesco],['Telefone',paciente.responsavel_telefone],['CPF',paciente.responsavel_cpf]].map(([l,v])=><div key={l}><dt className="text-xs text-slate-500">{l}</dt><dd className="text-sm">{textValue(v)}</dd></div>)}</dl></section>}
  {query&&(admin?<PatientQuery key={key} tab={tab} tenantId={tenantId} pacienteId={paciente.id} unidadeId={unidadeId}/>:<p className="rounded-xl border border-slate-200 p-4 text-sm text-slate-500">Consulta complementar disponível inicialmente para administradores. Utilize os módulos assistenciais existentes conforme suas permissões.</p>)}
  {config&&<PatientRecords key={key+':registros'} config={config} tenantId={tenantId} pacienteId={paciente.id} unidadeId={unidadeId} paciente={paciente}/>}
 </div>
}
