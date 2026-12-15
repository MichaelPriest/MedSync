import test from 'node:test'
import assert from 'node:assert/strict'
import { criarIndicesPagamentoTiss, localizarConciliacaoPagamentoTiss } from '../src/utils/tissPagamento.js'

test('recurso AMB/102 cruza ANS quando protocolo histórico, lote e guia convergem', () => {
  const alvo = {
    id: 'a05b7a09-a094-45c4-9898-94c9db4643fe',
    convenio_id: 'bradesco-421715',
    unidade_id: 'u1',
    numero_lote: 'AMB/102',
    protocolo: '341221334992',
    metadata: {
      demonstrativos_pagamento: [
        { numero_protocolo: '740114433142', numero_lote: 'AMB/102', numero_demonstrativo: '521322189' }
      ]
    }
  }
  const concorrente = { id: 'outro', convenio_id: 'bradesco-005711', unidade_id: 'u2', numero_lote: 'AMB/102', protocolo: 'OUTRO' }
  const indices = criarIndicesPagamentoTiss(
    [alvo, concorrente],
    [{ conciliacao_id: alvo.id, numero_guia_prestador: '1607061460', numero_guia_operadora: '24000000000859399202' }],
    []
  )

  const resultado = localizarConciliacaoPagamentoTiss({
    tipoPagamento: '2',
    numeroProtocolo: '740114433142',
    numeroLote: '102',
    convenioId: 'bradesco-005711',
    codigoPrestador: '00000000056509',
    guias: [{ numeroGuiaPrestador: '1607061460', numeroGuiaOperadora: '24000000000859399202' }],
    indices
  })

  assert.equal(resultado.conciliacao?.id, alvo.id)
  assert.equal(resultado.criterio, 'recurso_protocolo_lote_guia_global')
  assert.equal(resultado.alerta, 'convenio_divergente')
})

test('recurso não cruza convênio apenas por lote e protocolo sem guia confirmatória', () => {
  const alvo = {
    id: 'alvo', convenio_id: 'op-a', unidade_id: 'u1', numero_lote: 'AMB/102',
    metadata: { demonstrativos_pagamento: [{ numero_protocolo: '740114433142' }] }
  }
  const indices = criarIndicesPagamentoTiss([alvo], [], [])
  const resultado = localizarConciliacaoPagamentoTiss({
    tipoPagamento: '2', numeroProtocolo: '740114433142', numeroLote: '102', convenioId: 'op-b', guias: [], indices
  })
  assert.equal(resultado.conciliacao, null)
})

test('importador prioriza protocolos e débitos por data no resumo operacional centralizado', async () => {
  const { readFile } = await import('node:fs/promises')
  const { normalizeTissReturnXml: frontend } = await import('../src/utils/tissRetornoNormalizer.js')
  const { normalizeTissReturnXml: backend } = await import('../supabase/functions/_shared/tiss-return.ts')
  const xml = '<mensagemTISS><cabecalho><Padrao>4.03.00</Padrao></cabecalho><demonstrativoPagamento>'+
    '<pagamentosPorData><dadosPagamento><dataPagamento>2026-10-01</dataPagamento></dadosPagamento><relacaoProtocolos><numeroProtocolo>P1</numeroProtocolo><numeroLote>L1</numeroLote><valorInformado>100</valorInformado><valorLiberado>90</valorLiberado><valorGlosa>10</valorGlosa></relacaoProtocolos><debitosCreditosPorData><debitosCreditos><indicador>D</indicador><tipoDebitoCredito>01</tipoDebitoCredito><valorDbCr>5</valorDbCr></debitosCreditos></debitosCreditosPorData></pagamentosPorData>'+
    '<pagamentosPorData><dadosPagamento><dataPagamento>2026-10-02</dataPagamento></dadosPagamento><relacaoProtocolos><numeroProtocolo>P2</numeroProtocolo><numeroLote>L2</numeroLote><valorInformado>200</valorInformado><valorLiberado>180</valorLiberado><valorGlosa>20</valorGlosa></relacaoProtocolos><debitosCreditosPorData><debitosCreditos><indicador>D</indicador><tipoDebitoCredito>01</tipoDebitoCredito><valorDbCr>7</valorDbCr></debitosCreditos></debitosCreditosPorData></pagamentosPorData>'+
    '<totaisDemonstrativo><valorInformadoBruto>999</valorInformadoBruto><valorGlosaBruto>99</valorGlosaBruto><debitosCreditosDemonstrativo><indicador>D</indicador><tipoDebitoCredito>01</tipoDebitoCredito><valorDbCr>12</valorDbCr></debitosCreditosDemonstrativo></totaisDemonstrativo></demonstrativoPagamento></mensagemTISS>'
  for (const normalize of [frontend, backend]) {
    const {payload} = normalize(xml)
    assert.equal(payload.totais.valor_informado,999)
    assert.equal(payload.totais_operacionais.valor_informado,300)
    assert.equal(payload.totais_operacionais.valor_glosa,30)
    assert.deepEqual(payload.debitos_creditos.map(item=>[item.data,item.valor]),[['2026-10-01',5],['2026-10-02',7]])
    assert.equal(payload.totais.valor_tributos,12)
  }
  const source = await readFile(new URL('../src/pages/app/ImportarDemonstrativo.jsx', import.meta.url), 'utf8')
  const processor = await readFile(new URL('../supabase/functions/processar-tiss-retorno/index.ts', import.meta.url), 'utf8')
  assert.ok(source.includes('processarMensagemTiss({ mensagemId: queuedMessage.id })'))
  assert.ok(source.includes('resumo.totais_operacionais'))
  assert.ok(source.includes('totalInformado += valorInformadoOperacional'))
  assert.ok(source.includes('totalGlosa += valorGlosaOperacional'))
  assert.ok(processor.includes('summaryPayload.totais_operacionais'))
})
