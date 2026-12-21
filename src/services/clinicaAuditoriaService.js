import { supabase } from '../lib/supabase/client'
import { listarPorIdClinica, mapearComLimiteClinica } from '../lib/clinica/consultasClinica.js'
import { montarAuditoriaGuia, compararPrecoAuditoria, dataHoraPrecoAuditoria, marcarDuplicidadesEntreGuias, conferirCboAuditoria, conferirRegrasDocumentaisAuditoria, STATUS_AUDITAVEIS, STATUS_HISTORICO_AUDITORIA, chaveDuplicidadeAuditoria, indexarDuplicidadesAuditoria, acumularDuplicidadesHistoricas, aplicarDuplicidadesHistoricas } from '../lib/clinica/auditoriaPreFaturamento.js'
import { avaliarPendenciasGuia, precificarLancamentoClinica, listarAnexosGuiaClinica } from './clinicaTissRuntimeService'

export async function consultarAuditoriaClinica({ tenantId, unidadeId = null, pacienteId = null, incluirHistorico = false, ativo = () => true, guiaIds = null, incluirEmLote = false }) {
  if (!tenantId) throw new Error('Selecione a organização.')
  if (incluirEmLote && !guiaIds?.length) throw new Error('Selecione as guias para conferir um lote.')
  const buscarGuias = lote => listarPorIdClinica(() => {
    let query = supabase.from('clinica_tiss_fila_faturamento').select('*').eq('tenant_id', tenantId).in('status', incluirEmLote ? [...STATUS_AUDITAVEIS, 'em_lote'] : STATUS_AUDITAVEIS)
    if (unidadeId) query = query.eq('unidade_id', unidadeId)
    if (pacienteId) query = query.eq('paciente_id', pacienteId)
    if (lote) query = query.in('id', lote)
    return query
  })
  const guias = []
  if (guiaIds === null) guias.push(...await buscarGuias(null))
  else {
    const selecionadas = [...new Set(guiaIds)]
    for (let i = 0; i < selecionadas.length && ativo(); i += 100) {
      guias.push(...await buscarGuias(selecionadas.slice(i, i + 100)))
    }
  }
  if (!ativo()) return []
  const itensPorGuia = new Map(guias.map(g => [g.id, []]))
  const ids = [...itensPorGuia.keys()]
  const identidades = new Map()
  // Lotes limitados por ID, paginados inclusive quando uma guia tem muitos itens.
  for (let i = 0; i < ids.length && ativo(); i += 100) {
    const lote = ids.slice(i, i + 100)
    const itens = await listarPorIdClinica(() => supabase.from('clinica_guia_itens').select('id,guia_id,sequencia,tipo_lancamento,codigo_tabela,codigo_procedimento,codigo_despesa,quantidade,unidade_medida,data_execucao,profissional_id,cbo,valor_total,reducao_acrescimo,metadata').eq('tenant_id', tenantId).in('guia_id', lote))
    for (const item of itens) itensPorGuia.get(item.guia_id)?.push(item)
    if (!ativo()) return []
    const dados = await listarPorIdClinica(() => supabase.from('clinica_guias_tiss').select('id,tenant_id,unidade_id,convenio_id,beneficiario_id').eq('tenant_id', tenantId).in('id', lote))
    for (const g of dados) identidades.set(g.id,g)
    if (lote.some(id=>!identidades.has(id))) throw new Error('Não foi possível confirmar a identidade de todas as guias. Atualize a auditoria.')
  }
  if (!ativo()) return []
  const registros = marcarDuplicidadesEntreGuias(guias.map(guia => montarAuditoriaGuia(guia, itensPorGuia.get(guia.id), avaliarPendenciasGuia)), identidades, incluirEmLote ? [...STATUS_AUDITAVEIS, 'em_lote'] : STATUS_AUDITAVEIS)
  if (!incluirHistorico) return registros
  return consultarHistoricoAuditoria({tenantId,unidadeId,registros,identidades,ativo})
}

