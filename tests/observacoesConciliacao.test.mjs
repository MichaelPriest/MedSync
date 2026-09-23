import test from 'node:test'
import assert from 'node:assert/strict'
import { extrairEventosObservacoes, filtrarEventosObservacoes, formatarMoedaLog, normalizarNumeroMoedaLog } from '../src/utils/observacoesConciliacao.js'

const observacoes = `Lote 287 - 10 guias | Protocolo: 223814017 | Recurso: 16318779

[2026-09-17T18:13:36.233Z] DEMONSTRATIVO 005711_521386036.xml
   Alterações:
   valor_pago: R$ 1820.00
   valor_glosa: R$ 600.00
   valor_tributos: R$ 23.88
   data_pagamento_realizada: 2026-02-25
   total_guias_processadas: 2
   status: conciliada_com_glosa → conciliada_com_glosa
   Detalhes dos lotes:
   [2026-09-17T18:13:34.598Z] Demonstrativo 521386036 - Pagamento: R$ 0.00 | Glosa: R$ 600.00 | Tributos XML: R$ 23.88 | Guias: 2

[2026-09-23T21:23:33.610Z] DEMONSTRATIVO 005711_522224419.xml
   Alterações:
   valor_pago: R$ 2120.00
   valor_glosa: R$ 300.00
   valor_tributos: R$ 13.95
   data_pagamento_realizada: 2026-07-14
   total_guias_processadas: 1
   status: conciliada_com_glosa → conciliada_com_glosa
`

test('observações são separadas em resumo e eventos pesquisáveis', () => {
  const parsed = extrairEventosObservacoes(observacoes)
  assert.match(parsed.resumo, /Lote 287/)
  assert.ok(parsed.eventos.length >= 2)

  const evento = parsed.eventos.find((item) => item.numeroDemonstrativo === '522224419')
  assert.ok(evento)
  assert.equal(evento.tipo, 'demonstrativo')
  assert.equal(evento.dataPagamento, '2026-07-14')
  assert.equal(evento.guias, '1')
  assert.equal(evento.pagamento, '300.00')
  assert.equal(evento.glosa, '0.00')
  assert.equal(evento.tributos, '13.95')
})

test('busca encontra demonstrativo sem percorrer texto bruto', () => {
  const { eventos } = extrairEventosObservacoes(observacoes)
  const filtrados = filtrarEventosObservacoes(eventos, { busca: '522224419', tipo: 'todos' })
  assert.equal(filtrados.length, 1)
  assert.equal(filtrados[0].numeroDemonstrativo, '522224419')
})

test('observação simples continua disponível mesmo sem log estruturado', () => {
  const parsed = extrairEventosObservacoes('Qtd Contas: 3 | Protocolo: 1168970737')
  assert.equal(parsed.eventos.length, 0)
  assert.equal(parsed.resumo, 'Qtd Contas: 3 | Protocolo: 1168970737')
})


test('valores monetários de logs aceitam decimal TISS e formato pt-BR sem multiplicar por 100', () => {
  assert.equal(normalizarNumeroMoedaLog('300.00'), 300)
  assert.equal(normalizarNumeroMoedaLog('2,420.01'), 2420.01)
  assert.equal(normalizarNumeroMoedaLog('2.420,01'), 2420.01)
  assert.equal(normalizarNumeroMoedaLog('300,00'), 300)
  assert.equal(formatarMoedaLog('300.00'), 'R$ 300,00')
  assert.equal(formatarMoedaLog('2420.01'), 'R$ 2.420,01')
})


test('campos do movimento não confundem Glosa com valor_glosa acumulado', () => {
  const parsed = extrairEventosObservacoes(`[2026-09-23T21:23:33.610Z] DEMONSTRATIVO 005711_522224419.xml
   valor_pago: R$ 2120.00
   valor_glosa: R$ 300.00
   valor_tributos: R$ 149.76
   Detalhes dos lotes:
   [2026-09-23T21:23:33.000Z] Demonstrativo 522224419 - Pagamento: R$ 300.00 | Glosa: R$ 0.00 | Tributos XML: R$ 13.95 | Guias: 1`)
  assert.equal(parsed.eventos[0].pagamento, '300.00')
  assert.equal(parsed.eventos[0].glosa, '0.00')
  assert.equal(parsed.eventos[0].tributos, '13.95')
})
