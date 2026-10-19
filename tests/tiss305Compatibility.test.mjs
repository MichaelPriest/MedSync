import assert from 'node:assert/strict'
import test from 'node:test'
import {
  normalizeTissReturnXml,
  TISS_RETURN_TYPES,
} from '../src/utils/tissRetornoNormalizer.js'

test('normaliza demonstrativo de pagamento TISS 3.05.00', () => {
  const xml = `<?xml version="1.0" encoding="ISO-8859-1"?>
  <ans:mensagemTISS xmlns:ans="http://www.ans.gov.br/padroes/tiss/schemas/tissV3_05_00.xsd">
    <ans:cabecalho><ans:Padrao>3.05.00</ans:Padrao></ans:cabecalho>
    <ans:demonstrativoPagamento>
      <ans:numeroDemonstrativoPagamento>DP-305-1</ans:numeroDemonstrativoPagamento>
      <ans:numeroProtocolo>0009988</ans:numeroProtocolo>
      <ans:dataPagamento>2021-06-15</ans:dataPagamento>
      <ans:tipoPagamento>1</ans:tipoPagamento>
      <ans:valorInformado>1500.00</ans:valorInformado>
      <ans:valorProcessado>1450.00</ans:valorProcessado>
      <ans:valorLiberado>1400.00</ans:valorLiberado>
      <ans:valorGlosa>100.00</ans:valorGlosa>
      <ans:dadosPagamento>
        <ans:numeroLote>PS/30501</ans:numeroLote>
        <ans:numeroProtocolo>0009988</ans:numeroProtocolo>
        <ans:tipoPagamento>1</ans:tipoPagamento>
        <ans:dataPagamento>2021-06-15</ans:dataPagamento>
        <ans:valorInformado>1500.00</ans:valorInformado>
        <ans:valorProcessado>1450.00</ans:valorProcessado>
        <ans:valorLiberado>1400.00</ans:valorLiberado>
        <ans:valorGlosa>100.00</ans:valorGlosa>
      </ans:dadosPagamento>
    </ans:demonstrativoPagamento>
  </ans:mensagemTISS>`

  const result = normalizeTissReturnXml(xml)
  assert.equal(result.versao_tiss, '3.05.00')
  assert.equal(result.tipo_mensagem, TISS_RETURN_TYPES.PAGAMENTO)
  assert.equal(result.numero_demonstrativo, 'DP-305-1')
  assert.equal(result.numero_protocolo, '0009988')
  assert.equal(result.payload.totais.valor_liberado, 1400)
  assert.equal(result.payload.totais.valor_glosa, 100)
  assert.equal(result.payload.movimentos.length, 1)
  assert.equal(result.payload.movimentos[0].numero_lote, 'PS/30501')
  assert.equal(result.payload.movimentos[0].valor_liberado, 1400)
})

test('normaliza retorno de recurso de glosa TISS 3.05.00', () => {
  const xml = `<?xml version="1.0" encoding="ISO-8859-1"?>
  <ans:mensagemTISS xmlns:ans="http://www.ans.gov.br/padroes/tiss/schemas/tissV3_05_00.xsd">
    <ans:cabecalho><ans:Padrao>3.05.00</ans:Padrao></ans:cabecalho>
    <ans:respostaRecursoGlosa>
      <ans:numeroProtocoloRecurso>RG-305-77</ans:numeroProtocoloRecurso>
      <ans:numeroLote>AMB/30577</ans:numeroLote>
      <ans:dataResposta>2021-06-18</ans:dataResposta>
      <ans:situacaoRecurso>DEFERIDO_PARCIAL</ans:situacaoRecurso>
      <ans:valorTotalRecursado>300.00</ans:valorTotalRecursado>
      <ans:valorTotalDeferido>200.00</ans:valorTotalDeferido>
      <ans:valorTotalIndeferido>100.00</ans:valorTotalIndeferido>
      <ans:itensGuia>
        <ans:sequencialItem>1</ans:sequencialItem>
        <ans:codGlosaItem>1701</ans:codGlosaItem>
        <ans:valorRecursado>300.00</ans:valorRecursado>
        <ans:valorDeferido>200.00</ans:valorDeferido>
        <ans:valorIndeferido>100.00</ans:valorIndeferido>
        <ans:parecer>Deferimento parcial</ans:parecer>
      </ans:itensGuia>
    </ans:respostaRecursoGlosa>
  </ans:mensagemTISS>`

  const result = normalizeTissReturnXml(xml)
  assert.equal(result.versao_tiss, '3.05.00')
  assert.equal(result.tipo_mensagem, TISS_RETURN_TYPES.RETORNO_RECURSO_GLOSA)
  assert.equal(result.numero_protocolo, 'RG-305-77')
  assert.equal(result.payload.numero_lote, 'AMB/30577')
  assert.equal(result.payload.valor_recursado, 300)
  assert.equal(result.payload.valor_deferido, 200)
  assert.equal(result.payload.valor_indeferido, 100)
  assert.equal(result.payload.itens.length, 1)
  assert.equal(result.payload.itens[0].codigo_glosa, '1701')
})

test('3.05.00 e 4.03.00 compartilham o mesmo contrato normalizado financeiro', () => {
  const legacy = normalizeTissReturnXml(`
    <mensagemTISS><Padrao>3.05.00</Padrao><demonstrativoPagamento>
      <numeroDemonstrativoPagamento>LEG</numeroDemonstrativoPagamento>
      <numeroProtocolo>P1</numeroProtocolo><valorLiberado>10.00</valorLiberado>
    </demonstrativoPagamento></mensagemTISS>`)
  const current = normalizeTissReturnXml(`
    <mensagemTISS><Padrao>4.03.00</Padrao><demonstrativoPagamento>
      <numeroDemonstrativoPagamento>ATUAL</numeroDemonstrativoPagamento>
      <numeroProtocolo>P2</numeroProtocolo><valorLiberado>20.00</valorLiberado>
    </demonstrativoPagamento></mensagemTISS>`)

  assert.deepEqual(Object.keys(legacy.payload).sort(), Object.keys(current.payload).sort())
  assert.deepEqual(Object.keys(legacy.payload.totais).sort(), Object.keys(current.payload.totais).sort())
})
