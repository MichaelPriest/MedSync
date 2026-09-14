import { HttpError } from './auth.ts'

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
 *
 * Para overrides de unidade, o canal técnico (DIRECT/ORIZON) continua pertencendo
 * ao padrão da operadora. Isso evita uma unidade cair em DIRECT apenas por causa
 * do default da coluna ao criar o registro de credenciais próprio.
 */
export async function resolveSharedIntegrationCredentials(admin: any, config: any) {
  if (!config || typeof config !== 'object') return config
  const sourceId = trim(config.credential_source_integration_id)
  if (!sourceId) return config
  if (sourceId === trim(config.id)) throw new Error('Integração TISS não pode usar a própria configuração como fonte de credenciais.')

  const { data: source, error } = await admin
    .from('convenios_integracao')
    .select('id, integration_provider, integration_environment, orizon_documentos_enabled, login, senha, api_key, certificado_base64, certificado_senha, oauth_client_secret')
    .eq('id', sourceId)
    .maybeSingle()
  if (error) throw error
  if (!source) throw new Error('Fonte compartilhada de credenciais TISS não foi encontrada.')

  const resolved = { ...config }
  for (const field of AUTH_FIELDS) {
    if (!hasValue(resolved[field]) && hasValue(source[field])) resolved[field] = source[field]
  }
  if (trim(config.unidade_id)) {
    resolved.integration_provider = source.integration_provider || resolved.integration_provider || 'DIRECT'
    resolved.integration_environment = source.integration_environment || resolved.integration_environment || 'PRODUCTION'
    resolved.orizon_documentos_enabled = Boolean(source.orizon_documentos_enabled)
  }
  resolved._credential_source_resolved_id = source.id
  return resolved
}

export async function requireIntegrationUnit(admin: any, tenantId: string, unidadeId: string) {
  const id = trim(unidadeId)
  if (!id) return null
  const { data, error } = await admin
    .from('unidades')
    .select('id, tenant_id, nome, cnpj, status')
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (error) throw error
  if (!data) throw new HttpError(404, 'Unidade não encontrada nesta organização.')
  return data
}

export async function loadDefaultIntegrationConfig(admin: any, convenioId: string) {
  const { data, error } = await admin
    .from('convenios_integracao')
    .select('*')
    .eq('convenio_id', convenioId)
    .is('unidade_id', null)
    .maybeSingle()
  if (error) throw error
  return data || null
}

/**
 * Resolve a configuração TISS efetiva para a unidade solicitada.
 *
 * Ordem obrigatória:
 * 1. override específico convenio + unidade;
 * 2. configuração padrão do convênio (unidade_id NULL).
 *
 * Nunca escolhe uma unidade automaticamente. O chamador deve fornecer unidade_id
 * quando o contexto operacional for de uma unidade específica.
 */
export async function loadEffectiveIntegrationConfig({
  admin,
  tenantId,
  convenioId,
  unidadeId = '',
}: {
  admin: any
  tenantId: string
  convenioId: string
  unidadeId?: string | null
}) {
  const normalizedUnitId = trim(unidadeId)
  const unit = normalizedUnitId
    ? await requireIntegrationUnit(admin, tenantId, normalizedUnitId)
    : null

  const defaultConfig = await loadDefaultIntegrationConfig(admin, convenioId)
  let unitConfig: any = null

  if (normalizedUnitId) {
    const { data, error } = await admin
      .from('convenios_integracao')
      .select('*')
      .eq('convenio_id', convenioId)
      .eq('unidade_id', normalizedUnitId)
      .maybeSingle()
    if (error) throw error
    unitConfig = data || null
  }

  const selected = unitConfig || defaultConfig
  if (!selected) {
    throw new HttpError(
      404,
      normalizedUnitId
        ? 'Integração TISS ainda não configurada para esta unidade nem como padrão da operadora.'
        : 'Integração TISS ainda não configurada para este convênio.',
    )
  }

  const resolved = await resolveSharedIntegrationCredentials(admin, selected)
  return {
    ...resolved,
    _config_scope: unitConfig ? 'UNIT' : 'DEFAULT',
    _requested_unidade_id: normalizedUnitId || null,
    _effective_unidade_id: unitConfig?.unidade_id || null,
    _inherited_from_default: Boolean(normalizedUnitId && !unitConfig && defaultConfig),
    _default_integration_id: defaultConfig?.id || null,
    _unidade_nome: unit?.nome || null,
  }
}
