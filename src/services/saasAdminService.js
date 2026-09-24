import { supabase } from '../lib/supabase/client'
import billingService from './billingService'

const assertOk = (error) => {
  if (error) throw error
}

const attachTenantNames = (rows = [], tenantMap = new Map()) => rows.map((row) => ({
  ...row,
  tenant_nome: tenantMap.get(row.tenant_id) || null,
}))

export const saasAdminService = {
  async loadFeatureMatrix() {
    const [featuresResult, plansResult, entitlementsResult, productsResult, productFeaturesResult] = await Promise.all([
      supabase.from('saas_features').select('*').order('categoria').order('ordem'),
      supabase.from('planos_config').select('*').order('produto_key').order('ordem'),
      supabase.from('plano_entitlements').select('*'),
      supabase.from('saas_produtos').select('*').eq('ativo', true).order('ordem'),
      supabase.from('saas_produto_features').select('*').order('ordem'),
    ])
    assertOk(featuresResult.error)
    assertOk(plansResult.error)
    assertOk(entitlementsResult.error)
    assertOk(productsResult.error)
    assertOk(productFeaturesResult.error)
    return {
      features: featuresResult.data || [],
      plans: plansResult.data || [],
      entitlements: entitlementsResult.data || [],
      products: productsResult.data || [],
      productFeatures: productFeaturesResult.data || [],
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
    const [provider, tenants, subscriptions, invoices, payments, events] = await Promise.all([
      billingService.status().catch((error) => ({ success: false, configured: false, error: error.message })),
      supabase.from('tenants').select('id,nome'),
      supabase.from('assinaturas').select('id,tenant_id,plan_id,produto_key,plano,valor,status,provider,provider_status,ciclo,current_period_end,created_at').order('created_at', { ascending: false }).limit(100),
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

    return {
      provider,
      subscriptions: attachTenantNames(subscriptions.data || [], tenantMap),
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
