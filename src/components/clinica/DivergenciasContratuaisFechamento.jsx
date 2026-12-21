import { useEffect, useMemo, useState } from 'react'
import { PRAZOS_INTERNOS,classificarPrazoInterno,rotuloPrazoInterno,resumirPrazosInternos } from '../../lib/clinica/auditoriaPrazoInterno.js'
import ClinicDataTable from './ClinicDataTable'
import TratamentoAuditoriaGuia from './TratamentoAuditoriaGuia'
import { ClinicLoading, ClinicStatusBadge, clinicFieldClass, clinicSecondaryButtonClass } from './ClinicUI'
import { agruparDivergenciasFechamento, podeEncaminharDivergencia, sugestaoDivergenciaFechamento } from '../../lib/clinica/fechamentoDivergencias.js'
import { chaveResponsavelAuditoria } from '../../lib/clinica/indicadoresAuditoria.js'
import { SITUACOES_TRATAMENTO, situacaoTratamentoAuditoria, rotuloTratamentoAuditoria } from '../../lib/clinica/auditoriaTratamento.js'
import { consultarTratamentosAuditoria } from '../../services/clinicaAuditoriaTratamentoService'
import { montarWorkbookAuditoria } from '../../lib/clinica/auditoriaPreFaturamento.js'

const moeda=v=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const nomeGuia=r=>r.guia.numero_guia_prestador||r.id
const responsavel=r=>!r.tratamentoConsultado?'Não consultado':r.tratamento?.responsavel_nome||'Não atribuído'

