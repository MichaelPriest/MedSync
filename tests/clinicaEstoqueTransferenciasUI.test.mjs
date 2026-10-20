import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const service = fs.readFileSync(new URL('../src/services/clinicaComprasEstoqueService.js', import.meta.url), 'utf8')
const page = fs.readFileSync(new URL('../src/pages/app/clinica/ComprasEstoqueClinica.jsx', import.meta.url), 'utf8')

test('serviço de transferência usa RPCs transacionais sem mutação direta de saldo', () => {
  for (const rpc of [
    'clinica_estoque_criar_transferencia',
    'clinica_estoque_enviar_transferencia',
    'clinica_estoque_receber_transferencia',
  ]) assert.ok(service.includes(rpc))
  assert.match(service, /p_origem_unidade_id: origemUnidadeId/)
  assert.match(service, /p_destino_unidade_id: destinoUnidadeId/)
  assert.match(service, /p_itens: payload/)
  assert.doesNotMatch(service, /from\(['"]clinica_estoque_saldos['"]\)\.update/)
})

test('tela permite solicitar, enviar e receber transferências entre unidades', () => {
  assert.match(page, /Nova transferência/)
  assert.match(page, /Solicitar transferência/)
  assert.match(page, /Confirmar recebimento/)
  assert.match(page, /Unidade de origem/)
  assert.match(page, /Unidade de destino/)
  assert.match(page, /transferencia_saida|Transferência enviada/)
})
