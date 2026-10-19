import { supabase } from '../lib/supabase/client'
import billingService from './billingService'
import { isMissingMultiProductSchemaError, loadPlansCompat, loadProductsCompat } from './saasProductCompatibilityService'

const assertOk = (error) => {
  if (error) throw error
}

const attachTenantNames = (rows = [], tenantMap = new Map()) => rows.map((row) => ({
  ...row,
  tenant_nome: tenantMap.get(row.tenant_id) || null,
}))

export const saasAdminService = {
  async loadFeatureMatrix() {
    const [featuresResult, plansResult, entitlementsResult, productsResult] = await Promise.all([
      supabase.from('saas_features').select('*').order('categoria').order('ordem'),
      loadPlansCompat(),
      supabase.from('plano_entitlements').select('*'),
      loadProductsCompat(),
    ])
    assertOk(featuresResult.error)
    assertOk(entitlementsResult.error)

    const features = featuresResult.data || []
    let productFeatures = []
    let multiProductReady = plansResult.multiProductReady && productsResult.multiProductReady

    if (multiProductReady) {
      const result = await supabase.from('saas_produto_features').select('*').order('ordem')
      if (result.error) {
        if (!isMissingMultiProductSchemaError(result.error)) throw result.error
        multiProductReady = false
      } else {
        productFeatures = result.data || []
      }
    }

    if (!multiProductReady) {
      productFeatures = features.map((feature) => ({
        product_key: 'conciliacao',
        feature_key: feature.feature_key,
        shared: false,
        default_enabled: true,
        ordem: feature.ordem || 0,
      }))
    }

    return {
      features,
      plans: plansResult.plans || [],
      entitlements: entitlementsResult.data || [],
      products: productsResult.products || [],
      productFeatures,
      multiProductReady,
    }
  },

  async saveEntitlement({ planId, featureKey, enabled, limitValue = null, config = {} }) {
    const { error } = await supabase.from('plano_entitlements').upsert({
      plan_id: planId,
      feature_key: featureKey,
      enabled: enabled === true,
      limit_value: limitValue === '' || limitValue === undefined ? null : limitValue,
      config: config || {},
      updated_at: new Date().toISOString(),
    }, { onConflict: 'plan_id,feature_key' })
    assertOk(error)
  },

  async listUsage() {
    const { data, error } = await supabase.rpc('platform_usage_summary')
    assertOk(error)
    return data || []
  },

  async loadBillingOperation() {
    let subscriptions = await supabase
      .from('assinaturas')
      .select('id,tenant_id,plan_id,produto_key,plano,valor,status,provider,provider_status,ciclo,current_period_end,created_at')
      .order('created_at', { ascending: false })
      .limit(100)

    if (subscriptions.error && isMissingMultiProductSchemaError(subscriptions.error)) {
      subscriptions = await supabase
        .from('assinaturas')
        .select('id,tenant_id,plan_id,plano,valor,status,provider,provider_status,ciclo,current_period_end,created_at')
        .order('created_at', { ascending: false })
        .limit(100)
    }

    const [provider, tenants, invoices, payments, events] = await Promise.all([
      billingService.status().catch((error) => ({ success: false, configured: false, error: error.message })),
      supabase.from('tenants').select('id,nome'),
      supabase.from('faturas').select('id,tenant_id,assinatura_id,valor,status,data_vencimento,data_pagamento,provider,provider_status,created_at').order('created_at', { ascending: false }).limit(100),
      supabase.from('pagamentos').select('id,tenant_id,assinatura_id,fatura_id,valor,status,data_pagamento,metodo_pagamento,provider,provider_status').order('data_pagamento', { ascending: false }).limit(100),
      supabase.rpc('platform_billing_events', { p_limit: 100, p_status: null }),
    ])
    assertOk(tenants.error)
    assertOk(subscriptions.error)
    assertOk(invoices.error)
    assertOk(payments.error)
    assertOk(events.error)

    const tenantMap = new Map((tenants.data || []).map((tenant) => [tenant.id, tenant.nome]))
    const subscriptionRows = (subscriptions.data || []).map((item) => ({
      ...item,
      produto_key: item.produto_key || 'conciliacao',
    }))

    return {
      provider,
      subscriptions: attachTenantNames(subscriptionRows, tenantMap),
      invoices: attachTenantNames(invoices.data || [], tenantMap),
      payments: attachTenantNames(payments.data || [], tenantMap),
      events: events.data || [],
    }
  },

  async listLeads() {
    const { data, error } = await supabase.from('saas_leads').select('*').order('created_at', { ascending: false })
    assertOk(error)
    return data || []
  },

  async createLead(payload) {
    const { data, error } = await supabase.from('saas_leads').insert(payload).select('*').single()
    assertOk(error)
    return data
  },

  async updateLead(id, changes) {
    const { data, error } = await supabase.from('saas_leads').update({ ...changes, updated_at: new Date().toISOString() }).eq('id', id).select('*').single()
    assertOk(error)
    return data
  },

  async deleteLead(id) {
    const { error } = await supabase.from('saas_leads').delete().eq('id', id)
    assertOk(error)
  },

  async listPlatformAdmins() {
    const { data, error } = await supabase.rpc('platform_admin_list')
    assertOk(error)
    return data || []
  },

  async listPlatformAdminCandidates() {
    const { data, error } = await supabase.rpc('platform_admin_candidates')
    assertOk(error)
    return data || []
  },

  async setPlatformAdmin(userId, active, notes = null) {
    const { error } = await supabase.rpc('platform_admin_set', {
      p_user_id: userId,
      p_active: active,
      p_notes: notes,
    })
    assertOk(error)
  },
}

export default saasAdminService
