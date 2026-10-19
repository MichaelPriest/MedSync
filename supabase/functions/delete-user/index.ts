import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { assertAllowedOrigin, corsHeadersForRequest, errorResponse, HttpError, jsonResponse, requireActiveProfile, requireRole } from '../_shared/auth.ts'

const ADMIN_ROLES = ['admin_grupo']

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
    { auth: { autoRefreshToken: false, persistSession: false } }
  )

  try {
    const { user: requesterUser, profile: requester } = await requireActiveProfile(req, supabaseAdmin)
    requireRole(requester, ADMIN_ROLES)

    const { user_id: userId } = await req.json()
    if (!userId) throw new HttpError(400, 'Usuário não informado.')
    if (String(userId) === requesterUser.id) throw new HttpError(400, 'Não é permitido excluir o próprio usuário.')

    const { data: targetProfile, error: targetError } = await supabaseAdmin
      .from('profiles')
      .select('id, tenant_id, role')
      .eq('id', userId)
      .maybeSingle()

    if (targetError) throw targetError
    if (!targetProfile) throw new HttpError(404, 'Usuário não encontrado.')
    if (String(targetProfile.tenant_id) !== String(requester.tenant_id)) {
      throw new HttpError(403, 'Não é permitido excluir usuário de outra organização.')
    }

    const { error: userError } = await supabaseAdmin.auth.admin.deleteUser(userId)
    if (userError) throw userError

    // Caso não exista cascade no schema, garante a limpeza do perfil sem afetar
    // usuários de outros tenants.
    const { error: profileError } = await supabaseAdmin
      .from('profiles')
      .delete()
      .eq('id', userId)
      .eq('tenant_id', requester.tenant_id)

    if (profileError) console.warn('Usuário removido do Auth, mas houve falha ao limpar profile:', profileError.message)

    return jsonResponse({ success: true }, 200, req)
  } catch (error) {
    return errorResponse(error, req)
  }
})
