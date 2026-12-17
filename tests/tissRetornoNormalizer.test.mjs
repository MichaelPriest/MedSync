import assert from 'node:assert/strict'
import test from 'node:test'
import { isTissAnalysisFinalized } from '../src/utils/tissDomains.js'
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
  assert.equal(result.payload.glosas[0].data_realizacao, null)
  assert.equal(result.payload.glosas[0].quantidade_executada, null)
  assert.equal(result.payload.glosas[0].valores_demonstrativo_confirmados, false)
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

test('normaliza demonstrativo de pagamento odontológico TISS 4.03.00', () => {
  const xml = `<mensagemTISS xmlns="http://www.ans.gov.br/padroes/tiss/schemas/tissV4_03_00.xsd">
    <cabecalho><Padrao>4.03.00</Padrao></cabecalho>
    <demonstrativoPagamentoOdonto>
      <numeroDemonstrativo>DPO-403-9</numeroDemonstrativo>
      <dataEmissao>2026-09-05</dataEmissao>
      <dadosPagamentoPorData>
        <dataPagamento>2026-09-04</dataPagamento>
        <protocolos>
          <numeroLote>55001</numeroLote>
          <numeroProtocolo>1148441958</numeroProtocolo>
          <totaisPorProtocolo>
            <valorTotalInformadoPorProtocolo>900.00</valorTotalInformadoPorProtocolo>
            <valorTotalProcessadoPorProtocolo>900.00</valorTotalProcessadoPorProtocolo>
            <valorTotalLiberadoPorProtocolo>850.00</valorTotalLiberadoPorProtocolo>
            <valorTotalGlosaPorProtocolo>50.00</valorTotalGlosaPorProtocolo>
          </totaisPorProtocolo>
          <dadosPagamentoGuia>
            <numeroGuiaPrestador>OD-1</numeroGuiaPrestador>
            <numeroGuiaOperadora>OD-OP-1</numeroGuiaOperadora>
            <valorInformadoGuia>900.00</valorInformadoGuia>
            <valorLiberadoGuia>850.00</valorLiberadoGuia>
            <valorGlosaGuia>50.00</valorGlosaGuia>
          </dadosPagamentoGuia>
        </protocolos>
      </dadosPagamentoPorData>
      <valorInformadoPorDemonstrativoData>900.00</valorInformadoPorDemonstrativoData>
      <valorLiberadoPorDemonstrativo>850.00</valorLiberadoPorDemonstrativo>
      <valorlGlosaPorDemonstrativo>50.00</valorlGlosaPorDemonstrativo>
      <valorRecebidoDemonstrativo>850.00</valorRecebidoDemonstrativo>
    </demonstrativoPagamentoOdonto>
  </mensagemTISS>`

  const result = normalizeTissReturnXml(xml)
  assert.equal(result.tipo_mensagem, TISS_RETURN_TYPES.PAGAMENTO_ODONTOLOGICO)
  assert.equal(result.numero_demonstrativo, 'DPO-403-9')
  assert.equal(result.numero_protocolo, '1148441958')
  assert.equal(result.payload.tipo_demonstrativo_ans, '3')
  assert.equal(result.payload.movimentos.length, 1)
  assert.equal(result.payload.movimentos[0].tipo_pagamento_tiss, '3')
  assert.equal(result.payload.movimentos[0].valor_liberado, 850)
  assert.equal(result.payload.guias.length, 1)
})

