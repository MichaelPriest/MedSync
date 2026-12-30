import { useCallback,useEffect,useMemo,useRef,useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight,CheckCircle2,Plus,RefreshCw,ShieldCheck,FileCheck2,AlertTriangle,Layers3,Zap } from 'lucide-react'
import { RelatorioClinicoIcon as BarChart3, UnidadeClinicaIcon as Building2, AgendaClinicaIcon as CalendarDays, FinanceiroClinicoIcon as CircleDollarSign, AtendimentoClinicoIcon as Stethoscope, PacienteIcon as UsersRound } from '../../../components/layout/MedSyncCoreIcons'
import { GuiaFaturamentoIcon as FileText } from '../../../components/layout/MedSyncTissIcons'
import { Bar,BarChart,CartesianGrid,Legend,ResponsiveContainer,Tooltip,XAxis,YAxis } from 'recharts'
import { ClinicLoading,ClinicMetricCard,ClinicPage,ClinicPanel,ClinicStatusBadge,clinicSecondaryButtonClass } from '../../../components/clinica/ClinicUI'
import PainelAuditoriaDashboard from '../../../components/clinica/PainelAuditoriaDashboard'
import { useAuth } from '../../../contexts/AuthContext'
import { useTenant } from '../../../contexts/TenantContext'
import { useEntitlements } from '../../../contexts/EntitlementsContext'
import { contarLotesPendentesNF } from '../../../services/clinicaNotasFiscaisService'
import { obterResumoClinica } from '../../../services/clinicaTissRuntimeService'
import { listarPainelClinica } from '../../../services/clinicaDashboardService'
import { janelaDashboardClinica } from '../../../lib/clinica/consultasClinica.js'
import { montarAgendaDashboard,montarSerieDashboard } from '../../../lib/clinica/dashboardClinica.js'

