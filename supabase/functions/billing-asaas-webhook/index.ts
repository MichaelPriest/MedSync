import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void }

const PROVIDER = 'asaas'
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json' },
})

const safeEqual = (left: string, right: string) => {
  if (!left || !right || left.length !== right.length) return false
  let result = 0
  for (let i = 0; i < left.length; i += 1) result |= left.charCodeAt(i) ^ right.charCodeAt(i)
  return result === 0
}

const sha256 = async (value: string) => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

const normalizeCycle = (cycle: unknown) => {
  const normalized = String(cycle || '').toUpperCase()
  if (normalized === 'YEARLY') return 'yearly'
  return 'monthly'
}

const asTimestamp = (date: unknown, endOfDay = false) => {
  const value = String(date || '').trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  return `${value}T${endOfDay ? '23:59:59' : '00:00:00'}Z`
}

const checkoutStatus = (event: string) => ({
  CHECKOUT_CREATED: 'checkout_pending',
  CHECKOUT_PAID: 'checkout_paid',
  CHECKOUT_CANCELED: 'checkout_canceled',
  CHECKOUT_EXPIRED: 'checkout_expired',
}[event] || 'checkout_pending')

const paymentStatus = (event: string) => {
  if (event === 'PAYMENT_OVERDUE') return 'overdue'
  if (event === 'PAYMENT_CONFIRMED') return 'confirmed'
  if (event === 'PAYMENT_RECEIVED') return 'paid'
  if (event.includes('REFUND')) return 'refunded'
  if (event.includes('CHARGEBACK')) return 'disputed'
  if (event === 'PAYMENT_DELETED') return 'canceled'
  return 'pending'
}

async function findTenantByCustomer(supabaseAdmin: any, customerId: string | null) {
  if (!customerId) return null
  const { data, error } = await supabaseAdmin
    .from('tenants')
    .select('id')
    .eq('billing_provider', PROVIDER)
    .eq('billing_customer_id', customerId)
    .maybeSingle()
  if (error) throw error
  return data
}

