import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const sourcePath = path.join(root, 'supabase/functions/_shared/tiss.ts')
const out = path.join(os.tmpdir(), `medsync-orizon-manual-identity-${process.pid}.mjs`)
const bundle = spawnSync(process.execPath, [
  path.join(root, 'node_modules/esbuild/bin/esbuild'),
  sourcePath,
  '--bundle',
  '--platform=node',
  '--format=esm',
  `--outfile=${out}`,
], { cwd: root, encoding: 'utf8' })
assert.equal(bundle.status, 0, bundle.stderr || bundle.stdout)
const tiss = await import(`${pathToFileURL(out).href}?v=${Date.now()}`)
process.on('exit', () => fs.rmSync(out, { force: true }))

test('Orizon usa o código explicitamente resolvido como remetente mesmo com CNPJ global', () => {
  const config = {
    integration_provider: 'ORIZON',
    versao_padrao: '4.03.00',
    auth_type: 'BASIC',
    login: 'LoginTeste',
    senha: 'segredo',
    cnpj_prestador: '20384928000124',
    prestador_codigos: [
      { codigo: '56509', escopo: 'CONSULTA', ativo: true },
      { codigo: '975249', escopo: 'TERAPIA', ativo: true },
    ],
  }

  const scoped = tiss.withProviderCode(config, '975249')
  const header = tiss.buildTissHeader(scoped, '005711', 'SOLIC_STATUS_PROTOCOLO')
  const body = tiss.providerContractXml(scoped)

  assert.match(header.xml, /<tiss:codigoPrestadorNaOperadora>975249<\/tiss:codigoPrestadorNaOperadora>/)
  assert.doesNotMatch(header.xml, /<tiss:CNPJ>20384928000124<\/tiss:CNPJ>/)
  assert.match(header.xml, /<tiss:loginPrestador>LoginTeste<\/tiss:loginPrestador>/)
  assert.match(body.xml, /<tiss:codigoPrestadorNaOperadora>975249<\/tiss:codigoPrestadorNaOperadora>/)
})

test('integração direta preserva CNPJ global no cabeçalho quando o código é apenas assistencial', () => {
  const config = {
    integration_provider: 'DIRECT',
    versao_padrao: '4.03.00',
    auth_type: 'NONE',
    cnpj_prestador: '20384928000124',
    prestador_codigos: [
      { codigo: '56509', escopo: 'CONSULTA', ativo: true },
      { codigo: '975249', escopo: 'TERAPIA', ativo: true },
    ],
  }
  const scoped = tiss.withProviderCode(config, '975249')
  assert.match(tiss.providerIdentityXml(scoped).xml, /<tiss:CNPJ>20384928000124<\/tiss:CNPJ>/)
})
