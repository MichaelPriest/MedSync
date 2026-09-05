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
    const role = ALLOWED_ROLES.includes(body?.role) ? body.role : 'usuario'

    if (!email || !password) throw new HttpError(400, 'Email e senha são obrigatórios.')
    if (String(password).length < 8) throw new HttpError(400, 'A senha deve ter pelo menos 8 caracteres.')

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

    const { error: profileError } = await supabaseAdmin
      .from('profiles')
      .insert({
        id: userData.user.id,
        tenant_id: tenantId,
        email: normalizedEmail,
        nome_completo: nome_completo || '',
        cargo: cargo || '',
        telefone: telefone || '',
        role,
        status: 'ativo'
      })

    if (profileError) {
      await supabaseAdmin.auth.admin.deleteUser(userData.user.id)
      throw profileError
    }

    return jsonResponse({ success: true, user_id: userData.user.id }, 201, req)
  } catch (error) {
    return errorResponse(error, req)
  }
})