const money=v=>v==null?'—':Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const hora=v=>new Date(v).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:'America/Sao_Paulo'})
const statusTone={confirmado:'emerald',atendido:'emerald',agendado:'sky',presente:'amber',faltou:'rose',cancelado:'slate',rascunho:'slate',pendencia:'amber',pronta_envio:'emerald'}
const statusNome={confirmado:'Confirmado',atendido:'Atendido',agendado:'Agendado',presente:'Presente',faltou:'Faltou',cancelado:'Cancelado',rascunho:'Rascunho',pendencia:'Pendência',pronta_envio:'Pronta para lote'}
const tiss='/clinica/faturamento-tiss'
const atalhos=[
 {to:'/clinica/agenda',label:'Agenda',icon:CalendarDays},{to:'/clinica/atendimentos',label:'Atendimentos',icon:Stethoscope},
 {to:tiss+'?tab=auditoria',label:'Auditoria',icon:ShieldCheck},{to:tiss+'?tab=fechamento',label:'Fechamento',icon:FileCheck2},
 {to:'/clinica/lotes-tiss',label:'Lotes TISS',icon:Layers3},{to:'/clinica/relatorios',label:'Relatórios',icon:BarChart3},
]
function Atencao({valor,label,to,icon:Icon}){
 return <Link to={to} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 transition hover:border-blue-300">
   <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700"><Icon className="h-5 w-5"/></span>
   <div className="min-w-0 flex-1"><p className="text-xs text-slate-600">{label}</p><strong className="text-xl tabular-nums text-slate-900">{valor??'—'}</strong></div><ArrowRight className="h-4 w-4 text-slate-400"/>
 </Link>
}
export default function DashboardClinica(){
 const {profile}=useAuth(),{tenantAtual,unidadeAtual}=useTenant()
 const {hasFeature,loading:permissaoCarregando,error:permissaoErro}=useEntitlements()
 const acessoNF=!permissaoCarregando&&!permissaoErro&&hasFeature('conciliacoes')
 const scope=(tenantAtual?.id||'')+':'+(unidadeAtual?.id||'')+':'+acessoNF
 const [estado,setEstado]=useState(null),[loading,setLoading]=useState(true)
 const [janela,setJanela]=useState(janelaDashboardClinica),[modo,setModo]=useState('quantidades')
 const requestRef=useRef(0)
 const carregar=useCallback(async()=>{
   if(!tenantAtual?.id)return
   const request=++requestRef.current,periodo=janelaDashboardClinica(),ativo=()=>request===requestRef.current
   const args={tenantId:tenantAtual.id,unidadeId:unidadeAtual?.id||null,janela:periodo,ativo}
   setLoading(true)
   const [summary,detalhes,nf]=await Promise.allSettled([obterResumoClinica(args),listarPainelClinica(args),acessoNF?contarLotesPendentesNF(args):Promise.resolve(null)])
   if(!ativo())return
   setJanela(periodo)
   setEstado({scope,notasPendentes:nf.status==='fulfilled'?nf.value:null,resumo:summary.status==='fulfilled'?summary.value:null,dados:detalhes.status==='fulfilled'?detalhes.value:null,
     erroResumo:summary.status==='rejected',erroDados:detalhes.status==='rejected',atualizadoEm:new Date(),request})
   setLoading(false)
 },[tenantAtual?.id,unidadeAtual?.id,scope,acessoNF])
 useEffect(()=>{void carregar();return()=>{requestRef.current++}},[carregar])
 const atual=estado?.scope===scope?estado:null,carregando=loading||!atual
 const resumo=carregando?null:atual.resumo,dados=carregando?null:atual.dados
 const atualizadoEm=atual?.atualizadoEm
 const agenda=useMemo(()=>dados?montarAgendaDashboard(dados.agenda,janela.hoje,atualizadoEm):null,[dados,janela.hoje,atualizadoEm])
 const serie=useMemo(()=>dados?montarSerieDashboard(dados.agenda,dados.guias,janela.dias):[],[dados,janela.dias])
 const guiasAbertas=dados?.guiasAbertas||[]
 const cards=[
   {label:'Pacientes ativos',value:resumo?.pacientes,icon:UsersRound,hint:'Toda a organização',to:'/clinica/pacientes',tone:'sky'},
   {label:'Agenda de hoje',value:resumo?.agendaHoje,icon:CalendarDays,hint:'Agendamentos não cancelados',to:'/clinica/agenda',tone:'sky'},
   {label:'Atendimentos em andamento',value:resumo?.atendimentosAbertos,icon:Stethoscope,hint:'Fluxo assistencial aberto',to:'/clinica/atendimentos',tone:'violet'},
   {label:'Faturamento pendente',value:resumo?(resumo?.guiasPendentes || 0) + (resumo?.guiasProntas || 0):null,icon:FileText,hint:'Rascunho, pendência e pronta para lote',to:tiss,tone:'amber'},
   {label:'Valor pronto para faturar',value:money(resumo?.valorProntoFaturar),icon:CircleDollarSign,hint:resumo?resumo.guiasProntas+' guias prontas para lote':'Não consultado',to:tiss,tone:'emerald'},
   {label:'Lotes em acompanhamento',value:resumo?.lotesAbertos,icon:Layers3,hint:'Rascunho, pronto, enviado ou protocolado',to:'/clinica/lotes-tiss',tone:'violet'},
 ]
 const firstName=String(profile?.nome_completo||profile?.nome||'Profissional').split(' ')[0]
 const totalSerie=serie.reduce((a,b)=>({valor:a.valor+Math.round(b.valor*100),semValor:a.semValor+b.semValor,guias:a.guias+b.guias}),{valor:0,semValor:0,guias:0})
 return <ClinicPage>
   <section className="rounded-2xl border border-blue-200/70 bg-gradient-to-br from-[#0b56e8] to-indigo-600 p-5 text-white shadow-[0_12px_32px_rgba(37,99,235,0.18)] sm:flex sm:items-center sm:justify-between sm:gap-4">
     <div><p className="text-sm text-blue-100">Olá, {firstName}</p><h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">Seu dia clínico em um só lugar</h1>
       <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-blue-100"><Building2 className="h-4 w-4"/>{unidadeAtual?.nome||'Todas as unidades'} · {new Date(janela.hoje+'T12:00:00Z').toLocaleDateString('pt-BR',{timeZone:'UTC',dateStyle:'long'})}</p>
       {atual&&!carregando&&<p className="mt-1 text-xs text-blue-100">Consulta às {hora(atual.atualizadoEm)}</p>}
     </div>
     <div className="mt-4 flex flex-wrap gap-2 sm:mt-0">
       <Link to="/clinica/agenda" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-blue-700 hover:bg-blue-50"><Plus className="h-4 w-4"/>Novo agendamento</Link>
       <button type="button" onClick={()=>void carregar()} disabled={carregando||!tenantAtual?.id} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 text-sm font-semibold text-white hover:bg-white/20 disabled:opacity-50"><RefreshCw className="h-4 w-4"/>Atualizar</button>
     </div>
   </section>
   {!tenantAtual?.id?<ClinicPanel>Selecione uma organização para consultar os indicadores.</ClinicPanel>:carregando?<ClinicPanel><ClinicLoading label="Carregando indicadores da clínica…"/></ClinicPanel>:<>
     {(atual.erroResumo||atual.erroDados)&&<div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><span>{atual.erroResumo?'Resumo operacional indisponível. ':''}{atual.erroDados?'Detalhes da agenda e guias indisponíveis.':''} Dados indisponíveis não são exibidos como zero.</span><button type="button" className={clinicSecondaryButtonClass} onClick={()=>void carregar()}>Tentar novamente</button></div>}
     <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">{cards.map(c=><ClinicMetricCard key={c.label} {...c} value={c.value??'—'}/>)}</section>
     <section className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
       <ClinicPanel title="Agenda do dia" icon={CalendarDays} action={<Link className={clinicSecondaryButtonClass} to="/clinica/agenda">Abrir agenda <ArrowRight className="h-4 w-4"/></Link>}>
         <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{['agendado','confirmado','presente','atendido','faltou','cancelado'].map(k=><div key={k} className="rounded-xl border border-slate-200 p-3"><ClinicStatusBadge tone={statusTone[k]}>{statusNome[k]}</ClinicStatusBadge><strong className="mt-2 block text-xl tabular-nums text-slate-900">{agenda?.totais[k]??'—'}</strong></div>)}</div>
         {agenda?.totais.outros>0&&<p className="mt-2 text-xs text-slate-500">Outras situações: {agenda.totais.outros}</p>}
         {agenda&&<p className="mt-3 text-xs text-slate-500">{agenda.total} agendamentos registrados hoje, incluindo cancelamentos.</p>}
       </ClinicPanel>
       <ClinicPanel title="Pontos de atenção" icon={AlertTriangle}>
         <div className="grid gap-2 sm:grid-cols-2">
           <Atencao valor={agenda?.atrasados} label="Horário passado, ainda agendado ou confirmado" to="/clinica/agenda" icon={CalendarDays}/>
           <Atencao valor={agenda?.semProfissional} label="Sessões sem profissional vinculado" to="/clinica/agenda" icon={Stethoscope}/>
           <Atencao valor={resumo?.guiasPendentes} label="Guias em rascunho ou pendência" to={tiss+'?tab=guias'} icon={FileText}/>
           {acessoNF && <Atencao valor={atual.notasPendentes} label="Lotes com nota fiscal pendente" to="/clinica/lotes-tiss?nf=pendente" icon={FileText}/>}
           <Atencao valor={resumo?.guiasProntas} label="Guias disponíveis para lote" to={tiss+'?tab=guias'} icon={CheckCircle2}/>
         </div>
       </ClinicPanel>
     </section>
     <PainelAuditoriaDashboard key={scope+':'+atual.request} tenantId={tenantAtual.id} unidadeId={unidadeAtual?.id||null} hoje={janela.hoje}/>
     <section className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,0.8fr)]">
       <ClinicPanel title="Fluxo operacional" description="Últimos 7 dias, pela data de agenda e de criação da guia, não pela competência fiscal." icon={BarChart3} action={<div className="flex gap-1 rounded-lg border p-1">{[['quantidades','Quantidade'],['valor','Valores']].map(([id,label])=><button type="button" key={id} aria-pressed={modo===id} onClick={()=>setModo(id)} className={'rounded-md px-3 py-2 text-xs font-semibold '+(modo===id?'bg-blue-600 text-white':'text-slate-500')}>{label}</button>)}</div>}>
         {!dados?<p className="py-10 text-center text-sm text-slate-500">Série indisponível.</p>:<>
           {modo==='valor'&&<p className="mb-3 text-sm font-semibold text-slate-700">{money(totalSerie.valor/100)} em {totalSerie.guias} guias não canceladas{totalSerie.semValor>0?' · '+totalSerie.semValor+' sem valor válido':''}. Não representa receita recebida.</p>}
           <div className="h-[260px] w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={serie} margin={{top:8,right:8,left:modo==='valor'?16:-10,bottom:0}}>
             <CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="dia" tick={{fontSize:11}} axisLine={false}/><YAxis allowDecimals={modo==='valor'} tick={{fontSize:10}} tickFormatter={modo==='valor'?v=>Number(v).toLocaleString('pt-BR'):undefined}/>
             <Tooltip formatter={modo==='valor'?v=>money(v):undefined}/><Legend iconType="circle" wrapperStyle={{fontSize:11}}/>
             {modo==='valor'?<Bar dataKey="valor" name="Valor registrado (R$)" fill="#16a34a" radius={[4,4,0,0]} maxBarSize={36}/>:<>
               <Bar dataKey="agendamentos" name="Agenda não cancelada" fill="#2563eb" radius={[4,4,0,0]} maxBarSize={22}/><Bar dataKey="realizados" name="Atendidos" fill="#16a34a" radius={[4,4,0,0]} maxBarSize={22}/><Bar dataKey="guias" name="Guias criadas" fill="#7c3aed" radius={[4,4,0,0]} maxBarSize={22}/>
             </>}
           </BarChart></ResponsiveContainer></div>
         </>}
       </ClinicPanel>
       <ClinicPanel title="Ações prioritárias" icon={Zap}><div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1">{atalhos.map(({to,label,icon:Icon})=><Link key={to} to={to} className="flex min-h-11 items-center gap-3 rounded-lg border border-slate-200 p-3 transition hover:border-blue-300 hover:bg-blue-50/30"><Icon className="h-5 w-5 text-blue-600"/><span className="flex-1 text-sm font-semibold text-slate-800">{label}</span><ArrowRight className="h-4 w-4 text-slate-400"/></Link>)}</div></ClinicPanel>
     </section>
     <section className="grid gap-4 xl:grid-cols-2">
       <ClinicPanel title="Próximos atendimentos" icon={Stethoscope} action={<Link to="/clinica/agenda" className="text-xs font-semibold text-blue-600">Ver agenda completa</Link>}>
         {!agenda?<p className="py-5 text-sm text-slate-500">Agenda indisponível.</p>:agenda.proximos.length?<div className="divide-y divide-slate-100">{agenda.proximos.slice(0,5).map(r=><Link key={r.id} to="/clinica/agenda" className="flex items-center gap-3 py-3"><strong className="shrink-0 text-sm text-slate-700">{hora(r.inicio)}</strong><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-slate-900">{r.clinica_pacientes?.nome||'Paciente'}</p><p className="truncate text-xs text-slate-500">{r.tipo||'Atendimento'} · {r.clinica_profissionais?.nome||'Profissional não definido'}</p></div><ClinicStatusBadge tone={statusTone[r.status]}>{statusNome[r.status]}</ClinicStatusBadge></Link>)}</div>:<p className="py-5 text-sm text-slate-500">Nenhum agendamento futuro pendente hoje.</p>}
         {agenda?.proximos.length>5&&<p className="mt-2 text-xs text-slate-500">Exibindo 5 de {agenda.proximos.length} próximos atendimentos.</p>}
       </ClinicPanel>
       <ClinicPanel title="Guias em aberto" icon={FileText} description="Até cinco guias recentes; os totais estão no resumo." action={<Link to={tiss} className="text-xs font-semibold text-blue-600">Ver todas</Link>}>
         {!dados?<p className="py-5 text-sm text-slate-500">Guias indisponíveis.</p>:guiasAbertas.length?<div className="divide-y divide-slate-100">{guiasAbertas.slice(0, 5).map(g=><Link key={g.id} to={tiss} className="flex items-center gap-3 py-3"><FileText className="h-5 w-5 shrink-0 text-violet-600"/><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-slate-900">#{g.numero_guia_prestador||g.id?.slice(0,8)}</p><p className="truncate text-xs text-slate-500">{g.paciente_nome||'Paciente'} · {g.convenio_nome||'Operadora'}</p></div><ClinicStatusBadge tone={statusTone[g.status]||'slate'}>{statusNome[g.status]||g.status}</ClinicStatusBadge></Link>)}</div>:<p className="py-5 text-sm text-slate-500">Nenhuma guia em aberto.</p>}
       </ClinicPanel>
     </section>
   </>}
 </ClinicPage>
}
