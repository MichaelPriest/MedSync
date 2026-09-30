import { supabase } from '../lib/supabase/client'

export const LEGACY_PRODUCT = {
  product_key: 'conciliacao',
  nome: 'MedSync Conciliação',
  descricao: 'Produto legado de conciliação financeira TISS.',
  ativo: true,
  public_visible: true,
  ordem: 10,
}

export const isMissingMultiProductSchemaError = (error) => {
  if (!error) return false
  const code = String(error.code || '')
  const message = String(error.message || '').toLowerCase()
  const details = String(error.details || '').toLowerCase()
  return ['42P01', '42703', 'PGRST204', 'PGRST205'].includes(code)
    || message.includes('saas_produtos')
    || message.includes('tenant_produtos')
    || message.includes('produto_key')
    || details.includes('saas_produtos')
    || details.includes('tenant_produtos')
    || details.includes('produto_key')
}

export async function loadProductsCompat({ publicOnly = false } = {}) {
  let query = supabase
    .from('saas_produtos')
    .select('*')
    .eq('ativo', true)
    .order('ordem')

  if (publicOnly) query = query.eq('public_visible', true)

  const { data, error } = await query
  if (!error) {
    return {
      products: data || [],
      multiProductReady: true,
    }
  }

  if (!isMissingMultiProductSchemaError(error)) throw error

  return {
    products: [LEGACY_PRODUCT],
    multiProductReady: false,
  }
}

export async function loadPlansCompat({ activeOnly = false, publicOnly = false } = {}) {
  let modern = supabase
    .from('planos_config')
    .select('*')
    .order('produto_key', { ascending: true })
    .order('ordem', { ascending: true })

  if (activeOnly) modern = modern.eq('ativo', true)
  if (publicOnly) modern = modern.eq('public_visible', true).eq('pricing_status', 'published')

  const modernResult = await modern
  if (!modernResult.error) {
    return {
      plans: modernResult.data || [],
      multiProductReady: true,
    }
  }

  if (!isMissingMultiProductSchemaError(modernResult.error)) throw modernResult.error

  let legacy = supabase
    .from('planos_config')
    .select('*')
    .order('ordem', { ascending: true })

  if (activeOnly) legacy = legacy.eq('ativo', true)
  if (publicOnly) legacy = legacy.eq('public_visible', true).eq('pricing_status', 'published')

  const legacyResult = await legacy
  if (legacyResult.error) throw legacyResult.error

  return {
    plans: (legacyResult.data || []).map((plan) => ({
      ...plan,
      produto_key: 'conciliacao',
    })),
    multiProductReady: false,
  }
}

export async function loadTenantProductsCompat(tenants = []) {
  const { data, error } = await supabase
    .from('tenant_produtos')
    .select('tenant_id,product_key,status,source,plan_id,assinatura_id,starts_at,ends_at,config')
    .order('product_key')

  if (!error) {
    return {
      tenantProducts: data || [],
      multiProductReady: true,
    }
  }

  if (!isMissingMultiProductSchemaError(error)) throw error

  return {
    tenantProducts: (tenants || []).map((tenant) => ({
      tenant_id: tenant.id,
      product_key: 'conciliacao',
      status: tenant.status === 'inativo' ? 'suspenso' : 'ativo',
      source: 'legacy',
      plan_id: null,
      assinatura_id: null,
      starts_at: tenant.created_at || tenant.data_criacao || null,
      ends_at: null,
      config: { legacy: true },
    })),
    multiProductReady: false,
  }
}
