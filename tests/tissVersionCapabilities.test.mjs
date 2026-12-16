import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  MATRIZ_COMPATIBILIDADE_TISS,
  obterCapacidadesVersaoTiss,
  obterWsdlTiss,
  TISS_SERVICOS_WEBSERVICE,
  versaoTissSuportaServico,
} from '../src/utils/tissVersionCapabilities.js'
import { TISS_PACKAGED_XSD_VERSIONS } from '../supabase/functions/_shared/tissSchemaAvailability.mjs'
import { TISS_VERSOES_SUPORTADAS } from '../src/utils/tissVersionRegistry.js'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('matriz cobre todas as versões suportadas desde 3.05.00', () => {
  assert.deepEqual(MATRIZ_COMPATIBILIDADE_TISS.map((item) => item.versao), TISS_VERSOES_SUPORTADAS)
  assert.equal(obterCapacidadesVersaoTiss('3.05.00')?.perfil, 'legado')
  assert.equal(obterCapacidadesVersaoTiss('4.03.00')?.perfil, 'vigente')
})

test('3.05.00 cataloga os três webservices financeiros exigidos', () => {
  assert.equal(
    obterWsdlTiss('3.05.00', TISS_SERVICOS_WEBSERVICE.RECURSO_GLOSA),
    'tissRecursoGlosaV3_05_00.wsdl',
  )
  assert.equal(
    obterWsdlTiss('3.05.00', TISS_SERVICOS_WEBSERVICE.SOLICITACAO_DEMONSTRATIVO_RETORNO),
    'tissSolicitacaoDemonstrativoRetornoV3_05_00.wsdl',
  )
  assert.equal(
    obterWsdlTiss('3.05.00', TISS_SERVICOS_WEBSERVICE.STATUS_RECURSO_GLOSA),
    'tissSolicitacaoStatusRecursoGlosaV3_05_00.wsdl',
  )
})

test('todas as versões suportadas expõem as capacidades financeiras catalogadas', () => {
  for (const versao of TISS_VERSOES_SUPORTADAS) {
    for (const servico of Object.values(TISS_SERVICOS_WEBSERVICE)) {
      const financeiro = ['recurso_glosa', 'solicitacao_demonstrativo_retorno', 'status_recurso_glosa'].includes(servico)
      const clinica = ['4.01.00', '4.02.00', '4.03.00'].includes(versao)
      assert.equal(versaoTissSuportaServico(versao, servico), financeiro || clinica, `${versao}: ${servico}`)
    }
  }
})

test('edge requests validam capacidade antes de gerar demonstrativo/recurso', () => {
  const capabilities = read('supabase/functions/_shared/tissWebserviceCatalog.mjs')
  const requests = read('supabase/functions/_shared/tissRequests.ts')
  assert.match(capabilities, /tissRecursoGlosa/)
  assert.match(capabilities, /tissSolicitacaoDemonstrativoRetorno/)
  assert.match(capabilities, /tissSolicitacaoStatusRecursoGlosa/)
  assert.match(requests, /TISS_WEBSERVICE_CAPABILITIES\.STATUS_RECURSO_GLOSA/)
  assert.match(requests, /TISS_WEBSERVICE_CAPABILITIES\.SOLICITACAO_DEMONSTRATIVO_RETORNO/)
  assert.match(requests, /TISS_WEBSERVICE_CAPABILITIES\.RECURSO_GLOSA/)
})


test('catálogo clínico distingue implementação, XSD ausente e serviço apenas catalogado', () => {
  const v401 = obterCapacidadesVersaoTiss('4.01.00').servicos
  const v402 = obterCapacidadesVersaoTiss('4.02.00').servicos
  const v403 = obterCapacidadesVersaoTiss('4.03.00').servicos
  assert.equal(Object.keys(v403).length, 12)
  assert.equal(v401.elegibilidade.status, 'implementado')
  assert.equal(v402.elegibilidade.status, TISS_PACKAGED_XSD_VERSIONS.includes('4.02.00') ? 'implementado' : 'xsd_pendente')
  assert.equal(v403.cancelamento_guia.status, 'implementado')
  assert.equal(v403.envio_documentos.transportImplemented, true)
  assert.equal(v403.lote_anexo.status, 'catalogado')
  assert.equal(v403.envio_documentos.requestRoot, 'envioDocumentoWS')
  assert.equal(v403.lote_anexo.wsdlVerified, false)
  for (const version of TISS_PACKAGED_XSD_VERSIONS) {
    const services = obterCapacidadesVersaoTiss(version).servicos
    const xsd = read(`schemas/tiss/${version}/tissWebServicesV${version.replaceAll('.', '_')}.xsd`)
    for (const service of Object.values(services)) {
      assert.ok(xsd.includes(`<element name="${service.requestRoot}">`), service.requestRoot)
      assert.ok(xsd.includes(`<element name="${service.responseRoot}">`), service.responseRoot)
    }
  }
})

test('validação clínica de XML não chama transporte nem persiste dados', () => {
  const edge = read('supabase/functions/integracao-tiss/index.ts')
  const block = edge.split("if (action === 'validar_xml_webservice_clinica')")[1].split("if (action === 'simular_webservice_clinica')")[0]
  assert.match(block, /assertTissPayloadBeforeTransport/)
  assert.match(block, /transmitido: false/)
  assert.doesNotMatch(block, /fetchTiss|endpointFor|persistIncomingXml|\.insert\(|\.update\(/)
})
