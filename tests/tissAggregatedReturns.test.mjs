import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import { normalizeTissReturnXml } from '../supabase/functions/_shared/tiss-return.ts'
import { extractAutoConciliationSeeds } from '../supabase/functions/_shared/tissAutoConciliation.ts'
import { normalizeResourceReturnGroups } from '../supabase/functions/_shared/tissResourceReturn.ts'

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

const wrap = (body, type) => `<mensagemTISS xmlns="http://www.ans.gov.br/padroes/tiss/schemas"><cabecalho><identificacaoTransacao><tipoTransacao>${type}</tipoTransacao></identificacaoTransacao><Padrao>4.01.00</Padrao></cabecalho>${body}</mensagemTISS>`

test('pagamento agregado Porto é dividido por pagamentosPorData e relacaoProtocolos', () => {
  const xml = wrap(`<demonstrativoRetorno><demonstrativoPagamento>
    <cabecalhoDemonstrativo><numeroDemonstrativo>15695324</numeroDemonstrativo><dataEmissao>2026-09-10</dataEmissao></cabecalhoDemonstrativo>
    <pagamentos>
      <pagamentosPorData><dadosPagamento><dataPagamento>2026-05-05</dataPagamento></dadosPagamento><dadosResumo>
        <relacaoProtocolos><numeroProtocolo>20138568</numeroProtocolo><numeroLote>87</numeroLote><valorInformado>9390</valorInformado><valorProcessado>9390</valorProcessado><valorLiberado>9390</valorLiberado><valorGlosa>0</valorGlosa><guiasDoLote><numeroGuiaPrestador>73282915</numeroGuiaPrestador><numeroGuiaOperadora>7093458</numeroGuiaOperadora><tipoPagamento>1</tipoPagamento><valorProcessadoGuia>9390</valorProcessadoGuia><valorLiberadoGuia>9390</valorLiberadoGuia></guiasDoLote></relacaoProtocolos>
      </dadosResumo></pagamentosPorData>
      <pagamentosPorData><dadosPagamento><dataPagamento>2026-05-25</dataPagamento></dadosPagamento><dadosResumo>
        <relacaoProtocolos><numeroProtocolo>20177452</numeroProtocolo><numeroLote>95</numeroLote><valorInformado>9390</valorInformado><valorProcessado>9390</valorProcessado><valorLiberado>9390</valorLiberado><valorGlosa>0</valorGlosa><guiasDoLote><numeroGuiaPrestador>74154976</numeroGuiaPrestador><numeroGuiaOperadora>8735048</numeroGuiaOperadora><tipoPagamento>1</tipoPagamento><valorProcessadoGuia>9390</valorProcessadoGuia><valorLiberadoGuia>9390</valorLiberadoGuia></guiasDoLote></relacaoProtocolos>
      </dadosResumo></pagamentosPorData>
    </pagamentos>
    <totaisDemonstrativo><totaisBrutosDemonstrativo><valorInformadoBruto>18780</valorInformadoBruto><valorProcessadoBruto>18780</valorProcessadoBruto><valorLiberadoBruto>18780</valorLiberadoBruto><valorGlosaBruto>0</valorGlosaBruto></totaisBrutosDemonstrativo></totaisDemonstrativo>
  </demonstrativoPagamento></demonstrativoRetorno>`, 'DEMONSTRATIVO_PAGAMENTO')

  const result = normalizeTissReturnXml(xml)
  assert.equal(result.payload.movimentos.length, 2)
  assert.deepEqual(result.payload.movimentos.map((m) => [m.numero_protocolo, m.numero_lote, m.data_pagamento, m.valor_liberado]), [
    ['20138568', '87', '2026-05-05', 9390],
    ['20177452', '95', '2026-05-25', 9390],
  ])
  assert.equal(result.payload.movimentos[0].guias[0].numero_guia_prestador, '73282915')
  assert.equal(result.payload.movimentos[1].guias[0].numero_guia_prestador, '74154976')
  const seeds = extractAutoConciliationSeeds(xml, 'DEMONSTRATIVO_PAGAMENTO')
  assert.deepEqual(seeds.map((s) => [s.protocol, s.lot, s.chargedValue]), [
    ['20138568', '87', 9390],
    ['20177452', '95', 9390],
  ])
})

