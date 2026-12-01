import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const page = fs.readFileSync(
  new URL('../src/pages/app/clinica/LotesClinicaTiss.jsx', import.meta.url),
  'utf8'
)

test('painel apresenta indicadores separados por situação do lote', () => {
  assert.match(page, /label="Em elaboração"/)
  assert.match(page, /label="Enviados \/ protocolados"/)
  assert.match(page, /label="Processados"/)
  assert.match(page, /label="Rejeitados"/)
})

test('pesquisa permite localizar lote por número, protocolo, descrição ou convênio', () => {
  assert.ok(page.includes('const [buscaLote, setBuscaLote]'))
  assert.match(page, /l\.numero_lote, l\.protocolo, l\.descricao, l\.convenios\?\.nome/)
})

test('filtros de convênio e período são aplicados antes de exibir os lotes', () => {
  assert.ok(page.includes('const [filtroConvenioLote, setFiltroConvenioLote]'))
  assert.ok(page.includes('const [dataInicialLote, setDataInicialLote]'))
  assert.ok(page.includes('const [dataFinalLote, setDataFinalLote]'))
  assert.match(page, /criado < dataInicialLote/)
  assert.match(page, /criado > dataFinalLote/)
})

test('tabela exibe competência, versão TISS, protocolo e data de criação', () => {
  assert.match(page, /header:'Competência'/)
  assert.match(page, /header:'Versão TISS'/)
  assert.match(page, /header:'Protocolo'/)
  assert.match(page, /header:'Criado em'/)
})
