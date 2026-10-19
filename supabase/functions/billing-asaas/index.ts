import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import {
  assertAllowedOrigin,
  corsHeadersForRequest,
  errorResponse,
  HttpError,
  jsonResponse,
  requireActiveProfile,
  requireRole,
} from '../_shared/auth.ts'
import {
  addDaysIsoDate,
  asaasCycle,
  asaasRequest,
  ensureAsaasCustomer,
  getAsaasConfig,
  getCheckoutUrl,
  normalizedCycle,
} from '../_shared/asaas.ts'

const ADMIN_ROLES = ['admin_grupo']
const CHECKOUT_MINUTES = 60

const trustedReturnBase = (req: Request) => {
  const origin = req.headers.get('origin')?.replace(/\/$/, '')
  if (origin) return origin

  const configured = String(Deno.env.get('PUBLIC_APP_URL') || '').trim().replace(/\/$/, '')
  if (configured) return configured

  throw new HttpError(503, 'PUBLIC_APP_URL não configurada para o retorno do checkout.')
}

const planPrice = (plan: any, cycle: string) => {
  const value = normalizedCycle(cycle) === 'yearly' ? plan?.preco_anual : plan?.preco_mensal
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : 0
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    try {
      assertAllowedOrigin(req)
      return new Response('ok', { headers: corsHeadersForRequest(req) })
    } catch (error) {
      return errorResponse(error, req)
    }
  }

  if (req.method !== 'POST') return jsonResponse({ success: false, error: 'Método não permitido.' }, 405, req)

  const supabaseAdmin = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { autoRefreshToken: false, persistSession: false } },
  )

  try {
    const { profile: requester } = await requireActiveProfile(req, supabaseAdmin)
    requireRole(requester, ADMIN_ROLES)

    const body = await req.json().catch(() => ({}))
    const action = String(body?.action || 'status').trim().toLowerCase()
    const config = getAsaasConfig()

    if (action === 'status') {
      return jsonResponse({
        success: true,
        provider: 'asaas',
        configured: config.configured,
        environment: config.environment,
        checkout_mode: 'hosted',
      }, 200, req)
    }

    if (action !== 'create_checkout') throw new HttpError(400, 'Ação de billing não suportada.')

    const planId = String(body?.plan_id || '').trim()
    const cycle = normalizedCycle(String(body?.cycle || 'monthly'))
    if (!planId) throw new HttpError(400, 'Plano é obrigatório.')

    const [{ data: tenant, error: tenantError }, { data: plan, error: planError }] = await Promise.all([
      supabaseAdmin
        .from('tenants')
        .select('id,nome,cnpj,email_administrativo,telefone,billing_provider,billing_customer_id,billing_metadata')
        .eq('id', requester.tenant_id)
        .single(),
      supabaseAdmin
        .from('planos_config')
        .select('id,slug,nome,descricao,produto_key,preco_mensal,preco_anual,moeda,pricing_status,checkout_enabled,trial_days,ativo')
        .eq('id', planId)
        .eq('ativo', true)
        .single(),
    ])

    if (tenantError || !tenant) throw tenantError || new HttpError(404, 'Tenant não encontrado.')
    if (planError || !plan) throw planError || new HttpError(404, 'Plano não encontrado.')

    if (plan.pricing_status !== 'published' || plan.checkout_enabled !== true) {
      throw new HttpError(409, 'Este plano ainda não está publicado para contratação.')
    }

    if (String(plan.moeda || 'BRL').toUpperCase() !== 'BRL') {
      throw new HttpError(422, 'O adapter Asaas está habilitado somente para preços em BRL.')
    }

    const value = planPrice(plan, cycle)
    if (value <= 0) throw new HttpError(422, 'O plano selecionado ainda não possui preço válido para este ciclo.')
    if (!config.configured) throw new HttpError(503, 'Integração Asaas ainda não configurada.')

    const now = new Date()
    const { data: reusableCheckout } = await supabaseAdmin
      .from('assinaturas')
      .select('id,checkout_url,checkout_expires_at,provider_checkout_id')
      .eq('tenant_id', tenant.id)
      .eq('provider', 'asaas')
      .eq('plan_id', plan.id)
      .eq('ciclo', cycle)
      .eq('provider_status', 'checkout_pending')
      .gt('checkout_expires_at', now.toISOString())
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (reusableCheckout?.checkout_url) {
      return jsonResponse({
        success: true,
        reused: true,
        subscription_id: reusableCheckout.id,
        checkout_id: reusableCheckout.provider_checkout_id,
        checkout_url: reusableCheckout.checkout_url,
      }, 200, req)
    }

    const customer = await ensureAsaasCustomer(supabaseAdmin, tenant)
    const nextDueDate = addDaysIsoDate(Number(plan.trial_days) || 0)
    const returnBase = trustedReturnBase(req)
    const checkoutExpiresAt = new Date(now.getTime() + CHECKOUT_MINUTES * 60 * 1000)

    const { data: localSubscription, error: subscriptionError } = await supabaseAdmin
      .from('assinaturas')
      .insert({
        tenant_id: tenant.id,
        plan_id: plan.id,
        produto_key: plan.produto_key || 'conciliacao',
        plano: plan.slug,
        valor: value,
        moeda: 'BRL',
        status: 'checkout_pending',
        provider: 'asaas',
        provider_customer_id: customer.id,
        provider_status: 'checkout_pending',
        ciclo: cycle,
        data_inicio: now.toISOString(),
        trial_ends_at: Number(plan.trial_days) > 0 ? `${nextDueDate}T23:59:59Z` : null,
        checkout_expires_at: checkoutExpiresAt.toISOString(),
        checkout_created_at: now.toISOString(),
        billing_method: 'CREDIT_CARD',
        metadata: {
          checkout_source: 'medsync_app',
          plan_slug: plan.slug,
          product_key: plan.produto_key || 'conciliacao',
        },
      })
      .select('id')
      .single()

    if (subscriptionError || !localSubscription) throw subscriptionError || new HttpError(500, 'Falha ao iniciar assinatura local.')

    try {
      const checkout = await asaasRequest('/checkouts', {
        method: 'POST',
        body: {
          billingTypes: ['CREDIT_CARD'],
          chargeTypes: ['RECURRENT'],
          minutesToExpire: CHECKOUT_MINUTES,
          externalReference: localSubscription.id,
          callback: {
            successUrl: `${returnBase}/configuracoes/conta?billing=success`,
            cancelUrl: `${returnBase}/configuracoes/conta?billing=cancel`,
            expiredUrl: `${returnBase}/configuracoes/conta?billing=expired`,
          },
          items: [{
            externalReference: plan.id,
            name: `MedSync ${plan.nome}`,
            description: plan.descricao || `Assinatura ${plan.nome}`,
            quantity: 1,
            value,
          }],
          customer: customer.id,
          subscription: {
            cycle: asaasCycle(cycle),
            nextDueDate,
          },
        },
      })

      const checkoutUrl = getCheckoutUrl(checkout)
      if (!checkout?.id || !checkoutUrl) throw new HttpError(502, 'Asaas não retornou um checkout válido.')

      const { error: updateError } = await supabaseAdmin
        .from('assinaturas')
        .update({
          provider_checkout_id: checkout.id,
          checkout_url: checkoutUrl,
          provider_status: String(checkout.status || 'ACTIVE').toLowerCase() === 'active' ? 'checkout_pending' : String(checkout.status).toLowerCase(),
          updated_at: new Date().toISOString(),
          metadata: {
            checkout_source: 'medsync_app',
            plan_slug: plan.slug,
            product_key: plan.produto_key || 'conciliacao',
            asaas_environment: config.environment,
          },
        })
        .eq('id', localSubscription.id)

      if (updateError) throw updateError

      return jsonResponse({
        success: true,
        reused: false,
        provider: 'asaas',
        environment: config.environment,
        subscription_id: localSubscription.id,
        checkout_id: checkout.id,
        checkout_url: checkoutUrl,
        expires_at: checkoutExpiresAt.toISOString(),
        product_key: plan.produto_key || 'conciliacao',
      }, 201, req)
    } catch (error) {
      await supabaseAdmin
        .from('assinaturas')
        .update({
          status: 'checkout_failed',
          provider_status: 'checkout_failed',
          updated_at: new Date().toISOString(),
        })
        .eq('id', localSubscription.id)
      throw error
    }
  } catch (error) {
    return errorResponse(error, req)
  }
})