test('normaliza situação de demonstrativo pelo domínio oficial TISS', () => {
  const xml = `<mensagemTISS xmlns="http://www.ans.gov.br/padroes/tiss/schemas/tissV4_03_00.xsd">
    <cabecalho><Padrao>4.03.00</Padrao></cabecalho>
    <situacaoDemonstrativoRetorno>
      <tipoDemonstrativo>1</tipoDemonstrativo>
      <numeroProtocolo>1148441958</numeroProtocolo>
      <protocoloSolicitacaoDemonstrativo>SOL-7788</protocoloSolicitacaoDemonstrativo>
      <dataSituacaoDemonstrativo>2026-09-05</dataSituacaoDemonstrativo>
      <situacaoDemonstrativo>6</situacaoDemonstrativo>
    </situacaoDemonstrativoRetorno>
  </mensagemTISS>`

  const result = normalizeTissReturnXml(xml)
  assert.equal(result.tipo_mensagem, TISS_RETURN_TYPES.SITUACAO_DEMONSTRATIVO_RETORNO)
  assert.equal(result.payload.tipo_demonstrativo_ans, '1')
  assert.equal(result.payload.tipo_demonstrativo, 'PAGAMENTO')
  assert.equal(result.payload.status, '6')
  assert.equal(result.payload.status_label, 'Pagamento efetuado')
  assert.equal(result.payload.terminal, true)
  assert.equal(result.payload.sucesso, true)
})

