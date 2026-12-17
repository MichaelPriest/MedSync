import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'

const migration = fs.readFileSync(new URL('../supabase/migrations/20261217114558_tiss_substituir_glosa_materializada.sql', import.meta.url), 'utf8')
const processor = fs.readFileSync(new URL('../supabase/functions/processar-tiss-retorno/index.ts', import.meta.url), 'utf8')

test('substitui resumo sintético somente após inserção de todos os detalhes TISS', () => {
  assert.match(migration, /after insert on public\.glosas\s+referencing new table as novas_glosas\s+for each statement/i)
  assert.match(migration, /for no key update/)
  assert.match(migration, /total_guia is distinct from resumo\.valor/)
  assert.match(migration, /total_detalhes is distinct from resumo\.valor/)
  assert.match(migration, /quantidade_resumos<>1 or quantidade_outros<>0/)
  assert.match(processor, /admin\.from\('glosas'\)\.insert\(inserts\)/)
})

test('não apaga glosa aceita, recursada, vinculada ou de outro tenant', () => {
  for (const table of ['recursos','recursos_glosa','anexos','guias_tiss','recurso_instancias']) {
    assert.ok(migration.includes('exists(select 1 from public.' + table + ' r where r.glosa_id=resumo.id)'))
  }
  assert.match(migration, /resumo\.status is distinct from 'pendente'/)
  assert.match(migration, /resumo\.possui_recurso is distinct from false/)
  assert.match(migration, /resumo\.valor_aceito is not null/)
  assert.match(migration, /delete from public\.glosas g\s+where g\.id=resumo\.id and g\.tenant_id=escopo\.tenant_id and g\.conciliacao_id=escopo\.conciliacao_id/)
  assert.match(migration, /security invoker/i)
  assert.match(migration, /current_user not in \('postgres','service_role'\)/)
  assert.match(migration, /errcode='23514'/)
})
