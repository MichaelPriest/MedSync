import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const page = fs.readFileSync(
  new URL('../src/pages/app/clinica/LotesClinicaTiss.jsx', import.meta.url),
  'utf8'
)

test('assistente de lotes exige selecionar convênio antes das guias', () => {
  assert.match(page, /const \[convenioId, setConvenioId\] = useState\(''\)/)
  assert.match(page, /Selecione o convênio/)
  assert.match(page, /Escolha primeiro o convênio para carregar somente as guias correspondentes/)
})

test('lista de guias é filtrada pelo convênio selecionado', () => {
  assert.match(page, /convenioId \? guiasParaEscolha\.filter\(\(guia\) => guia\.convenio_id === convenioId\) : \[\]/)
  assert.match(page, /\{guiasConvenio\.map\(\(g\) =>/)
  assert.match(page, /Nenhuma guia liberada para este convênio/)
})

test('selecionar todas atua somente nas guias do convênio', () => {
  assert.match(page, /guiasConvenio\.map\(\(guia\) => guia\.id\)/)
  assert.match(page, /selecionadas\.length === guiasConvenio\.length/)
})

test('mudança de convênio limpa seleção anterior', () => {
  assert.match(page, /onChange=\{\(value\) => \{[\s\S]*setConvenioId\(value\)[\s\S]*setSelecionadas\(\[\]\)/)
})

test('quebra automática TISS permanece visível depois do filtro por convênio', () => {
  assert.match(page, /no máximo 100 guias em cada XML/)
  assert.match(page, /separação continua automática por unidade, versão TISS e tipo de guia/)
})
