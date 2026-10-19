import test from 'node:test'
import assert from 'node:assert/strict'

import {
  TISS_TIPOS_MENSAGEM,
  TISS_VERSOES_SUPORTADAS,
  compararVersoesTiss,
  detectarTipoMensagemTiss,
  detectarVersaoTiss,
  inspecionarMensagemTiss,
  normalizarVersaoTiss,
  obterDefinicaoVersaoTiss,
  versaoTissSuportada,
} from '../src/utils/tissVersionRegistry.js'

test('normaliza versões TISS desde 3.05.00', () => {
  assert.equal(normalizarVersaoTiss('03.05.00'), '3.05.00')
  assert.equal(normalizarVersaoTiss('V3_05_00'), '3.05.00')
  assert.equal(normalizarVersaoTiss('04.03.00'), '4.03.00')
  assert.equal(normalizarVersaoTiss('4_00_01'), '4.00.01')
  assert.equal(normalizarVersaoTiss('3.04.01'), null)
})

test('mantém catálogo explícito das versões suportadas', () => {
  assert.deepEqual(TISS_VERSOES_SUPORTADAS, [
    '3.05.00',
    '4.00.00',
    '4.00.01',
    '4.01.00',
    '4.02.00',
    '4.03.00',
  ])
  assert.equal(versaoTissSuportada('03.05.00'), true)
  assert.equal(versaoTissSuportada('4.03.00'), true)
  assert.equal(versaoTissSuportada('3.04.01'), false)
})

test('detecta versão pelo cabeçalho Padrao antes de outros tokens', () => {
  const xml = `<?xml version="1.0"?><mensagemTISS><cabecalho><Padrao>3.05.00</Padrao></cabecalho><schema>tissV4_03_00.xsd</schema></mensagemTISS>`
  assert.equal(detectarVersaoTiss(xml), '3.05.00')
})

test('detecta versão por schema ou namespace quando Padrao não existe', () => {
  assert.equal(detectarVersaoTiss('<mensagem xsi:schemaLocation="x tissV3_05_00.xsd"/>'), '3.05.00')
  assert.equal(detectarVersaoTiss('<mensagem xmlns="http://www.ans.gov.br/padroes/tiss/schemas/tissV4_02_00"/>'), '4.02.00')
})

test('compara versões canônicas', () => {
  assert.equal(compararVersoesTiss('3.05.00', '4.00.00'), -1)
  assert.equal(compararVersoesTiss('04.02.00', '4.01.00'), 1)
  assert.equal(compararVersoesTiss('4.03.00', '04.03.00'), 0)
  assert.equal(compararVersoesTiss('2.00.00', '4.03.00'), null)
})

test('expõe metadados da versão para adapters futuros', () => {
  const definition = obterDefinicaoVersaoTiss('03.05.00')
  assert.equal(definition.version, '3.05.00')
  assert.equal(definition.ansCommunicationCode, '030500')
  assert.equal(definition.schemaToken, 'V3_05_00')
})

test('classifica os principais fluxos TISS do MedSync', () => {
  assert.equal(
    detectarTipoMensagemTiss('<demonstrativoAnaliseConta/>'),
    TISS_TIPOS_MENSAGEM.DEMONSTRATIVO_ANALISE_CONTA,
  )
  assert.equal(
    detectarTipoMensagemTiss('<demonstrativoPagamento/>'),
    TISS_TIPOS_MENSAGEM.DEMONSTRATIVO_PAGAMENTO,
  )
  assert.equal(
    detectarTipoMensagemTiss('<solicitacaoStatusRecursoGlosa/>'),
    TISS_TIPOS_MENSAGEM.STATUS_RECURSO_GLOSA,
  )
  assert.equal(
    detectarTipoMensagemTiss('<retornoRecursoGlosa/>'),
    TISS_TIPOS_MENSAGEM.RETORNO_RECURSO_GLOSA,
  )
  assert.equal(
    detectarTipoMensagemTiss('<recursoGlosa/>'),
    TISS_TIPOS_MENSAGEM.RECURSO_GLOSA,
  )
  assert.equal(
    detectarTipoMensagemTiss('<solicitacaoDemonstrativoRetorno/>'),
    TISS_TIPOS_MENSAGEM.SOLICITACAO_DEMONSTRATIVO_RETORNO,
  )
})

test('inspeciona mensagem em formato canônico', () => {
  const result = inspecionarMensagemTiss(`
    <mensagemTISS>
      <cabecalho><Padrao>4.03.00</Padrao></cabecalho>
      <operadoraParaPrestador><demonstrativoPagamento/></operadoraParaPrestador>
    </mensagemTISS>
  `)

  assert.equal(result.versao, '4.03.00')
  assert.equal(result.suportada, true)
  assert.equal(result.tipo, TISS_TIPOS_MENSAGEM.DEMONSTRATIVO_PAGAMENTO)
  assert.equal(result.definicao.ansCommunicationCode, '040300')
})
