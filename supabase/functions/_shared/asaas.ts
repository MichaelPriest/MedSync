import { HttpError } from './auth.ts'

const SANDBOX_API_URL = 'https://api-sandbox.asaas.com/v3'
const PRODUCTION_API_URL = 'https://api.asaas.com/v3'

const onlyDigits = (value: unknown) => String(value || '').replace(/\D/g, '')

export const getAsaasConfig = () => {
  const environment = String(Deno.env.get('ASAAS_ENV') || 'sandbox').trim().toLowerCase() === 'production'
    ? 'production'
    : 'sandbox'
  const apiKey = String(Deno.env.get('ASAAS_API_KEY') || '').trim()
  const configuredUrl = String(Deno.env.get('ASAAS_API_URL') || '').trim().replace(/\/$/, '')
  const baseUrl = configuredUrl || (environment === 'production' ? PRODUCTION_API_URL : SANDBOX_API_URL)

  return {
    environment,
    apiKey,
    baseUrl,
    configured: apiKey.length > 0,
  }
}

const readAsaasError = (payload: any, fallback: string) => {
  if (Array.isArray(payload?.errors) && payload.errors.length > 0) {
    return payload.errors
      .map((item: any) => item?.description || item?.message || item?.code)
      .filter(Boolean)
      .join(' | ')
  }
  return payload?.message || payload?.error || fallback
}

export async function asaasRequest(path: string, options: { method?: string; body?: unknown } = {}) {
  const config = getAsaasConfig()
  if (!config.configured) throw new HttpError(503, 'Integração Asaas ainda não configurada.')

  const method = options.method || 'GET'
  const response = await fetch(`${config.baseUrl}${path}`, {
    method,
    headers: {
      accept: 'application/json',
      access_token: config.apiKey,
      'content-type': 'application/json',
      'user-agent': 'MedSync/1.0 billing-integration',
    },
    body: options.body === undefined || method === 'GET' ? undefined : JSON.stringify(options.body),
  })

  const raw = await response.text()
  let payload: any = null
  if (raw) {
    try {
      payload = JSON.parse(raw)
    } catch {
      payload = { raw }
    }
  }

  if (!response.ok) {
    const upstreamStatus = response.status >= 500 ? 502 : response.status
    throw new HttpError(upstreamStatus, readAsaasError(payload, `Falha na API Asaas (${response.status}).`))
  }

  return payload
}

async function findAsaasCustomerByExternalReference(tenantId: string) {
  const query = new URLSearchParams({ externalReference: tenantId, limit: '1' })
  const result = await asaasRequest(`/customers?${query.toString()}`)
  return Array.isArray(result?.data) ? result.data[0] || null : null
}

export async function ensureAsaasCustomer(supabaseAdmin: any, tenant: any) {
  if (tenant?.billing_provider === 'asaas' && tenant?.billing_customer_id) {
    return { id: tenant.billing_customer_id, reused: true }
  }

  const document = onlyDigits(tenant?.cnpj)
  if (![11, 14].includes(document.length)) {
    throw new HttpError(422, 'CPF/CNPJ válido é obrigatório para iniciar a cobrança.')
  }

  let customer = await findAsaasCustomerByExternalReference(String(tenant.id))
  if (!customer) {
    customer = await asaasRequest('/customers', {
      method: 'POST',
      body: {
        name: String(tenant.nome || '').trim(),
        cpfCnpj: document,
        email: tenant.email_administrativo || undefined,
        mobilePhone: onlyDigits(tenant.telefone) || undefined,
        externalReference: String(tenant.id),
        groupName: 'MedSync SaaS',
      },
    })
  }

  if (!customer?.id) throw new HttpError(502, 'Asaas não retornou o identificador do cliente.')

  const { error } = await supabaseAdmin
    .from('tenants')
    .update({
      billing_provider: 'asaas',
      billing_customer_id: customer.id,
      billing_metadata: {
        ...(tenant.billing_metadata || {}),
        asaas_environment: getAsaasConfig().environment,
        synced_at: new Date().toISOString(),
      },
      updated_at: new Date().toISOString(),
    })
    .eq('id', tenant.id)

  if (error) throw error
  return customer
}

export const asaasCycle = (cycle: string) => {
  const normalized = String(cycle || 'monthly').toLowerCase()
  if (['yearly', 'annual', 'anual'].includes(normalized)) return 'YEARLY'
  return 'MONTHLY'
}

export const normalizedCycle = (cycle: string) => (
  asaasCycle(cycle) === 'YEARLY' ? 'yearly' : 'monthly'
)

export const addDaysIsoDate = (days: number) => {
  const date = new Date()
  date.setUTCDate(date.getUTCDate() + Math.max(0, Number(days) || 0))
  return date.toISOString().slice(0, 10)
}

export const getCheckoutUrl = (checkout: any) => {
  if (checkout?.link) return String(checkout.link)
  if (!checkout?.id) return null
  const config = getAsaasConfig()
  return config.environment === 'sandbox'
    ? `https://sandbox.asaas.com/checkoutSession/show/${encodeURIComponent(checkout.id)}`
    : `https://asaas.com/checkoutSession/show?id=${encodeURIComponent(checkout.id)}`
}