async function findSubscriptionByCheckout(supabaseAdmin: any, checkout: any) {
  const checkoutId = String(checkout?.id || '').trim()
  if (checkoutId) {
    const { data, error } = await supabaseAdmin
      .from('assinaturas')
      .select('*')
      .eq('provider', PROVIDER)
      .eq('provider_checkout_id', checkoutId)
      .maybeSingle()
    if (error) throw error
    if (data) return data
  }

  const externalReference = String(checkout?.externalReference || '').trim()
  if (UUID_RE.test(externalReference)) {
    const { data, error } = await supabaseAdmin
      .from('assinaturas')
      .select('*')
      .eq('id', externalReference)
      .eq('provider', PROVIDER)
      .maybeSingle()
    if (error) throw error
    if (data) return data
  }

  const tenant = await findTenantByCustomer(supabaseAdmin, String(checkout?.customer || '').trim() || null)
  if (!tenant) return null

  const { data, error } = await supabaseAdmin
    .from('assinaturas')
    .select('*')
    .eq('tenant_id', tenant.id)
    .eq('provider', PROVIDER)
    .is('provider_subscription_id', null)
    .in('provider_status', ['checkout_pending', 'checkout_paid'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return data
}

async function findSubscriptionByProviderSubscription(supabaseAdmin: any, subscription: any) {
  const providerSubscriptionId = String(subscription?.id || '').trim()
  if (providerSubscriptionId) {
    const { data, error } = await supabaseAdmin
      .from('assinaturas')
      .select('*')
      .eq('provider', PROVIDER)
      .eq('provider_subscription_id', providerSubscriptionId)
      .maybeSingle()
    if (error) throw error
    if (data) return data
  }

  const externalReference = String(subscription?.externalReference || '').trim()
  if (UUID_RE.test(externalReference)) {
    const { data, error } = await supabaseAdmin
      .from('assinaturas')
      .select('*')
      .eq('id', externalReference)
      .eq('provider', PROVIDER)
      .maybeSingle()
    if (error) throw error
    if (data) return data
  }

  const tenant = await findTenantByCustomer(supabaseAdmin, String(subscription?.customer || '').trim() || null)
  if (!tenant) return null

  const query = supabaseAdmin
    .from('assinaturas')
    .select('*')
    .eq('tenant_id', tenant.id)
    .eq('provider', PROVIDER)
    .is('provider_subscription_id', null)
    .in('provider_status', ['checkout_pending', 'checkout_paid'])
    .order('created_at', { ascending: false })
    .limit(1)

  const { data, error } = await query.maybeSingle()
  if (error) throw error
  return data
}

async function findSubscriptionForPayment(supabaseAdmin: any, payment: any) {
  const providerSubscriptionId = String(payment?.subscription || '').trim()
  if (providerSubscriptionId) {
    const { data, error } = await supabaseAdmin
      .from('assinaturas')
      .select('*')
      .eq('provider', PROVIDER)
      .eq('provider_subscription_id', providerSubscriptionId)
      .maybeSingle()
    if (error) throw error
    if (data) return data
  }

  const tenant = await findTenantByCustomer(supabaseAdmin, String(payment?.customer || '').trim() || null)
  if (!tenant) return null

  const { data, error } = await supabaseAdmin
    .from('assinaturas')
    .select('*')
    .eq('tenant_id', tenant.id)
    .eq('provider', PROVIDER)
    .in('status', ['ativa', 'trial', 'vencendo', 'checkout_paid', 'checkout_pending'])
    .order('updated_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return data
}

async function syncTenantProductAccess(supabaseAdmin: any, localSubscription: any, active: boolean) {
  const productKey = String(localSubscription?.produto_key || 'conciliacao').trim() || 'conciliacao'
  if (!localSubscription?.tenant_id) return

  if (active) {
    const { error } = await supabaseAdmin
      .from('tenant_produtos')
      .upsert({
        tenant_id: localSubscription.tenant_id,
        product_key: productKey,
        status: 'ativo',
        source: 'billing',
        plan_id: localSubscription.plan_id || null,
        assinatura_id: localSubscription.id,
        starts_at: localSubscription.current_period_start || localSubscription.data_inicio || new Date().toISOString(),
        ends_at: null,
        config: {
          provider: PROVIDER,
          provider_subscription_id: localSubscription.provider_subscription_id || null,
        },
        updated_at: new Date().toISOString(),
      }, { onConflict: 'tenant_id,product_key' })
    if (error) throw error
    return
  }

  const { data: otherActive, error: lookupError } = await supabaseAdmin
    .from('assinaturas')
    .select('id,plan_id,produto_key,current_period_start,data_inicio,provider_subscription_id')
    .eq('tenant_id', localSubscription.tenant_id)
    .eq('produto_key', productKey)
    .neq('id', localSubscription.id)
    .in('status', ['ativa','trial','vencendo','active','trialing','past_due'])
    .order('updated_at', { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle()
  if (lookupError) throw lookupError

  if (otherActive) {
    const { error } = await supabaseAdmin
      .from('tenant_produtos')
      .upsert({
        tenant_id: localSubscription.tenant_id,
        product_key: productKey,
        status: 'ativo',
        source: 'billing',
        plan_id: otherActive.plan_id || null,
        assinatura_id: otherActive.id,
        starts_at: otherActive.current_period_start || otherActive.data_inicio || new Date().toISOString(),
        ends_at: null,
        config: {
          provider: PROVIDER,
          provider_subscription_id: otherActive.provider_subscription_id || null,
        },
        updated_at: new Date().toISOString(),
      }, { onConflict: 'tenant_id,product_key' })
    if (error) throw error
    return
  }

  const { error } = await supabaseAdmin
    .from('tenant_produtos')
    .update({
      status: 'cancelado',
      assinatura_id: localSubscription.id,
      ends_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('tenant_id', localSubscription.tenant_id)
    .eq('product_key', productKey)
  if (error) throw error
}

async function processCheckoutEvent(supabaseAdmin: any, eventType: string, checkout: any) {
  const localSubscription = await findSubscriptionByCheckout(supabaseAdmin, checkout)
  if (!localSubscription) throw new Error(`Checkout Asaas sem assinatura local: ${checkout?.id || 'sem-id'}`)

  const providerStatus = checkoutStatus(eventType)
  const billingTypes = Array.isArray(checkout?.billingTypes) ? checkout.billingTypes : []
  const localStatus = eventType === 'CHECKOUT_CANCELED'
    ? 'checkout_canceled'
    : eventType === 'CHECKOUT_EXPIRED'
      ? 'checkout_expired'
      : eventType === 'CHECKOUT_PAID'
        ? 'checkout_paid'
        : localSubscription.status

  const { error } = await supabaseAdmin
    .from('assinaturas')
    .update({
      provider_checkout_id: checkout?.id || localSubscription.provider_checkout_id,
      provider_status: providerStatus,
      status: localStatus,
      billing_method: billingTypes.length === 1 ? billingTypes[0] : localSubscription.billing_method,
      updated_at: new Date().toISOString(),
    })
    .eq('id', localSubscription.id)
  if (error) throw error
}

async function processSubscriptionEvent(supabaseAdmin: any, eventType: string, subscription: any) {
  const localSubscription = await findSubscriptionByProviderSubscription(supabaseAdmin, subscription)
  if (!localSubscription) throw new Error(`Assinatura Asaas sem vínculo local: ${subscription?.id || 'sem-id'}`)

  const providerStatus = String(subscription?.status || eventType).toLowerCase()
  let localStatus = localSubscription.status
  if (eventType === 'SUBSCRIPTION_INACTIVATED') localStatus = 'inativa'
  else if (eventType === 'SUBSCRIPTION_DELETED') localStatus = 'cancelada'
  else if (String(subscription?.status || '').toUpperCase() === 'ACTIVE') localStatus = 'ativa'

  const nextDueDate = String(subscription?.nextDueDate || '').trim()
  const update: Record<string, unknown> = {
    provider_subscription_id: subscription?.id || localSubscription.provider_subscription_id,
    provider_customer_id: subscription?.customer || localSubscription.provider_customer_id,
    provider_status: providerStatus,
    status: localStatus,
    billing_method: subscription?.billingType || localSubscription.billing_method,
    ciclo: normalizeCycle(subscription?.cycle || localSubscription.ciclo),
    valor: Number.isFinite(Number(subscription?.value)) ? Number(subscription.value) : localSubscription.valor,
    proximo_ciclo: /^\d{4}-\d{2}-\d{2}$/.test(nextDueDate) ? nextDueDate : localSubscription.proximo_ciclo,
    current_period_start: localSubscription.current_period_start || new Date().toISOString(),
    current_period_end: asTimestamp(nextDueDate, true) || localSubscription.current_period_end,
    updated_at: new Date().toISOString(),
  }

  if (eventType === 'SUBSCRIPTION_INACTIVATED' || eventType === 'SUBSCRIPTION_DELETED') {
    update.canceled_at = localSubscription.canceled_at || new Date().toISOString()
  }

  const { error } = await supabaseAdmin.from('assinaturas').update(update).eq('id', localSubscription.id)
  if (error) throw error

  const active = ['ativa','active','trial','trialing','vencendo','past_due'].includes(String(localStatus || '').toLowerCase())
  await syncTenantProductAccess(supabaseAdmin, {
    ...localSubscription,
    ...update,
    status: localStatus,
  }, active)
}

async function upsertInvoice(supabaseAdmin: any, localSubscription: any, eventType: string, payment: any) {
  const providerPaymentId = String(payment?.id || '').trim()
  if (!providerPaymentId) throw new Error('Evento de pagamento sem id do Asaas.')

  const status = paymentStatus(eventType)
  const paidDate = String(payment?.paymentDate || payment?.clientPaymentDate || '').trim()
  const dueDate = String(payment?.dueDate || '').trim()
  const amount = Number(payment?.value)
  const invoicePayload = {
    tenant_id: localSubscription.tenant_id,
    assinatura_id: localSubscription.id,
    descricao: 'Assinatura MedSync',
    valor: Number.isFinite(amount) ? amount : localSubscription.valor,
    status,
    data_vencimento: /^\d{4}-\d{2}-\d{2}$/.test(dueDate) ? dueDate : null,
    data_pagamento: /^\d{4}-\d{2}-\d{2}$/.test(paidDate) ? paidDate : null,
    provider: PROVIDER,
    provider_invoice_id: providerPaymentId,
    provider_status: String(payment?.status || eventType).toLowerCase(),
    moeda: 'BRL',
    checkout_url: payment?.invoiceUrl || payment?.bankSlipUrl || null,
    metadata: {
      billing_type: payment?.billingType || null,
      event: eventType,
      subscription: payment?.subscription || null,
    },
    updated_at: new Date().toISOString(),
  }

  const { data: existing, error: lookupError } = await supabaseAdmin
    .from('faturas')
    .select('id')
    .eq('provider', PROVIDER)
    .eq('provider_invoice_id', providerPaymentId)
    .maybeSingle()
  if (lookupError) throw lookupError

  if (existing?.id) {
    const { error } = await supabaseAdmin.from('faturas').update(invoicePayload).eq('id', existing.id)
    if (error) throw error
    return existing.id
  }

  const { data: inserted, error } = await supabaseAdmin
    .from('faturas')
    .insert(invoicePayload)
    .select('id')
    .single()
  if (error) throw error
  return inserted.id
}

async function upsertPaymentReceipt(supabaseAdmin: any, localSubscription: any, invoiceId: string, eventType: string, payment: any) {
  if (!['PAYMENT_CONFIRMED', 'PAYMENT_RECEIVED'].includes(eventType)) return

  const providerPaymentId = String(payment?.id || '').trim()
  const paidDate = String(payment?.paymentDate || payment?.clientPaymentDate || '').trim()
  const amount = Number(payment?.value)
  const receiptPayload = {
    tenant_id: localSubscription.tenant_id,
    assinatura_id: localSubscription.id,
    fatura_id: invoiceId,
    valor: Number.isFinite(amount) ? amount : localSubscription.valor,
    status: eventType === 'PAYMENT_RECEIVED' ? 'paid' : 'confirmed',
    data_pagamento: /^\d{4}-\d{2}-\d{2}$/.test(paidDate) ? `${paidDate}T12:00:00Z` : new Date().toISOString(),
    metodo_pagamento: payment?.billingType || null,
    transacao_id: providerPaymentId,
    provider: PROVIDER,
    provider_payment_id: providerPaymentId,
    provider_status: String(payment?.status || eventType).toLowerCase(),
    moeda: 'BRL',
    metadata: { event: eventType, subscription: payment?.subscription || null },
    updated_at: new Date().toISOString(),
  }

  const { data: existing, error: lookupError } = await supabaseAdmin
    .from('pagamentos')
    .select('id')
    .eq('provider', PROVIDER)
    .eq('provider_payment_id', providerPaymentId)
    .maybeSingle()
  if (lookupError) throw lookupError

  if (existing?.id) {
    const { error } = await supabaseAdmin.from('pagamentos').update(receiptPayload).eq('id', existing.id)
    if (error) throw error
    return
  }

  const { error } = await supabaseAdmin.from('pagamentos').insert(receiptPayload)
  if (error) throw error
}

async function processPaymentEvent(supabaseAdmin: any, eventType: string, payment: any) {
  const localSubscription = await findSubscriptionForPayment(supabaseAdmin, payment)
  if (!localSubscription) throw new Error(`Pagamento Asaas sem assinatura local: ${payment?.id || 'sem-id'}`)

  const invoiceId = await upsertInvoice(supabaseAdmin, localSubscription, eventType, payment)
  await upsertPaymentReceipt(supabaseAdmin, localSubscription, invoiceId, eventType, payment)

  const providerStatus = paymentStatus(eventType)
  const nextStatus = eventType === 'PAYMENT_OVERDUE'
    ? 'past_due'
    : ['PAYMENT_CONFIRMED', 'PAYMENT_RECEIVED'].includes(eventType)
      ? 'active'
      : localSubscription.provider_status

  const { error } = await supabaseAdmin
    .from('assinaturas')
    .update({ provider_status: nextStatus || providerStatus, updated_at: new Date().toISOString() })
    .eq('id', localSubscription.id)
  if (error) throw error

  if (['PAYMENT_CONFIRMED', 'PAYMENT_RECEIVED'].includes(eventType)) {
    await syncTenantProductAccess(supabaseAdmin, {
      ...localSubscription,
      provider_status: nextStatus || providerStatus,
    }, true)
  }
}

async function updateEventState(supabaseAdmin: any, eventRow: any, status: string, errorMessage: string | null = null) {
  const { error } = await supabaseAdmin
    .from('billing_webhook_events')
    .update({
      status,
      attempts: Number(eventRow.attempts || 0) + 1,
      processed_at: status === 'processed' || status === 'ignored' ? new Date().toISOString() : null,
      last_error: errorMessage,
      updated_at: new Date().toISOString(),
    })
    .eq('id', eventRow.id)
  if (error) console.error('Falha ao atualizar estado do webhook:', error)
}

async function processStoredEvent(supabaseAdmin: any, eventRow: any) {
  const payload = eventRow.payload || {}
  const eventType = String(eventRow.event_type || payload?.event || '').trim().toUpperCase()

  try {
    if (eventType.startsWith('CHECKOUT_')) {
      await processCheckoutEvent(supabaseAdmin, eventType, payload?.checkout || {})
    } else if (eventType.startsWith('SUBSCRIPTION_')) {
      await processSubscriptionEvent(supabaseAdmin, eventType, payload?.subscription || {})
    } else if (eventType.startsWith('PAYMENT_')) {
      await processPaymentEvent(supabaseAdmin, eventType, payload?.payment || {})
    } else {
      await updateEventState(supabaseAdmin, eventRow, 'ignored')
      return
    }

    await updateEventState(supabaseAdmin, eventRow, 'processed')
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error('Falha ao processar webhook Asaas:', eventType, message)
    await updateEventState(supabaseAdmin, eventRow, 'failed', message.slice(0, 2000))
  }
}

serve(async (req) => {
  if (req.method !== 'POST') return json({ received: false, error: 'Método não permitido.' }, 405)

  const expectedToken = String(Deno.env.get('ASAAS_WEBHOOK_TOKEN') || '').trim()
  const receivedToken = String(req.headers.get('asaas-access-token') || '').trim()
  if (!expectedToken) return json({ received: false, error: 'Webhook Asaas não configurado.' }, 503)
  if (expectedToken.length < 32 || !safeEqual(receivedToken, expectedToken)) {
    return json({ received: false, error: 'Webhook não autorizado.' }, 401)
  }

  const rawBody = await req.text()
  let payload: any
  try {
    payload = JSON.parse(rawBody)
  } catch {
    return json({ received: false, error: 'Payload JSON inválido.' }, 400)
  }

  const externalEventId = String(payload?.id || '').trim()
  const eventType = String(payload?.event || '').trim().toUpperCase()
  if (!externalEventId || !eventType) return json({ received: false, error: 'Evento Asaas inválido.' }, 400)

  const supabaseAdmin = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { autoRefreshToken: false, persistSession: false } },
  )

  const payloadHash = await sha256(rawBody)
  const { data: eventRow, error } = await supabaseAdmin
    .from('billing_webhook_events')
    .insert({
      provider: PROVIDER,
      external_event_id: externalEventId,
      event_type: eventType,
      payload,
      payload_hash: payloadHash,
      status: 'received',
    })
    .select('*')
    .single()

  if (error?.code === '23505') return json({ received: true, duplicate: true }, 200)
  if (error || !eventRow) {
    console.error('Falha ao persistir webhook Asaas:', error)
    return json({ received: false, error: 'Falha ao registrar evento.' }, 500)
  }

  EdgeRuntime.waitUntil(processStoredEvent(supabaseAdmin, eventRow))
  return json({ received: true, duplicate: false }, 200)
})
