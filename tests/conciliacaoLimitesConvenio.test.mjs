import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const page = fs.readFileSync(new URL('../src/pages/app/CentralPendencias.jsx', import.meta.url), 'utf8')

test('pendências usam tolerância de atraso do convênio', () => {
  assert.match(page, /toleranciaAtrasoDias/)
  assert.match(page, /dias\(previsao\) > toleranciaAtrasoDias/)
  assert.match(page, /Tolerância contratual/)
})

test('pendências alertam quando glosa supera limite contratual', () => {
  assert.match(page, /limiteGlosaPercentual/)
  assert.match(page, /LIMITE_GLOSA_EXCEDIDO/)
  assert.match(page, /percentualGlosa > limiteGlosaPercentual/)
})

test('consulta carrega limites do cadastro geral de convênios', () => {
  assert.match(page, /convenios\(id,nome,tolerancia_atraso_dias,limite_glosa_percentual/)
})
