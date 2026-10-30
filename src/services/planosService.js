import { supabase } from '../lib/supabase/client'
import { isMissingMultiProductSchemaError, loadPlansCompat, loadProductsCompat } from './saasProductCompatibilityService'

const SUBSCRIPTION_ACTIVE_STATUSES = [
  'ativa', 'trial', 'vencendo', 'active', 'trialing', 'past_due'
]

const PRODUCT_ACTIVE_STATUSES = ['ativo', 'trial']
const normalizeSlug = (value) => String(value || 'trial').trim().toLowerCase()

const CLINICA_PREVIEW_FEATURES = [
  'clinica',
  'clinica_dashboard',
  'clinica_pacientes',
  'clinica_profissionais',
  'clinica_agenda',
  'clinica_atendimentos',
  'clinica_autorizacoes',
  'clinica_prontuario',
  'clinica_faturamento_tiss',
  'clinica_lotes_tiss',
  'clinica_unidades',
  'clinica_convenios',
  'clinica_tabelas',
  'clinica_configuracoes',
]

const isClinicPreviewEnvironment = () => {
  if (String(import.meta.env.VITE_CLINICA_PREVIEW || '').toLowerCase() === 'true') return true
  if (typeof window === 'undefined') return false
  const host = String(window.location?.hostname || '').toLowerCase()
  return host.endsWith('.vercel.app') || [
    'medsync-clinica-dev.onrender.com',
    'medsync-clinica-integracao-test.onrender.com',
    'medsync-clinica-dashboard-test.onrender.com',
    'medsync-clinica-preview.onrender.com',
  ].includes(host)
}

const CLINICA_PREVIEW_EMAILS = new Set([
  'michael.rodrigoraimundo@gmail.com',
])

const shouldSkipMultiProductSchema = () => isClinicPreviewEnvironment()

const withClinicPreviewAccess = (access, userEmail = null) => {
  if (!isClinicPreviewEnvironment()) return access
  const normalizedEmail = String(userEmail || '').trim().toLowerCase()
  if (!CLINICA_PREVIEW_EMAILS.has(normalizedEmail)) return access

  const clinicEntitlements = Object.fromEntries(CLINICA_PREVIEW_FEATURES.map((featureKey) => [
    featureKey,
    {
      enabled: true,
      limit: null,
      config: { previewOnly: true },
      source: 'preview-compat',
      products: ['clinica'],
    }
  ]))

  return {
    ...access,
    products: {
      ...(access.products || {}),
      clinica: access.products?.clinica || {
        productKey: 'clinica',
        status: 'trial',
        source: 'preview-compat',
        plan: null,
        planSlug: 'preview',
        subscription: null,
      },
    },
    activeProducts: [...new Set([...(access.activeProducts || []), 'clinica'])],
    entitlements: mergeEntitlements(access.entitlements || {}, clinicEntitlements),
    source: access.source === 'multi-product' ? access.source : 'preview-compat',
    clinicPreviewOnly: true,
  }
}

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
        source: 'legacy',
        products: ['conciliacao']
      }]
    }
    return [featureKey, {
      enabled: value === true,
      limit: null,
      config: {},
      source: 'legacy',
      products: ['conciliacao']
    }]
  }))
}

const mapEntitlements = (rows = [], productKey = null) => Object.fromEntries(rows.map((row) => [
  row.feature_key,
  {
    enabled: row.enabled === true,
    limit: row.limit_value === null || row.limit_value === undefined ? null : Number(row.limit_value),
    config: row.config || {},
    source: 'database',
    products: productKey ? [productKey] : []
  }
]))

const mergeEntitlements = (...groups) => {
  const merged = {}
  for (const group of groups.filter(Boolean)) {
    for (const [featureKey, current] of Object.entries(group)) {
      const previous = merged[featureKey]
      if (!previous) {
        merged[featureKey] = {
          ...current,
          products: [...new Set(current.products || [])]
        }
        continue
      }

      const limits = [previous.limit, current.limit]
        .filter((value) => value !== null && value !== undefined)
        .map(Number)

      merged[featureKey] = {
        enabled: previous.enabled === true || current.enabled === true,
        limit: limits.length ? Math.max(...limits) : null,
        config: { ...(previous.config || {}), ...(current.config || {}) },
        source: previous.source === current.source ? previous.source : 'multi-product',
        products: [...new Set([...(previous.products || []), ...(current.products || [])])]
      }
    }
  }
  return merged
}

