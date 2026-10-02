import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const bridge = fs.readFileSync(new URL('../src/pages/app/DetalhesConciliacaoAtualizado.jsx', import.meta.url), 'utf8')
const details = fs.readFileSync(new URL('../src/pages/app/DetalhesConciliacao.jsx', import.meta.url), 'utf8')
const app = fs.readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')

test('rota de detalhes preserva a tela original sem camada visual paralela', () => {
  assert.match(app, /DetalhesConciliacaoAtualizado/)
  assert.match(bridge, /import DetalhesConciliacao from '\.\/DetalhesConciliacao'/)
  assert.match(bridge, /return <DetalhesConciliacao \/>/)
  assert.doesNotMatch(bridge, /Resumo financeiro da conciliação/)
  assert.doesNotMatch(bridge, /Pagamento e tributos/)
})

test('design original continua com as abas e identidade visual existentes', () => {
  for (const label of ['Geral', 'Valores', 'Glosas', 'Recursos', 'Guias', 'Anexos']) {
    assert.match(details, new RegExp(label))
  }
  assert.match(details, /from-sky-600 to-indigo-700/)
  assert.match(details, /setActiveTab/)
})

test('detalhes original preserva financeiro, previsão e pagamento real', () => {
  assert.match(details, /Recebido Evidenciado \(bruto\)/)
  assert.match(details, /Tributos Retidos/)
  assert.match(details, /data_pagamento_realizada/)
  assert.match(details, /data_pagamento/)
  assert.match(details, /Histórico de Pagamentos/)
})

test('detalhes original preserva guias, glosas, recursos e anexos privados', () => {
  assert.match(details, /from\('guias_tiss'\)/)
  assert.match(details, /from\('glosas'\)/)
  assert.match(details, /from\('recursos'\)/)
  assert.match(details, /from\('anexos'\)/)
  assert.match(details, /abrirAnexoPrivado/)
})

test('dados tributários por natureza continuam disponíveis no modelo para integração no layout original', () => {
  const editor = fs.readFileSync(new URL('../src/pages/app/EditarConciliacaoV3.jsx', import.meta.url), 'utf8')
  assert.match(editor, /tributos_operadora/)
  assert.match(editor, /metadata\.nota_fiscal/)
  for (const tax of ['valor_irrf', 'valor_iss', 'valor_inss', 'valor_pis', 'valor_cofins', 'valor_csll']) {
    assert.match(editor, new RegExp(tax))
  }
})
