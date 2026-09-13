import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const details = fs.readFileSync(new URL('../src/pages/app/DetalhesConciliacaoAtualizado.jsx', import.meta.url), 'utf8')
const app = fs.readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')

test('rota de detalhes usa uma única página redesenhada sem renderizar tela legada abaixo', () => {
  assert.match(app, /DetalhesConciliacaoAtualizado/)
  assert.doesNotMatch(details, /import DetalhesConciliacao from '\.\/DetalhesConciliacao'/)
  assert.doesNotMatch(details, /<DetalhesConciliacao \/>/)
})

test('detalhes organiza a tela inteira em abas funcionais', () => {
  for (const label of ['Resumo', 'Pagamento e tributos', 'Guias TISS', 'Glosas e recursos', 'Documentos']) {
    assert.match(details, new RegExp(label))
  }
  assert.match(details, /setActiveTab/)
})

test('detalhes separa tributos da operadora e nota fiscal', () => {
  assert.match(details, /Tributos da operadora · Demonstrativo TISS/)
  assert.match(details, /Tributos da Nota Fiscal/)
  assert.match(details, /metadata\?\.tributos_operadora/)
  assert.match(details, /metadata\?\.nota_fiscal\?\.tributos/)
  for (const tax of ['irrf', 'iss', 'inss', 'pis', 'cofins', 'csll']) assert.match(details, new RegExp(tax))
})

test('detalhes diferencia previsão e pagamento real sem inferência', () => {
  assert.match(details, /Previsão de pagamento/)
  assert.match(details, /Pagamento real/)
  assert.match(details, /data_pagamento_realizada/)
  assert.match(details, /Previsão; não comprova recebimento/)
})

test('detalhes preserva guias, glosas, recursos e anexos privados', () => {
  assert.match(details, /from\('guias_tiss'\)/)
  assert.match(details, /from\('glosas'\)/)
  assert.match(details, /from\('recursos'\)/)
  assert.match(details, /from\('anexos'\)/)
  assert.match(details, /abrirAnexoPrivado/)
})
