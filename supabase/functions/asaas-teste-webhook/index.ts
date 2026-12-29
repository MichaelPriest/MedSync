import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { timingSafeEqual } from 'node:crypto'

Deno.serve(async req => {
  const reply = (status:number) => new Response(null,{status})
  if (req.method !== 'POST') return reply(405)
  const secret = Deno.env.get('ASAAS_SANDBOX_WEBHOOK_TOKEN') || ''
  const provided = req.headers.get('asaas-access-token') || ''
  const enc = new TextEncoder()
  const a = enc.encode(secret), b = enc.encode(provided)
  if (secret.length < 32 || secret.startsWith('$aact_') || a.length !== b.length || !timingSafeEqual(a,b)) return reply(401)
  const payload = await req.json().catch(()=>null)
  if (!payload?.id || !payload.checkout?.id || !payload.event) return reply(400)
  if (!['CHECKOUT_CREATED','CHECKOUT_PAID','CHECKOUT_CANCELED','CHECKOUT_EXPIRED'].includes(payload.event)) return reply(204)
  const db = createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}})
  const {data,error} = await db.rpc('asaas_teste_evento',{p_checkout:payload.checkout.id,p_evento:payload.event,p_id:payload.id})
  return reply(error ? 503 : data ? 200 : payload.event === 'CHECKOUT_CREATED' ? 204 : 409)
})
