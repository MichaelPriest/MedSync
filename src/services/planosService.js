import { supabase } from '../lib/supabase/client'

const SUBSCRIPTION_ACTIVE_STATUSES = [
  'ativa', 'trial', 'vencendo', 'active', 'trialing', 'past_due'
]

const normalizeSlug = (value) => String(value || 'trial').trim().toLowerCase()

export const LEGACY_ENTITLEMENTS = {
  trial: {
    dashboard: true,
    conciliacoes: true,
    importar_demonstrativo: true,
    glosas: true,
    notificacoes: true,
    convenios: true,
    anexos: true,
    unidades: { enabled: true, limit: 1 },
    usuarios: { enabled: true, limit: 1 },
    guias_mes: { enabled: true, limit: 100 }
  },
  basic: {
    dashboard: true,
    conciliacoes: true,
    importar_demonstrativo: true,
    glosas: true,
    recursos: true,
    recebimento_recurso: true,
    relatorios: true,
    notificacoes: true,
    convenios: true,
    anexos: true,
    tiss_retornos: true,
    tiss_webservice: true,
    configuracoes_integracao: true,
    configuracoes_sistema: true,
    exportacoes: true,
    api_integracao: true,
    unidades: { enabled: true, limit: 3 },
    usuarios: { enabled: true, limit: 5 },
    guias_mes: { enabled: true, limit: 500 }
  },
  pro: {
    dashboard: true,
    conciliacoes: true,
    importar_demonstrativo: true,
    glosas: true,
    recursos: true,
    recebimento_recurso: true,
    relatorios: true,
    relatorios_avancados: true,
    notificacoes: true,
    convenios: true,
    anexos: true,
    tiss_retornos: true,
    tiss_webservice: true,
    configuracoes_integracao: true,
    configuracoes_sistema: true,
    exportacoes: true,
    api_integracao: true,
    multi_unidade: true,
    unidades: { enabled: true, limit: 10 },
    usuarios: { enabled: true, limit: 20 },
    guias_mes: { enabled: true, limit: 2000 }
  },
  enterprise: {
    dashboard: true,
    conciliacoes: true,
    importar_demonstrativo: true,
    glosas: true,
    recursos: true,
    recebimento_recurso: true,
    relatorios: true,
    relatorios_avancados: true,
    notificacoes: true,
    convenios: true,
    anexos: true,
    tiss_retornos: true,
    tiss_webservice: true,
    configuracoes_integracao: true,
    configuracoes_sistema: true,
    exportacoes: true,
    api_integracao: true,
    multi_unidade: true,
    suporte_premium: true,
    unidades: { enabled: true, limit: 999 },
    usuarios: { enabled: true, limit: 999 },
    guias_mes: { enabled: true, limit: 99999 }
  }
}

const mapLegacyEntitlements = (slug) => {
  const source = LEGACY_ENTITLEMENTS[normalizeSlug(slug)] || LEGACY_ENTITLEMENTS.trial
  return Object.fromEntries(Object.entries(source).map(([featureKey, value]) => {
    if (typeof value === 'object') {
      return [featureKey, {
        enabled: value.enabled !== false,
        limit: value.limit ?? null,
        config: {},
        source: 'legacy'
      }]
    }
    return [featureKey, {
      enabled: value === true,
      limit: null,
      config: {},
      source: 'legacy'
    }]
  }))
}

const mapEntitlements = (rows = []) => Object.fromEntries(rows.map((row) => [
  row.feature_key,
  {
    enabled: row.enabled === true,
    limit: row.limit_value === null || row.limit_value === undefined ? null : Number(row.limit_value),
    config: row.config || {},
    source: 'database'
  }
]))

const loadPlanBySlug = async (slug) => {
  const { data, error } = await supabase
    .from('planos_config')
    .select('*')
    .eq('slug', normalizeSlug(slug))
    .eq('ativo', true)
    .maybeSingle()

  if (error) throw error
  return data
}

const loadPlanById = async (planId) => {
  if (!planId) return null
  const { data, error } = await supabase
    .from('planos_config')
    .select('*')
    .eq('id', planId)
    .maybeSingle()

  if (error) throw error
  return data
}

const loadCurrentSubscription = async (tenantId) => {
  if (!tenantId) return null

  const { data, error } = await supabase
    .from('assinaturas')
    .select('*')
    .eq('tenant_id', tenantId)
    .in('status', SUBSCRIPTION_ACTIVE_STATUSES)
    .order('updated_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle()

  if (error) throw error
  return data
}

const loadEntitlements = async (planId) => {
  if (!planId) return []

  const { data, error } = await supabase
    .from('plano_entitlements')
    .select('feature_key, enabled, limit_value, config')
    .eq('plan_id', planId)

  if (error) throw error
  return data || []
}

export const planosService = {
  async resolveTenantAccess(tenant) {
    if (!tenant?.id) {
      return {
        plan: null,
        subscription: null,
        planSlug: 'trial',
        entitlements: mapLegacyEntitlements('trial'),
        enforcementEnabled: false,
        source: 'legacy'
      }
    }

    const legacySlug = normalizeSlug(tenant.plano)
    const enforcementEnabled = tenant.billing_enforcement_enabled === true

    try {
      let subscription = null
      let plan = null

      if (enforcementEnabled) {
        subscription = await loadCurrentSubscription(tenant.id)
        plan = subscription?.plan_id
          ? await loadPlanById(subscription.plan_id)
          : subscription?.plano
            ? await loadPlanBySlug(subscription.plano)
            : null
      }

      if (!plan) {
        plan = await loadPlanBySlug(legacySlug)
      }

      const planSlug = normalizeSlug(plan?.slug || legacySlug)
      const rows = plan?.id ? await loadEntitlements(plan.id) : []
      const entitlements = rows.length > 0
        ? mapEntitlements(rows)
        : mapLegacyEntitlements(planSlug)

      return {
        plan,
        subscription,
        planSlug,
        entitlements,
        enforcementEnabled,
        source: rows.length > 0 ? 'database' : 'legacy'
      }
    } catch (error) {
      console.error('Erro ao resolver plano/entitlements:', error)
      return {
        plan: null,
        subscription: null,
        planSlug: legacySlug,
        entitlements: mapLegacyEntitlements(legacySlug),
        enforcementEnabled,
        source: 'legacy-fallback',
        error
      }
    }
  },

  async listPlans({ publicOnly = false } = {}) {
    let query = supabase
      .from('planos_config')
      .select('*')
      .eq('ativo', true)
      .order('ordem', { ascending: true })

    if (publicOnly) {
      query = query.eq('public_visible', true).eq('pricing_status', 'published')
    }

    const { data, error } = await query
    if (error) throw error
    return data || []
  },

  async getPlanEntitlements(planId) {
    return mapEntitlements(await loadEntitlements(planId))
  }
}

export const hasEntitlement = (entitlements, featureKey) => {
  if (!featureKey) return true
  return entitlements?.[featureKey]?.enabled === true
}

export const entitlementLimit = (entitlements, featureKey) => {
  const value = entitlements?.[featureKey]?.limit
  return value === undefined ? null : value
}
