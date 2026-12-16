import assert from 'node:assert/strict'
import test from 'node:test'
import { normalizeTissReturnXml } from '../supabase/functions/_shared/tiss-return.ts'

const wrap = (body, type) => `<mensagemTISS xmlns="http://www.ans.gov.br/padroes/tiss/schemas"><cabecalho><identificacaoTransacao><tipoTransacao>${type}</tipoTransacao></identificacaoTransacao><Padrao>4.03.00</Padrao></cabecalho>${body}</mensagemTISS>`

test('Seguros Unimed 4.03 preserva todos os dadosProtocolo dentro de um dadosConta', () => {
  const xml = wrap(`<demonstrativoRetorno><demonstrativoAnaliseConta>
    <cabecalhoDemonstrativo><numeroDemonstrativo>6512</numeroDemonstrativo><dataEmissao>2026-09-12</dataEmissao></cabecalhoDemonstrativo>
    <dadosConta>
      <dadosProtocolo><numeroLotePrestador>AMB/68733</numeroLotePrestador><numeroProtocolo>1148441958</numeroProtocolo><dataProtocolo>2026-07-09</dataProtocolo><situacaoProtocolo>3</situacaoProtocolo><relacaoGuias><numeroGuiaPrestador>GUIA-1</numeroGuiaPrestador><numeroGuiaOperadora>OP-1</numeroGuiaOperadora><valorInformadoGuia>175</valorInformadoGuia><valorProcessadoGuia>175</valorProcessadoGuia><valorLiberadoGuia>150</valorLiberadoGuia><valorGlosaGuia>25</valorGlosaGuia></relacaoGuias><valorInformadoProtocolo>175</valorInformadoProtocolo><valorProcessadoProtocolo>175</valorProcessadoProtocolo><valorLiberadoProtocolo>150</valorLiberadoProtocolo><valorGlosaProtocolo>25</valorGlosaProtocolo></dadosProtocolo>
      <dadosProtocolo><numeroLotePrestador>78791</numeroLotePrestador><numeroProtocolo>1168970737</numeroProtocolo><dataProtocolo>2026-09-01</dataProtocolo><situacaoProtocolo>3</situacaoProtocolo><relacaoGuias><numeroGuiaPrestador>GUIA-2</numeroGuiaPrestador><numeroGuiaOperadora>OP-2</numeroGuiaOperadora><valorInformadoGuia>100</valorInformadoGuia><valorProcessadoGuia>100</valorProcessadoGuia><valorLiberadoGuia>100</valorLiberadoGuia><valorGlosaGuia>0</valorGlosaGuia></relacaoGuias><valorInformadoProtocolo>100</valorInformadoProtocolo><valorProcessadoProtocolo>100</valorProcessadoProtocolo><valorLiberadoProtocolo>100</valorLiberadoProtocolo><valorGlosaProtocolo>0</valorGlosaProtocolo></dadosProtocolo>
    </dadosConta>
    <valorInformadoGeral>275</valorInformadoGeral><valorProcessadoGeral>275</valorProcessadoGeral><valorLiberadoGeral>250</valorLiberadoGeral><valorGlosaGeral>25</valorGlosaGeral>
  </demonstrativoAnaliseConta></demonstrativoRetorno>`, 'DEMONSTRATIVO_ANALISE_CONTA')

  const result = normalizeTissReturnXml(xml)
  assert.equal(result.versao_tiss, '4.03.00')
  assert.equal(result.payload.analises.length, 2)
  assert.deepEqual(result.payload.analises.map((item) => [item.numero_protocolo, item.numero_lote, item.guias.length, item.totais.valor_liberado, item.totais.valor_glosa]), [
    ['1148441958', 'AMB/68733', 1, 150, 25],
    ['1168970737', '78791', 1, 100, 0],
  ])
})

test('Seguros Unimed 4.03 lê pagamento real, débitos/créditos e líquido do WSDL', () => {
  const xml = wrap(`<demonstrativoRetorno><demonstrativoPagamento>
    <cabecalhoDemonstrativo><numeroDemonstrativo>PG-403</numeroDemonstrativo><dataEmissao>2026-09-12</dataEmissao></cabecalhoDemonstrativo>
    <pagamentos><pagamentosPorData><dadosPagamento><dataPagamento>2026-09-10</dataPagamento><formaPagamento>1</formaPagamento></dadosPagamento><dadosResumo>
      <relacaoProtocolos><dataProtocolo>2026-07-09</dataProtocolo><numeroProtocolo>1148441958</numeroProtocolo><numeroLote>AMB/68733</numeroLote><valorInformado>275</valorInformado><valorProcessado>275</valorProcessado><valorLiberado>275</valorLiberado><valorGlosa>0</valorGlosa><guiasDoLote><numeroGuiaPrestador>GUIA-1</numeroGuiaPrestador><numeroGuiaOperadora>OP-1</numeroGuiaOperadora><tipoPagamento>1</tipoPagamento><valorProcessadoGuia>275</valorProcessadoGuia><valorLiberadoGuia>275</valorLiberadoGuia><valorGlosaGuia>0</valorGlosaGuia></guiasDoLote></relacaoProtocolos>
    </dadosResumo></pagamentosPorData></pagamentos>
    <totaisDemonstrativo>
      <totaisBrutosDemonstrativo><valorInformadoBruto>275</valorInformadoBruto><valorProcessadoBruto>275</valorProcessadoBruto><valorLiberadoBruto>275</valorLiberadoBruto><valorGlosaBruto>0</valorGlosaBruto></totaisBrutosDemonstrativo>
      <debitosCreditosDemonstrativo><indicador>D</indicador><tipoDebitoCredito>01</tipoDebitoCredito><descricaoDbCr>IRRF</descricaoDbCr><valorDbCr>5</valorDbCr></debitosCreditosDemonstrativo>
      <totaisLiquidosDemonstrativo><totalDebitosDemonstrativo>5</totalDebitosDemonstrativo><totalCreditosdemonstrativo>0</totalCreditosdemonstrativo><valorLiberadoDemonstrativo>270</valorLiberadoDemonstrativo></totaisLiquidosDemonstrativo>
    </totaisDemonstrativo>
  </demonstrativoPagamento></demonstrativoRetorno>`, 'DEMONSTRATIVO_PAGAMENTO')

  const result = normalizeTissReturnXml(xml)
  assert.equal(result.versao_tiss, '4.03.00')
  assert.equal(result.payload.movimentos.length, 1)
  assert.equal(result.payload.movimentos[0].numero_protocolo, '1148441958')
  assert.equal(result.payload.movimentos[0].numero_lote, 'AMB/68733')
  assert.equal(result.payload.movimentos[0].data_pagamento, '2026-09-10')
  assert.equal(result.payload.movimentos[0].valor_liberado, 275)
  assert.equal(result.payload.movimentos[0].guias[0].numero_guia_prestador, 'GUIA-1')
  assert.equal(result.payload.totais.valor_debitos, 5)
  assert.equal(result.payload.totais.valor_creditos, 0)
  assert.equal(result.payload.totais.valor_liquido, 270)
  assert.deepEqual(result.payload.debitos_creditos, [{ indicador: 'D', tipo: '01', tipo_debito_credito: '01', codigo: '', descricao: 'IRRF', valor: 5, data: '' }])
})
