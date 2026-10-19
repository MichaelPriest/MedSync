import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.102.1'

const trim = (value: unknown) => String(value ?? '').trim()
const validUuid = (value: unknown) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(trim(value))
const validToken = (value: unknown) => /^[0-9a-f]{48}$/i.test(trim(value))
const validEmail = (value: unknown) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trim(value))
const asObject = (value: unknown): Record<string, any> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, any> : {}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
})

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json({ success: false, allowed: false, error: 'Método não permitido.' }, 405)

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || ''
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
  if (!supabaseUrl || !serviceRoleKey) return json({ success: false, allowed: false, error: 'Runtime interno indisponível.' }, 500)

  try {
    const body = await req.json().catch(() => ({}))
    const eventId = trim(body?.evento_id)
    const dispatchToken = trim(body?.dispatch_token)
    const email = trim(body?.email).toLowerCase()
    if (!validUuid(eventId) || !validToken(dispatchToken) || !validEmail(email)) {
      return json({ success: false, allowed: false, error: 'Requisição inválida.' }, 400)
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })
    const { data: event, error: eventError } = await admin.from('tiss_email_notificacoes')
      .select('id, tenant_id, status')
      .eq('id', eventId)
      .eq('dispatch_token', dispatchToken)
      .maybeSingle()
    if (eventError) throw eventError
    if (!event || event.status !== 'enviando') return json({ success: true, allowed: false })

    const { data: profiles, error: profileError } = await admin.from('profiles')
      .select('email, preferencias, status')
      .eq('tenant_id', event.tenant_id)
      .eq('status', 'ativo')
    if (profileError) throw profileError

    const profile = (profiles || []).find((item: any) => trim(item.email).toLowerCase() === email)
    if (!profile) return json({ success: true, allowed: false })
    const preferences = asObject(profile.preferencias)
    if (preferences.notificacoes_tiss_email === false) return json({ success: true, allowed: false })

    return json({ success: true, allowed: true })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Falha ao autorizar entrega.'
    console.error('tiss-email-authorize:', message.slice(0, 500))
    return json({ success: false, allowed: false, error: 'Falha interna de autorização.' }, 500)
  }
})