export default function DivergenciasContratuaisFechamento({tenantId,competencia,linhas,ocupado}){
 const grupos=useMemo(()=>agruparDivergenciasFechamento(linhas,tenantId),[linhas,tenantId])
 const [pedido,setPedido]=useState(null),[resultado,setResultado]=useState(null),[falha,setFalha]=useState(null)
 const [selecionada,setSelecionada]=useState(null),[filtro,setFiltro]=useState('todos'),[filtroTratamento,setFiltroTratamento]=useState('todos')
 const [filtroPrazo,setFiltroPrazo]=useState('todos')
 const [filtroResponsavel,setFiltroResponsavel]=useState('todos')
 const [exportando,setExportando]=useState(false),[erroExportacao,setErroExportacao]=useState('')
 const atual=pedido?.grupos===grupos&&pedido?.tenantId===tenantId
 const dados=atual&&resultado?.pedido===pedido?resultado.dados:null
 const erro=atual&&falha?.pedido===pedido?falha.mensagem:''
 const loading=Boolean(atual&&resultado?.pedido!==pedido&&!erro)
 useEffect(()=>{
   if(!atual||!pedido)return
   let ativo=true
   // Somente guias distintas do recorte; o serviço usa lotes de até 100 IDs.
   consultarTratamentosAuditoria({tenantId,registros:pedido.grupos,ativo:()=>ativo})
     .then(dados=>{if(ativo)setResultado({pedido,dados})})
     .catch(()=>{if(ativo)setFalha({pedido,mensagem:'Não foi possível consultar os tratamentos. Tente novamente.'})})
   return()=>{ativo=false}
 },[atual,pedido,tenantId])
 const consultar=()=>setPedido({tenantId,grupos})
 const registros=dados||grupos
 const abertas=registros.filter(podeEncaminharDivergencia)
 const prazosInternos=resumirPrazosInternos(abertas)
 const semResponsavel=dados?abertas.filter(r=>!r.tratamento?.responsavel_id).length:null
 const revisadas=dados?abertas.filter(r=>situacaoTratamentoAuditoria(r)==='revisado').length:null
 const responsaveis=[...new Map(registros.map(r=>[chaveResponsavelAuditoria(r),responsavel(r)])).entries()].sort((a,b)=>a[1].localeCompare(b[1],'pt-BR'))
 const visiveis=registros.filter(r=>(filtro==='todos'||(filtro==='encaminhaveis'&&podeEncaminharDivergencia(r))||
   (filtro==='historicos'&&r.historicos.itens>0)||(filtro==='fechadas'&&!r.aberta))&&
   (filtroTratamento==='todos'||situacaoTratamentoAuditoria(r)===filtroTratamento)&&
   (filtroPrazo==='todos'||classificarPrazoInterno(r)===filtroPrazo)&&
   (filtroResponsavel==='todos'||chaveResponsavelAuditoria(r)===filtroResponsavel))
 const detalhe=selecionada?.grupos===grupos?registros.find(r=>r.id===selecionada.id&&podeEncaminharDivergencia(r)):null
 const exportar=async()=>{
   setExportando(true);setErroExportacao('')
   try{
     const XLSX=await import('xlsx')
     const abas={Guias:[['Guia','Unidade','Convênio','Guia aberta','Divergências desta sessão','Abaixo (R$)','Acima (R$)','Divergências recuperadas','Abaixo histórico (R$)','Acima histórico (R$)','Tratamento da guia','Responsável','Último evento','Data-alvo interna','Prazo interno'],
       ...visiveis.map(r=>[nomeGuia(r),r.unidade,r.convenio,r.aberta?'Sim':'Não',r.atuais.itens,r.atuais.abaixo,r.atuais.acima,r.historicos.itens,r.historicos.abaixo,r.historicos.acima,rotuloTratamentoAuditoria(r),responsavel(r),r.tratamento?.created_at||'',r.tratamento?.prazo_ate||'',rotuloPrazoInterno(r)])],
       Notas:[['Mês da origem',competencia],['Escopo','Guias com divergência comparável no recorte filtrado; valores apenas dos itens divergentes, não da guia inteira.'],['Tratamento','Situação geral da guia, não exclusivamente da divergência contratual. Revisado não significa resolvido.'],['Referências','Históricos separados, sem confirmação do contrato atual. Não representa glosa, perda ou receita confirmadas.']]}
     XLSX.writeFile(montarWorkbookAuditoria(XLSX,abas),'MedSync_Divergencias_Contratuais_'+competencia+'.xlsx')
   }catch{setErroExportacao('Não foi possível exportar as divergências.')}
   finally{setExportando(false)}
 }
 if(!grupos.length)return null
 return <section className="space-y-3 rounded-xl border p-3">
   <div className="flex flex-wrap items-start justify-between gap-2">
     <div><h4 className="font-semibold">Encaminhamento de divergências contratuais</h4>
       <p className="text-xs text-slate-500">Uma linha por guia. O tratamento é compartilhado com a Central de Auditoria Pré-Faturamento; não altera valores nem libera a guia.</p></div>
     <div className="flex flex-wrap gap-2">
       <button type="button" className={clinicSecondaryButtonClass} disabled={ocupado||loading} onClick={consultar}>{dados?'Atualizar responsáveis':'Consultar responsáveis'}</button>
       <button type="button" className={clinicSecondaryButtonClass} disabled={ocupado||loading||exportando||!visiveis.length} onClick={exportar}>{exportando?'Exportando…':'Exportar divergências'}</button>
     </div>
   </div>
   {loading&&<ClinicLoading label="Consultando tratamentos das guias…"/>}
   {erro&&<p role="alert" className="text-xs text-rose-700">{erro}</p>}
   {erroExportacao&&<p role="alert" className="text-xs text-rose-700">{erroExportacao}</p>}
   <div className="grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-4">
     <div className="rounded-lg border p-2">Guias com divergência<strong className="block text-base">{registros.length}</strong></div>
     <div className="rounded-lg border p-2">Abertas com divergência desta sessão<strong className="block text-base">{abertas.length}</strong></div>
     <div className="rounded-lg border p-2">Abertas sem responsável<strong className="block text-base">{semResponsavel??'Não consultado'}</strong></div>
     <div className="rounded-lg border p-2">Abertas com tratamento revisado<strong className="block text-base">{revisadas??'Não consultado'}</strong></div>
   </div>
   <div className="flex flex-wrap gap-2 text-xs"><strong>Data-alvo interna das abertas para tratar:</strong>{['vencido','hoje','proximo','sem_prazo','indisponivel'].map(k=><button key={k} type="button" className={clinicSecondaryButtonClass} onClick={()=>{setFiltro('encaminhaveis');setFiltroPrazo(filtroPrazo===k?'todos':k)}}>{PRAZOS_INTERNOS[k]}: {prazosInternos[k]}</button>)}</div>
   <p className="text-xs text-slate-500">Encaminhamento somente de guias abertas com divergências comparadas nesta sessão. Guias fechadas e resultados recuperados sem nova comparação entram apenas para conferência; tratamentos revisados continuam sujeitos a divergências.</p>
   <div className="flex flex-wrap gap-2">
     <label className="text-xs">Guias<select className={clinicFieldClass} value={filtro} onChange={e=>setFiltro(e.target.value)}><option value="todos">Todas</option><option value="encaminhaveis">Abertas para tratar</option><option value="historicos">Com resultados recuperados</option><option value="fechadas">Fechadas / outros estados</option></select></label>
     <label className="text-xs">Tratamento<select className={clinicFieldClass} value={filtroTratamento} onChange={e=>setFiltroTratamento(e.target.value)}><option value="todos">Todas as situações</option>{Object.entries(SITUACOES_TRATAMENTO).map(([k,v])=><option key={k} value={k}>{v}</option>)}<option value="indisponivel">Não consultado</option></select></label>
     <label className="text-xs">Prazo interno<select className={clinicFieldClass} value={filtroPrazo} onChange={e=>setFiltroPrazo(e.target.value)}><option value="todos">Todos os prazos</option>{Object.entries(PRAZOS_INTERNOS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
     <label className="text-xs">Responsável<select className={clinicFieldClass} value={filtroResponsavel} onChange={e=>setFiltroResponsavel(e.target.value)}><option value="todos">Todos</option>{responsaveis.map(([id,nome])=><option key={id} value={id}>{nome}</option>)}</select></label>
   </div>
   <ClinicDataTable data={visiveis} getRowId={r=>r.id} minWidth="1000px" pageSize={10} emptyTitle="Nenhuma guia no filtro" columns={[
     {key:'guia',header:'Guia / unidade / convênio',cell:r=><div>{nomeGuia(r)}<p className="text-xs">{r.unidade} · {r.convenio}</p></div>},
     {key:'atuais',header:'Divergências desta sessão',cell:r=><div>{r.atuais.itens} item(ns)<p className="text-xs">{moeda(r.atuais.abaixo)} abaixo / {moeda(r.atuais.acima)} acima</p></div>},
     {key:'historicos',header:'Recuperados (históricos)',cell:r=><div>{r.historicos.itens} item(ns)<p className="text-xs">{moeda(r.historicos.abaixo)} abaixo / {moeda(r.historicos.acima)} acima</p></div>},
     {key:'tratamento',header:'Tratamento / responsável',cell:r=><div><ClinicStatusBadge tone="slate">{rotuloTratamentoAuditoria(r)}</ClinicStatusBadge><p className="text-xs">{responsavel(r)}</p>{r.tratamento?.created_at&&<p className="text-xs">Último registro: {new Date(r.tratamento.created_at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})}</p>}</div>},
     {key:'prazo',header:'Data-alvo interna',sortable:false,cell:r=><div><ClinicStatusBadge tone={classificarPrazoInterno(r)==='vencido'?'rose':['hoje','proximo'].includes(classificarPrazoInterno(r))?'amber':'slate'}>{rotuloPrazoInterno(r)}</ClinicStatusBadge><p className="text-xs">{r.tratamento?.prazo_ate||'—'}</p></div>},
     {key:'acao',header:'Ação',sortable:false,cell:r=>podeEncaminharDivergencia(r)?<button type="button" disabled={ocupado||loading} className={clinicSecondaryButtonClass} onClick={()=>setSelecionada({id:r.id,grupos})}>Tratar divergência</button>:<span className="text-xs text-slate-500">{r.aberta?'Recompare primeiro':'Guia fora das situações abertas'}</span>},
   ]}/>
   {detalhe&&!ocupado&&<div className="space-y-2">
     <div className="flex flex-wrap items-center justify-between gap-2"><h5 className="font-semibold">Guia {nomeGuia(detalhe)}</h5><button type="button" className={clinicSecondaryButtonClass} onClick={()=>setSelecionada(null)}>Fechar tratamento</button></div>
     <TratamentoAuditoriaGuia key={tenantId+':'+detalhe.id} tenantId={tenantId} guiaId={detalhe.id} sugestao={sugestaoDivergenciaFechamento(detalhe,competencia)} onSalvo={consultar}/>
   </div>}
 </section>
}
