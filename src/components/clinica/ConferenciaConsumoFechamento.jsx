import { useEffect, useMemo, useRef, useState } from 'react'
import { ClinicLoading, ClinicStatusBadge, clinicFieldClass, clinicSecondaryButtonClass } from './ClinicUI'
import ClinicDataTable from './ClinicDataTable'
import DivergenciasContratuaisFechamento from './DivergenciasContratuaisFechamento'
import { blocosPrecos, consolidarBlocosPrecos, executarBlocosPrecos } from '../../lib/clinica/fechamentoPrecosConsolidado.js'
import { prepararRegistroPreco, recuperarBlocoPreco } from '../../lib/clinica/fechamentoPrecosPersistencia.js'
import { selecionarItensFechamento } from '../../lib/clinica/fechamentoConsumo.js'
import { montarWorkbookAuditoria } from '../../lib/clinica/auditoriaPreFaturamento.js'
import { consultarConsumoFechamentoClinica, consultarPrecosFechamentoClinica, salvarPrecosPessoaisClinica, recuperarPrecosPessoaisClinica } from '../../services/clinicaFechamentoService'

const qtd=v=>v==null||!Number.isFinite(v)?'—':v.toLocaleString('pt-BR',{maximumFractionDigits:8})
const moeda=v=>v==null?'—':Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const codigo=r=>r.item.codigo_tabela+'/'+r.item.codigo_procedimento
const guia=r=>r.guia.numero_guia_prestador||r.guia.id

