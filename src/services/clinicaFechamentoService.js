import { supabase } from '../lib/supabase/client'
import { listarPorIdClinica, mapearComLimiteClinica } from '../lib/clinica/consultasClinica.js'
import { limitesFechamento, montarFechamento } from '../lib/clinica/fechamentoCompetencia.js'
import { conferirConsumoFechamento, selecionarItensFechamento } from '../lib/clinica/fechamentoConsumo.js'
import { conferirPrecoItemAuditoriaClinica } from './clinicaAuditoriaService'
import { conferirLotesFechamento } from '../lib/clinica/fechamentoLotes.js'

const unicos=values=>[...new Set(values.filter(Boolean))]
const unir=(...listas)=>[...new Map(listas.flat().map(r=>[r.id,r])).values()]
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
const scopeCols='id,tenant_id,unidade_id,paciente_id,convenio_id'
const nomes='clinica_pacientes(nome),convenios(nome),unidades(nome)'
const atCols=scopeCols+',agenda_id,codigo_atendimento,status,data_entrada,'+nomes
const guiaCols=scopeCols+',atendimento_id,numero_guia_prestador,status,autorizacao_id,consolidada_na_guia_id:campos_tiss->>consolidadaNaGuiaId'
const itemCols='id,tenant_id,guia_id,codigo_tabela,codigo_procedimento,quantidade,valor_total,tipo_lancamento,data_execucao,reducao_acrescimo,autorizacao_item_id:metadata->>autorizacao_item_id,autorizacao_status:metadata->>autorizacao_status,origem_atendimento_id:metadata->>origem_atendimento_id,origem_guia_id:metadata->>origem_guia_id,origem_item_id:metadata->>origem_item_guia_id,autorizacao_id:metadata->>autorizacao_id'

export async function consultarFechamentoClinica({tenantId,unidadeId=null,pacienteId=null,competencia,ativo=()=>true}){
  if(!tenantId)throw new Error('Selecione a organização.')
  const {de,ate}=limitesFechamento(competencia)
  const base=(t,cols)=>supabase.from(t).select(cols).eq('tenant_id',tenantId)
  const escopo=q=>{if(unidadeId)q=q.eq('unidade_id',unidadeId);if(pacienteId)q=q.eq('paciente_id',pacienteId);return q}
  const porIds=async(t,cols,campo,ids)=>{
    const rows=[],selecionados=unicos(ids)
    for(let i=0;i<selecionados.length&&ativo();i+=100)
      rows.push(...await listarPorIdClinica(()=>base(t,cols).in(campo,selecionados.slice(i,i+100))))
    return rows
  }
  const [agendas,manuais]=await Promise.all([
    listarPorIdClinica(()=>escopo(base('clinica_agenda',scopeCols+',inicio,status,procedimento_executado_id,'+nomes)).eq('status','atendido').gte('inicio',de).lt('inicio',ate)),
    listarPorIdClinica(()=>escopo(base('clinica_atendimentos',atCols)).is('agenda_id',null).in('status',['pronto_faturar','encerrado']).gte('data_entrada',de).lt('data_entrada',ate)),
  ])
  if(!ativo())return null
  const atendimentos=unir(manuais,await porIds('clinica_atendimentos',atCols,'agenda_id',agendas.map(a=>a.id)))
  const atIds=atendimentos.map(a=>a.id)
  const execucoes=await porIds('clinica_procedimentos_executados','id,tenant_id,atendimento_id,paciente_id,codigo_tabela,codigo_tuss,quantidade,status,guia_id,guia_item_id','atendimento_id',atIds)
  if(!ativo())return null
  const diretas=await porIds('clinica_guias_tiss',guiaCols,'atendimento_id',atIds)
  const iniciais=unir(diretas,await porIds('clinica_guias_tiss',guiaCols,'id',execucoes.map(e=>e.guia_id)))
  const guias=unir(iniciais,await porIds('clinica_guias_tiss',guiaCols,'id',iniciais.map(g=>g.consolidada_na_guia_id).filter(uuid)))
  const itens=await porIds('clinica_guia_itens',itemCols,'guia_id',guias.map(g=>g.id))
  if(!ativo())return null
  const authCols='id,tenant_id,atendimento_id,convenio_id,status,cobertura_inicio,cobertura_fim,validade_senha,atendimento:clinica_atendimentos!clinica_autorizacoes_tiss_atendimento_id_fkey!inner(tenant_id,unidade_id,paciente_id,convenio_id)'
  const autorizacoes=unir(await porIds('clinica_autorizacoes_tiss',authCols,'atendimento_id',atIds),
    await porIds('clinica_autorizacoes_tiss',authCols,'id',[...guias.map(g=>g.autorizacao_id),...itens.map(i=>i.autorizacao_id).filter(uuid)]))
  const vinculos=await porIds('clinica_lote_guias','id,tenant_id,guia_id,lote_id','guia_id',guias.map(g=>g.id))
  const lotes=await porIds('clinica_lotes_tiss','id,tenant_id,unidade_id,convenio_id,numero_lote,competencia,status','id',vinculos.map(v=>v.lote_id))
  if(!ativo())return null
  return montarFechamento({agendas,atendimentos,execucoes,guias,itens,autorizacoes,vinculos,lotes})
}

