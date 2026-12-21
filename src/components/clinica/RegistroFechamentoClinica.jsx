import { useEffect, useMemo, useState } from 'react'
import RelatorioFechamentoFiscal, { ComparativoFiscal } from './RelatorioFechamentoFiscal'
import { ClinicLoading, ClinicStatusBadge, clinicFieldClass, clinicSecondaryButtonClass } from './ClinicUI'
import { listarFechamentosAdministrativos, consultarFechamentoAdministrativo, registrarFechamentoAdministrativo } from '../../services/clinicaFechamentoAdministrativoService'
import { ROTULOS_FECHAMENTO_ADMIN, acaoFechamentoAdministrativo, possuiRessalvas, podeRegistrarFechamento, mudouComposicao } from '../../lib/clinica/fechamentoAdministrativo.js'

const moeda=v=>Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const dataHora=v=>new Date(v).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})
const chave=r=>r.unidade_id+':'+r.convenio_id
function Fotografia({foto}){
 return <div className="grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-4">
   <div className="rounded-lg border p-2">Lotes ativos<strong className="block text-base">{foto.lotes_ativos}</strong>{foto.lotes_abertos} em aberto · {foto.lotes_envio_registrado} envio registrado</div>
   <div className="rounded-lg border p-2">Guias declaradas / vínculos<strong className="block text-base">{foto.guias_declaradas} / {foto.vinculos}</strong>{foto.guias_repetidas} guias repetidas nos lotes ativos</div>
   <div className="rounded-lg border p-2">Valor declarado / vínculos<strong className="block text-base">{moeda(foto.valor_declarado)} / {moeda(foto.valor_vinculos)}</strong></div>
   <div className="rounded-lg border p-2">Lotes a conferir<strong className="block text-base">{foto.lotes_divergentes}</strong>{foto.lotes_historicos} históricos · {foto.lotes_rejeitados} rejeitados</div>
 </div>
}
function Detalhe({tenantId,competencia,selecionado}){
 const args=useMemo(()=>({tenantId,competencia,unidadeId:selecionado.unidade_id,convenioId:selecionado.convenio_id}),[tenantId,competencia,selecionado])
 const [pedido,setPedido]=useState(1),[res,setRes]=useState(null),[erro,setErro]=useState(null)
 const [justificativa,setJustificativa]=useState(''),[ciente,setCiente]=useState(false),[salvando,setSalvando]=useState(false)
 const [pagina,setPagina]=useState(null),[carregandoHistorico,setCarregandoHistorico]=useState(false)
 const contexto=res?.pedido===pedido?res.dados:null
 const falha=erro?.pedido===pedido?erro.mensagem:''
 const loading=!contexto&&!falha
 useEffect(()=>{
   let ativo=true
   consultarFechamentoAdministrativo(args).then(dados=>{if(ativo)setRes({pedido,dados})})
     .catch(e=>{if(ativo)setErro({pedido,mensagem:e.message})})
   return()=>{ativo=false}
 },[args,pedido])
 const atualizar=()=>{setJustificativa('');setCiente(false);setPagina(null);setPedido(p=>p+1)}
 const acao=acaoFechamentoAdministrativo(contexto)
 const registrar=async()=>{
   if(salvando||!podeRegistrarFechamento(contexto,justificativa,ciente))return
   setSalvando(true);setErro(null)
   try{
     await registrarFechamentoAdministrativo(args,{revisao:contexto.revisao,acao,justificativa,fotografia:contexto.fotografia,ciente})
     atualizar()
   }catch(e){setErro({pedido,mensagem:e.message})}
   finally{setSalvando(false)}
 }
 const eventos=pagina?.pedido===pedido?pagina.eventos:contexto?.historico||[]
 const mais=async()=>{
   if(!eventos.length||carregandoHistorico)return
   setCarregandoHistorico(true)
   try{
     const r=await consultarFechamentoAdministrativo(args,eventos.at(-1).revisao)
     if(r.revisao!==contexto.revisao){atualizar();return}
     setPagina({pedido,eventos:[...eventos,...r.historico],fim:r.historico.length<50})
   }catch(e){setErro({pedido,mensagem:e.message})}
   finally{setCarregandoHistorico(false)}
 }
 return <div className="space-y-3 rounded-lg border p-3">
   <div className="flex flex-wrap items-center justify-between gap-2"><strong>{selecionado.unidade} · {selecionado.convenio}</strong>
     <button type="button" className={clinicSecondaryButtonClass} disabled={loading||salvando||carregandoHistorico} onClick={atualizar}>Atualizar conferência</button>
   </div>
   {falha&&<p role="alert" className="text-sm text-rose-700">{falha}</p>}
   {loading&&<ClinicLoading label="Consultando composição fiscal e histórico..."/>}
   {contexto&&<>
     <ClinicStatusBadge tone={contexto.situacao==='fechado'?'emerald':'slate'}>{ROTULOS_FECHAMENTO_ADMIN[contexto.situacao]} · revisão {contexto.revisao}</ClinicStatusBadge>
     <h4 className="text-sm font-semibold">Composição atual</h4><Fotografia foto={contexto.fotografia}/>
     {possuiRessalvas(contexto.fotografia)&&<p className="text-xs text-amber-700">Atenção: há lotes abertos, rejeitados ou divergências. Um registro de fechamento não elimina essas ressalvas.</p>}
     {contexto.situacao==='fechado'&&mudouComposicao(contexto)&&<p role="status" className="text-sm text-amber-700">A composição mudou desde o registro. Reabra e confira antes de registrar um novo fechamento.</p>}
     <ComparativoFiscal contexto={contexto}/>
     {contexto.fotografia_registrada&&<details className="space-y-2"><summary className="cursor-pointer text-xs font-semibold">Fotografia da última revisão</summary><Fotografia foto={contexto.fotografia_registrada}/></details>}
     {!contexto.pode_registrar&&<p className="text-xs text-slate-500">Somente administradores podem registrar ou reabrir.</p>}
     {contexto.pode_registrar&&!acao&&<p className="text-xs text-slate-500">Não há lotes ativos disponíveis para registrar o fechamento.</p>}
     {acao&&<div className="space-y-2 rounded-lg border p-3">
       <label className="block text-xs font-semibold">Justificativa obrigatória<textarea className={clinicFieldClass+' w-full'} rows={3} maxLength={500} value={justificativa} disabled={salvando} onChange={e=>setJustificativa(e.target.value)} placeholder="Descreva a conferência ou o motivo da reabertura. Não inclua dados de pacientes."/></label>
       <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={ciente} disabled={salvando} onChange={e=>setCiente(e.target.checked)}/>Confirmo a competência fiscal, unidade, convênio e composição exibida. Estou ciente de que este registro é administrativo e não bloqueia, transmite ou comprova o pagamento das guias.</label>
       <button type="button" className={clinicSecondaryButtonClass} disabled={salvando||Boolean(falha)||!podeRegistrarFechamento(contexto,justificativa,ciente)} onClick={registrar}>{salvando?'Registrando…':acao==='fechado'?'Registrar fechamento':'Registrar reabertura'}</button>
     </div>}
     <h4 className="text-sm font-semibold">Histórico de revisões</h4>
     {eventos.length?eventos.map(e=><details className="rounded-lg border p-2 text-xs" key={e.revisao}><summary className="cursor-pointer font-semibold">Revisão {e.revisao} · {ROTULOS_FECHAMENTO_ADMIN[e.acao]} · {dataHora(e.registrado_em)} · {e.autor_nome}</summary><p className="my-2 whitespace-pre-wrap">{e.justificativa}</p><Fotografia foto={e.fotografia}/></details>):<p className="text-xs text-slate-500">Nenhum registro neste escopo.</p>}
     {eventos.length>=50&&!pagina?.fim&&<button type="button" className={clinicSecondaryButtonClass} disabled={carregandoHistorico||salvando} onClick={mais}>{carregandoHistorico?'Carregando…':'Carregar revisões anteriores'}</button>}
   </>}
 </div>
}
export default function RegistroFechamentoClinica({tenantId,unidadeId,pacienteId,competencia}){
 const [pedido,setPedido]=useState(0),[res,setRes]=useState(null),[erro,setErro]=useState(null),[escopo,setEscopo]=useState('')
 const dados=res?.pedido===pedido?res.dados:null
 const falha=erro?.pedido===pedido?erro.mensagem:''
 const loading=pedido>0&&!dados&&!falha
 useEffect(()=>{
   if(!pedido||pacienteId)return
   let ativo=true
   listarFechamentosAdministrativos({tenantId,unidadeId,competencia}).then(dados=>{if(ativo)setRes({pedido,dados})})
     .catch(e=>{if(ativo)setErro({pedido,mensagem:e.message})})
   return()=>{ativo=false}
 },[pedido,tenantId,unidadeId,pacienteId,competencia])
 const selecionado=dados?.find(r=>chave(r)===escopo)
 return <section className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-700">
   <h3 className="font-semibold">Registro administrativo de fechamento fiscal</h3>
   <p className="text-xs text-slate-500">Registra revisões por unidade, convênio e competência fiscal dos lotes, não pelo mês da origem assistencial. Os totais são calculados no servidor; não é bloqueio de faturamento nem homologação TISS.</p>
   {pacienteId?<p className="text-xs">Remova o filtro de paciente para consultar a competência fiscal completa.</p>:<>
     <button type="button" className={clinicSecondaryButtonClass} disabled={!tenantId||!competencia||loading} onClick={()=>{setEscopo('');setPedido(p=>p+1)}}>Consultar escopos fiscais</button>
     {loading&&<ClinicLoading label="Consultando unidades e convênios com lotes ou histórico..."/>}
     {falha&&<p role="alert" className="text-sm text-rose-700">{falha}</p>}
     {dados&&<label className="block text-xs font-semibold">Unidade e convênio<select className={clinicFieldClass} value={escopo} onChange={e=>setEscopo(e.target.value)}><option value="">Selecione um escopo</option>{dados.map(r=><option key={chave(r)} value={chave(r)}>{r.unidade} · {r.convenio}</option>)}</select>{!dados.length&&<span className="block text-slate-500">Nenhum lote ou registro neste mês fiscal.</span>}</label>}
     {dados&&<RelatorioFechamentoFiscal key={pedido} tenantId={tenantId} competencia={competencia} escopos={dados}/>}
     {selecionado&&<Detalhe key={escopo} tenantId={tenantId} competencia={competencia} selecionado={selecionado}/>}
   </>}
 </section>
}
