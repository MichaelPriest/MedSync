import { useEffect, useMemo, useState } from 'react'
import { Download, Search } from 'lucide-react'
import ClinicDataTable from './ClinicDataTable'
import { ClinicLoading, ClinicStatusBadge, clinicFieldClass, clinicSecondaryButtonClass } from './ClinicUI'
import { FAIXAS_ANTIGUIDADE, SITUACOES_PRAZO, montarAntiguidadeAuditoria } from '../../lib/clinica/indicadoresAuditoria.js'
import { montarWorkbookAuditoria } from '../../lib/clinica/auditoriaPreFaturamento.js'
import { consultarPrazosAuditoria } from '../../services/clinicaAuditoriaIndicadoresService'

const money=v=>v===null?'—':v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})

export default function AntiguidadeAuditoria({tenantId,registros,onAbrirGuia}){
  const [pedido,setPedido]=useState(null)
  const [resultado,setResultado]=useState(null)
  const [falha,setFalha]=useState(null)
  const [filtro,setFiltro]=useState('')
  const [exportando,setExportando]=useState(false)
  const [erroExportacao,setErroExportacao]=useState('')
  const atual=pedido?.registros===registros&&pedido?.tenantId===tenantId
  const configuracoes=atual&&resultado?.pedido===pedido?resultado.configuracoes:null
  const erro=atual&&falha?.pedido===pedido?falha.mensagem:''
  const loading=Boolean(atual&&resultado?.pedido!==pedido&&!erro)
  useEffect(()=>{
    if(!atual||!pedido)return
    let ativo=true
    consultarPrazosAuditoria({...pedido,ativo:()=>ativo}).then(configuracoes=>{
      if(ativo&&configuracoes)setResultado({pedido,configuracoes})
    }).catch(error=>{if(ativo)setFalha({pedido,mensagem:error.message||'Não foi possível consultar prazos.'})})
    return()=>{ativo=false}
  },[atual,pedido])
  const dados=useMemo(()=>montarAntiguidadeAuditoria(registros,configuracoes),[registros,configuracoes])
  const linhas=dados.linhas.filter(r=>!filtro||r.situacao===filtro)
  const exportar=async()=>{
    setExportando(true);setErroExportacao('')
    try{
      const XLSX=await import('xlsx')
      const abas={
        Antiguidade:[['Idade da guia com alerta','Guias','Valor confirmado (R$)','Sem valor confirmado'],...dados.faixas.map(r=>[FAIXAS_ANTIGUIDADE[r.id],r.guias,r.valor,r.semValor])],
        Prazos:[['Referência de prazo','Guias','Valor confirmado (R$)','Sem valor confirmado'],...dados.prazos.map(r=>[SITUACOES_PRAZO[r.id],r.guias,r.valor,r.semValor])],
        Guias:[['Guia prestador','Convênio','Unidade','Alerta inicial','Idade da guia (dias)','Primeira execução','Prazo cadastrado (dias)','Dias restantes indicativos','Referência de prazo','Valor (R$)'],...linhas.map(r=>[r.guia.numero_guia_prestador||'',r.guia.convenio_nome||'',r.guia.unidade_nome||'',r.alertas?'Sim':'Não',r.idade,r.primeira,r.prazo,r.restante,SITUACOES_PRAZO[r.situacao],r.valor])],
        Notas:[['Informação','Descrição'],['Data de análise',dados.hoje],['Antiguidade','Desde criação da guia com alerta atual; não é a idade da crítica.'],['Prazo','Prazo operacional atualmente cadastrado na Clínica; referência em dias corridos desde a primeira execução. Não confirma vencimento contratual.'],['Filtro da lista',filtro?SITUACOES_PRAZO[filtro]:'Todos'],['Escopo','Guias abertas filtradas. Dados de paciente e justificativas não incluídos.']]
      }
      XLSX.writeFile(montarWorkbookAuditoria(XLSX,abas),'MedSync_Antiguidade_e_Prazos.xlsx')
    }catch(error){setErroExportacao(error.message||'Falha ao exportar prazos.')}
    finally{setExportando(false)}
  }
  return <section className="space-y-3 rounded-xl border p-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h4 className="text-sm font-semibold">Antiguidade e prazo de faturamento</h4>
      <button type="button" onClick={exportar} disabled={exportando||loading||!dados.linhas.length} className={clinicSecondaryButtonClass}><Download className="h-4 w-4"/>{exportando?'Exportando…':'Exportar prazos'}</button>
    </div>
    {erroExportacao&&<p role="alert" className="text-xs text-rose-700">{erroExportacao}</p>}
    <p className="text-xs text-slate-500">Guias com alerta inicial agrupadas por dias corridos desde sua criação. Não é o tempo desde o surgimento da crítica.</p>
    <ClinicDataTable data={dados.faixas} getRowId={r=>r.id} minWidth="450px" pageSize={5} columns={[
      {key:'id',header:'Idade da guia',cell:r=>FAIXAS_ANTIGUIDADE[r.id]},
      {key:'guias',header:'Guias com alerta',cell:r=>r.guias},
      {key:'valor',header:'Valor confirmado',cell:r=>money(r.valor)},
      {key:'semValor',header:'Sem valor confirmado',cell:r=>r.semValor},
    ]}/>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="max-w-2xl text-xs text-slate-500">Prazo operacional cadastrado em Clínica &gt; Convênios. Referência indicativa em dias corridos desde a execução mais antiga da guia; confirme o marco contratual, feriados e regras específicas. Não bloqueia faturamento.</p>
      <button type="button" disabled={loading||!registros.length} className={clinicSecondaryButtonClass} onClick={()=>setPedido({tenantId,registros})}><Search className="h-4 w-4"/>Consultar prazos</button>
    </div>
    {loading&&<ClinicLoading label="Consultando prazos cadastrais..."/>}
    {erro&&<p role="alert" className="text-xs text-rose-700">{erro} Prazos não consultados.</p>}
    <ClinicDataTable data={dados.prazos} getRowId={r=>r.id} minWidth="510px" pageSize={6} columns={[
      {key:'id',header:'Referência de prazo',cell:r=>SITUACOES_PRAZO[r.id]},
      {key:'guias',header:'Guias',cell:r=>r.guias},
      {key:'valor',header:'Valor confirmado',cell:r=>money(r.valor)},
      {key:'acao',header:'Ação',sortable:false,cell:r=><button type="button" className={clinicSecondaryButtonClass} onClick={()=>setFiltro(r.id)}>Filtrar</button>},
    ]}/>
    <label className="block max-w-xs text-xs font-semibold">Prioridade por prazo indicativo<select value={filtro} onChange={e=>setFiltro(e.target.value)} className={clinicFieldClass}>
      <option value="">Todas as situações</option>{Object.entries(SITUACOES_PRAZO).map(([k,v])=><option key={k} value={k}>{v}</option>)}
    </select></label>
    <ClinicDataTable data={linhas} getRowId={r=>r.id} pageSize={15} minWidth="850px" emptyTitle="Nenhuma guia no filtro" columns={[
      {key:'guia',header:'Guia / convênio',cell:r=><div>{r.guia.numero_guia_prestador||'—'}<p className="text-xs text-slate-500">{r.guia.convenio_nome||'—'}</p></div>},
      {key:'idade',header:'Idade (dias)',cell:r=>r.idade??'—'},
      {key:'alertas',header:'Alerta inicial',cell:r=>r.alertas?'Sim':'Não'},
      {key:'primeira',header:'Primeira execução',cell:r=>r.primeira||'—'},
      {key:'prazo',header:'Prazo (dias)',cell:r=>r.prazo??'—'},
      {key:'restante',header:'Dias restantes indicativos',cell:r=>r.restante??'—'},
      {key:'situacao',header:'Referência',cell:r=><ClinicStatusBadge tone={r.situacao==='ultrapassado'?'rose':r.situacao==='proximo'?'amber':'slate'}>{SITUACOES_PRAZO[r.situacao]}</ClinicStatusBadge>},
      {key:'valor',header:'Valor da guia',cell:r=>money(r.valor)},
      {key:'acao',header:'Ação',sortable:false,cell:r=><button type="button" className={clinicSecondaryButtonClass} onClick={()=>onAbrirGuia(r.guia,'procedimentos')}>Abrir guia</button>},
    ]}/>
  </section>
}