// Consulta histórica explícita, restrita a beneficiários e execuções das guias em análise.
async function consultarHistoricoAuditoria({ tenantId, unidadeId, registros, identidades, ativo }) {
  const indice=indexarDuplicidadesAuditoria(registros,identidades)
  if (!indice.size) return registros
  const porBeneficiario=new Map()
  const escopos=new Set()
  const chaveEscopo=g=>JSON.stringify([g.tenant_id,g.unidade_id,g.convenio_id,g.beneficiario_id])
  for (const {guia,itens} of registros) {
    const identidade=identidades.get(guia.id)
    for(const item of itens){
      const chave=chaveDuplicidadeAuditoria(identidade,item)
      if (!chave || !indice.has(chave)) continue
      const beneficiario=identidade.beneficiario_id
      if (!porBeneficiario.has(beneficiario)) porBeneficiario.set(beneficiario,new Set())
      // Preserve a precisão original do timestamp armazenado.
      porBeneficiario.get(beneficiario).add(item.data_execucao)
      escopos.add(chaveEscopo(identidade))
    }
  }
  const beneficiarios=[...porBeneficiario.keys()]
  const coincidencias=new Map()
  for(let b=0;b<beneficiarios.length&&ativo();b+=50){
    const lote=beneficiarios.slice(b,b+50)
    const candidatos=await listarPorIdClinica(()=>{
      let q=supabase.from('clinica_guias_tiss').select('id,tenant_id,unidade_id,convenio_id,beneficiario_id,status,numero_guia_prestador,numero_lote,protocolo')
        .eq('tenant_id',tenantId).in('status',STATUS_HISTORICO_AUDITORIA).in('beneficiario_id',lote)
      if(unidadeId)q=q.eq('unidade_id',unidadeId)
      return q
    })
    const historico=candidatos.filter(g=>escopos.has(chaveEscopo(g)))
    for(let h=0;h<historico.length&&ativo();h+=100){
      const guias=historico.slice(h,h+100)
      const cabecalhos=new Map(guias.map(g=>[g.id,g]))
      // Só consulta instantes efetivamente presentes nas guias abertas,
      // sem carregar o histórico completo de itens de cada beneficiário.
      const instantes=[...new Set(guias.flatMap(g=>[...(porBeneficiario.get(g.beneficiario_id)||[])]))]
      for(let t=0;t<instantes.length&&ativo();t+=50){
        const datas=instantes.slice(t,t+50)
        const itens=await listarPorIdClinica(()=>supabase.from('clinica_guia_itens')
          .select('id,guia_id,tipo_lancamento,codigo_tabela,codigo_procedimento,codigo_despesa,quantidade,data_execucao,profissional_id')
          .eq('tenant_id',tenantId).in('guia_id',guias.map(g=>g.id)).in('data_execucao',datas))
        acumularDuplicidadesHistoricas(indice,cabecalhos,itens,coincidencias)
      }
    }
  }
  return ativo()?aplicarDuplicidadesHistoricas(registros,coincidencias):[]
}

export async function conferirPrecoItemAuditoriaClinica({tenantId,guia,item}) {
  if (!tenantId || guia.tenant_id !== tenantId) throw new Error('Guia fora da organização selecionada.')
  try {
    const dataHora=dataHoraPrecoAuditoria(item.data_execucao)
    if (!dataHora || !item.codigo_procedimento || !item.codigo_tabela || !(Number(item.quantidade) > 0)) return { item, situacao: 'inconclusivo' }
    const calculo = await precificarLancamentoClinica({
      tenantId, convenioId: guia.convenio_id, unidadeId: guia.unidade_id,
      tabelaTuss: item.codigo_tabela, codigoTuss: item.codigo_procedimento,
      quantidade: item.quantidade, dataHora,
    })
    return { item, ...compararPrecoAuditoria(item, calculo) }
  } catch (error) {
    return { item, situacao: 'inconclusivo', motivo: error.message || 'Não foi possível consultar o contrato.' }
  }
}

