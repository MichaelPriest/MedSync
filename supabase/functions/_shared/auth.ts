export class HttpError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

export const jsonResponse = (body: unknown, status = 200) => new Response(
  JSON.stringify(body),
  { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
)

export async function requireActiveProfile(req: Request, supabaseAdmin: any) {
  const authHeader = req.headers.get('Authorization') || ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''

  if (!token) throw new HttpError(401, 'Sessão não informada.')

  const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(token)
  if (authError || !authData?.user) throw new HttpError(401, 'Sessão inválida ou expirada.')

  const { data: profile, error: profileError } = await supabaseAdmin
    .from('profiles')
    .select('id, tenant_id, role, status, email')
    .eq('id', authData.user.id)
    .maybeSingle()

  if (profileError) throw profileError
  if (!profile) throw new HttpError(403, 'Perfil de acesso não configurado.')
  if (profile.status && profile.status !== 'ativo') throw new HttpError(403, 'Usuário inativo.')
  if (!profile.tenant_id) throw new HttpError(403, 'Usuário sem organização vinculada.')

  return { user: authData.user, profile }
}

export function requireRole(profile: any, allowedRoles: string[]) {
  if (!allowedRoles.includes(String(profile?.role || ''))) {
    throw new HttpError(403, 'Usuário sem permissão para esta operação.')
  }
}

export const errorResponse = (error: unknown) => {
  const status = error instanceof HttpError ? error.status : 500
  const message = error instanceof Error ? error.message : 'Erro interno.'
  if (status >= 500) console.error(error)
  return jsonResponse({ success: false, error: message }, status)
}
