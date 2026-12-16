import { assertTissVersion, TISS_DEFAULT_VERSION } from './tiss.ts'
import { TISS_WEBSERVICE_IDS, tissServiceMetadata, tissServiceMatrix, TISS_PACKAGED_XSD_VERSIONS } from './tissWebserviceCatalog.mjs'

export const TISS_WEBSERVICE_CAPABILITIES = TISS_WEBSERVICE_IDS
export { TISS_PACKAGED_XSD_VERSIONS }
export const publicTissWebserviceCatalog = (versions: readonly string[]) => versions.map(version => ({ version, services: tissServiceMatrix(version) }))

export const tissWsdlFor = (versionValue: unknown, service: string) => {
  const version = assertTissVersion(versionValue || TISS_DEFAULT_VERSION)
  const metadata = tissServiceMetadata(version, service)
  if (!metadata) throw Object.assign(new Error(`Serviço TISS não catalogado: ${service} na versão ${version}.`), { status: 400 })
  return metadata.wsdl
}

export const assertTissWebServiceCapability = (versionValue: unknown, service: string) => {
  const version = assertTissVersion(versionValue || TISS_DEFAULT_VERSION)
  const wsdl = tissWsdlFor(version, service)
  return { version, service, wsdl }
}
