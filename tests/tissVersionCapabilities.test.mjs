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
import { TISS_VERSOES_SUPORTADAS } from '../src/utils/tissVersionRegistry.js'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('matriz cobre todas as versões suportadas a partir de 4.01.00', () => {
  assert.deepEqual(MATRIZ_COMPATIBILIDADE_TISS.map((item) => item.versao), TISS_VERSOES_SUPORTADAS)
  assert.equal(obterCapacidadesVersaoTiss('4.03.00')?.perfil, 'vigente')
})

test('4.02.00 cataloga os três webservices financeiros exigidos', () => {
  assert.equal(
    obterWsdlTiss('4.02.00', TISS_SERVICOS_WEBSERVICE.RECURSO_GLOSA),
    'tissRecursoGlosaV4_02_00.wsdl',
  )
  assert.equal(
    obterWsdlTiss('3.05.00', TISS_SERVICOS_WEBSERVICE.SOLICITACAO_DEMONSTRATIVO_RETORNO),
    'tissSolicitacaoDemonstrativoRetornoV4_02_00.wsdl',
  )
  assert.equal(
    obterWsdlTiss('3.05.00', TISS_SERVICOS_WEBSERVICE.STATUS_RECURSO_GLOSA),
    'tissSolicitacaoStatusRecursoGlosaV4_02_00.wsdl',
  )
})

test('todas as versões suportadas expõem as capacidades financeiras catalogadas', () => {
  for (const versao of TISS_VERSOES_SUPORTADAS) {
    for (const servico of Object.values(TISS_SERVICOS_WEBSERVICE)) {
      assert.equal(versaoTissSuportaServico(versao, servico), true, `${versao} sem ${servico}`)
    }
  }
})

test('edge requests validam capacidade antes de gerar demonstrativo/recurso', () => {
  const capabilities = read('supabase/functions/_shared/tissCapabilities.ts')
  const requests = read('supabase/functions/_shared/tissRequests.ts')
  assert.match(capabilities, /tissRecursoGlosa/)
  assert.match(capabilities, /tissSolicitacaoDemonstrativoRetorno/)
  assert.match(capabilities, /tissSolicitacaoStatusRecursoGlosa/)
  assert.match(requests, /TISS_WEBSERVICE_CAPABILITIES\.STATUS_RECURSO_GLOSA/)
  assert.match(requests, /TISS_WEBSERVICE_CAPABILITIES\.SOLICITACAO_DEMONSTRATIVO_RETORNO/)
  assert.match(requests, /TISS_WEBSERVICE_CAPABILITIES\.RECURSO_GLOSA/)
})
