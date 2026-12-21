import { useEffect,useState } from 'react'
import { Link } from 'react-router-dom'
import { ShieldCheck,ArrowRight,RefreshCw } from 'lucide-react'
import { ClinicPanel,ClinicLoading,clinicSecondaryButtonClass } from './ClinicUI'
import { consultarPrazosDashboardClinica } from '../../services/clinicaDashboardService'

const caminho='/clinica/faturamento-tiss?tab=auditoria'
export default function PainelAuditoriaDashboard({tenantId,unidadeId,hoje}){
 const [pedido,setPedido]=useState(0),[resultado,setResultado]=useState(null),[falha,setFalha]=useState(null)
 const dados=resultado?.pedido===pedido?resultado.dados:null
 const erro=falha?.pedido===pedido?falha.mensagem:''
 const loading=pedido>0&&!dados&&!erro
 useEffect(()=>{
   if(!pedido)return
   let ativo=true
   consultarPrazosDashboardClinica({tenantId,unidadeId,hoje,ativo:()=>ativo})
     .then(dados=>{if(ativo)setResultado({pedido,dados})})
     .catch(()=>{if(ativo)setFalha({pedido,mensagem:'Não foi possível consultar os prazos da auditoria. Tente novamente.'})})
   return()=>{ativo=false}
 },[tenantId,unidadeId,hoje,pedido])
 const cards=[
   {id:'vencido',nome:'Vencidos',tone:'border-rose-200 bg-rose-50 text-rose-800'},
   {id:'hoje',nome:'Vencem hoje',tone:'border-amber-200 bg-amber-50 text-amber-800'},
   {id:'proximo',nome:'Próximos 3 dias',tone:'border-amber-200 bg-amber-50 text-amber-800'},
   {id:'sem_prazo',nome:'Sem data-alvo',tone:'border-slate-200 bg-slate-50 text-slate-700'},
 ]
 return <ClinicPanel title="Auditoria pré-faturamento" icon={ShieldCheck} description="Prazos internos das guias abertas, sem análise de preço ou validação de críticas.">
   <div className="space-y-3">
     <div className="flex flex-wrap justify-between gap-2">
       <button type="button" disabled={loading||!tenantId} onClick={()=>setPedido(p=>p+1)} className={clinicSecondaryButtonClass}><RefreshCw className="h-4 w-4"/>{dados?'Atualizar prazos':'Consultar prazos'}</button>
       <Link to={caminho} className={clinicSecondaryButtonClass}>Abrir auditoria <ArrowRight className="h-4 w-4"/></Link>
     </div>
     {loading&&<ClinicLoading label="Consultando tratamentos das guias abertas…"/>}
     {erro&&<p role="alert" className="text-sm text-rose-700">{erro}</p>}
     <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
       {cards.map(c=><Link key={c.id} to={caminho+'&prazo='+c.id} className={'rounded-xl border p-3 transition hover:shadow-sm '+c.tone}><p className="text-xs font-semibold">{c.nome}</p><strong className="mt-1 block text-2xl tabular-nums">{dados?.prazos[c.id]??'—'}</strong></Link>)}
     </div>
     {dados?<div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
       <span>{dados.total} guias consultadas</span><span>{dados.semResponsavel} não revisadas sem responsável</span><span>{dados.prazos.no_prazo} no prazo</span><span>{dados.prazos.revisado} com tratamento revisado</span>{dados.prazos.indisponivel>0&&<span>{dados.prazos.indisponivel} com data indisponível</span>}
     </div>:<p className="text-xs text-slate-500">Consulta sob demanda para não atrasar a abertura do painel. “—” significa ainda não consultado.</p>}
   </div>
 </ClinicPanel>
}
