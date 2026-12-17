export class HttpError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const DEFAULT_ALLOWED_ORIGINS = new Set([
  'https://medsyncconciliacao.vercel.app',
  'https://med-sync-gamma-self.vercel.app',
  'https://med-sync-michael-raimundos-projects.vercel.app',
  'https://med-sync-git-main-michael-raimundos-projects.vercel.app',
  'https://medsync-clinica-dev.onrender.com',
  'https://medsync-clinica-preview.onrender.com',
  'https://medsync-recursos-homologacao.onrender.com',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
])

// Vercel gera hosts imutáveis e aliases de branch para cada deployment.
// Aceitamos somente hosts do projeto med-sync dentro do team do proprietário,
// em vez de liberar *.vercel.app de forma ampla.
const MEDSYNC_VERCEL_PREVIEW_ORIGIN = /^https:\/\/med-sync-[a-z0-9-]+-michael-raimundos-projects\.vercel\.app$/i

const configuredOrigins = () => String(Deno.env.get('ALLOWED_ORIGINS') || '')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean)

export const isAllowedOrigin = (origin: string | null) => {
  if (!origin) return true
  if (DEFAULT_ALLOWED_ORIGINS.has(origin)) return true
  if (MEDSYNC_VERCEL_PREVIEW_ORIGIN.test(origin)) return true
  return configuredOrigins().includes(origin)
}

export const corsHeadersForRequest = (req?: Request) => {
  const origin = req?.headers.get('Origin')?.trim() || ''
  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  }

  if (origin && isAllowedOrigin(origin)) {
    headers['Access-Control-Allow-Origin'] = origin
  }

  return headers
}

// Mantido apenas para compatibilidade interna. Novos handlers devem usar
// corsHeadersForRequest(req) para nunca responder com wildcard.
export const corsHeaders = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Vary': 'Origin',
}

export function assertAllowedOrigin(req: Request) {
  const origin = req.headers.get('Origin')?.trim() || null
  if (!isAllowedOrigin(origin)) {
    throw new HttpError(403, 'Origem não autorizada.')
  }
}

export const jsonResponse = (body: unknown, status = 200, req?: Request) => new Response(
  JSON.stringify(body),
  { status, headers: { ...corsHeadersForRequest(req), 'Content-Type': 'application/json' } }
)

export async function requireActiveProfile(req: Request, supabaseAdmin: any) {
  assertAllowedOrigin(req)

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

export const errorResponse = (error: unknown, req?: Request) => {
  const declaredStatus = Number((error as any)?.status)
  const status = error instanceof HttpError
    ? error.status
    : Number.isInteger(declaredStatus) && declaredStatus >= 400 && declaredStatus <= 599
      ? declaredStatus
      : 500
  const message = error instanceof Error ? error.message : 'Erro interno.'
  if (status >= 500) console.error(error)
  return jsonResponse({ success: false, error: message }, status, req)
}
