import test from 'node:test'
import assert from 'node:assert/strict'
import {
  calcularConferenciaFinanceira,
  classificarEtapaFechamento,
  temRecebimentoRegistrado,
} from '../src/utils/conciliacaoFechamento.js'

test('conciliação sem recebimento não é classificada como divergência', () => {
  const conciliacao = {
    status: 'pendente',
    valor_cobrado: 1000,
    valor_pago: 0,
    valor_tributos: 0,
    valor_glosa: 0,
    liberacao_status: 'nao_solicitada',
  }
  assert.equal(temRecebimentoRegistrado(conciliacao), false)
  assert.equal(classificarEtapaFechamento(conciliacao).etapa, 'aguardando_recebimento')
})

test('valor pago isolado não é evidência de recebimento', () => {
  const conciliacao = {
    status: 'processada',
    valor_cobrado: 1000,
    valor_pago: 1000,
    valor_tributos: 0,
    valor_glosa: 0,
    liberacao_status: 'nao_solicitada',
  }
  assert.equal(temRecebimentoRegistrado(conciliacao), false)
  assert.equal(classificarEtapaFechamento(conciliacao).etapa, 'aguardando_recebimento')
})

test('previsão de pagamento não é evidência de recebimento', () => {
  const conciliacao = {
    status: 'processada',
    valor_cobrado: 1000,
    valor_pago: 0,
    valor_tributos: 0,
    valor_glosa: 0,
    data_pagamento: '2026-09-15',
    liberacao_status: 'nao_solicitada',
  }
  assert.equal(temRecebimentoRegistrado(conciliacao), false)
  assert.equal(classificarEtapaFechamento(conciliacao).etapa, 'aguardando_recebimento')
})

test('data real ou histórico de demonstrativo continuam sendo evidência de recebimento', () => {
  assert.equal(temRecebimentoRegistrado({ data_pagamento_realizada: '2026-09-10' }), true)
  assert.equal(temRecebimentoRegistrado({ historico_pagamentos: [{ numero_demonstrativo: 'D1' }] }), true)
  assert.equal(temRecebimentoRegistrado({ metadata: { historico_pagamentos: [{ numero_demonstrativo: 'D2' }] } }), true)
})

test('pagamento líquido com retenção é conciliado sem gerar divergência artificial', () => {
  const financeiro = calcularConferenciaFinanceira({
    valor_cobrado: 2600,
    valor_pago: 2207.71,
    valor_tributos: 112.29,
    valor_glosa: 280,
  })
  assert.equal(financeiro.convencaoPagamento, 'liquido')
  assert.equal(financeiro.reconciliado, true)
  assert.ok(Math.abs(financeiro.diferenca) <= 0.01)
})

test('legado com valor pago bruto e tributos separados não é reaberto por retenção', () => {
  const financeiro = calcularConferenciaFinanceira({
    valor_cobrado: 4300,
    valor_pago: 4300,
    valor_tributos: 262.88,
    valor_glosa: 0,
  })
  assert.equal(financeiro.convencaoPagamento, 'bruto')
  assert.equal(financeiro.reconciliado, true)
})

test('diferença financeira real após recebimento vai para conferência', () => {
  const conciliacao = {
    status: 'processada',
    valor_cobrado: 1000,
    valor_pago: 700,
    valor_tributos: 50,
    valor_glosa: 100,
    data_pagamento_realizada: '2026-09-01',
    liberacao_status: 'nao_solicitada',
  }
  const estado = classificarEtapaFechamento(conciliacao)
  assert.equal(estado.etapa, 'com_diferenca')
  assert.equal(estado.podeFechar, false)
})

test('recurso aberto bloqueia fechamento final mesmo com financeiro reconciliado', () => {
  const conciliacao = {
    status: 'processada',
    valor_cobrado: 1000,
    valor_pago: 900,
    valor_glosa: 100,
    data_pagamento_realizada: '2026-09-01',
    liberacao_status: 'nao_solicitada',
  }
  const estado = classificarEtapaFechamento(conciliacao, [{ status: 'protocolado' }])
  assert.equal(estado.etapa, 'em_recurso')
  assert.equal(estado.podeFechar, false)
})

test('conciliação reconciliada sem recurso fica pronta para fechamento', () => {
  const conciliacao = {
    status: 'processada',
    valor_cobrado: 1000,
    valor_pago: 850,
    valor_tributos: 50,
    valor_glosa: 100,
    data_pagamento_realizada: '2026-09-01',
    liberacao_status: 'nao_solicitada',
  }
  const estado = classificarEtapaFechamento(conciliacao, [])
  assert.equal(estado.etapa, 'pronta')
  assert.equal(estado.podeFechar, true)
})

test('conciliação histórica já finalizada permanece fechada quando valores continuam reconciliados', () => {
  const conciliacao = {
    status: 'conciliada',
    valor_cobrado: 1000,
    valor_pago: 1000,
    valor_tributos: 61.5,
    valor_glosa: 0,
    liberacao_status: 'liberada',
  }
  assert.equal(classificarEtapaFechamento(conciliacao).etapa, 'fechada')
})

test('status histórico liberado não oculta diferença financeira atual', () => {
  const conciliacao = {
    status: 'conciliada',
    valor_cobrado: 1000,
    valor_pago: 700,
    valor_tributos: 0,
    valor_glosa: 100,
    data_pagamento_realizada: '2026-09-01',
    liberacao_status: 'liberada',
  }
  const estado = classificarEtapaFechamento(conciliacao)
  assert.equal(estado.etapa, 'com_diferenca')
  assert.equal(estado.podeFechar, false)
  assert.match(estado.motivoBloqueio, /histórico está marcado como fechado/i)
})

test('status histórico liberado não oculta recurso ainda aberto', () => {
  const conciliacao = {
    status: 'conciliada_com_glosa',
    valor_cobrado: 1000,
    valor_pago: 900,
    valor_glosa: 100,
    data_pagamento_realizada: '2026-09-01',
    liberacao_status: 'liberada',
  }
  const estado = classificarEtapaFechamento(conciliacao, [{ status: 'protocolado' }])
  assert.equal(estado.etapa, 'em_recurso')
  assert.equal(estado.podeFechar, false)
})

test('status financeiro sozinho não pula a aprovação de fechamento', () => {
  const conciliacao = {
    status: 'conciliada',
    valor_cobrado: 1000,
    valor_pago: 1000,
    data_pagamento_realizada: '2026-09-01',
    liberacao_status: 'nao_solicitada',
  }
  const estado = classificarEtapaFechamento(conciliacao, [])
  assert.equal(estado.etapa, 'pronta')
  assert.equal(estado.podeFechar, true)
})

test('linhas terminais de recurso prevalecem sobre agregado antigo positivo', () => {
  const conciliacao = {
    status: 'processada',
    valor_cobrado: 1000,
    valor_pago: 900,
    valor_glosa: 100,
    valor_recurso_em_aberto: 100,
    data_pagamento_realizada: '2026-09-01',
  }
  const estado = classificarEtapaFechamento(conciliacao, [{ status: 'deferido' }])
  assert.equal(estado.etapa, 'pronta')
  assert.equal(estado.recursoAberto, false)
})
