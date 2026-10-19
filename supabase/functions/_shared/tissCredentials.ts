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

const UNIT_OVERRIDE_FIELDS = [
  'url_base',
  'url_lote_guias',
  'url_status_protocolo',
  'url_status_autorizacao',
  'url_verifica_elegibilidade',
  'url_recurso_glosa',
  'url_solicitacao_demonstrativo',
  'url_status_recurso_glosa',
  'auth_type',
  'basic_auth_mode',
  'login',
  'senha',
  'api_key',
  'api_key_header',
  'certificado_base64',
  'certificado_senha',
  'oauth_token_url',
  'oauth_client_id',
  'oauth_client_secret',
  'oauth_scope',
  'oauth_audience',
  'oauth_client_auth_method',
  'cnpj_prestador',
  'nome_prestador',
  'codigo_prestador_operadora',
  'codigo_prestador_corpo',
  'prestador_codigos',
  'versao_padrao',
  'versoes_aceitas',
  'timeout_segundos',
  'ativo',
  'sincronizacao_automatica',
  'intervalo_sincronizacao_minutos',
  'tipos_demonstrativos',
  'tipo_demonstrativo_pagamento_auto',
  'ultima_sincronizacao_em',
  'ultima_sincronizacao_status',
  'ultima_sincronizacao_detalhes',
] as const

const hasValue = (value: unknown) => typeof value === 'string'
  ? trim(value).length > 0
  : value !== null && value !== undefined

const hasUnitOverride = (value: unknown) => {
  if (value === null || value === undefined) return false
  if (typeof value === 'string') return trim(value).length > 0
  return true
}

/**
 * Resolve compartilhamento de segredo entre integrações padrão (ex.: grupos de
 * operadoras) sem devolver segredos ao navegador. O provider/canal técnico não
 * é herdado da fonte de credenciais: ele continua pertencendo ao convênio alvo.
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

export async function requireIntegrationUnitForConvenio(admin: any, tenantId: string, convenioId: string, unidadeId: string) {
  const unit = await requireIntegrationUnit(admin, tenantId, unidadeId)
  if (!unit) return null
  const { data, error } = await admin
    .from('convenios_unidades')
    .select('unidade_id')
    .eq('tenant_id', tenantId)
    .eq('convenio_id', convenioId)
    .eq('unidade_id', unidadeId)
    .limit(1)
    .maybeSingle()
  if (error) throw error
  if (!data) throw new HttpError(409, 'A unidade selecionada não está vinculada a este convênio.')
  return unit
}

export async function loadDefaultIntegrationConfig(admin: any, convenioId: string) {
  const { data, error } = await admin
    .from('convenios_integracao')
    .select('*')
    .eq('convenio_id', convenioId)
    .maybeSingle()
  if (error) throw error
  return data || null
}

export async function loadUnitIntegrationOverride(admin: any, tenantId: string, convenioId: string, unidadeId: string) {
  const normalizedUnitId = trim(unidadeId)
  if (!normalizedUnitId) return null
  const { data, error } = await admin
    .from('convenios_integracao_unidades')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('convenio_id', convenioId)
    .eq('unidade_id', normalizedUnitId)
    .maybeSingle()
  if (error) throw error
  return data || null
}

const mergeUnitOverride = (base: any, unitConfig: any) => {
  if (!unitConfig) return { ...base }
  const merged = { ...base }
  for (const field of UNIT_OVERRIDE_FIELDS) {
    if (hasUnitOverride(unitConfig[field])) merged[field] = unitConfig[field]
  }
  // O canal técnico continua pertencendo à configuração padrão da operadora.
  // Segredos/endpoints/identidade podem ser sobrescritos pela unidade.
  merged.id = base.id
  merged.convenio_id = base.convenio_id
  merged.integration_provider = base.integration_provider
  merged.integration_environment = base.integration_environment
  merged.orizon_documentos_enabled = base.orizon_documentos_enabled
  merged.credential_source_integration_id = base.credential_source_integration_id
  return merged
}

/**
 * Resolve a configuração TISS efetiva para uma unidade sem multiplicar linhas em
 * convenios_integracao. A tabela padrão continua 1:1 com o convênio; somente os
 * campos explicitamente sobrescritos em convenios_integracao_unidades ganham
 * prioridade. Ausência de override significa herança integral do padrão.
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
    ? await requireIntegrationUnitForConvenio(admin, tenantId, convenioId, normalizedUnitId)
    : null

  const storedDefault = await loadDefaultIntegrationConfig(admin, convenioId)
  if (!storedDefault) throw new HttpError(404, 'Integração TISS ainda não configurada para este convênio.')
  const resolvedDefault = await resolveSharedIntegrationCredentials(admin, storedDefault)

  const unitConfig = normalizedUnitId
    ? await loadUnitIntegrationOverride(admin, tenantId, convenioId, normalizedUnitId)
    : null
  const resolved = mergeUnitOverride(resolvedDefault, unitConfig)

  return {
    ...resolved,
    _config_scope: unitConfig ? 'UNIT' : 'DEFAULT',
    _requested_unidade_id: normalizedUnitId || null,
    _effective_unidade_id: unitConfig?.unidade_id || null,
    _unit_config_id: unitConfig?.id || null,
    _inherited_from_default: Boolean(normalizedUnitId && !unitConfig),
    _default_integration_id: storedDefault.id,
    _unidade_nome: unit?.nome || null,
  }
}
