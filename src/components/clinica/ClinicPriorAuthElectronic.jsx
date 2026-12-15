import { useState } from 'react'
import { supabase } from '../../lib/supabase/client'
import { integracaoTissService } from '../../services/integracaoTissService'
import { clinicConfirm } from '../../lib/clinicFeedback'
import { clinicFieldClass,clinicPrimaryButtonClass,clinicSecondaryButtonClass } from './ClinicUI'

export default function ClinicPriorAuthElectronic({previa,tenantId}){
 const [opened,setOpened]=useState(false)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const [data,setData]=useState(null)
 const [professionals,setProfessionals]=useState([])
 const [form,setForm]=useState({profissional_id:'',codigo_prestador_operadora:'',indicacao_clinica:'',carater_atendimento:'1',atendimento_rn:''})
 const [endpoint,setEndpoint]=useState('')
 const [preview,setPreview]=useState(null)
 const invoke=(action,extras)=>integracaoTissService.solicitacaoPreviaTiss(action,previa,extras)
 const reload=async()=>{
  const next=await invoke('listar_solicitacao_previa_tiss')
  setData(next)
  if(next.config?.endpoint)setEndpoint(new URL(next.config.endpoint).pathname)
  if(next.config?.codigos?.length===1)setForm(f=>({...f,codigo_prestador_operadora:next.config.codigos[0].codigo}))
 }
 const run=async(fn)=>{setBusy(true);setError('');try{await fn()}catch(e){setError(e.message||'Falha na operação TISS.')}finally{setBusy(false)}}
 const open=()=>run(async()=>{setOpened(true);await reload();const {data:rows,error:err}=await supabase.from('clinica_profissionais').select('id,nome,numero_conselho,codigo_conselho_ans,cbo').eq('tenant_id',tenantId).eq('ativo',true).or('unidade_id.is.null,unidade_id.eq.'+previa.unidade_id).order('nome');if(err)throw err;setProfessionals((rows||[]).filter(p=>p.numero_conselho&&p.codigo_conselho_ans&&p.cbo))})
 const change=(key,value)=>{setForm(f=>({...f,[key]:value}));setPreview(null)}
 const toggle=()=>run(async()=>{const cfg=data.config;if(!await clinicConfirm({title:cfg.habilitado?'Desabilitar endpoint?':'Liberar endpoint de autorização?',text:'Confirme o caminho oficial homologado no ambiente '+cfg.ambiente+'. Nenhuma transmissão será realizada.',confirmText:'Confirmar configuração'}))return;await invoke('configurar_solicitacao_previa_tiss',{ambiente:cfg.ambiente,habilitado:!cfg.habilitado,caminho_endpoint:endpoint});setPreview(null);await reload()})
 const prepare=()=>run(async()=>setPreview(await invoke('preparar_solicitacao_previa_tiss',form)))
 const send=()=>run(async()=>{if(!await clinicConfirm({title:'Transmitir solicitação SP/SADT?',text:'Ambiente '+preview.ambiente+'. Esta ação solicita autorização real à operadora, mas não gera saldo local.',confirmText:'Transmitir solicitação',danger:true}))return;try{await invoke('enviar_solicitacao_previa_tiss',{...form,confirmacao:preview.confirmacao,confirmar_envio:true})}finally{setPreview(null);await reload()}})
 const recover=(op,event)=>{const file=event.target.files?.[0];event.target.value='';if(!file)return;void run(async()=>{if(file.size>25*1024*1024)throw new Error('Recibo excede 25 MB.');if(!await clinicConfirm({title:'Recuperar retorno de autorização?',text:'Confirme que o XML original corresponde ao ambiente '+op.ambiente+(op.estado==='solicitada'?' e é posterior à última resposta registrada.':'.')+' Não haverá novo envio.',confirmText:'Validar retorno'}))return;const bytes=await file.arrayBuffer();let xml;try{xml=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{xml=new TextDecoder('windows-1252').decode(bytes)}await invoke('recuperar_solicitacao_previa_tiss',{envio_id:op.id,ambiente:op.ambiente,confirmar_recuperacao:true,confirmar_retorno_posterior:op.estado==='solicitada',xml_content:xml});await reload()})}
 const queryStatus=op=>run(async()=>{if(!await clinicConfirm({title:'Consultar situação na operadora?',text:'Consulta de status no ambiente '+op.ambiente+' · TISS '+op.versao_tiss+'. Não envia nova solicitação nem cria saldo local.',confirmText:'Consultar status'}))return;try{await invoke('consultar_solicitacao_previa_tiss',{envio_id:op.id,ambiente:op.ambiente,confirmar_consulta:true})}finally{await reload()}})
 const cfg=data?.config
 const exists=data?.historico?.some(op=>op.ambiente===cfg?.ambiente)
 return <section className="rounded-lg border p-3 space-y-3 text-xs">
  <button type="button" disabled={busy} className="font-semibold underline" onClick={()=>opened?setOpened(false):void open()}>{opened?'Ocultar':'Abrir'} solicitação eletrônica SP/SADT</button>
  {opened&&<><p>O retorno eletrônico não cria autorização consumível. Confira os dados concedidos e registre/vincule pelo fluxo existente.</p>
  {error&&<p role="alert" className="text-red-700">{error}</p>}{data?.config_error&&<p className="text-amber-700">{data.config_error}</p>}
  {cfg&&<div className="space-y-2"><p>Ambiente {cfg.ambiente} · TISS {cfg.versao_tiss} · {cfg.habilitado?'Liberado':'Desabilitado'}</p><label className="block">Caminho oficial do WebService no domínio configurado<input className={clinicFieldClass+' w-full'} value={endpoint} onChange={e=>{setEndpoint(e.target.value);setPreview(null)}} placeholder="/caminho-oficial-do-servico" disabled={busy}/></label><button type="button" className={clinicSecondaryButtonClass} disabled={busy||!endpoint} onClick={()=>void toggle()}>{cfg.habilitado?'Desabilitar':'Liberar endpoint'}</button></div>}
  {previa.status==='rascunho'&&cfg&&!exists&&<div className="space-y-2">
   <label className="block">Profissional solicitante<select className={clinicFieldClass+' w-full'} value={form.profissional_id} onChange={e=>change('profissional_id',e.target.value)} disabled={busy}><option value="">Selecione</option>{professionals.map(p=><option key={p.id} value={p.id}>{p.nome} · {p.cbo}</option>)}</select></label>
   {cfg.codigos?.length>0&&<label className="block">Código do prestador<select className={clinicFieldClass+' w-full'} value={form.codigo_prestador_operadora} onChange={e=>change('codigo_prestador_operadora',e.target.value)} disabled={busy}><option value="">Selecione</option>{cfg.codigos.map(c=><option key={c.codigo} value={c.codigo}>{c.codigo} · {c.escopo}</option>)}</select></label>}
   <label className="block">Indicação clínica real<textarea className={clinicFieldClass+' w-full'} maxLength={500} value={form.indicacao_clinica} onChange={e=>change('indicacao_clinica',e.target.value)} disabled={busy}/></label>
   <label className="block">Caráter<select className={clinicFieldClass+' w-full'} value={form.carater_atendimento} onChange={e=>change('carater_atendimento',e.target.value)} disabled={busy}><option value="1">Eletivo</option><option value="2">Urgência/emergência</option></select></label>
   <label className="block">Atendimento ao recém-nascido<select className={clinicFieldClass+' w-full'} value={form.atendimento_rn} onChange={e=>change('atendimento_rn',e.target.value)} disabled={busy}><option value="">Selecione</option><option value="N">Não</option><option value="S">Sim</option></select></label>
   <button type="button" className={clinicPrimaryButtonClass} disabled={busy||!form.profissional_id||!form.indicacao_clinica.trim()||!form.atendimento_rn} onClick={()=>void prepare()}>Preparar e validar XML</button>
   {preview&&<div className="rounded-md border p-2"><p>XML validado · Guia prestador {preview.numero_guia_prestador}</p>{preview.habilitado&&<button type="button" className={clinicPrimaryButtonClass} disabled={busy} onClick={()=>void send()}>Transmitir solicitação</button>}</div>}
  </div>}
  {data?.historico?.map(op=><div key={op.id} className="rounded-md border p-2"><strong>{op.ambiente} · {op.retorno?.descricao_situacao||op.estado.replaceAll('_',' ')}</strong><p>Guia prestador: {op.numero_guia_prestador}</p>{op.confirmado_em&&<p>Último retorno: {new Date(op.confirmado_em).toLocaleString('pt-BR')}</p>}{op.estado==='solicitada'&&<p className="text-amber-700">Aguardando decisão da operadora. Não retransmita a solicitação.</p>}{op.retorno?.numero_guia_operadora&&<p>Guia operadora: {op.retorno.numero_guia_operadora}</p>}{op.retorno?.senha&&<p>Senha: {op.retorno.senha} · Validade: {op.retorno.validade_senha||'Não informada'}</p>}{op.retorno?.itens_autorizados?.map(i=><p key={i.codigo_tabela+':'+i.codigo_procedimento}>{i.codigo_procedimento} · {i.quantidade_autorizada}/{i.quantidade_solicitada}</p>)}{['resultado_incerto','solicitada'].includes(op.estado)&&cfg?.status_endpoint_configurado&&cfg.ambiente===op.ambiente&&cfg.versao_tiss===op.versao_tiss&&<button type="button" className={clinicSecondaryButtonClass} disabled={busy} onClick={()=>void queryStatus(op)}>Consultar status na operadora</button>}{['resultado_incerto','solicitada'].includes(op.estado)&&<label className="block underline cursor-pointer">{op.estado==='solicitada'?'Importar retorno posterior da operadora':'Recuperar XML original'}<input type="file" className="hidden" accept=".xml,application/xml,text/xml" disabled={busy} onChange={e=>recover(op,e)}/></label>}</div>)}
  <button type="button" className={clinicSecondaryButtonClass} disabled={busy} onClick={()=>void run(reload)}>Atualizar histórico</button></>}
 </section>
}
