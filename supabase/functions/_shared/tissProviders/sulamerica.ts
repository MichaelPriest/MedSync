const trim = (value: unknown) => String(value ?? '').trim()
const upper = (value: unknown) => trim(value).toUpperCase()

export type SulAmericaEndpointKind = 'lote_guias' | 'status_protocolo'
export type SulAmericaEnvironment = 'HOMOLOG' | 'PRODUCTION'

const ENDPOINTS: Record<SulAmericaEnvironment, Record<SulAmericaEndpointKind, string>> = {
  HOMOLOG: {
    lote_guias: 'https://faturamento-tiss-develop.executivoslab.com.br/tissws/tissLoteGuiasV4.03.00.wsdl',
    status_protocolo: 'https://faturamento-tiss-develop.executivoslab.com.br/tissws/tissSolicitacaoStatusProtocoloV4.03.00.wsdl',
  },
  PRODUCTION: {
    lote_guias: 'https://faturamento-tiss.paas.sulamerica.com.br/tissws/tissLoteGuiasV4.03.00.wsdl',
    status_protocolo: 'https://faturamento-tiss.paas.sulamerica.com.br/tissws/tissSolicitacaoStatusProtocoloV4.03.00.wsdl',
  },
}

export const normalizeSulAmericaEnvironment = (value: unknown): SulAmericaEnvironment =>
  upper(value) === 'PRODUCTION' ? 'PRODUCTION' : 'HOMOLOG'

export const assertSulAmericaVersion = (value: unknown) => {
  const version = trim(value || '4.03.00')
  if (version !== '4.03.00') {
    throw Object.assign(new Error('A integração SulAmérica documentada suporta TISS 4.03.00.'), { status: 400 })
  }
  return version
}

export const isSulAmericaProvider = (config: any) => {
  if (upper(config?.integration_provider) === 'SULAMERICA') return true
  const urls = [config?.url_base, config?.url_lote_guias, config?.url_status_protocolo]
    .map((value) => trim(value).toLowerCase())
  return urls.some((value) =>
    value.includes('faturamento-tiss.paas.sulamerica.com.br')
    || value.includes('faturamento-tiss-develop.executivoslab.com.br')
  )
}

export const isManagedSulAmericaEndpoint = (value: unknown) => {
  try {
    const host = new URL(trim(value)).hostname.toLowerCase()
    return host === 'faturamento-tiss.paas.sulamerica.com.br'
      || host === 'faturamento-tiss-develop.executivoslab.com.br'
  } catch {
    return false
  }
}

export const sulAmericaEndpointPreset = (
  versionInput: unknown,
  environmentInput: unknown,
  kind: SulAmericaEndpointKind,
) => {
  assertSulAmericaVersion(versionInput)
  const environment = normalizeSulAmericaEnvironment(environmentInput)
  return ENDPOINTS[environment][kind]
}

export const sulAmericaBaseUrl = (environmentInput: unknown) => {
  const environment = normalizeSulAmericaEnvironment(environmentInput)
  return environment === 'PRODUCTION'
    ? 'https://faturamento-tiss.paas.sulamerica.com.br/tissws/'
    : 'https://faturamento-tiss-develop.executivoslab.com.br/tissws/'
}
