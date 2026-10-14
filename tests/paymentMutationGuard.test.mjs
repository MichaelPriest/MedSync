import test from 'node:test'
import assert from 'node:assert/strict'
import {
  guardPaymentMutation,
  hasConciliacaoPaymentEvidence,
  hasGuiaPaymentEvidence,
} from '../src/utils/paymentEvidenceGuard.js'

test('update manual exclusivo de pagamento da guia é bloqueado', () => {
  const result = guardPaymentMutation('guias_tiss', 'update', {
    valor_pago_guia: 850,
    data_pagamento: '2026-09-11',
    status_conciliacao: 'conciliada',
    updated_at: '2026-09-11T03:00:00Z',
  })

  assert.equal(result.action, 'block')
  assert.equal(result.values.valor_pago_guia, undefined)
  assert.equal(result.values.status_conciliacao, undefined)
})

test('formulário amplo de conciliação mantém campos administrativos e ignora pagamento manual', () => {
  const result = guardPaymentMutation('conciliacoes', 'update', {
    observacoes: 'ajuste cadastral',
    protocolo: 'ABC123',
    valor_pago: 900,
    data_pagamento_realizada: '2026-09-11',
    status: 'pendente',
  })

  assert.equal(result.action, 'sanitize')
  assert.equal(result.values.observacoes, 'ajuste cadastral')
  assert.equal(result.values.protocolo, 'ABC123')
  assert.equal(result.values.valor_pago, undefined)
  assert.equal(result.values.data_pagamento_realizada, undefined)
})

test('status financeiro terminal da guia sem demonstrativo é bloqueado', () => {
  const result = guardPaymentMutation('guias_tiss', 'update', {
    status_conciliacao: 'conciliada',
  })

  assert.equal(result.action, 'block')
})

test('recalculo administrativo não deve reenviar status terminal sem evidência', () => {
  const result = guardPaymentMutation('conciliacoes', 'update', {
    valor_glosa_original: 120,
    valor_recurso: 0,
    updated_at: '2026-10-14T12:00:00Z',
  })

  assert.equal(result.action, 'allow')
})

test('fechamento liberado sem mutação de pagamento passa sem aviso financeiro', () => {
  const values = {
    status: 'conciliada',
    liberacao_status: 'liberada',
    liberacao_decidida_em: '2026-09-11T03:00:00Z',
  }
  const result = guardPaymentMutation('conciliacoes', 'update', values)

  assert.equal(result.action, 'allow')
  assert.deepEqual(result.values, values)
})

test('fechamento liberado preserva status mas descarta data real fabricada', () => {
  const result = guardPaymentMutation('conciliacoes', 'update', {
    status: 'conciliada',
    liberacao_status: 'liberada',
    liberacao_decidida_em: '2026-09-11T03:00:00Z',
    data_pagamento_realizada: '2026-09-11',
  })

  assert.equal(result.action, 'sanitize')
  assert.equal(result.values.status, 'conciliada')
  assert.equal(result.values.data_pagamento_realizada, undefined)
})

test('demonstrativo persistido permite atualização financeira da conciliação', () => {
  const values = {
    valor_pago: 850,
    data_pagamento_realizada: '2026-09-11',
    historico_pagamentos: [{ numero_demonstrativo: 'D-100' }],
  }

  assert.equal(hasConciliacaoPaymentEvidence(values), true)
  assert.equal(guardPaymentMutation('conciliacoes', 'update', values).action, 'allow')
})

test('histórico de pagamentos no metadata é evidência documental válida', () => {
  const values = {
    valor_pago: 850,
    data_pagamento_realizada: '2026-09-11',
    metadata: {
      historico_pagamentos: [{ numero_demonstrativo: 'D-102', valor_pago: 850 }],
    },
  }

  assert.equal(hasConciliacaoPaymentEvidence(values), true)
  assert.equal(guardPaymentMutation('conciliacoes', 'update', values).action, 'allow')
})

test('valor pago isolado não é evidência documental', () => {
  assert.equal(hasConciliacaoPaymentEvidence({ valor_pago: 850 }), false)
})

test('marcador do WebService permite atualização financeira da guia', () => {
  const values = {
    valor_pago_guia: 850,
    data_pagamento_realizada: '2026-09-11',
    metadata: { ultimo_pagamento_tiss_mensagem_id: 'msg-123' },
  }

  assert.equal(hasGuiaPaymentEvidence(values), true)
  assert.equal(guardPaymentMutation('guias_tiss', 'update', values).action, 'allow')
})

test('insert de guia com valor liberado não pode nascer como pagamento sem demonstrativo', () => {
  const result = guardPaymentMutation('guias_tiss', 'insert', {
    valor_informado_guia: 1000,
    valor_liberado_guia: 850,
    valor_pago_guia: 850,
    data_pagamento: '2026-09-11',
    status_conciliacao: 'conciliada',
  })

  assert.equal(result.action, 'sanitize')
  assert.equal(result.values.valor_liberado_guia, 850)
  assert.equal(result.values.valor_pago_guia, 0)
  assert.equal(result.values.data_pagamento, null)
  assert.equal(result.values.status_conciliacao, 'pendente')
})

test('insert financeiro com demonstrativo mantém pagamento informado', () => {
  const result = guardPaymentMutation('guias_tiss', 'insert', {
    valor_pago_guia: 850,
    data_pagamento_realizada: '2026-09-11',
    demonstrativo_pagamento: { numero: 'D-101' },
    status_conciliacao: 'conciliada',
  })

  assert.equal(result.action, 'allow')
  assert.equal(result.values.valor_pago_guia, 850)
})

test('tabelas não financeiras não são alteradas pelo guard', () => {
  const values = { valor_pago: 99 }
  const result = guardPaymentMutation('pagamentos', 'update', values)
  assert.equal(result.action, 'allow')
  assert.equal(result.values, values)
})
