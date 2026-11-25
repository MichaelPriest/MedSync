import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const page = fs.readFileSync(new URL('../src/pages/app/clinica/ComprasEstoqueClinica.jsx', import.meta.url), 'utf8')
const service = fs.readFileSync(new URL('../src/services/clinicaComprasEstoqueService.js', import.meta.url), 'utf8')

test('alertas de estoque respeitam mínimos por unidade e fallback do catálogo', () => {
  assert.match(page, /const baixoEstoque = useMemo/)
  assert.match(page, /minimos\.get\(s\.id\)\?\.estoque_minimo \?\? s\.clinica_estoque_produtos\?\.estoque_minimo/)
  assert.match(page, /grupo\.quantidade \+= Number\(saldo\.quantidade \|\| 0\)/)
  assert.match(page, /const minimoEstoque = \(saldo\)/)
  assert.match(page, /value: 'alertas', label: 'Alertas'/)
})

test('lotes vencidos e próximos do vencimento consideram somente saldos positivos', () => {
  assert.match(page, /const lotesVencidos = useMemo/)
  assert.match(page, /const lotesAVencer = useMemo/)
  assert.match(page, /diasParaVencer\(s\.validade\) < 0/)
  assert.match(page, /diasParaVencer\(s\.validade\) <= 30/)
  assert.match(page, /Number\(s\.quantidade \|\| 0\) > 0/)
})

test('exportação CSV inclui unidade, produto, lote, validade, saldo e mínimo efetivo', () => {
  assert.match(page, /function exportarAlertasCsv/)
  assert.match(page, /baixarCsv\('medsync-alertas-estoque\.csv'/)
  assert.match(page, /'Mínimo por unidade'/)
  assert.match(page, /Exportar CSV/)
  assert.match(page, /URL\.createObjectURL/)
  assert.match(service, /clinica_estoque_minimos_unidade/)
})
