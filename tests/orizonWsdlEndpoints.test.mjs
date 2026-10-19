import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const source = fs.readFileSync(new URL('../supabase/functions/_shared/tissProviders/orizon.ts', import.meta.url), 'utf8')

test('preset Orizon homolog 4.02 preserva host Fature para lote e status', () => {
  assert.match(source, /lote_guias:\s*`https:\/\/\$\{host\}:6281\/fature\/tiss\/v\$\{token\}\/tissLoteGuias`/)
  assert.match(source, /status_protocolo:\s*`https:\/\/\$\{host\}:6281\/fature\/tiss\/v\$\{token\}\/tissSolicitacaoStatusProtocolo`/)
})

test('preset Orizon homolog usa wsp.hom também em recurso e status de recurso', () => {
  assert.match(source, /const host = homolog \? 'wsp\.hom\.orizonbrasil\.com\.br' : 'wsp\.orizonbrasil\.com\.br'/)
  assert.match(source, /recurso_glosa:\s*`https:\/\/\$\{host\}:6281\/tiss\/v\$\{token\}\/tissEnviaRecursoGlosa`/)
  assert.match(source, /status_recurso_glosa:\s*`https:\/\/\$\{host\}:6281\/tiss\/v\$\{token\}\/tissSolicitaStatusRecurso`/)
  assert.doesNotMatch(source, /wsp-hom\.orizonbrasil\.com\.br/)
})
