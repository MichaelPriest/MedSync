// Single source for frontend and Edge. Catalogued does not mean enabled by an operator.
// Request/response roots are from tissWebServicesV4_01_00.xsd and V4_03_00.xsd.
import { TISS_PACKAGED_XSD_VERSIONS, TISS_PACKAGED_WSDL_VERSIONS } from './tissSchemaAvailability.mjs'
export { TISS_PACKAGED_XSD_VERSIONS, TISS_PACKAGED_WSDL_VERSIONS }

const entries = [
  ['RECURSO_GLOSA', 'recurso_glosa', 'tissRecursoGlosa', 'loteRecursoGlosaWS', 'protocoloRecebimentoRecursoWS', 'enviar_recurso_glosa', 'recurso_glosa'],
  ['SOLICITACAO_DEMONSTRATIVO_RETORNO', 'solicitacao_demonstrativo_retorno', 'tissSolicitacaoDemonstrativoRetorno', 'solicitacaoDemonstrativoRetornoWS', 'demonstrativoRetornoWS', 'solicitar_demonstrativo_retorno', 'solicitacao_demonstrativo'],
  ['STATUS_RECURSO_GLOSA', 'status_recurso_glosa', 'tissSolicitacaoStatusRecursoGlosa', 'solicitacaoStatusRecursoGlosaWS', 'situacaoProtocoloRecursoWS', 'consultar_status_recurso', 'status_recurso_glosa'],
  ['LOTE_GUIAS', 'lote_guias', 'tissLoteGuias', 'loteGuiasWS', 'protocoloRecebimentoWS', 'enviar_lote_clinica', 'lote_guias'],
  ['STATUS_PROTOCOLO', 'status_protocolo', 'tissSolicitacaoStatusProtocolo', 'solicitacaoStatusProtocoloWS', 'situacaoProtocoloWS', 'consultar_status_protocolo', 'status_protocolo'],
  ['ELEGIBILIDADE', 'elegibilidade', 'tissVerificaElegibilidade', 'pedidoElegibilidadeWS', 'respostaElegibilidadeWS', 'verificar_elegibilidade', 'elegibilidade'],
  ['STATUS_AUTORIZACAO', 'status_autorizacao', 'tissSolicitacaoStatusAutorizacao', 'solicitacaoStatusAutorizacaoWS', 'situacaoAutorizacaoWS', 'consultar_status_autorizacao', 'status_autorizacao'],
  ['SOLICITACAO_PROCEDIMENTO', 'solicitacao_procedimento', 'tissSolicitacaoProcedimento', 'solicitacaoProcedimentoWS', 'autorizacaoProcedimentoWS', 'enviar_solicitacao_previa_tiss', null],
  ['CANCELAMENTO_GUIA', 'cancelamento_guia', 'tissCancelaGuia', 'cancelaGuiaWS', 'reciboCancelaGuiaWS', 'enviar_cancelamento_clinica', 'cancelamento'],
  ['LOTE_ANEXO', 'lote_anexo', 'tissLoteAnexo', 'loteAnexoWS', 'protocoloRecebimentoAnexoWS', null, 'lote_anexo'],
  ['ENVIO_DOCUMENTOS', 'envio_documentos', 'tissEnvioDocumentos', 'envioDocumentoWS', 'reciboDocumentosWS', 'enviar_documento_clinica', 'documentos'],
  ['COMUNICACAO_BENEFICIARIO', 'comunicacao_beneficiario', 'tissComunicacaoBeneficiario', 'comunicacaoBeneficiarioWS', 'reciboComunicacaoWS', null, null],
]
export const TISS_WEBSERVICE_IDS = Object.freeze(Object.fromEntries(entries.map(([key, id]) => [key, id])))
export const TISS_WEBSERVICE_CATALOG = Object.freeze(Object.fromEntries(entries.map(([, id, wsdlBase, requestRoot, responseRoot, action, endpointKind]) => [
  id, Object.freeze({ id, wsdlBase, requestRoot, responseRoot, action, endpointKind }),
])))
export const TISS_CLINICAL_VERSIONS = Object.freeze(['4.01.00', '4.02.00', '4.03.00'])
export function tissServiceMetadata(version, service) {
  const definition = Object.hasOwn(TISS_WEBSERVICE_CATALOG, service) ? TISS_WEBSERVICE_CATALOG[service] : null
  if (!definition) return null
  // Preserve existing financial catalog for legacy versions; new entries are scoped to clinical versions.
  const catalogued = TISS_CLINICAL_VERSIONS.includes(version) || entries.slice(0, 3).some((row) => row[1] === service)
  if (!catalogued) return null
  const xsdPackaged = TISS_PACKAGED_XSD_VERSIONS.includes(version)
  return {
    ...definition,
    version,
    wsdl: `${definition.wsdlBase}V${version.replaceAll('.', '_')}.wsdl`,
    wsdlPackaged: TISS_PACKAGED_WSDL_VERSIONS.includes(version),
    wsdlVerified: false,
    xsdPackaged,
    status: !definition.action ? 'catalogado' : xsdPackaged ? 'implementado' : 'xsd_pendente',
    // Operator configuration and actual WSDL/response validation remain separate.
    transportImplemented: Boolean(definition.action),
    // Local generation alone must not be presented as an electronic transmission.
    localGeneration: ['recurso_glosa', 'solicitacao_demonstrativo_retorno', 'status_recurso_glosa', 'lote_guias', 'elegibilidade', 'status_autorizacao', 'status_protocolo', 'solicitacao_procedimento', 'cancelamento_guia', 'envio_documentos'].includes(service),
  }
}
export function tissServiceMatrix(version) {
  return Object.fromEntries(Object.values(TISS_WEBSERVICE_IDS).map((id) => [id, tissServiceMetadata(version, id)]).filter(([, metadata]) => metadata))
}
