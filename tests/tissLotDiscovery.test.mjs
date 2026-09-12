import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const functionPath = path.join(root, 'supabase/functions/tiss-lot-discovery/index.ts')
const source = fs.readFileSync(functionPath, 'utf8')

const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), 'utf8')

test('descoberta de lotes é somente leitura e nunca materializa financeiro', () => {
  assert.match(source, /modo:\s*'somente_leitura'/)
  assert.match(source, /persistiu_retorno:\s*false/)
  assert.match(source, /alterou_financeiro:\s*false/)
  assert.match(source, /criou_conciliacao:\s*false/)
  assert.match(source, /DEMONSTRATIVO_PAGAMENTO_POR_COMPETENCIA/)
  assert.doesNotMatch(source, /persistIncomingXml/)
  assert.doesNotMatch(source, /processQueuedReturn/)
  assert.doesNotMatch(source, /\.from\(['"]conciliacoes['"]\)\.(insert|update|upsert|delete)/)
  assert.doesNotMatch(source, /valor_pago\s*:/)
  assert.doesNotMatch(source, /valor_glosa\s*:/)
})

test('diagnóstico reconhece limite do TISS para lotes ainda não pagos no portal', () => {
  assert.match(source, /TISS padrão não possui operação para listar todos os lotes abertos do portal/)
  assert.match(source, /Lotes ainda não pagos podem exigir API\/integração específica do portal/)
  assert.match(source, /requestDemonstrative/)
  assert.match(source, /competencia:\s*competence/)
  assert.match(source, /extractAutoConciliationSeeds/)
})

test('função de descoberta exige JWT e entra no deploy protegido', () => {
  const config = read('supabase/config.toml')
  const deploy = read('.github/workflows/deploy-tiss-runtime.yml')
  assert.match(config, /\[functions\.tiss-lot-discovery\]\s*\nverify_jwt = true/)
  assert.match(deploy, /supabase\/functions\/tiss-lot-discovery\/\*\*/)
  assert.match(deploy, /supabase functions deploy tiss-lot-discovery/)
  assert.doesNotMatch(deploy, /tiss-lot-discovery[^\n]*--no-verify-jwt/)
})

test('Laboratório TISS expõe descoberta por competência sem depender de protocolo local', () => {
  const component = read('src/components/tiss/ConsultaProtocolosPendentesTiss.jsx')
  const service = read('src/services/integracaoTissService.js')
  assert.match(component, /Descoberta de lotes fora do MedSync/)
  assert.match(component, /type="month"/)
  assert.match(component, /diagnosticarDescobertaLotes/)
  assert.match(component, /A consulta não persiste XML nem cria conciliação/)
  assert.match(service, /tiss-lot-discovery/)
  assert.match(service, /listarOperadorasDescobertaLotes/)
  assert.match(service, /diagnosticarDescobertaLotes/)
})

test('Edge Function de descoberta gera bundle válido', () => {
  const out = path.join(os.tmpdir(), `medsync-lot-discovery-${process.pid}.mjs`)
  const result = spawnSync(process.execPath, [
    path.join(root, 'node_modules/esbuild/bin/esbuild'),
    functionPath,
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