// Consulta explicitamente a competência do lote, não o mês dos atendimentos.
export async function consultarLotesFechamentoClinica({tenantId,unidadeId=null,competencia,ativo=()=>true}){
  if(!tenantId)throw new Error('Selecione a organização.')
  limitesFechamento(competencia)
  const base=(t,cols)=>supabase.from(t).select(cols).eq('tenant_id',tenantId)
  const lotes=await listarPorIdClinica(()=>{
    let q=base('clinica_lotes_tiss','id,tenant_id,unidade_id,convenio_id,numero_lote,status,quantidade_guias,valor_total,unidades(nome),convenios(nome)').eq('competencia',competencia)
    if(unidadeId)q=q.eq('unidade_id',unidadeId)
    return q
  })
  const porIds=async(t,cols,campo,ids)=>{
    const rows=[],selecionados=unicos(ids)
    for(let i=0;i<selecionados.length&&ativo();i+=100)
      rows.push(...await listarPorIdClinica(()=>base(t,cols).in(campo,selecionados.slice(i,i+100))))
    return rows
  }
  if(!ativo())return null
  const vinculos=await porIds('clinica_lote_guias','id,tenant_id,lote_id,guia_id,valor_guia','lote_id',lotes.map(l=>l.id))
  const ativos=new Set(lotes.filter(l=>['rascunho','pronto_envio','enviado','protocolado','processado'].includes(l.status)).map(l=>l.id))
  const guias=await porIds('clinica_guias_tiss','id,tenant_id,unidade_id,convenio_id,status,valor_total','id',vinculos.filter(v=>ativos.has(v.lote_id)).map(v=>v.guia_id))
  const itens=await porIds('clinica_guia_itens','id,tenant_id,guia_id,valor_total','guia_id',guias.map(g=>g.id))
  if(!ativo())return null
  return conferirLotesFechamento({lotes,vinculos,guias,itens})
}

// Apenas IDs de autorizações cujo escopo foi confirmado no fechamento.
export async function consultarConsumoFechamentoClinica({tenantId,rows,ativo=()=>true}){
  if(!tenantId)throw new Error('Selecione a organização.')
  const selecionados=selecionarItensFechamento(rows,tenantId)
  const ids=unicos(selecionados.map(r=>r.autorizacao?.id)).filter(uuid)
  const itens=[]
  for(let i=0;i<ids.length&&ativo();i+=100){
    itens.push(...await listarPorIdClinica(()=>supabase.from('clinica_autorizacao_itens')
      .select('id,tenant_id,autorizacao_id,guia_item_id,codigo_tabela,codigo_procedimento,quantidade_autorizada,quantidade_utilizada,validade_ate,status')
      .eq('tenant_id',tenantId).in('autorizacao_id',ids.slice(i,i+100))))
  }
  return ativo()?conferirConsumoFechamento(selecionados,itens,tenantId):null
}

export async function consultarPrecosFechamentoClinica({tenantId,selecionados,ativo=()=>true}){
  if(!tenantId||selecionados.length>100||selecionados.some(r=>r.guia.tenant_id!==tenantId))throw new Error('Selecione até 100 itens da organização.')
  return mapearComLimiteClinica(selecionados,3,async r=>({...r,...await conferirPrecoItemAuditoriaClinica({tenantId,guia:r.guia,item:r.item})}),ativo)
}

// Rascunho pessoal, sujeito às políticas de autor, tenant e unidade.
// Não há alteração de guia, item, contrato ou valor faturado.
export async function salvarPrecosPessoaisClinica({tenantId,competencia,registros}){
  limitesFechamento(competencia)
  if(!tenantId||!registros.length||registros.length>100)throw new Error('Bloco inválido para salvar.')
  const {data:{user},error:authError}=await supabase.auth.getUser()
  if(authError||!user)throw new Error('Sessão não confirmada. Entre novamente.')
  const {error}=await supabase.from('clinica_preco_conferencia_pessoal').upsert(
    registros.map(r=>({...r,tenant_id:tenantId,autor_id:user.id,competencia})),
    {onConflict:'tenant_id,autor_id,competencia,item_id'})
  if(error)throw error
}

export async function recuperarPrecosPessoaisClinica({tenantId,competencia,ids}){
  limitesFechamento(competencia)
  if(!tenantId||!ids.length||ids.length>100)throw new Error('Bloco inválido para recuperar.')
  const {data,error}=await supabase.from('clinica_preco_conferencia_pessoal')
    .select('item_id,assinatura,consultado_em,referencia').eq('tenant_id',tenantId).eq('competencia',competencia).in('item_id',ids)
  if(error)throw error
  return data||[]
}
