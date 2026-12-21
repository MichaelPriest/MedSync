import { useEffect, useState } from 'react'
import { ClinicLoading, ClinicStatusBadge, clinicFieldClass, clinicSecondaryButtonClass, clinicPrimaryButtonClass } from './ClinicUI'
import { validarPrazoInterno } from '../../lib/clinica/auditoriaPrazoInterno.js'
import { SITUACOES_TRATAMENTO, validarTratamentoAuditoria } from '../../lib/clinica/auditoriaTratamento.js'
import { consultarContextoTratamentoAuditoria, registrarTratamentoAuditoria } from '../../services/clinicaAuditoriaTratamentoService'

export default function TratamentoAuditoriaGuia({tenantId,guiaId,onSalvo,sugestao}){
  const [contexto,setContexto]=useState(null)
  const [loading,setLoading]=useState(true)
  const [salvando,setSalvando]=useState(false)
  const [erro,setErro]=useState('')
  const [revisao,setRevisao]=useState(0)
  const [situacao,setSituacao]=useState('pendente')
  const [responsavel,setResponsavel]=useState('')
  const [prazo,setPrazo]=useState('')
  const [justificativa,setJustificativa]=useState('')
  useEffect(()=>{
    let ativo=true
    setLoading(true);setErro('');setContexto(null)
    consultarContextoTratamentoAuditoria({tenantId,guiaId}).then(c=>{
      if(!ativo)return
      setContexto(c);setSituacao(c.atual?.dados?.situacao||'pendente')
      setResponsavel(c.atual?.dados?.responsavel_id||'');setPrazo(c.atual?.dados?.prazo_ate||'');setJustificativa('')
    }).catch(e=>{if(ativo)setErro(e.message||'Não foi possível consultar o tratamento.')})
      .finally(()=>{if(ativo)setLoading(false)})
    return ()=>{ativo=false}
  },[tenantId,guiaId,revisao])
  async function salvar(e){
    e.preventDefault()
    if(!contexto?.pode_editar||salvando)return
    setSalvando(true);setErro('')
    try{
      const dados=validarTratamentoAuditoria({situacao,responsavelId:responsavel,justificativa})
      await registrarTratamentoAuditoria({tenantId,guiaId,eventoEsperado:contexto.atual?.id,...dados,prazoAte:validarPrazoInterno(prazo)})
      setLoading(true);setRevisao(v=>v+1);onSalvo?.()
    }catch(error){setErro(error.code==='40001'?'Outro usuário registrou um tratamento. Atualize antes de salvar novamente.':error.message||'Não foi possível salvar.')}
    finally{setSalvando(false)}
  }
  const atual=contexto?.atual?.dados
  const candidatos=contexto?.candidatos||[]
  return <section className="space-y-3 rounded-xl border border-slate-200 p-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-bold">Tratamento das pendências</h3>
      <button type="button" disabled={loading||salvando} className={clinicSecondaryButtonClass} onClick={()=>{setLoading(true);setRevisao(v=>v+1)}}>Atualizar tratamento</button></div>
    <p className="text-xs text-slate-500">Acompanhamento operacional da guia. Marcar como revisada não resolve críticas, não libera a guia e não autoriza transmissão.</p>
    {erro&&<p role="alert" className="text-sm text-rose-700">{erro}</p>}
    {loading?<ClinicLoading label="Consultando tratamento..."/>:contexto&&<>
      <div className="flex flex-wrap items-center gap-2 text-xs"><ClinicStatusBadge tone="slate">{SITUACOES_TRATAMENTO[atual?.situacao||'pendente']}</ClinicStatusBadge><span>Responsável: {atual?.responsavel_nome||'Não atribuído'}</span></div>
      <p className="text-xs">Data-alvo interna atual: {atual?.prazo_ate||'Não definida'}</p>
      {contexto.pode_editar?<form onSubmit={salvar} className="space-y-2">
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="text-xs">Situação<select disabled={salvando} value={situacao} onChange={e=>setSituacao(e.target.value)} className={clinicFieldClass}>{Object.entries(SITUACOES_TRATAMENTO).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
          <label className="text-xs">Responsável{contexto.pode_atribuir?<select disabled={salvando} value={responsavel} onChange={e=>setResponsavel(e.target.value)} className={clinicFieldClass}>
            <option value="">Não atribuído</option>
            {responsavel&&!candidatos.some(c=>c.id===responsavel)&&<option value={responsavel} disabled>{atual?.responsavel_nome||'Responsável indisponível'} (inativo ou fora da unidade)</option>}
            {candidatos.map(c=><option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>:<p>{atual?.responsavel_nome||'Não atribuído'}</p>}</label>
        </div>
        <label className="block text-xs">Data-alvo interna (opcional){contexto.pode_atribuir?<input type="date" min="2000-01-01" max="2100-12-31" disabled={salvando} className={clinicFieldClass} value={prazo} onChange={e=>setPrazo(e.target.value)}/>:<p>{prazo||'Não definida'}</p>}</label>
        <p className="text-xs text-slate-500">Somente administradores definem ou alteram a data-alvo. Não é prazo contratual nem bloqueio de faturamento.</p>
        {sugestao&&<div className="space-y-1 rounded-lg border p-2 text-xs">
          <p>Resumo indicativo da conferência contratual. A sugestão não muda a situação nem o responsável; confira antes de registrar.</p>
          <p>{sugestao}</p>
          <button type="button" disabled={salvando||Boolean(justificativa.trim())} className={clinicSecondaryButtonClass} onClick={()=>setJustificativa(sugestao)}>Usar sugestão na justificativa</button>
        </div>}
        <label className="block text-xs">Justificativa do tratamento<textarea disabled={salvando} required minLength={3} maxLength={500} rows={3} value={justificativa} onChange={e=>setJustificativa(e.target.value)} className={clinicFieldClass} placeholder="Registre a providência, sem dados clínicos ou credenciais."/></label>
        <button type="submit" disabled={salvando} className={clinicPrimaryButtonClass}>{salvando?'Registrando…':'Registrar tratamento'}</button>
      </form>:<p className="text-xs text-slate-500">Somente administradores ou o responsável ativo atribuído podem registrar tratamento de guias abertas.</p>}
      <h4 className="border-t pt-2 text-sm font-semibold">Últimos 50 registros</h4>
      {contexto.historico?.length?contexto.historico.map(e=><div key={e.id} className="space-y-1 rounded-lg border p-2 text-xs">
        <div className="flex flex-wrap gap-2"><strong>{SITUACOES_TRATAMENTO[e.dados.situacao]||'—'}</strong><span>{new Date(e.created_at).toLocaleString('pt-BR')}</span></div>
        <p>Autor: {e.dados.autor_nome||'—'} · Responsável: {e.dados.responsavel_nome||'Não atribuído'}</p>
        <p>Data-alvo: {e.dados.prazo_ate||'Não definida'}{Object.hasOwn(e.dados,'prazo_anterior')&&e.dados.prazo_anterior!==e.dados.prazo_ate?' (anterior: '+(e.dados.prazo_anterior||'não definida')+')':''}</p>
        <p className="whitespace-pre-wrap break-words">{e.dados.justificativa}</p>
      </div>):<p className="text-xs">Nenhum tratamento registrado.</p>}
    </>}
  </section>
}
