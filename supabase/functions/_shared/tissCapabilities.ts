import { assertTissVersion, TISS_DEFAULT_VERSION } from './tiss.ts'

export const TISS_WEBSERVICE_CAPABILITIES = Object.freeze({
  RECURSO_GLOSA: 'recurso_glosa',
  SOLICITACAO_DEMONSTRATIVO_RETORNO: 'solicitacao_demonstrativo_retorno',
  STATUS_RECURSO_GLOSA: 'status_recurso_glosa',
})

const WSDL_BASE: Record<string, string> = Object.freeze({
  [TISS_WEBSERVICE_CAPABILITIES.RECURSO_GLOSA]: 'tissRecursoGlosa',
  [TISS_WEBSERVICE_CAPABILITIES.SOLICITACAO_DEMONSTRATIVO_RETORNO]: 'tissSolicitacaoDemonstrativoRetorno',
  [TISS_WEBSERVICE_CAPABILITIES.STATUS_RECURSO_GLOSA]: 'tissSolicitacaoStatusRecursoGlosa',
})

const versionToken = (version: string) => `V${version.replaceAll('.', '_')}`

export const tissWsdlFor = (versionValue: unknown, service: string) => {
  const version = assertTissVersion(versionValue || TISS_DEFAULT_VERSION)
  const base = WSDL_BASE[service]
  if (!base) throw Object.assign(new Error(`Serviço TISS não catalogado: ${service}.`), { status: 400 })
  return `${base}${versionToken(version)}.wsdl`
}

export const assertTissWebServiceCapability = (versionValue: unknown, service: string) => {
  const version = assertTissVersion(versionValue || TISS_DEFAULT_VERSION)
  const wsdl = tissWsdlFor(version, service)
  return { version, service, wsdl }
}