function useConsultaSobDemanda(consultar){
  const [pedido,setPedido]=useState(0),[res,setRes]=useState(null),[erro,setErro]=useState('')
  useEffect(()=>{
    if(!pedido)return
    let ativo=true
    consultar(()=>ativo).then(dados=>{if(ativo&&dados)setRes({pedido,dados})})
      .catch(e=>{if(ativo)setErro(e.message||'Falha na conferência.')})
    return()=>{ativo=false}
  },[pedido,consultar])
  return {dados:res?.pedido===pedido?res.dados:null,erro,loading:pedido>0&&res?.pedido!==pedido&&!erro,
    iniciar:()=>{setErro('');setPedido(p=>p+1)}}
}
function Exportar({nome,abas}){
  const [ocupado,setOcupado]=useState(false),[erro,setErro]=useState('')
  const exportar=async()=>{
    setOcupado(true);setErro('')
    try{const XLSX=await import('xlsx');XLSX.writeFile(montarWorkbookAuditoria(XLSX,abas),nome+'.xlsx')}
    catch(e){setErro(e.message||'Falha ao exportar.')}
    finally{setOcupado(false)}
  }
  return <><button type="button" className={clinicSecondaryButtonClass} disabled={ocupado} onClick={exportar}>{ocupado?'Exportando…':'Exportar Excel'}</button>{erro&&<span role="alert" className="text-xs text-rose-700">{erro}</span>}</>
}
function Consumo({tenantId,rows,competencia}){
  const consultar=useMemo(()=>ativo=>consultarConsumoFechamentoClinica({tenantId,rows,ativo}),[tenantId,rows])
  const {dados,erro,loading,iniciar}=useConsultaSobDemanda(consultar)
  const [somentePendentes,setSomentePendentes]=useState(true)
  const linhas=dados?.linhas.filter(r=>!somentePendentes||r.avisos.length)||[]
  return <div className="space-y-3">
    <h4 className="font-semibold">Saldo e consumo das autorizações</h4>
    <p className="text-xs text-slate-500">Agrupa vínculos explícitos do mês de origem entre guias e sessões, sem descontar novamente do saldo atual. Não presume exigência de autorização nem verifica senha; materiais, medicamentos e outras despesas ficam fora deste indicador.</p>
    <div className="flex flex-wrap gap-2"><button type="button" disabled={loading} className={clinicSecondaryButtonClass} onClick={iniciar}>Conferir autorizações</button>
      {dados&&<Exportar nome={'MedSync_Consumo_'+competencia} abas={{
        Saldos:[['Unidade','Convênio','Autorização (ID)','Item (ID)','Tabela','Procedimento','Quantidade vinculada no recorte','Autorizada','Utilizada atual','Saldo atual','Observações'],...dados.grupos.map(r=>[r.unidade,r.convenio,r.autorizacaoId,r.id,r.tabela,r.codigo,r.quantidadeGuia,r.autorizada,r.utilizada,r.saldo,r.avisos.join('; ')])],
        Procedimentos:[['Unidade','Convênio','Guia','Tabela/procedimento','Quantidade','Consumo explícito','Observações'],...dados.linhas.map(r=>[r.unidade,r.convenio,guia(r),codigo(r),Number(r.item.quantidade),r.confirmado?'Sim':'Não confirmado',r.avisos.join('; ')])],
        Notas:[['Mês da origem',competencia],['Escopo','Itens materializados das origens confirmadas. Utilização e saldo atuais da autorização inteira, não apenas do mês. Não desconta a quantidade do recorte novamente. Não comprova cobertura, autorização obrigatória nem senha.']]
      }}/>}
    </div>
    {loading&&<ClinicLoading label="Conferindo vínculos e quantidades autorizadas..."/>}
    {erro&&<p role="alert" className="text-sm text-rose-700">{erro}</p>}
    {dados&&<>
      <p className="text-sm">{dados.totalProcedimentos} procedimentos · {dados.semConsumoConfirmado} sem consumo explícito confirmado · {dados.despesasExcluidas} despesas fora do indicador · {dados.grupos.length} itens de autorização com consumo explícito</p>
      <ClinicDataTable data={dados.grupos} getRowId={r=>r.id} minWidth="950px" pageSize={10} emptyTitle="Nenhum consumo explícito confirmado" columns={[
        {key:'codigo',header:'Procedimento / convênio',cell:r=><div>{r.tabela}/{r.codigo}<p className="text-xs">{r.convenio} · {r.unidade}</p></div>},
        {key:'quantidadeGuia',header:'Vinculado no recorte',cell:r=>qtd(r.quantidadeGuia)},
        {key:'autorizada',header:'Autorizada',cell:r=>qtd(r.autorizada)},
        {key:'utilizada',header:'Utilizada atual',cell:r=>qtd(r.utilizada)},
        {key:'saldo',header:'Saldo atual',cell:r=>qtd(r.saldo)},
        {key:'avisos',header:'Conferência',cell:r=><div>{r.avisos.length?r.avisos.map(a=><p key={a} className="text-xs text-amber-700">{a}</p>):'Sem divergência numérica detectada'}</div>},
      ]}/>
      <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={somentePendentes} onChange={e=>setSomentePendentes(e.target.checked)}/>Mostrar apenas procedimentos a conferir</label>
      <ClinicDataTable data={linhas} getRowId={r=>r.item.id} minWidth="850px" pageSize={10} emptyTitle="Nenhum procedimento no filtro" columns={[
        {key:'guia',header:'Guia',cell:r=>guia(r)},
        {key:'codigo',header:'Procedimento',cell:r=>codigo(r)},
        {key:'quantidade',header:'Quantidade',cell:r=>qtd(Number(r.item.quantidade))},
        {key:'confirmado',header:'Consumo explícito',cell:r=><ClinicStatusBadge tone={r.confirmado?'emerald':'amber'}>{r.confirmado?'Vínculo localizado':'Não confirmado'}</ClinicStatusBadge>},
        {key:'avisos',header:'Observações',cell:r=>r.avisos.map(a=><p key={a} className="text-xs">{a}</p>)},
      ]}/>
    </>}
  </div>
}
function PrecosConsolidados({tenantId,itens,competencia,pacienteId}){
 const blocos=useMemo(()=>blocosPrecos(itens),[itens])
 const [bloco,setBloco]=useState(0),[resultados,setResultados]=useState({}),[ocupado,setOcupado]=useState(false)
 const [erro,setErro]=useState(''),[filtro,setFiltro]=useState('todos'),[progresso,setProgresso]=useState('')
 const execucao=useRef(null)
 const [persistindo,setPersistindo]=useState(false)
 useEffect(()=>()=>{if(execucao.current)execucao.current.cancelado=true;execucao.current=null},[])
 const consolidado=useMemo(()=>consolidarBlocosPrecos(itens,resultados),[itens,resultados])
 const {total,grupos,linhas}=consolidado
 const indicesPendentes=blocos.map((_,i)=>i).filter(i=>!resultados[i])
 const iniciar=async indices=>{
   if(execucao.current||persistindo||!indices.length)return
   const run={cancelado:false};execucao.current=run
   setOcupado(true);setErro('');setProgresso('')
   const ativo=()=>execucao.current===run&&!run.cancelado
   try{
     await executarBlocosPrecos({blocos,indices,ativo,consultar:(selecionados,ativo)=>consultarPrecosFechamentoClinica({tenantId,selecionados,ativo}),
       aoConcluir:(i,rows)=>{if(ativo()){setResultados(r=>({...r,[i]:rows.map(r=>({...r,consultadoEm:new Date().toISOString()}))}));setProgresso('Bloco '+(i+1)+' de '+blocos.length+' concluído.')}}})
   }catch(e){if(ativo())setErro(e.message||'Falha na conferência. Blocos concluídos foram preservados.')}
   finally{if(execucao.current===run){if(run.cancelado)setProgresso('Consulta interrompida. Blocos concluídos foram preservados.');execucao.current=null;setOcupado(false)}}
 }
 const persistir=async acao=>{
   if(execucao.current||persistindo||pacienteId)return
   const run={cancelado:false};execucao.current=run
   setPersistindo(true);setErro('');setProgresso('')
   const ativo=()=>execucao.current===run&&!run.cancelado
   let quantidade=0
   try{
     for(let i=0;i<blocos.length&&ativo();i++){
       if(acao==='salvar'){
         if(!resultados[i]||resultados[i].some(r=>r.recuperado))continue
         const registros=await Promise.all(resultados[i].map(prepararRegistroPreco))
         if(!ativo())break
         await salvarPrecosPessoaisClinica({tenantId,competencia,registros})
         quantidade+=registros.length
       }else{
         if(resultados[i])continue
         const registros=await recuperarPrecosPessoaisClinica({tenantId,competencia,ids:blocos[i].map(r=>r.item.id)})
         const rows=await recuperarBlocoPreco(blocos[i],registros)
         if(ativo()&&rows){setResultados(r=>({...r,[i]:rows}));quantidade+=rows.length}
       }
       if(ativo())setProgresso(quantidade+' itens '+(acao==='salvar'?'salvos':'recuperados')+'.')
     }
     if(ativo())setProgresso(quantidade+' itens '+(acao==='salvar'?'salvos no rascunho pessoal.':'recuperados de blocos completos e inalterados. Demais blocos devem ser comparados.'))
   }catch{if(ativo())setErro('Falha ao '+(acao==='salvar'?'salvar':'recuperar')+' o rascunho. '+quantidade+' itens concluídos antes da falha; tente novamente.')}
   finally{if(execucao.current===run){execucao.current=null;setPersistindo(false)}}
 }
 const recuperados=linhas.filter(r=>r.recuperado).length
 const parar=()=>{if(execucao.current){execucao.current.cancelado=true;setProgresso('Interrompendo após as consultas em andamento…')}}
 const labels={igual:'Coincide',divergente:'Divergência',inconclusivo:'Inconclusivo',nao_consultado:'Não consultado'}
 const visiveis=linhas.filter(r=>filtro==='todos'||r.situacao===filtro)
 const cab=['Unidade','Convênio','Itens elegíveis','Consultados','Comparados','Divergentes','Inconclusivos','Não consultados','Cobrado comparável (R$)','Referência comparável (R$)','Abaixo da referência (R$)','Acima da referência (R$)']
 const vals=r=>[r.itens,r.consultados,r.comparados,r.divergentes,r.inconclusivos,r.pendentes,r.cobrado,r.referencia,r.abaixo,r.acima]
 return <div className="space-y-3">
   <h4 className="font-semibold">Valores executados × contrato — consolidado</h4>
   <p className="text-xs text-slate-500">Cada bloco tem até 100 itens, com três consultas simultâneas. É possível salvar os blocos consultados no seu rascunho pessoal e recuperá-los no mesmo mês; valores são indicativos e somam apenas itens comparáveis. A configuração contratual atual é consultada pela data da execução.</p>
   {blocos.length>0&&<div className="flex flex-wrap items-end gap-2">
     <label className="text-xs">Bloco de comparação<select className={clinicFieldClass} disabled={ocupado||persistindo} value={bloco} onChange={e=>setBloco(Number(e.target.value))}>{blocos.map((b,i)=><option key={i} value={i}>Bloco {i+1} · {b.length} itens · {resultados[i]?'Consultado':'Pendente'}</option>)}</select></label>
     <button type="button" className={clinicSecondaryButtonClass} disabled={ocupado||persistindo} onClick={()=>iniciar([bloco])}>{resultados[bloco]?'Recomparar bloco':'Comparar bloco'}</button>
     <button type="button" className={clinicSecondaryButtonClass} disabled={ocupado||persistindo||!indicesPendentes.length} onClick={()=>iniciar(indicesPendentes)}>Comparar todos os blocos pendentes ({indicesPendentes.length})</button>
     {!pacienteId&&<>
       <button type="button" className={clinicSecondaryButtonClass} disabled={ocupado||persistindo||!Object.values(resultados).some(b=>b.some(r=>!r.recuperado))} onClick={()=>persistir('salvar')}>Salvar conferência pessoal</button>
       <button type="button" className={clinicSecondaryButtonClass} disabled={ocupado||persistindo||!indicesPendentes.length} onClick={()=>persistir('recuperar')}>Recuperar conferência salva</button>
     </>}
     {recuperados>0&&<button type="button" className={clinicSecondaryButtonClass} disabled={ocupado||persistindo} onClick={()=>iniciar(blocos.map((_,i)=>i).filter(i=>resultados[i]?.some(r=>r.recuperado)))}>Recomparar blocos recuperados</button>}
     {ocupado&&<button type="button" className={clinicSecondaryButtonClass} onClick={parar}>Interromper</button>}
     {total.consultados>0&&<Exportar nome={'MedSync_Preco_Consolidado_'+competencia} abas={{
       Consolidado:[cab,['Total do recorte','',...vals(total)],...grupos.map(r=>[r.unidade,r.convenio,...vals(r)])],
       Itens:[['Unidade','Convênio','Guia','Tabela/procedimento','Data execução','Cobrado comparável (R$)','Referência (R$)','Situação','Tabela contratual','Origem da consulta','Consultado em'],...linhas.map(r=>[r.unidade,r.convenio,guia(r),codigo(r),r.item.data_execucao,r.cobrado??null,r.esperado??null,labels[r.situacao],r.tabela||'',r.recuperado?'Rascunho recuperado':r.consultadoEm?'Consulta desta sessão':'',r.consultadoEm||''])],
       Notas:[['Mês da origem',competencia],['Cobertura',total.consultados+' de '+total.itens],['Escopo','Somente itens de origens confirmadas; blocos não consultados são explícitos. Preço indicativo pela configuração atual aplicável à data de execução. Não é perda nem receita confirmada.'],['Tempo','Consultas em momentos distintos; não é fotografia transacional. Resultados recuperados são históricos pessoais, não revalidam a configuração contratual.'],['Itens recuperados',recuperados]]
     }}/>}
   </div>}
   {ocupado&&<ClinicLoading label="Consultando referências contratuais…"/>}
   {persistindo&&<ClinicLoading label="Processando rascunho pessoal…"/>}
   {pacienteId&&<p className="text-xs text-slate-500">Salvamento pessoal disponível apenas sem filtro de paciente.</p>}
   {recuperados>0&&<p className="text-xs text-amber-700">{recuperados} itens recuperados de consultas anteriores. Recompare para verificar os contratos atuais antes de decidir sobre divergências.</p>}
   {progresso&&<p role="status" className="text-xs text-slate-500">{progresso}</p>}
   {erro&&<p role="alert" className="text-sm text-rose-700">{erro}</p>}
   <div className="grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-4">
     <div className="rounded-lg border p-2">Cobertura da consulta<strong className="block text-base">{total.consultados} / {total.itens}</strong>{total.pendentes} não consultados · {total.inconclusivos} inconclusivos</div>
     <div className="rounded-lg border p-2">Itens comparáveis<strong className="block text-base">{total.comparados}</strong>{total.divergentes} divergentes</div>
     <div className="rounded-lg border p-2">Cobrado / referência comparáveis<strong className="block text-base">{moeda(total.cobrado)} / {moeda(total.referencia)}</strong></div>
     <div className="rounded-lg border p-2">Abaixo / acima da referência<strong className="block text-base">{moeda(total.abaixo)} / {moeda(total.acima)}</strong></div>
   </div>
   {total.pendentes>0&&<p className="text-xs text-amber-700">Consolidado parcial: há itens ainda não consultados.</p>}
   <ClinicDataTable data={grupos} getRowId={r=>r.id} minWidth="1100px" pageSize={10} emptyTitle="Nenhum item elegível" columns={[
     {key:'convenio',header:'Convênio / unidade',cell:r=><div>{r.convenio}<p className="text-xs">{r.unidade}</p></div>},
     {key:'consultados',header:'Consultados / elegíveis',cell:r=>r.consultados+' / '+r.itens},
     {key:'comparados',header:'Comparáveis / divergentes',cell:r=>r.comparados+' / '+r.divergentes},
     {key:'inconclusivos',header:'Inconclusivos / pendentes',cell:r=>r.inconclusivos+' / '+r.pendentes},
     {key:'cobrado',header:'Cobrado / referência',cell:r=>moeda(r.cobrado)+' / '+moeda(r.referencia)},
     {key:'abaixo',header:'Abaixo da referência',cell:r=>moeda(r.abaixo)},
     {key:'acima',header:'Acima da referência',cell:r=>moeda(r.acima)},
   ]}/>
   <DivergenciasContratuaisFechamento tenantId={tenantId} competencia={competencia} linhas={linhas} ocupado={ocupado||persistindo}/>
   <label className="text-xs">Filtrar itens<select className={clinicFieldClass} value={filtro} onChange={e=>setFiltro(e.target.value)}><option value="todos">Todos</option>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
   <ClinicDataTable data={visiveis} getRowId={r=>r.item.id} minWidth="900px" pageSize={10} emptyTitle="Nenhum item no filtro" columns={[
     {key:'guia',header:'Guia / convênio',cell:r=><div>{guia(r)}<p className="text-xs">{r.convenio}</p></div>},
     {key:'codigo',header:'Procedimento / execução',cell:r=><div>{codigo(r)}<p className="text-xs">{r.item.data_execucao||'—'}</p></div>},
     {key:'cobrado',header:'Cobrado comparável',cell:r=>moeda(r.cobrado)},
     {key:'esperado',header:'Referência indicativa',cell:r=>moeda(r.esperado)},
     {key:'situacao',header:'Conferência',cell:r=><div><ClinicStatusBadge tone={r.situacao==='igual'?'emerald':r.situacao==='divergente'?'amber':'slate'}>{labels[r.situacao]}</ClinicStatusBadge><p className="text-xs">{r.tabela||r.motivo}</p>{r.recuperado&&<p className="text-xs text-amber-700">Salvo · {new Date(r.consultadoEm).toLocaleString('pt-BR')}</p>}</div>},
   ]}/>
 </div>
}
export default function ConferenciaConsumoFechamento({tenantId,rows,competencia,pacienteId}){
  const itens=useMemo(()=>selecionarItensFechamento(rows,tenantId),[rows,tenantId])
  return <section className="space-y-4 border-t border-slate-200 pt-4 dark:border-slate-700">
    <h3 className="font-semibold">Conferência complementar do mês de origem</h3>
    <p className="text-xs text-slate-500">{itens.length} itens com origem confirmada no escopo consultado, independentemente dos filtros visuais de situação e convênio. Execuções não materializadas ou com vínculos inconsistentes não entram na comparação.</p>
    <Consumo tenantId={tenantId} rows={rows} competencia={competencia}/>
    <div className="border-t border-slate-200 pt-3 dark:border-slate-700"><PrecosConsolidados tenantId={tenantId} itens={itens} competencia={competencia} pacienteId={pacienteId}/></div>
  </section>
}
