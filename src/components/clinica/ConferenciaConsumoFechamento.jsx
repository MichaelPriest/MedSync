import { useEffect, useMemo, useState } from 'react'
import { ClinicLoading, ClinicStatusBadge, clinicFieldClass, clinicSecondaryButtonClass } from './ClinicUI'
import ClinicDataTable from './ClinicDataTable'
import { selecionarItensFechamento } from '../../lib/clinica/fechamentoConsumo.js'
import { montarWorkbookAuditoria, resumirPrecosAuditoria } from '../../lib/clinica/auditoriaPreFaturamento.js'
import { consultarConsumoFechamentoClinica, consultarPrecosFechamentoClinica } from '../../services/clinicaFechamentoService'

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
function PrecosBloco({tenantId,selecionados,competencia,bloco}){
  const consultar=useMemo(()=>ativo=>consultarPrecosFechamentoClinica({tenantId,selecionados,ativo}),[tenantId,selecionados])
  const {dados,erro,loading,iniciar}=useConsultaSobDemanda(consultar)
  const resumo=dados?resumirPrecosAuditoria(dados):null
  return <div className="space-y-2">
    <div className="flex flex-wrap gap-2"><button type="button" disabled={loading||!selecionados.length} className={clinicSecondaryButtonClass} onClick={iniciar}>Comparar {selecionados.length} itens</button>
      {dados&&<Exportar nome={'MedSync_Preco_Referencia_'+competencia+'_bloco_'+(bloco+1)} abas={{
        Comparação:[['Unidade','Convênio','Guia','Tabela/procedimento','Data execução','Cobrado (R$)','Referência (R$)','Situação','Tabela contratual'],...dados.map(r=>[r.unidade,r.convenio,guia(r),codigo(r),r.item.data_execucao,r.cobrado??null,r.esperado??null,r.situacao,r.tabela||''])],
        Notas:[['Mês da origem',competencia],['Bloco',bloco+1],['Escopo','Somente este bloco. Recalcula pela configuração atual aplicável à data de execução; não comprova preço histórico efetivamente contratado, perda nem receita.']]
      }}/>}
    </div>
    {loading&&<ClinicLoading label="Consultando o motor contratual (até três consultas simultâneas)..."/>}
    {erro&&<p role="alert" className="text-sm text-rose-700">{erro}</p>}
    {resumo&&<><p className="text-sm">Neste bloco: {resumo.comparados} comparados · {resumo.inconclusivos} inconclusivos · Cobrado abaixo da referência: {moeda(resumo.abaixo)} · Acima: {moeda(resumo.acima)}</p>
      <ClinicDataTable data={dados} getRowId={r=>r.item.id} minWidth="900px" pageSize={10} emptyTitle="Nenhum item no bloco" columns={[
        {key:'guia',header:'Guia / convênio',cell:r=><div>{guia(r)}<p className="text-xs">{r.convenio}</p></div>},
        {key:'codigo',header:'Procedimento / execução',cell:r=><div>{codigo(r)}<p className="text-xs">{r.item.data_execucao||'—'}</p></div>},
        {key:'cobrado',header:'Cobrado',cell:r=>moeda(r.cobrado)},
        {key:'esperado',header:'Referência indicativa',cell:r=>moeda(r.esperado)},
        {key:'situacao',header:'Conferência',cell:r=><div><ClinicStatusBadge tone={r.situacao==='igual'?'emerald':r.situacao==='divergente'?'amber':'slate'}>{{igual:'Coincide',divergente:'Divergência',inconclusivo:'Inconclusivo'}[r.situacao]}</ClinicStatusBadge><p className="text-xs">{r.tabela||r.motivo}</p></div>},
      ]}/>
    </>}
  </div>
}
export default function ConferenciaConsumoFechamento({tenantId,rows,competencia}){
  const [bloco,setBloco]=useState(0)
  const itens=useMemo(()=>selecionarItensFechamento(rows,tenantId),[rows,tenantId])
  const selecionados=useMemo(()=>itens.slice(bloco*100,(bloco+1)*100),[itens,bloco])
  return <section className="space-y-4 border-t border-slate-200 pt-4 dark:border-slate-700">
    <h3 className="font-semibold">Conferência complementar do mês de origem</h3>
    <p className="text-xs text-slate-500">{itens.length} itens com origem confirmada no escopo consultado, independentemente dos filtros visuais de situação e convênio. Execuções não materializadas ou com vínculos inconsistentes não entram na comparação.</p>
    <Consumo tenantId={tenantId} rows={rows} competencia={competencia}/>
    <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700">
      <h4 className="font-semibold">Valores executados × contrato</h4>
      <p className="text-xs text-slate-500">Consulta a configuração contratual atual aplicável à data da execução, sem alterar valores lançados. Cada bloco tem até 100 itens; não é comparação de todo o mês até que os blocos sejam consultados.</p>
      {itens.length>0&&<label className="text-xs">Bloco de comparação<select className={clinicFieldClass} value={bloco} onChange={e=>setBloco(Number(e.target.value))}>{Array.from({length:Math.ceil(itens.length/100)},(_,i)=><option key={i} value={i}>Itens {i*100+1} a {Math.min(itens.length,(i+1)*100)} de {itens.length}</option>)}</select></label>}
      <PrecosBloco key={bloco} tenantId={tenantId} selecionados={selecionados} competencia={competencia} bloco={bloco}/>
    </div>
  </section>
}
