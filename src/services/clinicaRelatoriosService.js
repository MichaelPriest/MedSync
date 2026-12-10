import { supabase } from '../lib/supabase/client'

const withUnit = (query, unidadeId) => unidadeId ? query.eq('unidade_id', unidadeId) : query

const statusLoteNormalizado = (status) => String(status || '')
  .normalize('NFD')
  .replace(/[\\u0300-\\u036f]/g, '')
  .trim()
  .toLowerCase()
  .replace(/[\\s-]+/g, '_')

const loteEntraNoRelatorio = (lote) => {
  const status = statusLoteNormalizado(lote?.status)
  const statusExcluidos = new Set([
    'cancelado', 'cancelada', 'excluido', 'excluida',
    'excluido_logicamente', 'excluida_logicamente', 'removido', 'removida',
    'deleted', 'deleted_at',
  ])
  const metadata = lote?.metadata || {}
  const marcadoComoExcluido = metadata.excluido === true
    || metadata.deleted === true
    || metadata.removido === true
    || metadata.status_registro === 'excluido'
  return !statusExcluidos.has(status) && !marcadoComoExcluido
}

const dateRange = (query, column, inicio, fim) => {
  let next = query
  if (inicio) next = next.gte(column, inicio)
  if (fim) next = next.lt(column, fim)
  return next
}

export async function carregarRelatoriosClinica({
  tenantId,
  unidadeId = null,
  inicio = null,
  fim = null,
}) {
  if (!tenantId) return {
    agenda: [], guias: [], lotes: [], conciliacoes: [], glosas: [], recursos: [],
  }

  let agendaQuery = supabase
    .from('clinica_agenda')
    .select('id,unidade_id,paciente_id,profissional_id,convenio_id,inicio,fim,tipo,status,encaixe,motivo_encaixe,cancelado_em,motivo_cancelamento,clinica_pacientes(nome,cpf),clinica_profissionais(nome),convenios(nome),unidades(nome)')
    .eq('tenant_id', tenantId)
    .order('inicio', { ascending: false })
  agendaQuery = dateRange(withUnit(agendaQuery, unidadeId), 'inicio', inicio, fim)

  let guiasQuery = supabase
    .from('clinica_guias_tiss')
    .select('id,unidade_id,convenio_id,numero_guia_prestador,numero_lote,protocolo,tipo_guia,status,valor_total,created_at,convenios(nome),unidades(nome)')
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false })
  guiasQuery = dateRange(withUnit(guiasQuery, unidadeId), 'created_at', inicio, fim)

  let lotesQuery = supabase
    .from('clinica_lotes_tiss')
    .select('id,unidade_id,convenio_id,numero_lote,competencia,versao_tiss,status,quantidade_guias,valor_total,protocolo,data_envio,created_at,metadata,convenios(nome),unidades(nome)')
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false })
  lotesQuery = dateRange(withUnit(lotesQuery, unidadeId), 'created_at', inicio, fim)

  let conciliacoesQuery = supabase
    .from('conciliacoes')
    .select('id,unidade_id,convenio_id,numero_lote,protocolo,data_competencia,data_processamento,data_pagamento,data_pagamento_realizada,valor_cobrado,valor_pago,valor_glosa,valor_recurso,valor_recurso_deferido,valor_recurso_indeferido,valor_recurso_em_aberto,valor_tributos,status,metadata,convenios(nome),unidades(nome)')
    .eq('tenant_id', tenantId)
    .contains('metadata', { origem: 'medsync_clinica' })
    .order('created_at', { ascending: false })
  conciliacoesQuery = withUnit(conciliacoesQuery, unidadeId)

  const [agenda, guias, lotes, conciliacoes] = await Promise.all([
    agendaQuery, guiasQuery, lotesQuery, conciliacoesQuery,
  ])

  const erroPrincipal = [agenda, guias, lotes, conciliacoes].find((result) => result.error)?.error
  if (erroPrincipal) throw erroPrincipal

  const conciliacaoIds = (conciliacoes.data || []).map((item) => item.id).filter(Boolean)
  let glosas = { data: [], error: null }
  let recursos = { data: [], error: null }

  if (conciliacaoIds.length) {
    let glosasQuery = supabase
      .from('glosas')
      .select('id,conciliacao_id,unidade_id,convenio_id,codigo_glosa,descricao,motivo,valor,status,data_identificacao,possui_recurso')
      .eq('tenant_id', tenantId)
      .in('conciliacao_id', conciliacaoIds)
      .order('data_identificacao', { ascending: false })
    glosasQuery = withUnit(glosasQuery, unidadeId)

    let recursosQuery = supabase
      .from('recursos')
      .select('id,conciliacao_id,glosa_id,unidade_id,numero_protocolo,data_abertura,data_resposta,valor_solicitado,valor_deferido,valor_indeferido,status')
      .eq('tenant_id', tenantId)
      .in('conciliacao_id', conciliacaoIds)
      .order('created_at', { ascending: false })
    recursosQuery = withUnit(recursosQuery, unidadeId)

    ;[glosas, recursos] = await Promise.all([glosasQuery, recursosQuery])
    const erroFinanceiro = [glosas, recursos].find((result) => result.error)?.error
    if (erroFinanceiro) throw erroFinanceiro
  }

  return {
    agenda: agenda.data || [],
    guias: guias.data || [],
    lotes: (lotes.data || []).filter(loteEntraNoRelatorio),
    conciliacoes: conciliacoes.data || [],
    glosas: glosas.data || [],
    recursos: recursos.data || [],
  }
}