test('normaliza status de protocolo com múltiplos protocolos, lotes e guias sem misturar grupos', () => {
  const xml = `<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
    <soap:Body>
      <situacaoProtocoloWS xmlns="http://www.ans.gov.br/padroes/tiss/schemas">
        <cabecalho><Padrao>4.01.00</Padrao></cabecalho>
        <situacaoProtocolo>
          <situacaoDoProtocolo>
            <identificacaoOperadora>000582</identificacaoOperadora>
            <dadosPrestador><codigoPrestadorNaOperadora>00542600</codigoPrestadorNaOperadora></dadosPrestador>
            <lote><detalheLote>
              <statusProtocolo>3</statusProtocolo>
              <numeroProtocolo>20138345</numeroProtocolo>
              <numeroLote>AMB81</numeroLote>
              <dataEnvioLote>2026-04-01</dataEnvioLote>
              <valorTotalLote><valorProcessado>1000.00</valorProcessado><valorGlosa>100.00</valorGlosa><valorLiberado>900.00</valorLiberado></valorTotalLote>
              <guiasTISS>
                <guiasMedicas><guias><numeroGuiaPrestador>G1</numeroGuiaPrestador><vlInformadoGuia><valorProcessado>600.00</valorProcessado><valorGlosa>50.00</valorGlosa><valorLiberado>550.00</valorLiberado></vlInformadoGuia></guias></guiasMedicas>
                <guiasMedicas><guias><numeroGuiaPrestador>G2</numeroGuiaPrestador><vlInformadoGuia><valorProcessado>400.00</valorProcessado><valorGlosa>50.00</valorGlosa><valorLiberado>350.00</valorLiberado></vlInformadoGuia></guias></guiasMedicas>
              </guiasTISS>
            </detalheLote></lote>
          </situacaoDoProtocolo>
          <situacaoDoProtocolo>
            <identificacaoOperadora>417491</identificacaoOperadora>
            <dadosPrestador><codigoPrestadorNaOperadora>00542600</codigoPrestadorNaOperadora></dadosPrestador>
            <lote><detalheLote>
              <statusProtocolo>6</statusProtocolo>
              <numeroProtocolo>20138568</numeroProtocolo>
              <numeroLote>AMB87</numeroLote>
              <dataEnvioLote>2026-04-01</dataEnvioLote>
              <valorTotalLote><valorProcessado>800.00</valorProcessado><valorGlosa>0.00</valorGlosa><valorLiberado>800.00</valorLiberado></valorTotalLote>
              <guiasTISS><guiasMedicas><guias><numeroGuiaPrestador>G3</numeroGuiaPrestador><vlInformadoGuia><valorProcessado>800.00</valorProcessado><valorGlosa>0.00</valorGlosa><valorLiberado>800.00</valorLiberado></vlInformadoGuia></guias></guiasMedicas></guiasTISS>
            </detalheLote></lote>
          </situacaoDoProtocolo>
        </situacaoProtocolo>
      </situacaoProtocoloWS>
    </soap:Body>
  </soap:Envelope>`

  const result = normalizeTissReturnXml(xml)
  assert.equal(result.tipo_mensagem, TISS_RETURN_TYPES.STATUS_PROTOCOLO)
  assert.deepEqual(result.protocolos.sort(), ['20138345', '20138568'])
  assert.equal(result.payload.analises.length, 2)
  assert.equal(result.payload.analises[0].numero_lote, 'AMB81')
  assert.equal(result.payload.analises[0].guias.length, 2)
  assert.equal(result.payload.analises[0].valores_operacionais.valor_glosa, 100)
  for (const group of result.payload.analises) assert.deepEqual(group.totais, {valor_informado:0,valor_processado:0,valor_liberado:0,valor_glosa:0})
  assert.equal(result.payload.analises[1].valores_operacionais.valor_liberado,800)
  assert.equal(result.payload.analises[1].numero_lote, 'AMB87')
  assert.equal(result.payload.analises[1].situacao_protocolo, '6')
  assert.equal(result.payload.analises[1].guias.length, 1)
  assert.equal(result.payload.guias.length, 3)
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
test('preserva situação pendente do protocolo e das guias em análise de conta TISS 4.03.00', () => {
  const xml = `<mensagemTISS xmlns="http://www.ans.gov.br/padroes/tiss/schemas/tissV4_03_00.xsd">
    <cabecalho><Padrao>4.03.00</Padrao></cabecalho>
    <demonstrativoRetorno><demonstrativoAnaliseConta>
      <cabecalhoDemonstrativo><numeroDemonstrativo>442406</numeroDemonstrativo></cabecalhoDemonstrativo>
      <dadosConta><dadosProtocolo>
        <numeroLotePrestador>7</numeroLotePrestador>
        <numeroProtocolo>1200562291</numeroProtocolo>
        <situacaoProtocolo>1</situacaoProtocolo>
        <valorInformadoProtocolo>3480</valorInformadoProtocolo>
        <valorProcessadoProtocolo>0</valorProcessadoProtocolo>
        <valorLiberadoProtocolo>0</valorLiberadoProtocolo>
        <valorGlosaProtocolo>3480</valorGlosaProtocolo>
        <relacaoGuias>
          <numeroGuiaPrestador>101</numeroGuiaPrestador>
          <situacaoGuia>8</situacaoGuia>
          <valorInformadoGuia>535</valorInformadoGuia>
          <valorProcessadoGuia>0</valorProcessadoGuia>
          <valorLiberadoGuia>0</valorLiberadoGuia>
          <valorGlosaGuia>535</valorGlosaGuia>
        </relacaoGuias>
      </dadosProtocolo></dadosConta>
    </demonstrativoAnaliseConta></demonstrativoRetorno>
  </mensagemTISS>`
  const result = normalizeTissReturnXml(xml)
  assert.equal(result.payload.situacao_protocolo, '1')
  assert.equal(result.payload.guias[0].situacao_guia, '8')
  assert.equal(result.payload.guias[0].valor_glosa, 535)
})


test('domínio TISS distingue análise final de protocolo recebido, pendente, cancelado ou bloqueado', () => {
  for (const code of ['1', '2', '7', '8', '9', '10']) assert.equal(isTissAnalysisFinalized(code), false, `status ${code}`)
  for (const code of ['3', '4', '5', '6']) assert.equal(isTissAnalysisFinalized(code), true, `status ${code}`)
})

test('lê glosa no formato oficial 4.03: motivo da guia e relação de glosa do item', () => {
  const xml = `<mensagemTISS xmlns="http://www.ans.gov.br/padroes/tiss/schemas/tissV4_03_00.xsd">
    <cabecalho><Padrao>4.03.00</Padrao></cabecalho>
    <demonstrativosRetorno><demonstrativoAnaliseConta>
      <cabecalhoDemonstrativo><numeroDemonstrativo>DAC-403-7</numeroDemonstrativo></cabecalhoDemonstrativo>
      <dadosConta><dadosProtocolo>
        <numeroLotePrestador>7</numeroLotePrestador>
        <numeroProtocolo>1200562291</numeroProtocolo>
        <situacaoProtocolo>8</situacaoProtocolo>
        <valorInformadoProtocolo>3480.00</valorInformadoProtocolo>
        <valorProcessadoProtocolo>0.00</valorProcessadoProtocolo>
        <valorLiberadoProtocolo>0.00</valorLiberadoProtocolo>
        <valorGlosaProtocolo>435.00</valorGlosaProtocolo>
        <relacaoGuias>
          <numeroGuiaPrestador>GUIA-101</numeroGuiaPrestador>
          <numeroCarteira>CARTEIRA-1</numeroCarteira>
          <dataInicioFat>2026-12-01</dataInicioFat>
          <motivoGlosaGuia><codigoGlosa>1701</codigoGlosa><descricaoGlosa>Em análise</descricaoGlosa></motivoGlosaGuia>
          <situacaoGuia>8</situacaoGuia>
          <detalhesGuia>
            <sequencialItem>1</sequencialItem>
            <dataRealizacao>2026-12-01</dataRealizacao>
            <procedimento><codigoTabela>22</codigoTabela><codigoProcedimento>10101012</codigoProcedimento></procedimento>
            <valorInformado>435.00</valorInformado>
            <qtdExecutada>1</qtdExecutada>
            <valorProcessado>0.00</valorProcessado>
            <valorLiberado>0.00</valorLiberado>
            <relacaoGlosa><valorGlosa>435.00</valorGlosa><tipoGlosa>1701</tipoGlosa></relacaoGlosa>
          </detalhesGuia>
          <valorInformadoGuia>435.00</valorInformadoGuia>
          <valorProcessadoGuia>0.00</valorProcessadoGuia>
          <valorLiberadoGuia>0.00</valorLiberadoGuia>
          <valorGlosaGuia>435.00</valorGlosaGuia>
        </relacaoGuias>
      </dadosProtocolo></dadosConta>
    </demonstrativoAnaliseConta></demonstrativosRetorno>
  </mensagemTISS>`
  const result = normalizeTissReturnXml(xml)
  assert.equal(result.payload.situacao_protocolo, '8')
  assert.equal(result.payload.guias[0].situacao_guia, '8')
  assert.equal(result.payload.guias[0].motivos_glosa[0].codigo_glosa, '1701')
  assert.equal(result.payload.glosas[0].codigo_glosa, '1701')
  assert.equal(result.payload.glosas[0].codigo_procedimento, '10101012')
  assert.equal(result.payload.glosas[0].valor_glosa, 435)
  assert.equal(result.payload.glosas[0].data_realizacao, '2026-12-01')
  assert.equal(result.payload.glosas[0].quantidade_executada, 1)
  assert.equal(result.payload.glosas[0].valores_demonstrativo_confirmados, true)
})

test('não inventa glosa pela diferença entre informado e liberado quando o XSD não traz valor de glosa', () => {
  const xml = `<mensagemTISS xmlns="http://www.ans.gov.br/padroes/tiss/schemas/tissV4_03_00.xsd">
    <cabecalho><Padrao>4.03.00</Padrao></cabecalho>
    <demonstrativosRetorno><demonstrativoAnaliseConta>
      <cabecalhoDemonstrativo><numeroDemonstrativo>DAC-SEM-GLOSA</numeroDemonstrativo></cabecalhoDemonstrativo>
      <dadosConta><dadosProtocolo>
        <numeroLotePrestador>88</numeroLotePrestador><numeroProtocolo>123456</numeroProtocolo>
        <situacaoProtocolo>5</situacaoProtocolo>
        <valorInformadoProtocolo>1000.00</valorInformadoProtocolo>
        <valorProcessadoProtocolo>900.00</valorProcessadoProtocolo>
        <valorLiberadoProtocolo>850.00</valorLiberadoProtocolo>
        <relacaoGuias>
          <numeroGuiaPrestador>G-88</numeroGuiaPrestador><numeroCarteira>C-88</numeroCarteira>
          <dataInicioFat>2026-12-01</dataInicioFat><situacaoGuia>5</situacaoGuia>
          <valorInformadoGuia>1000.00</valorInformadoGuia>
          <valorProcessadoGuia>900.00</valorProcessadoGuia>
          <valorLiberadoGuia>850.00</valorLiberadoGuia>
        </relacaoGuias>
      </dadosProtocolo></dadosConta>
    </demonstrativoAnaliseConta></demonstrativosRetorno>
  </mensagemTISS>`
  const result = normalizeTissReturnXml(xml)
  assert.equal(result.payload.totais.valor_glosa, 0)
  assert.equal(result.payload.guias[0].valor_glosa, 0)
  assert.equal(result.payload.glosas.length, 0)
})

test('classifica recibo de lote e erro de negócio como retornos sem efeito financeiro', () => {
  const receipt = `<mensagemTISS xmlns="http://www.ans.gov.br/padroes/tiss/schemas/tissV4_03_00.xsd">
    <cabecalho><Padrao>4.03.00</Padrao><identificacaoTransacao><tipoTransacao>PROTOCOLO_RECEBIMENTO</tipoTransacao></identificacaoTransacao></cabecalho>
    <operadoraParaPrestador><recebimentoLote><protocoloRecebimento>
      <numeroProtocolo>PROTO-1</numeroProtocolo><numeroLote>LOTE-1</numeroLote>
    </protocoloRecebimento></recebimentoLote></operadoraParaPrestador>
  </mensagemTISS>`
  const error = `<mensagemTISS xmlns="http://www.ans.gov.br/padroes/tiss/schemas/tissV4_03_00.xsd">
    <cabecalho><Padrao>4.03.00</Padrao></cabecalho>
    <operadoraParaPrestador><recebimentoLote><mensagemErro>
      <codigoGlosa>1001</codigoGlosa><descricaoGlosa>Lote rejeitado</descricaoGlosa>
    </mensagemErro></recebimentoLote></operadoraParaPrestador>
  </mensagemTISS>`
  const receiptResult = normalizeTissReturnXml(receipt)
  const errorResult = normalizeTissReturnXml(error)
  assert.equal(receiptResult.tipo_mensagem, TISS_RETURN_TYPES.RETORNO_TECNICO_INFORMATIVO)
  assert.equal(receiptResult.payload.numero_protocolo, 'PROTO-1')
  assert.equal(receiptResult.payload.alteracao_financeira, false)
  assert.equal(errorResult.tipo_mensagem, TISS_RETURN_TYPES.ERRO_NEGOCIO)
  assert.equal(errorResult.payload.codigo_erro, '1001')
  assert.equal(errorResult.payload.alteracao_financeira, false)
})

test('identifica recibo de situação de recurso sem tratá-lo como decisão de deferimento', () => {
  const xml = `<mensagemTISS xmlns="http://www.ans.gov.br/padroes/tiss/schemas/tissV4_03_00.xsd">
    <cabecalho><Padrao>4.03.00</Padrao></cabecalho>
    <operadoraParaPrestador><respostaRecursoGlosa><reciboGlosaStatus>
      <nrProtocoloRecursoGlosa>RG-88</nrProtocoloRecursoGlosa>
      <dataEnvioRecurso>2026-12-01</dataEnvioRecurso>
      <dataRecebimentoRecurso>2026-12-02</dataRecebimentoRecurso>
      <numeroLote>88</numeroLote><registroANS>123456</registroANS>
      <dadosPrestador><codigoPrestadorNaOperadora>PREST-1</codigoPrestadorNaOperadora></dadosPrestador>
      <nrProtocoloSituacaoRecursoGlosa>RG-STATUS-88</nrProtocoloSituacaoRecursoGlosa>
      <dataSituacao>2026-12-03</dataSituacao><situacaoProtocolo>8</situacaoProtocolo>
    </reciboGlosaStatus></respostaRecursoGlosa></operadoraParaPrestador>
  </mensagemTISS>`
  const result = normalizeTissReturnXml(xml)
  assert.equal(result.tipo_mensagem, TISS_RETURN_TYPES.STATUS_RECURSO_GLOSA)
})


test('marca divergência quando total do protocolo e detalhamento das guias/itens não fecham', () => {
  const xml = `<mensagemTISS xmlns="http://www.ans.gov.br/padroes/tiss/schemas/tissV4_03_00.xsd">
    <cabecalho><Padrao>4.03.00</Padrao></cabecalho>
    <demonstrativosRetorno><demonstrativoAnaliseConta>
      <cabecalhoDemonstrativo><numeroDemonstrativo>DAC-DIVERGENTE</numeroDemonstrativo></cabecalhoDemonstrativo>
      <dadosConta><dadosProtocolo>
        <numeroLotePrestador>89</numeroLotePrestador><numeroProtocolo>123489</numeroProtocolo>
        <situacaoProtocolo>3</situacaoProtocolo>
        <valorInformadoProtocolo>1000.00</valorInformadoProtocolo>
        <valorProcessadoProtocolo>1000.00</valorProcessadoProtocolo>
        <valorLiberadoProtocolo>900.00</valorLiberadoProtocolo>
        <valorGlosaProtocolo>100.00</valorGlosaProtocolo>
        <relacaoGuias>
          <numeroGuiaPrestador>G-89</numeroGuiaPrestador><numeroCarteira>C-89</numeroCarteira>
          <dataInicioFat>2026-12-01</dataInicioFat><situacaoGuia>3</situacaoGuia>
          <motivoGlosaGuia><codigoGlosa>1701</codigoGlosa><descricaoGlosa>Glosa parcial</descricaoGlosa></motivoGlosaGuia>
          <detalhesGuia>
            <sequencialItem>1</sequencialItem><dataRealizacao>2026-12-01</dataRealizacao>
            <procedimento><codigoTabela>22</codigoTabela><codigoProcedimento>10101012</codigoProcedimento></procedimento>
            <valorInformado>1000.00</valorInformado><qtdExecutada>1</qtdExecutada>
            <valorProcessado>1000.00</valorProcessado><valorLiberado>900.00</valorLiberado>
            <relacaoGlosa><valorGlosa>80.00</valorGlosa><tipoGlosa>1701</tipoGlosa></relacaoGlosa>
          </detalhesGuia>
          <valorInformadoGuia>1000.00</valorInformadoGuia><valorProcessadoGuia>1000.00</valorProcessadoGuia>
          <valorLiberadoGuia>900.00</valorLiberadoGuia><valorGlosaGuia>100.00</valorGlosaGuia>
        </relacaoGuias>
      </dadosProtocolo></dadosConta>
    </demonstrativoAnaliseConta></demonstrativosRetorno>
  </mensagemTISS>`
  const result = normalizeTissReturnXml(xml)
  assert.equal(result.payload.glosa_divergente, true)
  assert.equal(result.payload.analises[0].glosa_divergente, true)
  assert.equal(result.payload.totais.valor_glosa, 100)
})


test('não aceita tipo de fila divergente do tipo real do XML e redetecta tipo desconhecido', () => {
  const xml = `<mensagemTISS xmlns="http://www.ans.gov.br/padroes/tiss/schemas/tissV4_03_00.xsd">
    <cabecalho><Padrao>4.03.00</Padrao></cabecalho>
    <demonstrativosRetorno><demonstrativoAnaliseConta><dadosConta><dadosProtocolo>
      <numeroLotePrestador>90</numeroLotePrestador><numeroProtocolo>123490</numeroProtocolo>
      <situacaoProtocolo>8</situacaoProtocolo>
    </dadosProtocolo></dadosConta></demonstrativoAnaliseConta></demonstrativosRetorno>
  </mensagemTISS>`
  assert.throws(() => normalizeTissReturnXml(xml, { type: TISS_RETURN_TYPES.PAGAMENTO }), /Tipo de retorno TISS divergente/)
  assert.equal(normalizeTissReturnXml(xml, { type: 'DESCONHECIDO' }).tipo_mensagem, TISS_RETURN_TYPES.ANALISE_CONTA)
})


test('normaliza débitos, retenções e líquido conforme os campos do demonstrativo TISS', () => {
  const xml = `<mensagemTISS xmlns="http://www.ans.gov.br/padroes/tiss/schemas/tissV4_03_00.xsd">
    <cabecalho><Padrao>4.03.00</Padrao></cabecalho>
    <demonstrativoPagamento>
      <numeroDemonstrativoPagamento>DP-TAX-1</numeroDemonstrativoPagamento>
      <totaisBrutosDemonstrativo><valorInformadoBruto>1000.00</valorInformadoBruto></totaisBrutosDemonstrativo>
      <totaisLiquidosDemonstrativo>
        <totalDebitosDemonstrativo>70.00</totalDebitosDemonstrativo>
        <valorLiberadoDemonstrativo>850.00</valorLiberadoDemonstrativo>
      </totaisLiquidosDemonstrativo>
      <dadosPagamento><numeroLote>LT-1</numeroLote><numeroProtocolo>PR-1</numeroProtocolo></dadosPagamento>
      <debitosCreditosPorData>
        <dataPagamento>2026-12-10</dataPagamento>
        <debitosCreditos><indicador>D</indicador><tipoDebitoCredito>01</tipoDebitoCredito><descricaoDbCr>IRRF</descricaoDbCr><valorDbCr>40.00</valorDbCr></debitosCreditos>
        <debitosCreditos><indicador>D</indicador><tipoDebitoCredito>07</tipoDebitoCredito><descricaoDbCr>Outro débito</descricaoDbCr><valorDbCr>20.00</valorDbCr></debitosCreditos>
        <debitosCreditos><indicador>C</indicador><tipoDebitoCredito>02</tipoDebitoCredito><descricaoDbCr>Crédito</descricaoDbCr><valorDbCr>10.00</valorDbCr></debitosCreditos>
      </debitosCreditosPorData>
    </demonstrativoPagamento>
  </mensagemTISS>`
  const result = normalizeTissReturnXml(xml)
  assert.equal(result.payload.totais.valor_informado, 1000)
  assert.equal(result.payload.totais.valor_debitos, 70)
  assert.equal(result.payload.totais.valor_tributos, 40)
  assert.equal(result.payload.totais.valor_liquido, 850)
  assert.equal(result.payload.debitos_creditos[0].tipo_debito_credito, '01')
})

test('análise 4.02 normaliza rótulo de protocolo sem criar movimento de pagamento', () => {
  const xml = `<mensagemTISS xmlns="http://www.ans.gov.br/padroes/tiss/schemas">
    <cabecalho><Padrao>4.02.00</Padrao></cabecalho>
    <demonstrativoAnaliseConta><numeroDemonstrativo>100</numeroDemonstrativo>
      <dadosConta><dadosProtocolo><numeroProtocolo>123</numeroProtocolo>
      <situacaoProtocolo>Pagamento Efetuado</situacaoProtocolo>
      <valorInformadoProtocolo>100</valorInformadoProtocolo>
      <valorProcessadoProtocolo>80</valorProcessadoProtocolo>
      <valorLiberadoProtocolo>80</valorLiberadoProtocolo>
      <valorGlosaProtocolo>20</valorGlosaProtocolo>
      </dadosProtocolo></dadosConta></demonstrativoAnaliseConta></mensagemTISS>`
  const result = normalizeTissReturnXml(xml)
  assert.equal(result.tipo_mensagem, TISS_RETURN_TYPES.ANALISE_CONTA)
  assert.equal(result.payload.situacao_protocolo, '6')
  assert.equal(result.payload.analises[0].situacao_protocolo, '6')
  assert.equal(isTissAnalysisFinalized(result.payload.situacao_protocolo), true)
  assert.equal(result.payload.totais.valor_glosa, 20)
  assert.equal(result.payload.totais.valor_liberado, 80)
  assert.equal(result.payload.totais.valor_pago, undefined)
  assert.equal(result.payload.movimentos, undefined)
  assert.equal(normalizeTissReturnXml(xml.replace('Pagamento Efetuado','Pagamento pendente')).payload.situacao_protocolo,'Pagamento pendente')
})
