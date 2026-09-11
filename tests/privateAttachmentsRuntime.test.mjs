import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const client = read('src/lib/supabase/client.js')
const service = read('src/services/anexosService.js')
const printButton = read('src/components/PrintPDFButton.jsx')

test('bucket anexos não produz mais URL pública em chamadas legadas', () => {
  assert.match(client, /const originalStorageFrom = supabase\.storage\.from\.bind\(supabase\.storage\)/)
  assert.match(client, /bucket !== 'anexos'/)
  assert.match(client, /property === 'getPublicUrl'/)
  assert.match(client, /medsync-private:\/\/anexos\//)
  assert.match(client, /criarLocalizadorPrivadoAnexo\(path\)/)
  assert.doesNotMatch(service, /getPublicUrl\(/)
})

test('abertura de anexo legado sempre troca localizador por URL assinada curta', () => {
  assert.match(client, /createSignedUrl\(path, SIGNED_URL_TTL_SECONDS\)/)
  assert.match(client, /SIGNED_URL_TTL_SECONDS = 300/)
  assert.match(client, /window\.open = \(url, target, features\)/)
  assert.match(client, /document\.addEventListener\('click'/)
  assert.match(client, /closest\('a\[href\]'\)/)
  assert.match(client, /event\.preventDefault\(\)/)
  assert.match(client, /\/storage\/v1\/object\/public\/anexos\//)
  assert.match(client, /\/storage\/v1\/object\/authenticated\/anexos\//)
})

test('buckets públicos não são afetados pelo compat layer de anexos', () => {
  assert.match(client, /if \(bucket !== 'anexos'\) return storageBucket/)
})

test('botão compartilhado de PDF usa SweetAlert em vez de alert nativo', () => {
  assert.match(printButton, /swalInfo/)
  assert.match(printButton, /swalError/)
  assert.doesNotMatch(printButton, /\balert\s*\(/)
})