const loadPlanBySlug = async (slug, productKey = null) => {
  let query = supabase
    .from('planos_config')
    .select('*')
    .eq('slug', normalizeSlug(slug))
    .eq('ativo', true)

  if (productKey) query = query.eq('produto_key', productKey)

  let result = await query.limit(1).maybeSingle()

  if (result.error && productKey && isMissingMultiProductSchemaError(result.error)) {
    result = await supabase
      .from('planos_config')
      .select('*')
      .eq('slug', normalizeSlug(slug))
      .eq('ativo', true)
      .limit(1)
      .maybeSingle()
  }

  if (result.error) throw result.error
  return result.data ? { ...result.data, produto_key: result.data.produto_key || 'conciliacao' } : null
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

const loadCurrentSubscriptions = async (tenantId) => {
  if (!tenantId) return []
  const { data, error } = await supabase
    .from('assinaturas')
    .select('*')
    .eq('tenant_id', tenantId)
    .in('status', SUBSCRIPTION_ACTIVE_STATUSES)
    .order('updated_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false, nullsFirst: false })

  if (error) throw error
  return data || []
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

const loadTenantProducts = async (tenantId) => {
  const { data, error } = await supabase
    .from('tenant_produtos')
    .select('tenant_id,product_key,status,source,plan_id,assinatura_id,starts_at,ends_at,config')
    .eq('tenant_id', tenantId)
    .in('status', PRODUCT_ACTIVE_STATUSES)
    .order('product_key')

  if (error) throw error
  return data || []
}

const loadProductDefaultFeatures = async (productKey) => {
  const { data, error } = await supabase
    .from('saas_produto_features')
    .select('feature_key,default_enabled')
    .eq('product_key', productKey)
    .eq('default_enabled', true)

  if (error) throw error
  return Object.fromEntries((data || []).map((row) => [
    row.feature_key,
    {
      enabled: true,
      limit: null,
      config: {},
      source: 'product-default',
      products: [productKey]
    }
  ]))
}

const newestSubscriptionForProduct = (subscriptions, productKey) => (
  subscriptions.find((subscription) => String(subscription.produto_key || 'conciliacao') === productKey) || null
)

const resolveProductAccess = async ({ tenant: _tenant, product, subscriptions, legacySlug }) => {
  const productKey = product.product_key
  const subscription = product.assinatura_id
    ? subscriptions.find((item) => item.id === product.assinatura_id) || null
    : newestSubscriptionForProduct(subscriptions, productKey)

  let plan = product.plan_id ? await loadPlanById(product.plan_id) : null
  if (!plan && subscription?.plan_id) plan = await loadPlanById(subscription.plan_id)
  if (!plan && subscription?.plano) plan = await loadPlanBySlug(subscription.plano, productKey)

  if (!plan && productKey === 'conciliacao') {
    plan = await loadPlanBySlug(legacySlug, 'conciliacao')
      || await loadPlanBySlug(legacySlug)
  }

  const rows = plan?.id ? await loadEntitlements(plan.id) : []
  const entitlements = rows.length
    ? mapEntitlements(rows, productKey)
    : await loadProductDefaultFeatures(productKey)

  return {
    productKey,
    status: product.status,
    source: product.source,
    productConfig: product.config || {},
    plan,
    planSlug: normalizeSlug(plan?.slug || (productKey === 'conciliacao' ? legacySlug : 'custom')),
    subscription,
    entitlements
  }
}

export const planosService = {
  async resolveTenantAccess(tenant, { userEmail = null } = {}) {
    if (!tenant?.id) {
      return {
        plan: null,
        plans: {},
        subscription: null,
        subscriptions: [],
        planSlug: 'trial',
        products: {
          conciliacao: {
            productKey: 'conciliacao',
            status: 'trial',
            source: 'legacy',
            plan: null,
            planSlug: 'trial',
            subscription: null
          }
        },
        activeProducts: ['conciliacao'],
        entitlements: mapLegacyEntitlements('trial'),
        enforcementEnabled: false,
        source: 'legacy'
      }
    }

    const legacySlug = normalizeSlug(tenant.plano)
    const enforcementEnabled = tenant.billing_enforcement_enabled === true

    try {
      let products = []
      if (!shouldSkipMultiProductSchema()) {
        try {
          products = await loadTenantProducts(tenant.id)
        } catch (productError) {
          console.warn('Catálogo multi-produto ainda não disponível; mantendo acesso legado.', productError)
        }
      }

      const subscriptions = enforcementEnabled
        ? await loadCurrentSubscriptions(tenant.id)
        : []

      if (!products.length) {
        let plan = null
        let subscription = null
        if (enforcementEnabled) {
          subscription = subscriptions[0] || null
          plan = subscription?.plan_id
            ? await loadPlanById(subscription.plan_id)
            : subscription?.plano
              ? await loadPlanBySlug(subscription.plano)
              : null
        }
        if (!plan) {
          plan = shouldSkipMultiProductSchema()
            ? await loadPlanBySlug(legacySlug)
            : (await loadPlanBySlug(legacySlug, 'conciliacao') || await loadPlanBySlug(legacySlug))
        }

        const rows = plan?.id ? await loadEntitlements(plan.id) : []
        const entitlements = rows.length > 0
          ? mapEntitlements(rows, 'conciliacao')
          : mapLegacyEntitlements(plan?.slug || legacySlug)

        return withClinicPreviewAccess({
          plan,
          plans: { conciliacao: plan },
          subscription,
          subscriptions,
          planSlug: normalizeSlug(plan?.slug || legacySlug),
          products: {
            conciliacao: {
              productKey: 'conciliacao',
              status: 'ativo',
              source: 'legacy',
              plan,
              planSlug: normalizeSlug(plan?.slug || legacySlug),
              subscription
            }
          },
          activeProducts: ['conciliacao'],
          entitlements,
          enforcementEnabled,
          source: rows.length > 0 ? 'database' : 'legacy'
        }, userEmail)
      }

      const resolvedProducts = await Promise.all(products.map((product) => resolveProductAccess({
        tenant,
        product,
        subscriptions,
        legacySlug
      })))

      const productMap = Object.fromEntries(resolvedProducts.map((product) => [
        product.productKey,
        {
          productKey: product.productKey,
          status: product.status,
          source: product.source,
          config: product.productConfig,
          plan: product.plan,
          planSlug: product.planSlug,
          subscription: product.subscription
        }
      ]))

      const entitlements = mergeEntitlements(...resolvedProducts.map((product) => product.entitlements))
      const conciliation = resolvedProducts.find((product) => product.productKey === 'conciliacao')
      const primary = conciliation || resolvedProducts[0] || null

      return {
        plan: primary?.plan || null,
        plans: Object.fromEntries(resolvedProducts.map((product) => [product.productKey, product.plan])),
        subscription: primary?.subscription || null,
        subscriptions,
        planSlug: primary?.planSlug || legacySlug,
        products: productMap,
        activeProducts: resolvedProducts.map((product) => product.productKey),
        entitlements,
        enforcementEnabled,
        source: 'multi-product'
      }
    } catch (error) {
      console.error('Erro ao resolver produtos/entitlements:', error)
      return withClinicPreviewAccess({
        plan: null,
        plans: {},
        subscription: null,
        subscriptions: [],
        planSlug: legacySlug,
        products: {
          conciliacao: {
            productKey: 'conciliacao',
            status: 'ativo',
            source: 'legacy-fallback',
            plan: null,
            planSlug: legacySlug,
            subscription: null
          }
        },
        activeProducts: ['conciliacao'],
        entitlements: mapLegacyEntitlements(legacySlug),
        enforcementEnabled,
        source: 'legacy-fallback',
        error
      }, userEmail)
    }
  },

  async listPlans({ publicOnly = false, productKey = null } = {}) {
    const result = await loadPlansCompat({ activeOnly: true, publicOnly })
    return (result.plans || []).filter((plan) => !productKey || (plan.produto_key || 'conciliacao') === productKey)
  },

  async listProducts({ publicOnly = false } = {}) {
    const result = await loadProductsCompat({ publicOnly })
    return result.products || []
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
