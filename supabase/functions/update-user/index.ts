import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { assertAllowedOrigin, corsHeadersForRequest, errorResponse, HttpError, jsonResponse, requireActiveProfile, requireRole } from '../_shared/auth.ts'

const ADMIN_ROLES = ['admin_grupo']
const ALLOWED_ROLES = ['usuario', 'admin_grupo']
const ALLOWED_STATUS = ['ativo', 'inativo']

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
  const supabaseAdmin = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', { auth: { autoRefreshToken: false, persistSession: false } })
  try {
    const { user: requesterUser, profile: requester } = await requireActiveProfile(req, supabaseAdmin)
    requireRole(requester, ADMIN_ROLES)
    const body = await req.json()
    const userId = String(body?.user_id || '').trim()
    if (!userId) throw new HttpError(400, 'Usuário não informado.')
    const { data: targetProfile, error: targetError } = await supabaseAdmin.from('profiles').select('id, tenant_id, role, status').eq('id', userId).maybeSingle()
    if (targetError) throw targetError
    if (!targetProfile) throw new HttpError(404, 'Usuário não encontrado.')
    if (String(targetProfile.tenant_id) !== String(requester.tenant_id)) throw new HttpError(403, 'Não é permitido alterar usuário de outra organização.')
    const requestedRole = body?.role == null ? undefined : String(body.role)
    const requestedStatus = body?.status == null ? undefined : String(body.status)
    if (requestedRole !== undefined && !ALLOWED_ROLES.includes(requestedRole)) throw new HttpError(400, 'Função de usuário inválida.')
    if (requestedStatus !== undefined && !ALLOWED_STATUS.includes(requestedStatus)) throw new HttpError(400, 'Status de usuário inválido.')
    if (userId === requesterUser.id) {
      if (requestedRole !== undefined && requestedRole !== requester.role) throw new HttpError(400, 'Não é permitido alterar a própria função administrativa.')
      if (requestedStatus !== undefined && requestedStatus !== 'ativo') throw new HttpError(400, 'Não é permitido inativar o próprio usuário.')
    }
    const updateData: Record<string, unknown> = { updated_at: new Date().toISOString() }
    if (body?.nome_completo !== undefined) updateData.nome_completo = String(body.nome_completo || '').trim()
    if (body?.cargo !== undefined) updateData.cargo = String(body.cargo || '').trim()
    if (body?.telefone !== undefined) updateData.telefone = String(body.telefone || '').trim()
    if (body?.avatar_url !== undefined) {
      const avatarUrl = body.avatar_url == null ? '' : String(body.avatar_url).trim()
      if (avatarUrl && !/^data:image\/(?:jpeg|png|webp);base64,/i.test(avatarUrl)) throw new HttpError(400, 'Formato de foto inválido.')
      if (avatarUrl && avatarUrl.length > 1500000) throw new HttpError(400, 'A foto do usuário é muito grande.')
      updateData.avatar_url = avatarUrl || null
    }
    if (requestedRole !== undefined) updateData.role = requestedRole
    if (requestedStatus !== undefined) updateData.status = requestedStatus
    const { data: updatedProfile, error: updateError } = await supabaseAdmin.from('profiles').update(updateData).eq('id', userId).eq('tenant_id', requester.tenant_id).select('id, tenant_id, email, nome_completo, cargo, telefone, avatar_url, role, status, updated_at').single()
    if (updateError) throw updateError
    const { error: authUpdateError } = await supabaseAdmin.auth.admin.updateUserById(userId, { app_metadata: { tenant_id: requester.tenant_id, role: requestedRole ?? targetProfile.role } })
    if (authUpdateError) throw authUpdateError
    return jsonResponse({ success: true, profile: updatedProfile }, 200, req)
  } catch (error) { return errorResponse(error, req) }
})
