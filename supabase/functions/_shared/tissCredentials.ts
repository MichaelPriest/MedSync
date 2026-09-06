const trim = (value: unknown) => String(value ?? '').trim()

const AUTH_FIELDS = [
  'login',
  'senha',
  'api_key',
  'certificado_base64',
  'certificado_senha',
  'oauth_client_secret',
] as const

const hasValue = (value: unknown) => typeof value === 'string'
  ? trim(value).length > 0
  : value !== null && value !== undefined

/**
 * Resolve credenciais compartilhadas sem devolvê-las ao navegador e sem duplicar
 * segredos no banco. Campos cadastrados diretamente na integração sempre têm
 * precedência; a fonte é usada apenas como fallback para campos vazios.
 */
export async function resolveSharedIntegrationCredentials(admin: any, config: any) {
  if (!config || typeof config !== 'object') return config
  const sourceId = trim(config.credential_source_integration_id)
  if (!sourceId) return config
  if (sourceId === trim(config.id)) throw new Error('Integração TISS não pode usar a própria configuração como fonte de credenciais.')

  const { data: source, error } = await admin
    .from('convenios_integracao')
    .select('id, login, senha, api_key, certificado_base64, certificado_senha, oauth_client_secret')
    .eq('id', sourceId)
    .maybeSingle()
  if (error) throw error
  if (!source) throw new Error('Fonte compartilhada de credenciais TISS não foi encontrada.')

  const resolved = { ...config }
  for (const field of AUTH_FIELDS) {
    if (!hasValue(resolved[field]) && hasValue(source[field])) resolved[field] = source[field]
  }
  resolved._credential_source_resolved_id = source.id
  return resolved
}
