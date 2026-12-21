import { useEffect, useMemo, useState } from 'react'
import { Clock, Download, Search, FileCheck, Users } from 'lucide-react'
import { ClinicMetricCard, ClinicLoading, clinicFieldClass, clinicSecondaryButtonClass } from './ClinicUI'
import ClinicDataTable from './ClinicDataTable'
import { periodoAtividadeAuditoria, resumirCarteiraAuditoria, exportarIndicadoresAuditoria, limitesAtividadeAuditoria } from '../../lib/clinica/indicadoresAuditoria.js'
import { montarWorkbookAuditoria } from '../../lib/clinica/auditoriaPreFaturamento.js'
import AntiguidadeAuditoria from './AntiguidadeAuditoria'
import { consultarAtividadeAuditoria, consultarAtividadeHistoricaAuditoria } from '../../services/clinicaAuditoriaIndicadoresService'

const money=v=>Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const horas=v=>v===null?'—':v.toLocaleString('pt-BR',{maximumFractionDigits:1})+' h'

export default function IndicadoresAuditoria({tenantId,unidadeId,pacienteId,registros,onAbrirGuia}){
  const [modoAtividade,setModoAtividade]=useState('abertas')
  const [periodo,setPeriodo]=useState(periodoAtividadeAuditoria)
  const [solicitacao,setSolicitacao]=useState(null)
  const [resultado,setResultado]=useState(null)
  const [falha,setFalha]=useState(null)
  const [exportando,setExportando]=useState(false)
  const [erroExportacao,setErroExportacao]=useState('')
  const carteira=useMemo(()=>resumirCarteiraAuditoria(registros),[registros])
  const atual=solicitacao?.registros===registros&&solicitacao?.tenantId===tenantId&&solicitacao?.unidadeId===unidadeId&&solicitacao?.pacienteId===pacienteId&&solicitacao?.modo===modoAtividade&&solicitacao?.inicio===periodo.inicio&&solicitacao?.fim===periodo.fim
  const atividade=atual&&resultado?.solicitacao===solicitacao?resultado.dados:null
  const erro=falha&&(falha.solicitacao===null||(atual&&falha.solicitacao===solicitacao))?falha.mensagem:''
  const loading=Boolean(atual&&resultado?.solicitacao!==solicitacao&&!erro)
  useEffect(()=>{
    if(!atual||!solicitacao)return
    let ativo=true
    const consultarFonte=solicitacao.modo==='historico'?consultarAtividadeHistoricaAuditoria:consultarAtividadeAuditoria
    consultarFonte({...solicitacao,ativo:()=>ativo}).then(dados=>{
      if(ativo&&dados)setResultado({solicitacao,dados})
    }).catch(error=>{if(ativo)setFalha({solicitacao,mensagem:error.message||'Não foi possível consultar a atividade.'})})
    return()=>{ativo=false}
  },[atual,solicitacao])
  const consultar=()=>{
    setFalha(null)
    try{limitesAtividadeAuditoria(periodo.inicio,periodo.fim)}
    catch(error){setSolicitacao(null);setFalha({solicitacao:null,mensagem:error.message});return}
    setSolicitacao({tenantId,unidadeId,pacienteId,registros,modo:modoAtividade,...periodo})
  }
  const alterarPeriodo=(campo,valor)=>{setSolicitacao(null);setFalha(null);setPeriodo(p=>({...p,[campo]:valor}))}
  const exportar=async()=>{
    setExportando(true);setErroExportacao('')
    try{
      const abas=exportarIndicadoresAuditoria(carteira,atividade,periodo)
      const XLSX=await import('xlsx')
      XLSX.writeFile(montarWorkbookAuditoria(XLSX,abas),'MedSync_Indicadores_Auditoria.xlsx')
    }catch(error){setErroExportacao(error.message||'Falha ao exportar indicadores.')}
    finally{setExportando(false)}
  }
  const r=carteira.resumo
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div><h3 className="text-sm font-bold">Carteira de pré-faturamento</h3><p className="text-xs text-slate-500">Recorte das guias abertas nos filtros acima. Valores registrados, não receita garantida.</p></div>
      <button type="button" disabled={exportando||loading||(!r.total&&!atividade)} onClick={exportar} className={clinicSecondaryButtonClass}><Download className="h-4 w-4"/>{exportando?'Exportando…':'Exportar indicadores'}</button>
    </div>
    {erroExportacao&&<p role="alert" className="text-xs text-rose-700">{erroExportacao}</p>}
    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
      <ClinicMetricCard label="Valor das guias abertas" value={money(r.valor)} hint={r.valorIndisponivel? r.valorIndisponivel+' sem valor confirmado':'Valores registrados'} icon={FileCheck} tone="sky"/>
      <ClinicMetricCard label="Valor com alertas" value={money(r.valorComAlertas)} hint={r.comAlertas+' guia(s) com pendências ou revisão'} icon={Search} tone="amber"/>
      <ClinicMetricCard label="Liberadas sem alerta inicial" value={r.liberadasSemAlerta} hint={money(r.valorLiberadasSemAlerta)} icon={FileCheck} tone="emerald"/>
      <ClinicMetricCard label="Liberadas com alertas" value={r.liberadas-r.liberadasSemAlerta} hint="Conferir antes de montar lote" icon={FileCheck} tone="rose"/>
    </div>
    <section className="space-y-2">
      <h4 className="text-sm font-semibold">Carteira por responsável atual</h4>
      <ClinicDataTable data={carteira.responsaveis} getRowId={r=>r.id} pageSize={10} minWidth="850px" emptyTitle="Nenhuma guia nos filtros" columns={[
        {key:'nome',header:'Responsável',cell:r=>r.nome},
        {key:'total',header:'Guias',cell:r=>r.total},
        {key:'pendente',header:'Pendente',cell:r=>r.pendente},
        {key:'em_tratamento',header:'Em tratamento',cell:r=>r.em_tratamento},
        {key:'aguardando',header:'Aguardando',cell:r=>r.aguardando},
        {key:'revisado',header:'Revisado',cell:r=>r.revisado},
        {key:'indisponivel',header:'Não consultado',cell:r=>r.indisponivel},
        {key:'valor',header:'Valor aberto',cell:r=>money(r.valor)},
        {key:'valorComAlertas',header:'Valor com alertas',cell:r=>money(r.valorComAlertas)},
      ]}/>
    </section>
    <section className="space-y-2">
      <h4 className="text-sm font-semibold">Carteira por unidade e convênio</h4>
      <ClinicDataTable data={carteira.grupos} getRowId={r=>r.id} pageSize={10} minWidth="770px" emptyTitle="Nenhum agrupamento" columns={[
        {key:'unidade',header:'Unidade',cell:r=>r.unidade},
        {key:'convenio',header:'Convênio',cell:r=>r.convenio},
        {key:'total',header:'Guias',cell:r=>r.total},
        {key:'comAlertas',header:'Com alertas',cell:r=>r.comAlertas},
        {key:'liberadasSemAlerta',header:'Liberadas sem alerta',cell:r=>r.liberadasSemAlerta},
        {key:'valor',header:'Valor aberto',cell:r=>money(r.valor)},
        {key:'valorLiberadasSemAlerta',header:'Valor liberadas sem alerta',cell:r=>money(r.valorLiberadasSemAlerta)},
      ]}/>
    </section>
    <details className="space-y-2 rounded-xl border p-3">
      <summary className="cursor-pointer text-sm font-semibold">Relatório de guias liberadas sem alerta inicial ({carteira.liberadas.length})</summary>
      <p className="text-xs text-slate-500">Status pronta para envio e sem crítica inicial. Não comprova disponibilidade para lote, validação XSD, documentos ou contrato; use a conferência final.</p>
      <ClinicDataTable data={carteira.liberadas} getRowId={r=>r.guia.id} pageSize={10} minWidth="620px" emptyTitle="Nenhuma guia nessa situação" columns={[
        {key:'numero',header:'Guia',cell:r=>r.guia.numero_guia_prestador||'—'},
        {key:'unidade',header:'Unidade',cell:r=>r.guia.unidade_nome||'—'},
        {key:'convenio',header:'Convênio',cell:r=>r.guia.convenio_nome||'—'},
        {key:'valor',header:'Valor',cell:r=>r.guia.valor_total==null||String(r.guia.valor_total).trim()===''||!Number.isFinite(Number(r.guia.valor_total))?'—':money(r.guia.valor_total)},
        {key:'acao',header:'Ação',sortable:false,cell:r=><button type="button" className={clinicSecondaryButtonClass} onClick={()=>onAbrirGuia(r.guia,'procedimentos')}>Abrir guia</button>},
      ]}/>
    </details>
    <AntiguidadeAuditoria tenantId={tenantId} registros={registros} onAbrirGuia={onAbrirGuia}/>
    <section className="space-y-3 rounded-xl border p-3">
      <h4 className="text-sm font-semibold">Atividade registrada por autor</h4>
      <label className="block max-w-sm text-xs font-semibold">Escopo da atividade
        <select value={modoAtividade} onChange={e=>{setModoAtividade(e.target.value);setSolicitacao(null);setFalha(null)}} className={clinicFieldClass}>
          <option value="abertas">Guias abertas dos filtros atuais</option><option value="historico">Histórico de todas as situações</option>
        </select>
      </label>
      <p className="text-xs text-slate-500">{modoAtividade==='historico'?'Inclui guias abertas, em lote, enviadas, encerradas e canceladas com eventos no período. Respeita organização, unidade e paciente selecionados; os demais filtros da carteira não se aplicam ao histórico.':'Somente eventos das guias atualmente abertas nos filtros.'} Não é uma avaliação individual de desempenho. O período é do evento, não da execução.</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs font-semibold">De<input type="date" value={periodo.inicio} onChange={e=>alterarPeriodo('inicio',e.target.value)} className={clinicFieldClass}/></label>
        <label className="text-xs font-semibold">Até<input type="date" value={periodo.fim} onChange={e=>alterarPeriodo('fim',e.target.value)} className={clinicFieldClass}/></label>
        <button type="button" onClick={consultar} disabled={loading||(modoAtividade==='abertas'&&!r.total)} className={clinicSecondaryButtonClass}><Search className="h-4 w-4"/>Consultar atividade</button>
      </div>
      {erro&&<p role="alert" className="text-xs text-rose-700">{erro}</p>}
      {loading&&<ClinicLoading label="Consultando eventos e histórico anterior..."/>}
      {!loading&&!atividade&&!erro&&<p className="text-xs text-slate-500">Atividade não consultada para os filtros atuais.</p>}
      {atividade&&<>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <ClinicMetricCard label="Guias com atividade" value={atividade.resumo.guias} hint={atividade.resumo.eventos+' eventos'} icon={Users} tone="sky"/>
          <ClinicMetricCard label="Transições para revisado" value={atividade.resumo.revisoes} icon={FileCheck} tone="emerald"/>
          <ClinicMetricCard label="Reaberturas" value={atividade.resumo.reaberturas} icon={Search} tone="amber"/>
          <ClinicMetricCard label="Tempo médio até revisão" value={horas(atividade.resumo.mediaHoras)} hint={atividade.resumo.medidas+' ciclos com início conhecido'} icon={Clock} tone="violet"/>
        </div>
        <ClinicDataTable data={atividade.autores} getRowId={r=>r.id} pageSize={10} minWidth="770px" emptyTitle="Nenhum evento no período selecionado" columns={[
          {key:'nome',header:'Autor do evento',cell:r=>r.nome},
          {key:'eventos',header:'Eventos',cell:r=>r.eventos},
          {key:'guias',header:'Guias únicas',cell:r=>r.guias},
          {key:'revisoes',header:'Revisões',cell:r=>r.revisoes},
          {key:'reaberturas',header:'Reaberturas',cell:r=>r.reaberturas},
          {key:'medidas',header:'Ciclos medidos',cell:r=>r.medidas},
          {key:'mediaHoras',header:'Horas médias',cell:r=>horas(r.mediaHoras)},
        ]}/>
        {atividade.situacoesGuias&&<div className="space-y-1">
          <h5 className="text-xs font-semibold">Situação atual das guias com atividade histórica</h5>
          <ClinicDataTable data={atividade.situacoesGuias} getRowId={r=>r.status} pageSize={10} minWidth="320px" emptyTitle="Nenhuma guia histórica" columns={[
            {key:'status',header:'Situação atual',cell:r=>r.status},
            {key:'guias',header:'Guias únicas',cell:r=>r.guias},
          ]}/>
        </div>}
        <p className="text-xs text-slate-500">Horas corridas entre primeiro evento não revisado e próxima transição para revisado; não são horas trabalhadas. Revisões repetidas sem reabertura não somam novo ciclo. Uma guia pode ter eventos de vários autores.</p>
      </>}
    </section>
  </div>
}
