import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { assertAllowedOrigin, corsHeadersForRequest, errorResponse, HttpError, jsonResponse, requireActiveProfile, requireRole } from '../_shared/auth.ts'

const ADMIN_ROLES = ['admin_grupo']
const ALLOWED_ROLES = ['usuario', 'admin_grupo']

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
    const { profile: requester } = await requireActiveProfile(req, supabaseAdmin)
    requireRole(requester, ADMIN_ROLES)

    const body = await req.json()
    const { email, password, nome_completo, cargo, telefone } = body
    const avatarUrl = body?.avatar_url == null ? null : String(body.avatar_url).trim()
    const role = ALLOWED_ROLES.includes(body?.role) ? body.role : 'usuario'

    if (!email || !password) throw new HttpError(400, 'Email e senha são obrigatórios.')
    if (String(password).length < 8) throw new HttpError(400, 'A senha deve ter pelo menos 8 caracteres.')
    if (avatarUrl && !/^data:image\/(?:jpeg|png|webp);base64,/i.test(avatarUrl)) throw new HttpError(400, 'Formato de foto inválido.')
    if (avatarUrl && avatarUrl.length > 1500000) throw new HttpError(400, 'A foto do usuário é muito grande.')

    const normalizedEmail = String(email).trim().toLowerCase()
    const tenantId = requester.tenant_id

    const { data: existingProfile, error: existingProfileError } = await supabaseAdmin
      .from('profiles')
      .select('id')
      .eq('email', normalizedEmail)
      .maybeSingle()

    if (existingProfileError) throw existingProfileError
    if (existingProfile) throw new HttpError(409, 'Já existe um usuário com este email.')

    const { data: userData, error: userError } = await supabaseAdmin.auth.admin.createUser({
      email: normalizedEmail,
      password,
      email_confirm: true,
      user_metadata: {
        nome_completo: nome_completo || '',
        cargo: cargo || '',
        telefone: telefone || ''
      },
      app_metadata: {
        tenant_id: tenantId,
        role
      }
    })

    if (userError || !userData?.user) throw new HttpError(400, userError?.message || 'Não foi possível criar o usuário.')

    // O trigger on_auth_user_created provisiona o profile junto com auth.users.
    // Aqui apenas completamos os campos administrativos para evitar um segundo INSERT
    // concorrendo com o trigger e causando chave primária duplicada.
    const { data: provisionedProfile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .update({
        nome_completo: nome_completo || '',
        cargo: cargo || '',
        telefone: telefone || '',
        avatar_url: avatarUrl,
        role,
        status: 'ativo',
        tenant_id: tenantId,
        current_tenant_id: tenantId,
        is_tenant_admin: role === 'admin_grupo',
        updated_at: new Date().toISOString()
      })
      .eq('id', userData.user.id)
      .eq('tenant_id', tenantId)
      .select('id')
      .maybeSingle()

    if (profileError || !provisionedProfile) {
      console.error('Falha ao concluir provisionamento do profile:', profileError)
      const { error: rollbackError } = await supabaseAdmin.auth.admin.deleteUser(userData.user.id)
      if (rollbackError) console.error('Falha ao desfazer usuário após erro de profile:', rollbackError)
      throw new HttpError(500, 'Não foi possível concluir o cadastro do usuário.')
    }

    return jsonResponse({ success: true, user_id: userData.user.id }, 201, req)
  } catch (error) {
    return errorResponse(error, req)
  }
})
