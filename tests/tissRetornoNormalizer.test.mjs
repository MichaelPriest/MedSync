import assert from 'node:assert/strict'
import test from 'node:test'
import {
  detectTissReturnType,
  detectTissReturnVersion,
  normalizeTissReturnXml,
  TISS_RETURN_TYPES,
} from '../src/utils/tissRetornoNormalizer.js'

test('normaliza demonstrativo de análise de conta TISS 3.05.00', () => {
  const xml = `<?xml version="1.0" encoding="ISO-8859-1"?>
  <ans:mensagemTISS xmlns:ans="http://www.ans.gov.br/padroes/tiss/schemas/tissV3_05_00.xsd">
    <ans:cabecalho><ans:Padrao>3.05.00</ans:Padrao></ans:cabecalho>
    <ans:demonstrativoAnaliseConta>
      <ans:numeroDemonstrativoAnaliseConta>DAC-305-1</ans:numeroDemonstrativoAnaliseConta>
      <ans:numeroProtocolo>000123</ans:numeroProtocolo>
      <ans:valorInformadoProtocolo>1000.00</ans:valorInformadoProtocolo>
      <ans:valorLiberadoProtocolo>850.00</ans:valorLiberadoProtocolo>
      <ans:valorGlosaProtocolo>150.00</ans:valorGlosaProtocolo>
      <ans:dadosGuia>
        <ans:numeroGuiaPrestador>GP-1</ans:numeroGuiaPrestador>
        <ans:numeroGuiaOperadora>GO-9</ans:numeroGuiaOperadora>
        <ans:valorInformadoGuia>1000.00</ans:valorInformadoGuia>
        <ans:valorLiberadoGuia>850.00</ans:valorLiberadoGuia>
        <ans:valorGlosaGuia>150.00</ans:valorGlosaGuia>
        <ans:procedimentosRealizados>
          <ans:sequencialItem>1</ans:sequencialItem>
          <ans:codigoTabela>22</ans:codigoTabela>
          <ans:codigoProcedimento>10101012</ans:codigoProcedimento>
          <ans:codigoGlosa>1701</ans:codigoGlosa>
          <ans:valorGlosa>150.00</ans:valorGlosa>
        </ans:procedimentosRealizados>
      </ans:dadosGuia>
    </ans:demonstrativoAnaliseConta>
  </ans:mensagemTISS>`

  assert.equal(detectTissReturnVersion(xml), '3.05.00')
  assert.equal(detectTissReturnType(xml), TISS_RETURN_TYPES.ANALISE_CONTA)

  const result = normalizeTissReturnXml(xml)
  assert.equal(result.numero_demonstrativo, 'DAC-305-1')
  assert.equal(result.numero_protocolo, '000123')
  assert.equal(result.payload.totais.valor_informado, 1000)
  assert.equal(result.payload.totais.valor_liberado, 850)
  assert.equal(result.payload.totais.valor_glosa, 150)
  assert.equal(result.payload.guias.length, 1)
  assert.equal(result.payload.glosas.length, 1)
  assert.equal(result.payload.glosas[0].codigo_glosa, '1701')
})

test('normaliza demonstrativo de pagamento TISS 4.03.00', () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
  <ans:mensagemTISS xmlns:ans="http://www.ans.gov.br/padroes/tiss/schemas/tissV4_03_00.xsd">
    <ans:cabecalho><ans:Padrao>4.03.00</ans:Padrao></ans:cabecalho>
    <ans:demonstrativoPagamento>
      <ans:numeroDemonstrativoPagamento>DP-403-7</ans:numeroDemonstrativoPagamento>
      <ans:numeroProtocolo>998877</ans:numeroProtocolo>
      <ans:dataPagamento>2026-09-03</ans:dataPagamento>
      <ans:tipoPagamento>1</ans:tipoPagamento>
      <ans:valorInformado>2500.00</ans:valorInformado>
      <ans:valorLiberado>2400.00</ans:valorLiberado>
      <ans:valorGlosa>100.00</ans:valorGlosa>
      <ans:dadosPagamento>
        <ans:numeroLote>44001</ans:numeroLote>
        <ans:numeroProtocolo>998877</ans:numeroProtocolo>
        <ans:tipoPagamento>1</ans:tipoPagamento>
        <ans:dataPagamento>2026-09-03</ans:dataPagamento>
        <ans:valorLiberado>2400.00</ans:valorLiberado>
      </ans:dadosPagamento>
      <ans:debitosCreditos>
        <ans:indicador>1</ans:indicador>
        <ans:tipoDebitoCredito>IR</ans:tipoDebitoCredito>
        <ans:descricaoDbCr>Retenção IR</ans:descricaoDbCr>
        <ans:valorDbCr>36.00</ans:valorDbCr>
      </ans:debitosCreditos>
    </ans:demonstrativoPagamento>
  </ans:mensagemTISS>`

  const result = normalizeTissReturnXml(xml)
  assert.equal(result.versao_tiss, '4.03.00')
  assert.equal(result.tipo_mensagem, TISS_RETURN_TYPES.PAGAMENTO)
  assert.equal(result.payload.data_pagamento, '2026-09-03')
  assert.equal(result.payload.movimentos[0].numero_lote, '44001')
  assert.equal(result.payload.movimentos[0].valor_liberado, 2400)
  assert.equal(result.payload.debitos_creditos[0].valor, 36)
})

test('normaliza retorno de recurso de glosa e valores deferidos', () => {
  const xml = `<mensagemTISS xmlns="http://www.ans.gov.br/padroes/tiss/schemas/tissV4_02_00.xsd">
    <cabecalho><Padrao>4.02.00</Padrao></cabecalho>
    <respostaRecursoGlosa>
      <numeroProtocoloRecurso>RG-4455</numeroProtocoloRecurso>
      <dataResposta>2026-09-04</dataResposta>
      <situacaoRecurso>DEFERIDO_PARCIAL</situacaoRecurso>
      <valorTotalRecursado>300.00</valorTotalRecursado>
      <valorTotalDeferido>180.00</valorTotalDeferido>
      <valorTotalIndeferido>120.00</valorTotalIndeferido>
      <itensGuia>
        <sequencialItem>1</sequencialItem>
        <codGlosaItem>1701</codGlosaItem>
        <valorRecursado>300.00</valorRecursado>
        <valorDeferido>180.00</valorDeferido>
        <valorIndeferido>120.00</valorIndeferido>
        <parecer>Deferimento parcial</parecer>
      </itensGuia>
    </respostaRecursoGlosa>
  </mensagemTISS>`

  const result = normalizeTissReturnXml(xml)
  assert.equal(result.tipo_mensagem, TISS_RETURN_TYPES.RETORNO_RECURSO_GLOSA)
  assert.equal(result.numero_protocolo, 'RG-4455')
  assert.equal(result.payload.valor_deferido, 180)
  assert.equal(result.payload.valor_indeferido, 120)
  assert.equal(result.payload.itens.length, 1)
})

test('rejeita versão fora da faixa suportada', () => {
  assert.throws(
    () => normalizeTissReturnXml('<mensagemTISS><Padrao>3.04.00</Padrao><demonstrativoPagamento /></mensagemTISS>'),
    /Versão TISS não suportada/,
  )
})
