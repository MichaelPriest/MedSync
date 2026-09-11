import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MANUAL_TISS_PAYMENT_MESSAGE,
  buildManualDemonstrativoUrl,
  pagamentoManualPermitidoComEvidencia,
} from '../src/utils/manualTissFlow.js'

test('fallback manual preserva contexto de conciliação e guia', () => {
  assert.equal(
    buildManualDemonstrativoUrl({ conciliacaoId: 'c-1', guiaId: 'g-2', origem: 'detalhes-guia' }),
    '/conciliacao/importar-demonstrativo?conciliacao=c-1&guia=g-2&origem=detalhes-guia',
  )
})

test('rota manual continua válida sem WebService', () => {
  assert.equal(buildManualDemonstrativoUrl({}), '/conciliacao/importar-demonstrativo')
  assert.match(MANUAL_TISS_PAYMENT_MESSAGE, /sem WebService continuam suportadas/i)
})

test('pagamento manual exige evidência de demonstrativo', () => {
  assert.equal(pagamentoManualPermitidoComEvidencia({ possuiDemonstrativo: false }), false)
  assert.equal(pagamentoManualPermitidoComEvidencia({ possuiDemonstrativo: true }), true)
})
