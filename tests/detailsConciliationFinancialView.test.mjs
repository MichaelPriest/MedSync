import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const details = fs.readFileSync(new URL('../src/pages/app/DetalhesConciliacaoAtualizado.jsx', import.meta.url), 'utf8')
const app = fs.readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')

test('rota de detalhes usa a visão financeira atualizada sem remover detalhes legados', () => {
  assert.match(app, /DetalhesConciliacaoAtualizado/)
  assert.match(details, /<DetalhesConciliacao \/>/)
})

test('detalhes separa tributos da operadora e nota fiscal', () => {
  assert.match(details, /Operadora · Demonstrativo TISS/)
  assert.match(details, /Nota Fiscal/)
  assert.match(details, /metadata\?\.tributos_operadora/)
  assert.match(details, /metadata\?\.nota_fiscal\?\.tributos/)
  for (const tax of ['irrf', 'iss', 'inss', 'pis', 'cofins', 'csll']) assert.match(details, new RegExp(tax))
})

test('detalhes diferencia previsão e pagamento real', () => {
  assert.match(details, /Previsão de pagamento/)
  assert.match(details, /Pagamento real/)
  assert.match(details, /data_pagamento_realizada/)
  assert.match(details, /Previsão; não é evidência de recebimento/)
})
