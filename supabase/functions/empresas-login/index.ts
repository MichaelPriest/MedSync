import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { assertAllowedOrigin, corsHeadersForRequest, errorResponse, HttpError, jsonResponse, requireActiveProfile } from '../_shared/auth.ts'

const url = Deno.env.get('SUPABASE_URL')!
const anon = Deno.env.get('SUPABASE_ANON_KEY')!
const options = { auth: { autoRefreshToken: false, persistSession: false } }
const address = (owner: string, tenant: string) => `ms-${owner}@${tenant}.delegado.invalid`

Deno.serve(async req => {
  try {
    assertAllowedOrigin(req)
    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeadersForRequest(req) })
    if (req.method !== 'POST') throw new HttpError(405, 'Método inválido.')
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, options)
    const { user } = await requireActiveProfile(req, admin)
    if (user.app_metadata?.medsync_owner) throw new HttpError(403, 'Use a conta principal.')
    const authorization = req.headers.get('Authorization')!
    // requireActiveProfile valida o token com Auth antes da leitura da sessão.
    const encoded = authorization.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const claims = JSON.parse(atob(encoded))
    if (!claims.session_id || claims.sub !== user.id) throw new HttpError(403, 'Sessão inválida.')
    const { data, error } = await admin.rpc('medsync_empresas_login', { p_owner: user.id, p_session: claims.session_id })
    if (error) throw new HttpError(503, 'Erro ao consultar empresas.')
    if (!data?.some((row: { principal: boolean }) => row.principal)) throw new HttpError(403, 'Acesso indisponível.')
    const { action, empresa, email, role } = await req.json()
    if (user.factors?.some((factor: { status: string }) => factor.status === 'verified') && claims.aal !== 'aal2') throw new HttpError(403, 'Confirme o segundo fator.')
    if (action === 'grant' || action === 'revoke') {
      const caller = createClient(url, anon, { ...options, global: { headers: { Authorization: authorization } } })
      const { data: access } = await caller.from('current_platform_access').select('is_platform_admin').maybeSingle()
      if (!access?.is_platform_admin) throw new HttpError(403, 'Acesso restrito.')
      const { data: owner } = await admin.from('profiles').select('id,tenant_id,nome_completo,status').eq('email', String(email).trim().toLowerCase()).single()
      const { data: target } = await admin.from('tenants').select('id').eq('id', empresa).single()
      if (!owner || !target || owner.tenant_id === target.id) throw new HttpError(400, 'Confira a conta principal e a empresa adicional.')
      const { data: identity } = await admin.auth.admin.getUserById(owner.id)
      if (!identity.user || identity.user.app_metadata.medsync_owner || identity.user.email !== String(email).trim().toLowerCase()) throw new HttpError(400, 'Conta principal inválida.')
      const alias = address(owner.id, target.id)
      if (action === 'revoke') {
        const { data: linked } = await admin.from('profiles').select('id').eq('email', alias).eq('tenant_id', target.id).single()
        if (!linked) throw new HttpError(404, 'Vínculo não encontrado.')
        const { data: account } = await admin.auth.admin.getUserById(linked.id)
        if (account.user?.app_metadata.medsync_owner !== owner.id) throw new HttpError(403, 'Vínculo inválido.')
        const { error: disabled } = await admin.from('profiles').update({status:'inativo'}).eq('id', linked.id).select('id').single()
        if (disabled) throw new HttpError(409, 'Falha ao desativar o perfil.')
        const { error: banned } = await admin.auth.admin.updateUserById(linked.id, { ban_duration: '876000h' })
        if (banned) throw new HttpError(409, 'Perfil desativado. Confira o bloqueio no Auth.')
      } else {
        if (!['usuario','financeiro','admin_grupo'].includes(role) || owner.status !== 'ativo' || !identity.user.email_confirmed_at) throw new HttpError(400, 'Confira o perfil e a confirmação do e-mail.')
        const { error: created } = await admin.auth.admin.createUser({
          email: alias, email_confirm: true,
          user_metadata: { nome_completo: owner.nome_completo },
          app_metadata: { tenant_id: target.id, role, medsync_owner: owner.id }
        })
        if (created) throw new HttpError(409, 'Não foi possível criar o vínculo. Confira se já existe.')
      }
      return jsonResponse({ ok: true }, 200, req)
    }
    const choice = data.find((row: { empresa: string }) => row.empresa === empresa)
    if (action !== 'select' || !choice || choice.principal) throw new HttpError(403, 'Empresa não autorizada.')
    const { data: link, error: failed } = await admin.auth.admin.generateLink({ type: 'magiclink', email: address(user.id, choice.empresa) })
    if (failed || link.user.id !== choice.perfil || link.user.app_metadata.medsync_owner !== user.id) throw new HttpError(403, 'Vínculo indisponível.')
    const client = createClient(url, anon, options)
    const { data: auth, error: denied } = await client.auth.verifyOtp({ token_hash: link.properties.hashed_token, type: 'email' })
    if (denied || !auth.session || auth.user?.id !== choice.perfil) throw new HttpError(403, 'Falha ao abrir empresa.')
    const response = jsonResponse({ access_token: auth.session.access_token, refresh_token: auth.session.refresh_token }, 200, req)
    response.headers.set('Cache-Control', 'no-store')
    return response
  } catch (err) { return errorResponse(err, req) }
})
