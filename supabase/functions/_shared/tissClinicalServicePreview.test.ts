import { TISS_PACKAGED_XSD_VERSIONS } from './tissSchemaAvailability.mjs'
import { tissServiceMatrix } from './tissWebserviceCatalog.mjs'
import { simulateClinicalWebservice } from './tissClinicalServicePreview.ts'
import { requestClinicalCancellation, requestClinicalDocument } from './tissClinicalServiceRequests.ts'

for (const version of TISS_PACKAGED_XSD_VERSIONS) {
  Deno.test(`Catálogo TISS ${version}: dez serviços têm simulação local`, () => {
    const services = Object.values(tissServiceMatrix(version)).filter(item => item.localGeneration)
    if (services.length !== 10) throw new Error('Catálogo de simulações divergente')
  })
  for (const service of ['recurso_glosa', 'solicitacao_demonstrativo_retorno', 'status_recurso_glosa', 'lote_guias', 'elegibilidade', 'status_autorizacao', 'status_protocolo', 'solicitacao_procedimento', 'cancelamento_guia', 'envio_documentos']) {
    Deno.test(`Simulação TISS ${version}: ${service} valida sem transporte`, () => {
      const result = simulateClinicalWebservice(version, service)
      if (!result.validated || result.transmitido !== false || !result.xml.includes('<tiss:hash>')) throw new Error('Simulação inválida')
      if (['elegibilidade', 'status_autorizacao'].includes(service) && result.xml.includes('<tiss:nomeBeneficiario>')) throw new Error('Nome não permitido no XSD 4.x')
    })
  }
}

Deno.test('Cancelamento ambíguo e documento não Base64 falham antes do XML', () => {
  const config = { versao_padrao: '4.01.00', auth_type: 'NONE', codigo_prestador_operadora: '123456' }
  for (const invalid of [
    () => requestClinicalCancellation(config, '000000', { numero_lote: '1', guias: [{ tipo_guia: '2', numero_guia_prestador: '2' }] }),
    () => requestClinicalDocument(config, '000000', { documento_base64: 'data:image/png;base64,test' }),
  ]) {
    let rejected = false
    try { invalid() } catch { rejected = true }
    if (!rejected) throw new Error('Dados inválidos deveriam ser rejeitados.')
  }
})