test('análise agregada é dividida por dadosConta/protocolo e mantém guias no lote correto', () => {
  const xml = wrap(`<demonstrativoRetorno><demonstrativoAnaliseConta>
    <cabecalhoDemonstrativo><numeroDemonstrativo>15695323</numeroDemonstrativo><dataEmissao>2026-09-10</dataEmissao></cabecalhoDemonstrativo>
    <dadosConta><dadosProtocolo><numeroProtocolo>20138568</numeroProtocolo><numeroLotePrestador>87</numeroLotePrestador><dataProtocolo>2026-04-13</dataProtocolo><valorInformadoProtocolo>9390</valorInformadoProtocolo><valorProcessadoProtocolo>9390</valorProcessadoProtocolo><valorLiberadoProtocolo>9390</valorLiberadoProtocolo><valorGlosaProtocolo>0</valorGlosaProtocolo></dadosProtocolo><relacaoGuias><numeroGuiaPrestador>73282915</numeroGuiaPrestador><numeroGuiaOperadora>7093458</numeroGuiaOperadora><valorInformadoGuia>9390</valorInformadoGuia><valorProcessadoGuia>9390</valorProcessadoGuia><valorLiberadoGuia>9390</valorLiberadoGuia><valorGlosaGuia>0</valorGlosaGuia></relacaoGuias></dadosConta>
    <dadosConta><dadosProtocolo><numeroProtocolo>20177452</numeroProtocolo><numeroLotePrestador>95</numeroLotePrestador><dataProtocolo>2026-05-05</dataProtocolo><valorInformadoProtocolo>9390</valorInformadoProtocolo><valorProcessadoProtocolo>9390</valorProcessadoProtocolo><valorLiberadoProtocolo>9390</valorLiberadoProtocolo><valorGlosaProtocolo>0</valorGlosaProtocolo></dadosProtocolo><relacaoGuias><numeroGuiaPrestador>74154976</numeroGuiaPrestador><numeroGuiaOperadora>8735048</numeroGuiaOperadora><valorInformadoGuia>9390</valorInformadoGuia><valorProcessadoGuia>9390</valorProcessadoGuia><valorLiberadoGuia>9390</valorLiberadoGuia><valorGlosaGuia>0</valorGlosaGuia></relacaoGuias></dadosConta>
    <valorInformadoGeral>18780</valorInformadoGeral><valorProcessadoGeral>18780</valorProcessadoGeral><valorLiberadoGeral>18780</valorLiberadoGeral><valorGlosaGeral>0</valorGlosaGeral>
  </demonstrativoAnaliseConta></demonstrativoRetorno>`, 'DEMONSTRATIVO_ANALISE_CONTA')

  const result = normalizeTissReturnXml(xml)
  assert.equal(result.payload.analises.length, 2)
  assert.deepEqual(result.payload.analises.map((a) => [a.numero_protocolo, a.numero_lote, a.totais.valor_liberado, a.guias[0].numero_guia_prestador]), [
    ['20138568', '87', 9390, '73282915'],
    ['20177452', '95', 9390, '74154976'],
  ])
  const seeds = extractAutoConciliationSeeds(xml, 'DEMONSTRATIVO_ANALISE_CONTA')
  assert.deepEqual(seeds.map((s) => [s.protocol, s.lot, s.chargedValue]), [
    ['20138568', '87', 9390],
    ['20177452', '95', 9390],
  ])
})

test('retorno agregado de recurso é separado por protocolo e guia', () => {
  const xml = wrap(`<respostaRecursoGlosa>
    <reciboGlosa><nrProtocoloRecursoGlosa>R001</nrProtocoloRecursoGlosa><numeroLote>10</numeroLote><dataRecebimentoRecurso>2026-09-10</dataRecebimentoRecurso><respostaGuiaItens><numeroGuiaPrestador>G001</numeroGuiaPrestador><codigoProcedimento>P001</codigoProcedimento><sequencialItem>1</sequencialItem><valorRecursado>100</valorRecursado><valorAcatado>80</valorAcatado><recursoGuiaAcatado>S</recursoGuiaAcatado></respostaGuiaItens><valorTotalRecursado>100</valorTotalRecursado><valorTotalAcatado>80</valorTotalAcatado></reciboGlosa>
    <reciboGlosa><nrProtocoloRecursoGlosa>R002</nrProtocoloRecursoGlosa><numeroLote>11</numeroLote><dataRecebimentoRecurso>2026-09-10</dataRecebimentoRecurso><respostaGuiaItens><numeroGuiaPrestador>G002</numeroGuiaPrestador><codigoProcedimento>P002</codigoProcedimento><sequencialItem>1</sequencialItem><valorRecursado>120</valorRecursado><valorAcatado>0</valorAcatado><recursoGuiaAcatado>N</recursoGuiaAcatado></respostaGuiaItens><valorTotalRecursado>120</valorTotalRecursado><valorTotalAcatado>0</valorTotalAcatado></reciboGlosa>
  </respostaRecursoGlosa>`, 'RESPOSTA_RECURSO_GLOSA')
  const groups = normalizeResourceReturnGroups(xml, 'RETORNO_RECURSO_GLOSA')
  assert.equal(groups.length, 2)
  assert.deepEqual(groups.map((g) => [g.numero_protocolo, g.numero_lote, g.itens[0].numero_guia_prestador]), [
    ['R001', '10', 'G001'],
    ['R002', '11', 'G002'],
  ])
  assert.equal(groups[0].itens[0].valor_deferido, 80)
  assert.equal(groups[0].itens[0].valor_indeferido, 20)
  assert.equal(groups[1].itens[0].valor_indeferido, 120)
})

test('processador distribui análise/pagamento e usa aplicação segura de recursos', () => {
  const processor = read('supabase/functions/processar-tiss-retorno/index.ts')
  assert.match(processor, /analysisGroups\.length > 1/)
  assert.match(processor, /const groups = new Map<string, \{ conciliation:/)
  assert.match(processor, /applyResourceReturnGroups/)
  assert.match(processor, /const multiQueue = \{ \.\.\.queue, conciliacao_id: null \}/)
})
