import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {
  classificarFilaConferencia,
  glosaDisponivelParaDecisao,
  resumirGlosasDaConciliacao,
} from '../src/utils/conferenciaFinanceira.js'

test('glosa sem decisão e sem recurso fica disponível para acatar ou recorrer', () => {
  const glosa = { id: 'g1', status: 'pendente', valor: 250, possui_recurso: false }
  assert.equal(glosaDisponivelParaDecisao(glosa, []), true)
  assert.equal(resumirGlosasDaConciliacao([glosa], []).valorDisponivel, 250)
})

test('glosa acatada deixa de aparecer na fila de decisão', () => {
  assert.equal(glosaDisponivelParaDecisao({ id: 'g1', status: 'aceito' }, []), false)
})

test('glosa rejeitada no módulo deixa de aparecer na fila de decisão', () => {
  assert.equal(glosaDisponivelParaDecisao({ id: 'g1', status: 'rejeitado' }, []), false)
})

test('glosa com recurso existente não pode criar uma segunda decisão', () => {
  const glosa = { id: 'g1', status: 'pendente', valor: 400 }
  const recursos = [{ id: 'r1', glosa_id: 'g1', status: 'aberto' }]
  assert.equal(glosaDisponivelParaDecisao(glosa, recursos), false)
})

test('glosa marcada com possui_recurso segue a mesma proteção do módulo de recurso', () => {
  assert.equal(glosaDisponivelParaDecisao({ id: 'g1', possui_recurso: true }, []), false)
})

test('glosa pendente tem prioridade sobre outras diferenças financeiras', () => {
  const conciliacao = {
    valor_cobrado: 1000,
    valor_pago: 700,
    valor_glosa: 200,
    valor_tributos: 0,
    data_pagamento_realizada: '2026-09-10',
  }
  const fila = classificarFilaConferencia(conciliacao, [{ id: 'g1', valor: 200 }], [])
  assert.equal(fila.fila, 'glosas')
})

test('recurso aberto move a conciliação para acompanhamento de recurso', () => {
  const conciliacao = {
    valor_cobrado: 1000,
    valor_pago: 800,
    valor_glosa: 200,
    data_pagamento_realizada: '2026-09-10',
  }
  const glosa = { id: 'g1', valor: 200, possui_recurso: true }
  const recurso = { id: 'r1', glosa_id: 'g1', status: 'aberto', valor_solicitado: 200 }
  const fila = classificarFilaConferencia(conciliacao, [glosa], [recurso])
  assert.equal(fila.fila, 'recursos')
})

test('Conferência Financeira não duplica mutação de aceite e encaminha ao módulo oficial', () => {
  const pagina = fs.readFileSync(new URL('../src/pages/app/ConferenciaFinanceira.jsx', import.meta.url), 'utf8')
  assert.match(pagina, /\/conciliacao\/recursos\/\$\{item\.id\}/)
  assert.match(pagina, /Acatar \/ recorrer/)
  assert.doesNotMatch(pagina, /from\('glosas'\)\s*\.update/)
  assert.doesNotMatch(pagina, /from\('recursos'\)\s*\.insert/)
})
