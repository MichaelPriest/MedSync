import { supabase } from '../lib/supabase/client'

const assert = (error) => {
  if (error) throw error
}

const byId = (rows = []) => new Map(rows.map((item) => [String(item.id), item]))

export async function carregarRelatoriosClinica({ tenantId, unidadeId = null, inicio = null, fim = null }) {
  if (!tenantId) return { contasLotes: [], agenda: [], atendimentos: [] }

  let lotesQuery = supabase
    .from('clinica_lotes_tiss')
    .select('id,tenant_id,unidade_id,convenio_id,numero_lote,competencia,versao_tiss,status,quantidade_guias,valor_total,protocolo,data_envio,created_at,descricao,metadata,convenios(nome),unidades(nome)')
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false })

  let agendaQuery = supabase
    .from('clinica_agenda')
    .select('id,unidade_id,paciente_id,profissional_id,convenio_id,inicio,fim,tipo,status,encaixe,motivo_encaixe,motivo_cancelamento,clinica_pacientes(nome,cpf),clinica_profissionais(nome),convenios(nome),unidades(nome)')
    .eq('tenant_id', tenantId)
    .order('inicio', { ascending: false })

  let atendimentosQuery = supabase
    .from('clinica_atendimentos')
    .select('id,unidade_id,convenio_id,profissional_id,codigo_atendimento,tipo_atendimento,tipo_guia_tiss,tipo_cobranca,data_entrada,data_saida,status,clinica_pacientes(nome),clinica_profissionais(nome),convenios(nome),unidades(nome)')
    .eq('tenant_id', tenantId)
    .order('data_entrada', { ascending: false })

  if (unidadeId) {
    lotesQuery = lotesQuery.eq('unidade_id', unidadeId)
    agendaQuery = agendaQuery.eq('unidade_id', unidadeId)
    atendimentosQuery = atendimentosQuery.eq('unidade_id', unidadeId)
  }
  if (inicio) {
    lotesQuery = lotesQuery.gte('created_at', inicio)
    agendaQuery = agendaQuery.gte('inicio', inicio)
    atendimentosQuery = atendimentosQuery.gte('data_entrada', inicio)
  }
  if (fim) {
    lotesQuery = lotesQuery.lt('created_at', fim)
    agendaQuery = agendaQuery.lt('inicio', fim)
    atendimentosQuery = atendimentosQuery.lt('data_entrada', fim)
  }

  const [lotesResult, agendaResult, atendimentosResult] = await Promise.all([
    lotesQuery,
    agendaQuery,
    atendimentosQuery,
  ])
  assert(lotesResult.error)
  assert(agendaResult.error)
  assert(atendimentosResult.error)

  const lotes = lotesResult.data || []
  const loteIds = lotes.map((item) => item.id)

  const [loteGuiasResult, conciliacoesResult] = await Promise.all([
    loteIds.length
      ? supabase
        .from('clinica_lote_guias')
        .select('lote_id,guia_id,valor_guia,tipo_guia,versao_tiss,clinica_guias_tiss(id,numero_guia_prestador,numero_guia_operadora,status,valor_total,protocolo,clinica_pacientes(nome))')
        .eq('tenant_id', tenantId)
        .in('lote_id', loteIds)
      : Promise.resolve({ data: [], error: null }),
    supabase
      .from('conciliacoes')
      .select('id,tenant_id,unidade_id,convenio_id,numero_lote,protocolo,status,valor_cobrado,valor_pago,valor_glosa,valor_recurso,valor_recurso_deferido,valor_recurso_em_aberto,valor_tributos,data_pagamento,data_pagamento_realizada,metadata')
      .eq('tenant_id', tenantId),
  ])
  assert(loteGuiasResult.error)
  assert(conciliacoesResult.error)

  const guiasPorLote = new Map()
  for (const item of loteGuiasResult.data || []) {
    const key = String(item.lote_id)
    if (!guiasPorLote.has(key)) guiasPorLote.set(key, [])
    guiasPorLote.get(key).push(item)
  }

  const conciliacaoPorLote = new Map()
  for (const item of conciliacoesResult.data || []) {
    const loteId = item.metadata?.clinica_lote_id
    if (loteId) conciliacaoPorLote.set(String(loteId), item)
  }

  const contasLotes = lotes.map((lote) => {
    const conciliacao = conciliacaoPorLote.get(String(lote.id)) || null
    const guias = guiasPorLote.get(String(lote.id)) || []
    const valorApresentado = Number(conciliacao?.valor_cobrado ?? lote.valor_total ?? 0)
    const valorPago = Number(conciliacao?.valor_pago || 0)
    const valorGlosa = Number(conciliacao?.valor_glosa || 0)
    const valorRecurso = Number(conciliacao?.valor_recurso_deferido ?? conciliacao?.valor_recurso ?? 0)
    const valorRecursoAberto = Number(conciliacao?.valor_recurso_em_aberto || 0)
    const valorTributos = Number(conciliacao?.valor_tributos || 0)
    const saldo = valorApresentado - valorPago

    return {
      ...lote,
      conciliacao,
      guias,
      valor_apresentado: valorApresentado,
      valor_pago: valorPago,
      valor_glosa: valorGlosa,
      valor_recurso: valorRecurso,
      valor_recurso_em_aberto: valorRecursoAberto,
      valor_tributos: valorTributos,
      valor_liquido_recebido: Math.max(0, valorPago - valorTributos),
      saldo,
      status_financeiro: conciliacao?.status || lote.status,
      data_pagamento: conciliacao?.data_pagamento_realizada || conciliacao?.data_pagamento || null,
    }
  })

  return {
    contasLotes,
    agenda: agendaResult.data || [],
    atendimentos: atendimentosResult.data || [],
  }
}

export function opcoesConveniosRelatorios(dados = {}) {
  const rows = [
    ...(dados.contasLotes || []).map((item) => ({ id: item.convenio_id, nome: item.convenios?.nome })),
    ...(dados.agenda || []).map((item) => ({ id: item.convenio_id, nome: item.convenios?.nome })),
    ...(dados.atendimentos || []).map((item) => ({ id: item.convenio_id, nome: item.convenios?.nome })),
  ].filter((item) => item.id && item.nome)
  return [...byId(rows).values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}