export function montarContasLotesClinica(dados = {}) {
  const conciliacoes = dados.conciliacoes || []
  const porLoteId = new Map()
  const porNumero = new Map()

  for (const conciliacao of conciliacoes) {
    const loteId = String(conciliacao?.metadata?.clinica_lote_id || '')
    if (loteId) porLoteId.set(loteId, conciliacao)
    if (conciliacao.numero_lote) porNumero.set(String(conciliacao.numero_lote), conciliacao)
  }

  return (dados.lotes || []).filter(loteEntraNoRelatorio).map((lote) => {
    const conciliacao = porLoteId.get(String(lote.id))
      || porNumero.get(String(lote.numero_lote || ''))
      || null
    const pagamentoEvidenciado = Boolean(conciliacao?.data_pagamento_realizada)
    return {
      id: lote.id,
      loteId: lote.id,
      conciliacaoId: conciliacao?.id || null,
      numeroLote: lote.numero_lote || '—',
      competencia: lote.competencia || conciliacao?.data_competencia || '—',
      convenio: lote.convenios?.nome || conciliacao?.convenios?.nome || 'Convênio',
      unidade: lote.unidades?.nome || conciliacao?.unidades?.nome || 'Unidade',
      quantidadeGuias: Number(lote.quantidade_guias || 0),
      valorLote: Number(lote.valor_total || 0),
      valorCobrado: Number(conciliacao?.valor_cobrado ?? lote.valor_total ?? 0),
      valorPago: pagamentoEvidenciado ? Number(conciliacao?.valor_pago || 0) : 0,
      valorGlosa: Number(conciliacao?.valor_glosa || 0),
      valorRecurso: Number(conciliacao?.valor_recurso || 0),
      valorRecursoDeferido: Number(conciliacao?.valor_recurso_deferido || 0),
      valorTributos: Number(conciliacao?.valor_tributos || 0),
      previsaoPagamento: conciliacao?.data_pagamento || null,
      pagamentoRealizado: conciliacao?.data_pagamento_realizada || null,
      protocolo: lote.protocolo || conciliacao?.protocolo || '—',
      statusLote: lote.status || '—',
      statusConciliacao: conciliacao?.status || 'aguardando_apresentacao',
    }
  })
}
