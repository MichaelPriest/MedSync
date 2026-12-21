import { useEffect, useMemo, useState } from 'react'
import { Download, Search, AlertTriangle, CheckCircle2, FileCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ClinicLoading, ClinicMetricCard, ClinicStatusBadge, clinicFieldClass, clinicSecondaryButtonClass } from './ClinicUI'
import ClinicDataTable from './ClinicDataTable'
import ConferenciaLotesFechamento from './ConferenciaLotesFechamento'
import ConferenciaConsumoFechamento from './ConferenciaConsumoFechamento'
import RegistroFechamentoClinica from './RegistroFechamentoClinica'
import { diaClinica } from '../../lib/clinica/consultasClinica.js'
import { limitesFechamento, resumirFechamento, SITUACOES_FECHAMENTO } from '../../lib/clinica/fechamentoCompetencia.js'
import { montarWorkbookAuditoria } from '../../lib/clinica/auditoriaPreFaturamento.js'
import { consultarFechamentoClinica } from '../../services/clinicaFechamentoService'

const money=v=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
export default function CentralFechamentoClinica({tenantId,unidadeId,pacienteId}){
  const [competencia,setCompetencia]=useState(()=>diaClinica(new Date()).slice(0,7))
  const [pedido,setPedido]=useState(null)
  const [resultado,setResultado]=useState(null)
  const [falha,setFalha]=useState(null)
  const [situacao,setSituacao]=useState('')
  const [convenio,setConvenio]=useState('')
  const [exportando,setExportando]=useState(false)
  const [erroExportacao,setErroExportacao]=useState('')
  const atual=pedido?.competencia===competencia&&pedido?.tenantId===tenantId&&pedido?.unidadeId===unidadeId&&pedido?.pacienteId===pacienteId
  const dados=atual&&resultado?.pedido===pedido?resultado.dados:null
  const erro=falha&&(falha.pedido===null||(atual&&falha.pedido===pedido))?falha.mensagem:''
  const loading=Boolean(atual&&resultado?.pedido!==pedido&&!erro)
  useEffect(()=>{
    if(!atual||!pedido)return
    let ativo=true
    consultarFechamentoClinica({...pedido,ativo:()=>ativo}).then(dados=>{if(ativo&&dados)setResultado({pedido,dados})})
      .catch(error=>{if(ativo)setFalha({pedido,mensagem:error.message||'Falha na conferência de fechamento.'})})
    return()=>{ativo=false}
  },[atual,pedido])
  const consultar=()=>{
    setFalha(null)
    try{limitesFechamento(competencia)}catch(error){setPedido(null);setFalha({pedido:null,mensagem:error.message});return}
    setPedido({tenantId,unidadeId,pacienteId,competencia})
    setSituacao('');setConvenio('')
  }
  const filtrados=useMemo(()=>(dados||[]).filter(r=>(!situacao||r.situacao===situacao)&&(!convenio||(r.convenioId||'sem')===convenio)),[dados,situacao,convenio])
  const resumo=useMemo(()=>resumirFechamento(filtrados),[filtrados])
  const opcoesConvenio=[...new Map((dados||[]).map(r=>[r.convenioId||'sem',r.convenio])).entries()]
  const exportar=async()=>{
    setExportando(true);setErroExportacao('')
    try{
      const XLSX=await import('xlsx')
      const colunas=['Origens concluídas','Envio registrado','A conferir','Execuções','Itens confirmados','Execuções sem valor confirmado','Valor dos itens (R$)','Valor de itens sem envio confirmado (R$)']
      const vals=r=>[r.total,r.enviado,r.aConferir,r.execucoes,r.itensConfirmados,r.semValor,r.valorItens,r.valorSemEnvio]
      const abas={
        Consolidado:[['Unidade','Convênio',...colunas],...resumo.grupos.map(r=>[r.unidade,r.convenio,...vals(r)])],
        Situações:[['Situação',...colunas],...resumo.situacoes.map(r=>[SITUACOES_FECHAMENTO[r.id],...vals(r)])],
        Conferência:[['Origem','Data','Atendimentos','Unidade','Convênio','Situação','Execuções','Itens confirmados','Guias','Status autorizações localizadas','Lotes / competência','Valor dos itens (R$)','Valor de itens sem envio confirmado (R$)','Observações'],...filtrados.map(r=>[r.origem,r.data,r.atendimentos.join('; '),r.unidade,r.convenio,SITUACOES_FECHAMENTO[r.situacao],r.execucoes,r.itensConfirmados,r.guias.map(g=>g.numero+' ('+g.status+')').join('; '),r.autorizacoes.join('; '),r.lotes.map(l=>l.numero+' / '+l.competencia+' ('+l.status+')').join('; '),r.valorItens,r.valorSemEnvio,r.motivos.join('; ')])],
        Notas:[['Informação','Descrição'],['Mês da origem',competencia],['Escopo','Agenda atendida por início e atendimento pronto para faturar/encerrado sem agenda por entrada. Estado atual, não snapshot financeiro.'],['Valores','Só itens explicitamente vinculados à execução, uma vez por item. Sem preço estimado para execução não materializada. Não é receita ou perda confirmada.'],['Competência','Mês da origem não equivale à competência fiscal do lote.'],['Autorização','Mostra estados localizados; não confirma cobertura ou consumo.'],['Privacidade','Não contém paciente, carteira ou senha; referências de guias e atendimentos são restritas.']]
      }
      XLSX.writeFile(montarWorkbookAuditoria(XLSX,abas),'MedSync_Conferencia_Fechamento_'+competencia+'.xlsx')
    }catch(error){setErroExportacao(error.message||'Falha ao exportar.')}
    finally{setExportando(false)}
  }
  return <div className="space-y-4 p-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><div>
      <h2 className="text-lg font-bold">Central de Fechamento de Competência</h2>
      <p className="text-xs text-slate-500">Conferência consultiva entre agenda, atendimentos, execuções, guias, autorizações e lotes. Sem bloqueio financeiro ou transmissão.</p>
    </div>
      <Link className={clinicSecondaryButtonClass} to="/clinica/lotes-tiss">Gestão de lotes</Link>
      <button type="button" disabled={loading||exportando||!filtrados.length} onClick={exportar} className={clinicSecondaryButtonClass}><Download className="h-4 w-4"/>{exportando?'Exportando…':'Exportar Excel'}</button>
    </div>
    <div className="flex flex-wrap items-end gap-2">
      <label className="text-xs font-semibold">Mês da origem<input type="month" value={competencia} onChange={e=>{setCompetencia(e.target.value);setPedido(null);setFalha(null)}} className={clinicFieldClass}/></label>
      <button type="button" disabled={loading} className={clinicSecondaryButtonClass} onClick={consultar}><Search className="h-4 w-4"/>Conferir mês</button>
    </div>
    <p className="text-xs text-slate-500">Inclui agenda em situação atendido pelo início previsto e atendimentos sem agenda prontos para faturar ou encerrados pela data de entrada. A situação é atual; não é uma fotografia no último dia do mês. A competência fiscal do lote é exibida separadamente.</p>
    {erro&&<p role="alert" className="text-sm text-rose-700">{erro} Nenhum resultado parcial foi apresentado.</p>}
    {erroExportacao&&<p role="alert" className="text-xs text-rose-700">{erroExportacao}</p>}
    {loading&&<ClinicLoading label="Consultando vínculos de atendimento, execução e faturamento..."/>}
    <ConferenciaLotesFechamento key={JSON.stringify([tenantId,unidadeId,pacienteId,competencia])} tenantId={tenantId} unidadeId={unidadeId} pacienteId={pacienteId} competencia={competencia}/>
    <RegistroFechamentoClinica key={JSON.stringify([tenantId,unidadeId,pacienteId,competencia])} tenantId={tenantId} unidadeId={unidadeId} pacienteId={pacienteId} competencia={competencia}/>
    {dados&&<>
      <ConferenciaConsumoFechamento key={JSON.stringify([tenantId,unidadeId,pacienteId,competencia])} pacienteId={pacienteId} tenantId={tenantId} rows={dados} competencia={competencia}/>
      <div className="flex flex-wrap gap-2">
        <select aria-label="Situação de fechamento" className={clinicFieldClass} value={situacao} onChange={e=>setSituacao(e.target.value)}><option value="">Todas as situações</option>{Object.entries(SITUACOES_FECHAMENTO).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
        <select aria-label="Convênio" className={clinicFieldClass} value={convenio} onChange={e=>setConvenio(e.target.value)}><option value="">Todos os convênios</option>{opcoesConvenio.map(([id,nome])=><option key={id} value={id}>{nome}</option>)}</select>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <ClinicMetricCard label="Origens concluídas" value={resumo.total.total} hint={resumo.total.execucoes+' execuções registradas'} icon={FileCheck} tone="sky"/>
        <ClinicMetricCard label="Envio registrado" value={resumo.total.enviado} hint="Não confirma pagamento" icon={CheckCircle2} tone="emerald"/>
        <ClinicMetricCard label="Origens a conferir" value={resumo.total.aConferir} icon={AlertTriangle} tone="amber"/>
        <ClinicMetricCard label="Itens sem envio confirmado" value={money(resumo.total.valorSemEnvio)} hint={resumo.total.semValor+' execução(ões) sem valor confirmado'} icon={FileCheck} tone="violet"/>
      </div>
      <ClinicDataTable data={resumo.grupos} getRowId={r=>r.id} minWidth="750px" pageSize={10} emptyTitle="Nenhuma origem no filtro" columns={[
        {key:'unidade',header:'Unidade',cell:r=>r.unidade},{key:'convenio',header:'Convênio',cell:r=>r.convenio},
        {key:'total',header:'Origens',cell:r=>r.total},{key:'enviado',header:'Envio registrado',cell:r=>r.enviado},{key:'aConferir',header:'A conferir',cell:r=>r.aConferir},
        {key:'valorItens',header:'Valor dos itens',cell:r=>money(r.valorItens)},{key:'valorSemEnvio',header:'Itens sem envio confirmado',cell:r=>money(r.valorSemEnvio)},
      ]}/>
      <div className="flex flex-wrap gap-2">{resumo.situacoes.map(r=><button key={r.id} type="button" className={clinicSecondaryButtonClass} onClick={()=>setSituacao(r.id)}>{SITUACOES_FECHAMENTO[r.id]}: {r.total}</button>)}</div>
      <ClinicDataTable data={filtrados} getRowId={r=>r.id} minWidth="1120px" pageSize={15} emptyTitle="Nenhuma origem concluída no filtro" columns={[
        {key:'data',header:'Origem / data',cell:r=><div>{r.origem} · {r.data}<p className="text-xs text-slate-500">{r.paciente} · {r.atendimentos.join(', ')||'Sem atendimento'}</p></div>},
        {key:'convenio',header:'Convênio / unidade',cell:r=><div>{r.convenio}<p className="text-xs">{r.unidade}</p></div>},
        {key:'situacao',header:'Conferência',cell:r=><div><ClinicStatusBadge tone={r.situacao==='enviado'?'emerald':r.situacao==='inconsistente'||r.situacao==='sem_item'?'rose':'amber'}>{SITUACOES_FECHAMENTO[r.situacao]}</ClinicStatusBadge>{r.motivos.map(m=><p key={m} className="text-xs">{m}</p>)}</div>},
        {key:'execucoes',header:'Execuções / itens',cell:r=>r.execucoes+' / '+r.itensConfirmados},
        {key:'guias',header:'Guias localizadas',cell:r=>r.guias.map(g=><p key={g.id} className="text-xs">{g.numero} · {g.status}</p>)},
        {key:'autorizacoes',header:'Autorizações localizadas',cell:r=>r.autorizacoes.join(', ')||'Sem vínculo confirmado'},
        {key:'lotes',header:'Lote / competência',cell:r=>r.lotes.map(l=><p key={l.id} className="text-xs">{l.numero} · {l.competencia||'—'} · {l.status}</p>)},
        {key:'valorItens',header:'Valor dos itens',cell:r=>money(r.valorItens)},
        {key:'valorSemEnvio',header:'Sem envio confirmado',cell:r=>money(r.valorSemEnvio)},
      ]}/>
      <p className="text-xs text-slate-500">Valores incluem somente itens explicitamente vinculados às execuções, inclusive cópias da consolidação confirmadas. Não somam toda a guia compartilhada, não estimam valores de itens ausentes e não representam perda ou receita garantida. Autorização localizada não comprova cobertura ou saldo.</p>
    </>}
  </div>
}
