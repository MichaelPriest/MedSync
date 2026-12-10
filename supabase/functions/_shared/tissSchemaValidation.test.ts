import { buildClinicalLotTissXml } from './tissClinicalLotRequest.ts'
import { requestDemonstrative, requestStatusProtocol } from './tissRequests.ts'
import {
  assertTissPayloadBeforeTransport,
  validateTiss401Payload,
  validateTiss402Payload,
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
  codigo_prestador_corpo: '00542600',
}

Deno.test('TISS 4.01: status de protocolo gerado pelo MedSync valida no XSD ANS', () => {
  const xml = requestStatusProtocol(portoConfig, '000582', '1234567890')
  const result = validateTiss401Payload(xml)
  assert(result.validated, 'XML deveria ser validado pelo XSD 4.01.00.')
  assert(result.version === '4.01.00', 'Versão validada deveria ser 4.01.00.')
  assert(result.schema === 'tissWebServicesV4_01_00.xsd', 'Schema de WebServices 4.01.00 deveria ser usado.')
  assert(result.root?.endsWith('solicitacaoStatusProtocoloWS'), 'Wrapper TISS inesperado.')
})

Deno.test('TISS Porto: separa identidade do cabeçalho e dadosPrestador financeiro', () => {
  const request = requestDemonstrative(portoConfig, '000582', {
    tipo: 'ANALISE_CONTA',
    protocolos: ['12345678'],
  })
  assert(
    request.xml.includes('<tiss:origem><tiss:identificacaoPrestador><tiss:codigoPrestadorNaOperadora>00542600-15</tiss:codigoPrestadorNaOperadora>'),
    'Cabeçalho Porto deve manter a identidade homologada com sufixo.',
  )
  assert(
    request.xml.includes('<tiss:dadosPrestador><tiss:codigoPrestadorNaOperadora>00542600</tiss:codigoPrestadorNaOperadora></tiss:dadosPrestador>'),
    'Corpo financeiro Porto deve usar o código contratual base.',
  )
  assert(
    !request.xml.includes('<tiss:dadosPrestador><tiss:codigoPrestadorNaOperadora>00542600-15</tiss:codigoPrestadorNaOperadora></tiss:dadosPrestador>'),
    'Código de autenticação Porto não pode ser reutilizado em dadosPrestador quando houver identidade contratual configurada.',
  )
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
    rejected = /inválido conforme o XSD de referência da ANS/i.test(String((error as Error)?.message || ''))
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

Deno.test('TISS 4.01: SP/SADT separa procedimento e outra despesa e valida no XSD ANS', () => {
  const generated = buildClinicalLotTissXml({
    config: {
      integration_provider: 'DIRECT',
      versao_padrao: '4.01.00',
      auth_type: 'NONE',
      codigo_prestador_operadora: '123456',
      nome_prestador: 'Clinica Teste',
    },
    operatorAns: '005711',
    lot: {
      numero_lote: '000000000001',
      versao_tiss: '4.01.00',
    },
    channel: 'portal_xml',
    guides: [{
      guide: {
        tipo_guia: 'SP_SADT',
        numero_guia_prestador: '123456',
        versao_tiss: '4.01.00',
      },
      attendance: {
        atendimento_rn: false,
        carater_atendimento: '1',
        tiss_tipo_atendimento: '04',
        tiss_indicador_acidente: '9',
        tiss_regime_atendimento: '01',
        data_entrada: '2026-09-25T12:00:00Z',
      },
      beneficiary: {
        numero_carteira: '1234567890',
      },
      professional: {
        nome: 'Medico Teste',
        codigo_conselho_ans: '06',
        numero_conselho: '12345',
        uf_conselho: 'SP',
        cbo: '225125',
      },
      authorization: null,
      unit: {
        nome: 'Clinica Teste',
        cnes: '1234567',
      },
      items: [
        {
          sequencia: 1,
          tipo_lancamento: 'procedimento',
          codigo_tabela: '22',
          codigo_procedimento: '10101012',
          descricao: 'DESCRICAO MUITO LONGA '.repeat(12),
          data_execucao: '2026-09-25T12:00:00Z',
          quantidade: 1,
          valor_unitario: 100,
          valor_total: 100,
          reducao_acrescimo: 1,
          via_acesso: '1',
          tecnica_utilizada: '1',
          metadata: { hora_final: '12:05' },
        },
        {
          sequencia: 3,
          tipo_lancamento: 'procedimento',
          codigo_tabela: '22',
          codigo_procedimento: '10101013',
          descricao: 'PROCEDIMENTO ANTERIOR',
          data_execucao: '2026-09-24T10:00:00Z',
          quantidade: 1,
          valor_unitario: 0,
          valor_total: 0,
          reducao_acrescimo: 1,
          via_acesso: '1',
          tecnica_utilizada: '1',
          metadata: { hora_final: '10:05' },
        },
        {
          sequencia: 4,
          tipo_lancamento: 'outra_despesa',
          tipo_despesa: 'taxa_aluguel',
          codigo_despesa: '07',
          codigo_tabela: '18',
          codigo_procedimento: '60023385',
          descricao: 'TAXA DE SALA ANTERIOR',
          data_execucao: '2026-09-24T09:30:00Z',
          quantidade: 1,
          unidade_medida: '036',
          valor_unitario: 0,
          valor_total: 0,
          reducao_acrescimo: 1,
          metadata: { hora_final: '09:40' },
        },
        {
          sequencia: 2,
          tipo_lancamento: 'outra_despesa',
          tipo_despesa: 'taxa_aluguel',
          codigo_despesa: '07',
          codigo_tabela: '18',
          codigo_procedimento: '60023384',
          descricao: 'TAXA POR USO DE SALA DE PROCEDIMENTO AMBULATORIAL',
          data_execucao: '2026-09-25T12:10:00Z',
          quantidade: 1,
          unidade_medida: '036',
          valor_unitario: 50,
          valor_total: 50,
          reducao_acrescimo: 1,
          metadata: {
            hora_final: '12:20',
            registro_anvisa: '123456789012345',
            referencia_fabricante: 'REF-FAB-001',
            autorizacao_funcionamento: 'AFE-001',
          },
        },
      ],
    }],
  })

  assert(generated.xml.includes('<ans:procedimentosExecutados>'), 'Procedimento deveria estar no bloco de procedimentos executados.')
  const proceduresXml = generated.xml.match(/<ans:procedimentosExecutados>([\s\S]*?)<\/ans:procedimentosExecutados>/)?.[1] || ''
  const procedureDates = [...proceduresXml.matchAll(/<ans:dataExecucao>(\d{4}-\d{2}-\d{2})<\/ans:dataExecucao>/g)].map((match) => match[1])
  assert(procedureDates.join(',') === '2026-09-24,2026-09-25', 'Procedimentos precisam ser gerados em ordem cronológica, independentemente da ordem original dos lançamentos.')
  const description = proceduresXml.match(/<ans:descricaoProcedimento>([^<]*)<\/ans:descricaoProcedimento>/)?.[1] || ''
  assert(Array.from(description).length <= 150, 'Descrição do procedimento deve respeitar st_texto150 do XSD ANS.')
  assert(generated.xml.includes('<ans:outrasDespesas>'), 'Despesa deveria estar no bloco de outras despesas.')
  const expensesXml = generated.xml.match(/<ans:outrasDespesas>([\s\S]*?)<\/ans:outrasDespesas>/)?.[1] || ''
  const expenseDates = [...expensesXml.matchAll(/<ans:dataExecucao>(\d{4}-\d{2}-\d{2})<\/ans:dataExecucao>/g)].map((match) => match[1])
  assert(expenseDates.join(',') === '2026-09-24,2026-09-25', 'Outras despesas também precisam respeitar a ordem cronológica.')
  assert(generated.xml.includes('<ans:codigoDespesa>07</ans:codigoDespesa>'), 'Código TISS 25 da taxa/aluguel deveria ser 07.')
  assert(generated.xml.includes('<ans:unidadeMedida>036</ans:unidadeMedida>'), 'Unidade TISS 60 deveria ser preservada.')
  assert(generated.xml.includes('<ans:horaFinal>12:05:00</ans:horaFinal>'), 'Hora final do procedimento deveria ser normalizada para st_hora TISS.')
  assert(generated.xml.includes('<ans:viaAcesso>1</ans:viaAcesso>'), 'Via de acesso do procedimento deveria ser serializada.')
  assert(generated.xml.includes('<ans:tecnicaUtilizada>1</ans:tecnicaUtilizada>'), 'Técnica utilizada deveria ser serializada.')
  assert(generated.xml.includes('<ans:horaFinal>12:20:00</ans:horaFinal>'), 'Hora final da outra despesa deveria ser normalizada para st_hora TISS.')
  assert(generated.xml.includes('<ans:registroANVISA>123456789012345</ans:registroANVISA>'), 'Registro ANVISA deveria ser serializado.')
  assert(generated.xml.includes('<ans:codigoRefFabricante>REF-FAB-001</ans:codigoRefFabricante>'), 'Referência do fabricante deveria ser serializada.')
  assert(generated.xml.includes('<ans:autorizacaoFuncionamento>AFE-001</ans:autorizacaoFuncionamento>'), 'Autorização de funcionamento deveria ser serializada.')
  assert(generated.xml.includes('<ans:valorProcedimentos>100.00</ans:valorProcedimentos>'), 'Total de procedimentos incorreto.')
  assert(generated.xml.includes('<ans:valorTaxasAlugueis>50.00</ans:valorTaxasAlugueis>'), 'Total de taxas/alugueis incorreto.')
  assert(generated.xml.includes('<ans:valorTotalGeral>150.00</ans:valorTotalGeral>'), 'Total geral da guia incorreto.')
  assert(generated.xml.includes('xmlns:ans="http://www.ans.gov.br/padroes/tiss/schemas"'), 'Arquivo TISS deve declarar o namespace ANS.')
  assert(!generated.xml.includes('xmlns:tiss='), 'Arquivo TISS de portal não deve manter o prefixo tiss.')
  assert(generated.xml.includes('\r\n  <ans:cabecalho>'), 'Arquivo TISS deve ser serializado de forma legível e indentada.')

  const validation = validateTiss401Payload(generated.xml)
  assert(validation.validated, 'SP/SADT com outras despesas deveria validar no XSD TISS 4.01.00.')
})

Deno.test('TISS 4.03 usa seu próprio bundle e rejeita XML sem raiz prevista', () => {
  const xml = requestStatusProtocol({ ...portoConfig, versao_padrao: '4.03.00' }, '000582', '1234567890')
  const result = assertTissPayloadBeforeTransport({ ...portoConfig, versao_padrao: '4.03.00' }, xml)
  assert(result.validated, 'XML 4.03 deveria validar com seu próprio XSD.')
  assert(result.version === '4.03.00', 'Versão deveria ser preservada.')
  assert(result.schema === 'tissWebServicesV4_03_00.xsd', 'Bundle 4.03 não deve reutilizar o schema 4.01.')

  let rejected = false
  try {
    assertTissPayloadBeforeTransport({ versao_padrao: '4.03.00' }, '<root><Padrao>4.03.00</Padrao></root>')
  } catch (error) {
    rejected = /inválido conforme o XSD de referência da ANS/i.test(String((error as Error)?.message || ''))
  }
  assert(rejected, 'XML 4.03 sem raiz TISS deve ser rejeitado.')
})


const orizonClinicalFixture = (authType: 'BASIC' | 'CERTIFICATE') => ({
  config: {
    integration_provider: 'ORIZON',
    versao_padrao: '4.03.00',
    auth_type: authType,
    basic_auth_mode: 'TISS_HEADER',
    login: 'login-orizon-teste',
    senha: 'chave-transmissao-teste',
    cnpj_prestador: '20384928000124',
    nome_prestador: 'Clínica Teste',
  },
  operatorAns: '333689',
  lot: { numero_lote: '000000000123', versao_tiss: '4.03.00' },
  channel: 'portal_xml' as const,
  guides: [{
    guide: { tipo_guia: 'CONSULTA', numero_guia_prestador: 'GUIA-123', versao_tiss: '4.03.00' },
    attendance: {
      tiss_indicador_acidente: '9',
      tiss_regime_atendimento: '01',
      tiss_tipo_consulta: '1',
      data_entrada: '2026-12-01',
    },
    beneficiary: { numero_carteira: '1234567890', atendimento_rn: false },
    professional: {
      nome: 'Profissional Teste',
      codigo_conselho_ans: '06',
      numero_conselho: '12345',
      uf_conselho: 'SP',
      cbo: '225125',
    },
    authorization: null,
    unit: { nome: 'Clínica Teste', cnes: '1234567' },
    items: [{
      tipo_lancamento: 'procedimento',
      codigo_tabela: '22',
      codigo_procedimento: '10101012',
      descricao: 'CONSULTA EM CONSULTORIO',
      data_execucao: '2026-12-01',
      quantidade: 1,
      valor_unitario: 100,
      valor_total: 100,
    }],
  }],
})

Deno.test('Orizon/Fature: gera XML clínico de portal mantendo Login + Chave no cabeçalho TISS', () => {
  const generated = buildClinicalLotTissXml(orizonClinicalFixture('BASIC'))
  assert(generated.xml.includes('<ans:loginSenhaPrestador>'), 'XML de portal Orizon deve manter loginSenhaPrestador.')
  assert(generated.xml.includes('<ans:loginPrestador>login-orizon-teste</ans:loginPrestador>'), 'Login Web Services deve constar no cabeçalho.')
  assert(/<ans:senhaPrestador>[a-f0-9]{32}<\/ans:senhaPrestador>/.test(generated.xml), 'Chave de Transmissão deve ser serializada em MD5.')
})

Deno.test('Orizon/Fature: modo Certificado Digital não é substituído por NONE na geração do XML clínico', () => {
  const generated = buildClinicalLotTissXml(orizonClinicalFixture('CERTIFICATE'))
  assert(generated.xml.includes('<ans:cabecalho>'), 'XML de portal Orizon deve ser gerado no modo certificado.')
  assert(!generated.xml.includes('<ans:loginSenhaPrestador>'), 'Modo certificado não deve serializar login/chave em duplicidade.')
})

Deno.test('TISS 4.02: fixture de referência valida com os schemas locais', async () => {
  const fixture = await Deno.readTextFile(new URL('../../../schemas/tiss/4.02.00/fixtures/4.02.00-valido.xml', import.meta.url))
  const result = validateTiss402Payload(fixture)
  assert(result.validated, 'Fixture deveria validar no XSD 4.02.00.')
  assert(result.version === '4.02.00', 'Versão validada deveria ser 4.02.00.')
  assert(result.schema === 'tissV4_02_00.xsd', 'Schema principal 4.02.00 deveria ser usado.')
  assert(result.source_archive_sha256 === '54b60ff72381941336cff787d0c32ef8c16b08c139ebae090030edc5dda3299d', 'Hash do pacote de origem deve permanecer rastreável.')
})

Deno.test('TISS: versões anteriores a 4.01.00 são bloqueadas antes do transporte', () => {
  let rejected = false
  try {
    const legacy = '<mensagemTISS><cabecalho><Padrao>3.05.00</Padrao></cabecalho></mensagemTISS>'
    assertTissPayloadBeforeTransport({ ...portoConfig, versao_padrao: '3.05.00' }, legacy)
  } catch (error) {
    rejected = /Versão TISS 3.05.00 não suportada/i.test(String((error as Error)?.message || ''))
  }
  assert(rejected, 'Versão anterior a 4.01.00 deve ser bloqueada.')
})
