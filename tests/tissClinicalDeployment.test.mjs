import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const workflow = readFileSync(new URL('../.github/workflows/deploy-tiss-runtime.yml', import.meta.url), 'utf8')
const config = readFileSync(new URL('../supabase/config.toml', import.meta.url), 'utf8')

test('deploy TISS publica a elegibilidade clínica também nas alterações diretas', () => {
  assert.ok(workflow.includes("'supabase/functions/clinica-elegibilidade/**'"))
  assert.ok(workflow.includes("'supabase/functions/_shared/**'"))
  assert.match(workflow, /supabase functions deploy clinica-elegibilidade --project-ref "\$SUPABASE_PROJECT_REF" --use-api --yes/)
  const line = workflow.split('\n').find(value => value.includes('functions deploy clinica-elegibilidade'))
  assert.doesNotMatch(line, /--no-verify-jwt/)
  assert.match(config, /\[functions\.clinica-elegibilidade\]\s*verify_jwt = true/)
})
