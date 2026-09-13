import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'

const editor = fs.readFileSync(new URL('../src/pages/app/EditarConciliacaoV2.jsx', import.meta.url), 'utf8')
const bridge = fs.readFileSync(new URL('../src/pages/app/EditarConciliacao.jsx', import.meta.url), 'utf8')

test('editor antigo aponta para versão revisada', () => {
  assert.match(bridge, /EditarConciliacaoV2/)
})

test('previsão e pagamento real são persistidos em campos independentes', () => {
  assert.match(editor, /data_pagamento:\s*form\.data_previsao_pagamento \|\| null/)
  assert.match(editor, /data_pagamento_realizada:\s*form\.data_pagamento_realizada \|\| null/)
  assert.doesNotMatch(editor, /data_pagamento_realizada:\s*form\.[^\n]+\|\|\s*form\.data_pagamento/)
})

test('ajuste manual de pagamento cria evidência e histórico auditável', () => {
  assert.match(editor, /ultimo_ajuste_manual_pagamento/)
  assert.match(editor, /origem:\s*'ajuste_manual'/)
  assert.match(editor, /historico_pagamentos:\s*historico/)
})

test('metadata anterior é preservado ao salvar', () => {
  assert.match(editor, /\.\.\.previousMetadata/)
  assert.match(editor, /\.\.\.\(previousMetadata\.nota_fiscal \|\| \{\}\)/)
})

test('editor expõe campos operacionais e financeiros antes ausentes', () => {
  for (const field of [
    'codigo_prestador_operadora', 'data_protocolo', 'valor_pago_sem_recurso',
    'valor_glosa_original', 'valor_glosa_aceito', 'valor_recurso_deferido',
    'valor_recurso_indeferido', 'valor_recurso_em_aberto', 'divergencia_status',
    'divergencia_tipo', 'divergencia_observacao', 'liberacao_status', 'liberacao_observacao',
  ]) assert.match(editor, new RegExp(field))
})
