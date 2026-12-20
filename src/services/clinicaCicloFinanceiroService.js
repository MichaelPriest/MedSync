import { supabase } from '../lib/supabase/client'
import { listarPorIdClinica } from '../lib/clinica/consultasClinica.js'

const chunks = (values = [], size = 150) => {
  const unique = [...new Set(values.filter(Boolean))]
  const result = []
  for (let index = 0; index < unique.length; index += size) result.push(unique.slice(index, index + size))
  return result
}

async function queryByIds({ table, select, tenantId, column, ids, unidadeId = null }) {
  const groups = chunks(ids)
  const rows = []
  for (const group of groups) {
    const page = await listarPorIdClinica(() => {
      let query = supabase.from(table).select(select).eq('tenant_id', tenantId).in(column, group)
      if (unidadeId) query = query.eq('unidade_id', unidadeId)
      return query
    })
    rows.push(...page)
  }
  return rows
}

export async function carregarCicloFinanceiroClinica({ tenantId, unidadeId = null }) {
  if (!tenantId) {
    return {
      guiasClinica: [],
      guiasConciliacao: [],
      conciliacoes: [],
      glosas: [],
      recursos: [],
    }
  }

  const guiasClinica = await listarPorIdClinica(() => supabase
    .from('clinica_guias_tiss')
    .select('id,guia_conciliacao_id,atendimento_id,convenio_id,unidade_id,numero_guia_prestador,numero_guia_operadora,numero_lote,protocolo,status,valor_total,created_at,convenios(nome)')
    .eq('tenant_id', tenantId)
    .not('guia_conciliacao_id', 'is', null))
  guiasClinica.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')) || String(a.id).localeCompare(String(b.id)))

  const conciliacaoGuideIds = (guiasClinica || [])
    .map((item) => item.guia_conciliacao_id)
    .filter(Boolean)

  const guiasConciliacao = await queryByIds({
    table: 'guias_tiss',
    select: 'id,conciliacao_id,numero_guia_prestador,numero_guia_operadora,status_conciliacao,valor_informado_guia,valor_pago_guia,valor_glosa_guia',
    tenantId,
    column: 'id',
    ids: conciliacaoGuideIds,
  })

  const conciliacaoIds = guiasConciliacao
    .map((item) => item.conciliacao_id)
    .filter(Boolean)

  const conciliacoes = await queryByIds({
    table: 'conciliacoes',
    select: 'id,convenio_id,unidade_id,numero_lote,protocolo,data_competencia,status,valor_cobrado,valor_glosa,valor_pago,valor_tributos,valor_recurso,valor_recurso_deferido,valor_recurso_indeferido,valor_recurso_em_aberto,data_pagamento,data_pagamento_realizada,metadata,convenios(nome),unidades(nome)',
    tenantId,
    column: 'id',
    ids: conciliacaoIds,
    unidadeId,
  })

  // A unidade oficial da conciliação define o escopo financeiro; não presumir
  // que a unidade histórica da guia clínica seja igual à da conciliação.
  const idsEscopo = new Set(conciliacoes.map(item => item.id))
  const guiasConciliacaoEscopo = guiasConciliacao.filter(item => idsEscopo.has(item.conciliacao_id))
  const idsGuiasEscopo = new Set(guiasConciliacaoEscopo.map(item => item.id))

  const [glosas, recursos] = await Promise.all([
    queryByIds({
      table: 'glosas',
      select: '*',
      tenantId,
      column: 'conciliacao_id',
      ids: [...idsEscopo],
    }),
    queryByIds({
      table: 'recursos',
      select: '*',
      tenantId,
      column: 'conciliacao_id',
      ids: [...idsEscopo],
    }),
  ])

  const recursosPorConciliacao = new Map()
  for (const recurso of recursos) {
    if (!recursosPorConciliacao.has(recurso.conciliacao_id)) recursosPorConciliacao.set(recurso.conciliacao_id, [])
    recursosPorConciliacao.get(recurso.conciliacao_id).push(recurso)
  }

  return {
    guiasClinica: guiasClinica.filter(item => idsGuiasEscopo.has(item.guia_conciliacao_id)),
    guiasConciliacao: guiasConciliacaoEscopo,
    conciliacoes: conciliacoes.map(item => ({ ...item, recursos: recursosPorConciliacao.get(item.id) || [] })),
    glosas,
    recursos,
  }
}

export function mapearGuiasClinicaPorConciliacao({ guiasClinica = [], guiasConciliacao = [] } = {}) {
  const clinicaPorGuiaConciliacao = new Map(
    guiasClinica
      .filter((item) => item.guia_conciliacao_id)
      .map((item) => [item.guia_conciliacao_id, item]),
  )

  const result = new Map()
  for (const guia of guiasConciliacao) {
    if (!guia.conciliacao_id) continue
    const clinica = clinicaPorGuiaConciliacao.get(guia.id)
    if (!clinica) continue
    if (!result.has(guia.conciliacao_id)) result.set(guia.conciliacao_id, [])
    result.get(guia.conciliacao_id).push({
      clinica,
      conciliacao: guia,
    })
  }
  return result
}
