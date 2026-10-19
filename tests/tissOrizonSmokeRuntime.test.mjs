import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const sourcePath = path.join(root, 'supabase/functions/tiss-orizon-smoke/index.ts')
const source = fs.readFileSync(sourcePath, 'utf8')

test('smoke Orizon usa apenas consulta de status e não persiste retorno financeiro', () => {
  assert.match(source, /requestStatusProtocol/)
  assert.match(source, /persistiu_retorno:\s*false/)
  assert.match(source, /alterou_financeiro:\s*false/)
  assert.doesNotMatch(source, /persistIncomingXml/)
  assert.doesNotMatch(source, /processQueuedReturn/)
  assert.doesNotMatch(source, /\.from\(['"]conciliacoes['"]\)\.update/)
})

test('smoke Orizon exige código explícito quando há múltiplas identidades', () => {
  assert.match(source, /múltiplos códigos de prestador/i)
  assert.match(source, /withProviderCode/)
})

test('override diagnóstico compara versão sem persistir configuração', () => {
  assert.match(source, /const versionOverride = trim\(body\?\.versao_tiss\)/)
  assert.match(source, /assertOrizonVersion\(versionOverride\)/)
  assert.match(source, /orizonEndpointPreset\(/)
  assert.match(source, /versao_configurada:\s*configuredVersion/)
  assert.doesNotMatch(source, /\.from\(['"]convenios_integracao['"]\)\.update/)
})

test('override diagnóstico compara HOMOLOG e PRODUCTION sem persistir configuração', () => {
  assert.match(source, /normalizeDiagnosticEnvironment\(body\?\.ambiente\)/)
  assert.match(source, /\['HOMOLOG', 'PRODUCTION'\]/)
  assert.match(source, /ambiente_configurado:\s*configuredEnvironment/)
  assert.match(source, /integration_environment:\s*diagnosticEnvironment/)
  assert.match(source, /override_diagnostico:\s*Boolean\(versionOverride \|\| environmentOverride\)/)
  assert.doesNotMatch(source, /\.from\(['"]convenios_integracao['"]\)\.update/)
})

test('Edge Function de smoke Orizon gera bundle válido', () => {
  const out = path.join(os.tmpdir(), `medsync-orizon-smoke-${process.pid}.mjs`)
  const result = spawnSync(process.execPath, [
    path.join(root, 'node_modules/esbuild/bin/esbuild'),
    sourcePath,
    '--bundle',
    '--platform=neutral',
    '--format=esm',
    '--external:https://*',
    '--external:npm:*',
    `--outfile=${out}`,
  ], { cwd: root, encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr || result.stdout)
  assert.ok(fs.existsSync(out))
  fs.rmSync(out, { force: true })
})
