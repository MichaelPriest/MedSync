import { requestDemonstrative, requestStatusProtocol } from './tissRequests.ts'
import {
  assertTissPayloadBeforeTransport,
  validateTiss401Payload,
} from './tissSchemaValidation.ts'

const assert = (condition: unknown, message: string) => {
  if (!condition) throw new Error(message)
}

const portoConfig = {
  integration_provider: 'DIRECT',
  versao_padrao: '4.01.00',
  auth_type: 'BASIC',
  basic_auth_mode: 'TISS_HEADER',
  login: 'usuario-teste',
  senha: '0123456789abcdef0123456789abcdef',
  codigo_prestador_operadora: '00542600-15',
}

Deno.test('TISS 4.01: status de protocolo gerado pelo MedSync valida no XSD ANS', () => {
  const xml = requestStatusProtocol(portoConfig, '000582', '1234567890')
  const result = validateTiss401Payload(xml)
  assert(result.validated, 'XML deveria ser validado pelo XSD 4.01.00.')
  assert(result.version === '4.01.00', 'Versão validada deveria ser 4.01.00.')
  assert(result.schema === 'tissWebServicesV4_01_00.xsd', 'Schema de WebServices 4.01.00 deveria ser usado.')
  assert(result.root?.endsWith('solicitacaoStatusProtocoloWS'), 'Wrapper TISS inesperado.')
})

Deno.test('TISS 4.01: solicitação de análise de conta valida no XSD ANS', () => {
  const request = requestDemonstrative(portoConfig, '000582', {
    tipo: 'ANALISE_CONTA',
    protocolos: ['12345678', '87654321'],
  })
  const result = validateTiss401Payload(request.xml)
  assert(result.validated, 'Solicitação de análise deveria validar no XSD 4.01.00.')
  assert(result.root?.endsWith('solicitacaoDemonstrativoRetornoWS'), 'Wrapper de demonstrativo inesperado.')
})

Deno.test('TISS 4.01: solicitação de pagamento por competência valida no XSD ANS', () => {
  const request = requestDemonstrative(portoConfig, '000582', {
    tipo: 'PAGAMENTO',
    tipo_demonstrativo: '1',
    competencia: '2026-09',
  })
  assert(request.xml.includes('<tiss:competencia>202609</tiss:competencia>'), 'Competência deve ser serializada como AAAAMM no XML TISS.')
  assert(!request.xml.includes('<tiss:competencia>2026-09</tiss:competencia>'), 'Formato visual AAAA-MM não pode ser enviado ao webservice TISS.')
  const result = validateTiss401Payload(request.xml)
  assert(result.validated, 'Solicitação de pagamento deveria validar no XSD 4.01.00.')
})

Deno.test('TISS: competência inválida é bloqueada antes de gerar o demonstrativo', () => {
  let rejected = false
  try {
    requestDemonstrative(portoConfig, '000582', {
      tipo: 'PAGAMENTO',
      tipo_demonstrativo: '1',
      competencia: '2026-13',
    })
  } catch (error) {
    rejected = /competência inválida/i.test(String((error as Error)?.message || ''))
  }
  assert(rejected, 'Competência com mês fora de 01 a 12 deveria ser rejeitada.')
})

Deno.test('TISS 4.01: XML estruturalmente inválido é bloqueado antes do transporte', () => {
  const valid = requestStatusProtocol(portoConfig, '000582', '1234567890')
  const invalid = valid.replace(/<tiss:numeroProtocolo>[^<]+<\/tiss:numeroProtocolo>/, '')
  let rejected = false
  try {
    assertTissPayloadBeforeTransport(portoConfig, invalid)
  } catch (error) {
    rejected = /inválido conforme o XSD oficial da ANS/i.test(String((error as Error)?.message || ''))
  }
  assert(rejected, 'XML inválido deveria ser rejeitado antes do transporte.')
})

Deno.test('TISS 4.01: versão do XML divergente da configuração é bloqueada', () => {
  const valid = requestStatusProtocol(portoConfig, '000582', '1234567890')
  const mismatched = valid.replace('<tiss:Padrao>4.01.00</tiss:Padrao>', '<tiss:Padrao>4.03.00</tiss:Padrao>')
  let rejected = false
  try {
    assertTissPayloadBeforeTransport(portoConfig, mismatched)
  } catch (error) {
    rejected = /incompatível com a integração configurada/i.test(String((error as Error)?.message || ''))
  }
  assert(rejected, 'Versão TISS divergente deveria ser rejeitada.')
})

Deno.test('outras versões TISS continuam sem bloqueio por schema 4.01', () => {
  const result = assertTissPayloadBeforeTransport(
    { versao_padrao: '4.03.00' },
    '<root><Padrao>4.03.00</Padrao></root>',
  )
  assert(!result.validated, 'Versões diferentes de 4.01.00 não devem usar o XSD 4.01.00.')
  assert(result.version === '4.03.00', 'Versão deveria ser preservada.')
})
