import { supabase } from '../lib/supabase/client'

const endExclusive = (dateKey) => {
  if (!dateKey) return null
  const date = new Date(dateKey + 'T00:00:00')
  date.setDate(date.getDate() + 1)
  return date.toISOString()
}

export async function carregarRelatoriosClinica({ tenantId, unidadeId = null, inicio, fim }) {
  if (!tenantId) return { agenda:[], guias:[], lotes:[], conciliacoes:[], glosas:[], recursos:[] }

  const inicioIso = inicio ? new Date(inicio + 'T00:00:00').toISOString() : null
  const fimIso = endExclusive(fim)

  let agendaQuery = supabase
    .from('clinica_agenda')
    .select('*,clinica_pacientes(nome,cpf),clinica_profissionais(nome),convenios(nome),unidades(nome)')
    .eq('tenant_id', tenantId)
    .order('inicio', { ascending:false })

  let guiasQuery = supabase
    .from('clinica_guias_tiss')
    .select('*,clinica_pacientes(nome),clinica_profissionais(nome),convenios(nome),unidades(nome)')
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending:false })

  let lotesQuery = supabase
    .from('clinica_lotes_tiss')
    .select('*,convenios(nome),unidades(nome)')
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending:false })

  if (unidadeId) {
    agendaQuery = agendaQuery.eq('unidade_id', unidadeId)
    guiasQuery = guiasQuery.eq('unidade_id', unidadeId)
    lotesQuery = lotesQuery.eq('unidade_id', unidadeId)
  }
  if (inicioIso) {
    agendaQuery = agendaQuery.gte('inicio', inicioIso)
    guiasQuery = guiasQuery.gte('created_at', inicioIso)
    lotesQuery = lotesQuery.gte('created_at', inicioIso)
  }
  if (fimIso) {
    agendaQuery = agendaQuery.lt('inicio', fimIso)
    guiasQuery = guiasQuery.lt('created_at', fimIso)
    lotesQuery = lotesQuery.lt('created_at', fimIso)
  }

  const [agendaResult, guiasResult, lotesResult] = await Promise.all([agendaQuery, guiasQuery, lotesQuery])
  const firstError = agendaResult.error || guiasResult.error || lotesResult.error
  if (firstError) throw firstError

  const lotes = lotesResult.data || []
  const conciliacaoIds = [...new Set(lotes.map((lote) => lote.metadata?.conciliacao_id).filter(Boolean))]
  let conciliacoes = []
  let glosas = []
  let recursos = []

  if (conciliacaoIds.length) {
    const [concResult, glosaResult, recursoResult] = await Promise.all([
      supabase.from('conciliacoes')
        .select('id,tenant_id,unidade_id,convenio_id,numero_lote,protocolo,data_competencia,data_processamento,data_pagamento,data_pagamento_realizada,valor_cobrado,valor_pago,valor_glosa,valor_glosa_aceito,valor_recurso,valor_recurso_deferido,valor_recurso_indeferido,valor_recurso_em_aberto,valor_tributos,status,metadata')
        .eq('tenant_id', tenantId).in('id', conciliacaoIds),
      supabase.from('glosas')
        .select('id,conciliacao_id,guia_tiss_id,codigo_glosa,descricao,motivo,valor,status,data_identificacao,possui_recurso')
        .eq('tenant_id', tenantId).in('conciliacao_id', conciliacaoIds),
      supabase.from('recursos')
        .select('id,conciliacao_id,glosa_id,numero_protocolo,data_abertura,data_resposta,valor_solicitado,valor_deferido,valor_indeferido,status')
        .eq('tenant_id', tenantId).in('conciliacao_id', conciliacaoIds),
    ])
    const childError = concResult.error || glosaResult.error || recursoResult.error
    if (childError) throw childError
    conciliacoes = concResult.data || []
    glosas = glosaResult.data || []
    recursos = recursoResult.data || []
  }

  return {
    agenda: agendaResult.data || [],
    guias: guiasResult.data || [],
    lotes,
    conciliacoes,
    glosas,
    recursos,
  }
}
