import { useEffect, useState } from 'react'
import { ClinicLoading, ClinicStatusBadge, clinicSecondaryButtonClass } from './ClinicUI'
import ClinicDataTable from './ClinicDataTable'
import { consultarRelatorioFiscal } from '../../services/clinicaFechamentoAdministrativoService'
import { montarWorkbookAuditoria } from '../../lib/clinica/auditoriaPreFaturamento.js'
import { ROTULOS_FECHAMENTO_ADMIN, compararFotografiasFiscais, checklistFiscal, mudouComposicao } from '../../lib/clinica/fechamentoAdministrativo.js'
const chave=r=>r.unidade_id+':'+r.convenio_id
const fmt=(v,tipo)=>v===null||v===undefined?'—':tipo==='moeda'?v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):v.toLocaleString('pt-BR')
export function ComparativoFiscal({contexto}){
 const metricas=compararFotografiasFiscais(contexto)
 const checks=checklistFiscal(contexto)
 return <div className="space-y-3">
   <h4 className="text-sm font-semibold">Checklist numérico da composição fiscal</h4>
   <div className="flex flex-wrap gap-2">{checks.map(c=><div key={c.id} className="flex items-center gap-1 rounded-lg border p-2 text-xs"><ClinicStatusBadge tone={c.situacao==='ok'?'emerald':c.situacao==='conferir'?'amber':'slate'}>{{ok:'OK',conferir:'Conferir',inconclusivo:'Inconclusivo'}[c.situacao]}</ClinicStatusBadge>{c.label}</div>)}</div>
   <p className="text-xs text-slate-500">Checklist consultivo; não confirma cobertura, validação de XML, preços ou pagamento.</p>
   {contexto.fotografia_registrada&&<><h4 className="text-sm font-semibold">Atual × última revisão registrada</h4>
     <ClinicDataTable data={metricas} getRowId={r=>r.id} minWidth="600px" pageSize={12} emptyTitle="Sem métricas" columns={[
       {key:'label',header:'Indicador',cell:r=>r.label},{key:'registrado',header:'Registrado',cell:r=>fmt(r.registrado,r.tipo)},
       {key:'atual',header:'Atual',cell:r=>fmt(r.atual,r.tipo)},{key:'delta',header:'Diferença',cell:r=>fmt(r.delta,r.tipo)}
     ]}/>
     <p className="text-xs text-slate-500">Diferença = atual menos registrado. Mesmo sem diferença numérica, a composição pode ter mudado.</p>
   </>}
 </div>
}
export default function RelatorioFechamentoFiscal({tenantId,competencia,escopos}){
 const [pedido,setPedido]=useState(0),[res,setRes]=useState(null),[erro,setErro]=useState(''),[exportando,setExportando]=useState(false)
 const dados=res?.pedido===pedido?res.dados:null
 const loading=pedido>0&&!dados&&!erro
 useEffect(()=>{
   if(!pedido)return
   let ativo=true
   consultarRelatorioFiscal({tenantId,competencia,escopos,ativo:()=>ativo}).then(dados=>{if(ativo)setRes({pedido,dados})})
     .catch(e=>{if(ativo)setErro(e.message||'Falha no relatório fiscal.')})
   return()=>{ativo=false}
 },[tenantId,competencia,escopos,pedido])
 const linhas=dados?.map(r=>({...r,metricas:compararFotografiasFiscais(r.contexto),checks:checklistFiscal(r.contexto)}))||[]
 const resumo=linhas.filter(r=>!r.erro)
 const exportar=async()=>{
   setExportando(true);setErro('')
   try{
     const XLSX=await import('xlsx')
     const abas={Escopos:[['Unidade','Convênio','Situação','Revisão','Composição mudou','Ressalvas numéricas','Consulta'],...linhas.map(r=>[r.unidade,r.convenio,ROTULOS_FECHAMENTO_ADMIN[r.contexto?.situacao]||'Não consultado',r.contexto?.revisao??null,r.contexto?.fotografia_registrada?(mudouComposicao(r.contexto)?'Sim':'Não'):'Sem registro',r.erro?null:r.checks.filter(c=>c.situacao==='conferir').length,r.erro?'Falha':'Consultado'])],
       Comparativo:[['Unidade','Convênio','Indicador','Registrado','Atual','Diferença'],...resumo.flatMap(r=>r.metricas.map(m=>[r.unidade,r.convenio,m.label,m.registrado,m.atual,m.delta]))],
       Checklist:[['Unidade','Convênio','Indicador','Situação','Quantidade'],...resumo.flatMap(r=>r.checks.map(c=>[r.unidade,r.convenio,c.label,c.situacao,c.valor]))],
       Notas:[['Competência fiscal',competencia],['Escopos consultados',resumo.length+' de '+escopos.length],['Escopo','Somente escopos autorizados listados na competência. Leituras em momentos distintos, não fotografia transacional. Sem registro e falha de consulta não significam valor zero. Diferenças não representam receita ou prejuízo.']]}
     XLSX.writeFile(montarWorkbookAuditoria(XLSX,abas),'MedSync_Relatorio_Fiscal_'+competencia+'.xlsx')
   }catch(e){setErro(e.message||'Falha na exportação.')}
   finally{setExportando(false)}
 }
 return <div className="space-y-3 rounded-lg border p-3">
   <h4 className="text-sm font-semibold">Relatório gerencial fiscal</h4>
   <p className="text-xs text-slate-500">Consulta os escopos listados, compara os registros administrativos com a composição atual e sinaliza ressalvas. Não mistura competências fiscais com meses de origem assistencial. Reconsulte após registrar ou reabrir um fechamento.</p>
   <div className="flex flex-wrap gap-2"><button type="button" className={clinicSecondaryButtonClass} disabled={loading||exportando||!escopos.length} onClick={()=>{setErro('');setPedido(p=>p+1)}}>Consolidar escopos fiscais ({escopos.length})</button>
     {dados&&<button type="button" className={clinicSecondaryButtonClass} disabled={exportando} onClick={exportar}>Exportar relatório fiscal</button>}</div>
   {loading&&<ClinicLoading label="Consultando escopos fiscais (até três consultas simultâneas)…"/>}
   {erro&&<p role="alert" className="text-sm text-rose-700">{erro}</p>}
   {dados&&<>
     <p className="text-sm">{resumo.length}/{escopos.length} escopos consultados · {linhas.length-resumo.length} falhas · {resumo.filter(r=>r.contexto.situacao==='fechado').length} fechados administrativamente · {resumo.filter(r=>mudouComposicao(r.contexto)).length} mudanças desde a última revisão</p>
     <ClinicDataTable data={linhas} getRowId={chave} minWidth="1050px" pageSize={10} emptyTitle="Nenhum escopo" columns={[
       {key:'convenio',header:'Convênio / unidade',cell:r=><div>{r.convenio}<p className="text-xs">{r.unidade}</p></div>},
       {key:'situacao',header:'Situação',cell:r=>r.erro?<span className="text-rose-700">Falha na consulta</span>:ROTULOS_FECHAMENTO_ADMIN[r.contexto.situacao]},
       {key:'revisao',header:'Revisão',cell:r=>r.contexto?.revisao??'—'},
       {key:'valor',header:'Valor declarado registrado / atual',cell:r=>{const m=r.metricas.find(x=>x.id==='valor_declarado');return fmt(m.registrado,m.tipo)+' / '+fmt(m.atual,m.tipo)}},
       {key:'delta',header:'Diferença declarada',cell:r=>fmt(r.metricas.find(x=>x.id==='valor_declarado')?.delta,'moeda')},
       {key:'composicao',header:'Composição',cell:r=>r.contexto?.fotografia_registrada?(mudouComposicao(r.contexto)?'Alterada':'Sem mudança detectada'):'—'},
       {key:'checklist',header:'Ressalvas',cell:r=>r.erro?'—':r.checks.filter(c=>c.situacao==='conferir').length},
     ]}/>
   </>}
 </div>
}