export async function conferirPrecosAuditoriaClinica({ tenantId, registro, ativo = () => true }) {
  const guia = registro.guia
  if (!tenantId || guia.tenant_id !== tenantId) throw new Error('Guia fora da organização selecionada.')
  return mapearComLimiteClinica(registro.itens, 3, item=>conferirPrecoItemAuditoriaClinica({tenantId,guia,item}),ativo)
}

export async function conferirAnexosAuditoriaClinica({ tenantId, registro }) {
  if (!tenantId || registro.guia.tenant_id !== tenantId) throw new Error('Guia fora da organização selecionada.')
  const atendimentosOrigem = [...new Set(registro.itens.map(i=>i.metadata?.origem_atendimento_id).filter(Boolean))]
  const anexos = await listarAnexosGuiaClinica({ tenantId, guia: registro.guia, auditoriaCompleta:true, atendimentosOrigem })
  return anexos.map(({ id, categoria, nome_arquivo, atendimento_id }) => ({ id, categoria, nome_arquivo, atendimento_id }))
}

export async function conferirAutorizacaoAuditoriaClinica({ tenantId, registro }) {
  if (!tenantId || registro.guia.tenant_id !== tenantId) throw new Error('Guia fora da organização selecionada.')
  const { data: guia, error } = await supabase.from('clinica_guias_tiss').select('id,autorizacao_id,atendimento_id').eq('tenant_id', tenantId).eq('id', registro.guia.id).maybeSingle()
  if (error) throw error
  if (!guia) throw new Error('Guia não localizada. Atualize a auditoria.')
  if (!guia.autorizacao_id) return null
  const { data: auth, error: authError } = await supabase.from('clinica_autorizacoes_tiss').select('id,atendimento_id,status,senha_autorizacao,validade_senha,cobertura_inicio,cobertura_fim').eq('tenant_id', tenantId).eq('id', guia.autorizacao_id).maybeSingle()
  if (authError) throw authError
  if (!auth) throw new Error('Autorização vinculada não disponível.')
  const itens = await listarPorIdClinica(() => supabase.from('clinica_autorizacao_itens').select('id,autorizacao_id,guia_item_id,codigo_tabela,codigo_procedimento,quantidade_autorizada,quantidade_utilizada,validade_ate,status').eq('tenant_id', tenantId).eq('autorizacao_id', auth.id))
  const { senha_autorizacao, atendimento_id, ...dados } = auth
  return { ...dados, atendimentoDivergente: Boolean(guia.atendimento_id && atendimento_id && atendimento_id!==guia.atendimento_id), temSenha: Boolean(senha_autorizacao), itens }
}

export async function conferirCboAuditoriaClinica({ tenantId, registro }) {
  const guia = registro.guia
  if (!tenantId || guia.tenant_id !== tenantId) throw new Error('Guia fora da organização selecionada.')
  if (!guia.convenio_id) return conferirCboAuditoria(guia,registro.itens,[])
  // Mesma fonte do cadastro CBO por convênio, com paginação completa.
  const regras = await listarPorIdClinica(() => supabase.from('clinica_convenio_cbo_codigos').select('id,tenant_id,convenio_id,unidade_id,cbo,codigo_tabela,codigo_tuss,ativo').eq('tenant_id',tenantId).eq('convenio_id',guia.convenio_id).eq('ativo',true))
  return conferirCboAuditoria(guia,registro.itens,regras)
}

export async function conferirDocumentaisAuditoriaClinica({ tenantId, registro }) {
  const guia = registro.guia
  if (!tenantId || guia.tenant_id !== tenantId) throw new Error('Guia fora da organização selecionada.')
  if (!guia.convenio_id) return []
  const contratos = await listarPorIdClinica(() => supabase.from('clinica_contratos_precificacao').select('id,tenant_id,convenio_id,unidade_id,nome,status,vigencia_inicio,vigencia_fim,metadata').eq('tenant_id',tenantId).eq('convenio_id',guia.convenio_id).eq('status','ativo'))
  return conferirRegrasDocumentaisAuditoria(guia,registro.itens,contratos)
}
