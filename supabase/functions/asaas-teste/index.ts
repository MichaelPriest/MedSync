import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { assertAllowedOrigin, corsHeadersForRequest, errorResponse, HttpError, jsonResponse, requireActiveProfile } from '../_shared/auth.ts'

const url = Deno.env.get('SUPABASE_URL')!
const options = {auth:{persistSession:false,autoRefreshToken:false}}
const table = 'asaas_testes'
const pending = ['INICIADO','AGUARDANDO','CHECKOUT_CREATED']

Deno.serve(async req => {
  try {
    assertAllowedOrigin(req)
    if (req.method === 'OPTIONS') return new Response('ok',{headers:corsHeadersForRequest(req)})
    if (req.method !== 'POST') throw new HttpError(405,'Método inválido.')
    const admin = createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,options)
    const { user } = await requireActiveProfile(req,admin)
    const client = createClient(url,Deno.env.get('SUPABASE_ANON_KEY')!,{
      ...options,global:{headers:{Authorization:req.headers.get('Authorization')!}}
    })
    const {data: access} = await client.from('current_platform_access').select('is_platform_admin').maybeSingle()
    if (!access?.is_platform_admin) throw new HttpError(403,'Acesso restrito à plataforma.')
    const apiKey = (Deno.env.get('ASAAS_SANDBOX_API_KEY') || Deno.env.get('ASAAS_API_KEY') || '').trim()
    const secret = Deno.env.get('ASAAS_SANDBOX_WEBHOOK_TOKEN') || ''
    const keyReady = apiKey.startsWith('$aact_hmlg_')
    const hookReady = secret.length >= 32 && secret !== apiKey && !secret.startsWith('$aact_')
    const {action} = await req.json()
    if (action === 'create') {
      if (!keyReady || !hookReady) throw new HttpError(409,'Configure as credenciais de homologação.')
      const cutoff = new Date(Date.now()-65*60000).toISOString()
      const {error: cleanup} = await admin.from(table).update({estado:'PRAZO_ENCERRADO'}).eq('gestor',user.id).in('estado',pending).lt('criado_em',cutoff)
      if (cleanup) throw new HttpError(500,'Erro ao verificar testes anteriores.')
      const {data: trial,error} = await admin.from(table).insert({gestor:user.id}).select('id').single()
      if (error) throw new HttpError(409,'Confira se já existe um teste aberto e atualize a lista.')
      const returnUrl = 'https://medsyncconciliacao.vercel.app/saas/billing'
      const due = new Date(Date.now()+86400000).toISOString().slice(0,10)
      try {
        const response = await fetch('https://api-sandbox.asaas.com/v3/checkouts',{
          method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
          headers:{access_token:apiKey,'content-type':'application/json','user-agent':'MedSync-Sandbox/1.0'},
          body:JSON.stringify({
            billingTypes:['CREDIT_CARD'],chargeTypes:['RECURRENT'],minutesToExpire:60,
            externalReference:trial.id,
            callback:{successUrl:returnUrl+'?teste=retorno',cancelUrl:returnUrl+'?teste=cancelado',expiredUrl:returnUrl+'?teste=expirado'},
            items:[{name:'MedSync teste mensal',description:'Homologação sem valor comercial',quantity:1,value:10}],
            subscription:{cycle:'MONTHLY',nextDueDate:due+' 12:00:00'}
          })
        })
        if (!response.ok) {
          if (response.status >= 400 && response.status < 500) {
            await admin.from(table).update({estado:'RECUSADO'}).eq('id',trial.id)
          }
          throw new HttpError(502,'Asaas Sandbox respondeu HTTP '+response.status+'. Confira a configuração.')
        }
        const checkout = await response.json()
        if (!checkout.id || typeof checkout.id !== 'string') throw new Error()
        const {error: saved} = await admin.from(table).update({estado:'AGUARDANDO',checkout_id:checkout.id}).eq('id',trial.id).select('id').single()
        if (saved) throw new Error()
      } catch (e) {
        if (e instanceof HttpError) throw e
        throw new HttpError(502,'Resultado incerto. Confira o Sandbox antes de repetir.')
      }
    } else if (action !== 'status') throw new HttpError(400,'Ação inválida.')
    const {data: trials,error} = await admin.from(table).select('id,criado_em,checkout_id,estado').eq('gestor',user.id).order('criado_em',{ascending:false}).limit(10)
    if (error) throw new HttpError(500,'Falha ao consultar testes.')
    return jsonResponse({keyReady,hookReady,trials,webhook:url+'/functions/v1/asaas-teste-webhook'},200,req)
  } catch (e) { return errorResponse(e,req) }
})
