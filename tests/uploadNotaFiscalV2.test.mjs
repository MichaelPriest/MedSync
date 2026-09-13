import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const bridge = fs.readFileSync(new URL('../src/pages/app/UploadNotaFiscal.jsx', import.meta.url), 'utf8')
const source = fs.readFileSync(new URL('../src/pages/app/UploadNotaFiscalV2.jsx', import.meta.url), 'utf8')

test('rota usa UploadNotaFiscalV2 sem manter a tela antiga paralela', () => {
  assert.match(bridge, /UploadNotaFiscalV2/)
  assert.doesNotMatch(bridge, /Tesseract|supabase|handleSubmit/)
})

test('anexo da nota fiscal usa storage privado e não gera URL pública', () => {
  assert.match(source, /uploadAnexoPrivado/)
  assert.doesNotMatch(source, /getPublicUrl\(/)
  assert.match(source, /storage_path/)
  assert.match(source, /url_arquivo: anexo\?\.url \|\| anterior\.url_arquivo/)
})

test('edição recarrega todos os campos relevantes da nota existente', () => {
  for (const token of [
    'n.emitente?.cnpj',
    'n.emitente?.nome',
    'n.emitente?.inscricao_municipal',
    'n.intermediario?.cnpj',
    'trib.iss',
    'trib.inss',
    'trib.irrf',
    'trib.csll',
    'trib.cofins',
    'trib.pis',
    'n.protocolo',
    'n.lote',
    'n.vencimento',
    'n.discriminacao',
  ]) assert.match(source, new RegExp(token.replace(/[?.]/g, '\\$&')))
})

test('edição preserva referência do anexo anterior se não houver novo upload', () => {
  assert.match(source, /anexo_id: anexo\?\.id \|\| anterior\.anexo_id/)
  assert.match(source, /storage_path: anexo\?\.storage_path \|\| anterior\.storage_path/)
  assert.match(source, /data_upload: anexo \? new Date\(\)\.toISOString\(\) : \(anterior\.data_upload \|\| null\)/)
})

test('vínculo com várias conciliações cria referências de anexo sem mover o registro original', () => {
  assert.match(source, /clonarAnexoParaConciliacoes/)
  assert.match(source, /anexo_origem_id: anexo\.id/)
  assert.doesNotMatch(source, /\.update\(\{ conciliacao_id: concId \}\)/)
})

test('tributos da NF permanecem no metadata da nota e são rotulados como NF', () => {
  assert.match(source, /Tributos da NF/)
  assert.match(source, /tributos: TAX_KEYS\.reduce/)
  assert.match(source, /separados dos tributos retidos pela operadora/)
})

test('interface possui modos de visualização e edição e ação de cancelar restaura snapshot', () => {
  assert.match(source, /somenteVisualizacao/)
  assert.match(source, /Modo edição/)
  assert.match(source, /cancelarEdicao/)
  assert.match(source, /setFormData\(\{ \.\.\.snapshot, arquivo: null \}\)/)
  assert.match(source, /Editar NF/)
})
