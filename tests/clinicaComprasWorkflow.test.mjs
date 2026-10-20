import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const migration = fs.readFileSync(new URL('../supabase/migrations/20261020120000_clinica_compras_fluxo_transacional.sql', import.meta.url), 'utf8')
const service = fs.readFileSync(new URL('../src/services/clinicaComprasEstoqueService.js', import.meta.url), 'utf8')
const page = fs.readFileSync(new URL('../src/pages/app/clinica/ComprasEstoqueClinica.jsx', import.meta.url), 'utf8')

test('workflow de compras cria solicitação, registra cotações e controla transições no banco', () => {
  for (const fn of ['clinica_compras_criar_solicitacao','clinica_compras_registrar_cotacao','clinica_compras_transicionar','clinica_compras_receber']) {
    assert.match(migration, new RegExp('function public\\.' + fn))
    assert.match(migration, new RegExp('grant execute on function public\\.' + fn))
  }
  assert.match(migration, /clinica_compra_cotacoes/)
  assert.match(migration, /clinica_compra_eventos/)
  assert.match(migration, /O status da compra só pode mudar pelo fluxo transacional/)
  assert.match(migration, /revoke insert, update, delete on public\.clinica_compras from authenticated/)
  assert.match(migration, /revoke insert, update, delete on public\.clinica_compra_itens from authenticated/)
  assert.match(migration, /revoke insert, update, delete on public\.clinica_compra_cotacoes from authenticated/)
})

test('aprovação exige cotação e solicitante diferente do aprovador', () => {
  assert.match(migration, /Registre ao menos uma cotação antes de solicitar aprovação/)
  assert.match(migration, /Quem solicitou a compra não pode aprovar a própria solicitação/)
  assert.match(migration, /Selecione um fornecedor com cotação registrada/)
})

test('recebimento transacional protege quantidade, lote, validade e saldo e registra movimento', () => {
  assert.match(migration, /Quantidade recebida inválida ou superior ao pedido/)
  assert.match(migration, /Informe o lote deste produto/)
  assert.match(migration, /Não é permitido receber lote vencido/)
  assert.match(migration, /insert into public\.clinica_estoque_movimentos/)
  assert.match(migration, /on conflict \(tenant_id,unidade_id,produto_id/)
  assert.match(migration, /origem_tipo,origem_id/)
})

test('compra recebida vincula conta a pagar sem criar receita de convênio', () => {
  assert.match(migration, /'pagar','fornecedor','outro'/)
  assert.match(migration, /clinica_financeiro_titulos_origem_check/)
  assert.match(migration, /'conciliacao','compras_clinica','outro'/)
  assert.match(migration, /'origem','compras_clinica'/)
  assert.match(migration, /on conflict \(tenant_id,origem,origem_id,tipo,natureza\)/)
  assert.doesNotMatch(migration, /'receber','faturamento_convenio'/)
})

test('tela e serviço disponibilizam o fluxo operacional em vez de apenas uma lista', () => {
  for (const rpc of ['clinica_compras_criar_solicitacao','clinica_compras_transicionar','clinica_compras_registrar_cotacao','clinica_compras_receber']) assert.ok(service.includes(rpc))
  for (const action of ['Nova solicitação','Registrar cotação','Enviar para aprovação','Aprovar','Emitir pedido','Receber']) assert.ok(page.includes(action))
  assert.match(page, /Histórico/)
})
