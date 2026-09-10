import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const sourcePath = path.join(root, 'supabase/functions/_shared/tiss.ts')
const out = path.join(os.tmpdir(), `medsync-tiss-provider-identity-${process.pid}.mjs`)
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

const cnpj = '20384928000124'

test('ANS choice: CNPJ não é enviado como codigoPrestadorNaOperadora', () => {
  const config = {
    integration_provider: 'DIRECT',
    versao_padrao: '4.03.00',
    auth_type: 'NONE',
    cnpj_prestador: cnpj,
    codigo_prestador_operadora: cnpj,
  }

  const header = tiss.providerIdentityXml(config)
  const body = tiss.providerContractXml(config)
  assert.match(header.xml, new RegExp(`<tiss:CNPJ>${cnpj}</tiss:CNPJ>`))
  assert.doesNotMatch(header.xml, /codigoPrestadorNaOperadora/)
  assert.match(body.xml, new RegExp(`<tiss:cnpjContratado>${cnpj}</tiss:cnpjContratado>`))
  assert.doesNotMatch(body.xml, /codigoPrestadorNaOperadora/)
})

test('código global verdadeiro e distinto do CNPJ permanece como código da operadora', () => {
  const config = {
    integration_provider: 'DIRECT',
    versao_padrao: '4.03.00',
    auth_type: 'NONE',
    cnpj_prestador: cnpj,
    codigo_prestador_operadora: '09888000108027',
  }

  assert.match(tiss.providerIdentityXml(config).xml, /<tiss:codigoPrestadorNaOperadora>09888000108027<\/tiss:codigoPrestadorNaOperadora>/)
  assert.match(tiss.providerContractXml(config).xml, /<tiss:codigoPrestadorNaOperadora>09888000108027<\/tiss:codigoPrestadorNaOperadora>/)
})

test('CNPJ global convive com códigos assistenciais sem trocar o remetente do cabeçalho', () => {
  const config = {
    integration_provider: 'DIRECT',
    versao_padrao: '4.03.00',
    auth_type: 'NONE',
    cnpj_prestador: cnpj,
    prestador_codigos: [
      { codigo: '56509', escopo: 'CONSULTA', ativo: true },
      { codigo: '975249', escopo: 'TERAPIA', ativo: true },
    ],
  }

  assert.match(tiss.providerIdentityXml(config).xml, new RegExp(`<tiss:CNPJ>${cnpj}</tiss:CNPJ>`))
  assert.match(tiss.providerContractXml(config).xml, new RegExp(`<tiss:cnpjContratado>${cnpj}</tiss:cnpjContratado>`))

  const terapia = tiss.withProviderCode(config, '975249')
  assert.match(tiss.providerIdentityXml(terapia).xml, new RegExp(`<tiss:CNPJ>${cnpj}</tiss:CNPJ>`))
  assert.match(tiss.providerContractXml(terapia).xml, /<tiss:codigoPrestadorNaOperadora>975249<\/tiss:codigoPrestadorNaOperadora>/)
})

test('sem CNPJ ou código global, múltiplos códigos continuam exigindo contexto', () => {
  const config = {
    integration_provider: 'DIRECT',
    versao_padrao: '4.03.00',
    auth_type: 'NONE',
    prestador_codigos: [
      { codigo: '56509', escopo: 'CONSULTA', ativo: true },
      { codigo: '975249', escopo: 'TERAPIA', ativo: true },
    ],
  }
  assert.throws(() => tiss.providerIdentityXml(config), /múltiplos códigos/i)
  assert.throws(() => tiss.providerContractXml(config), /múltiplos códigos/i)
})

test('TISS 3.05 mantém CNPJ no corpo legado e nomeContratado', () => {
  const config = {
    integration_provider: 'DIRECT',
    versao_padrao: '3.05.00',
    auth_type: 'NONE',
    cnpj_prestador: cnpj,
    codigo_prestador_operadora: cnpj,
    nome_prestador: 'BLOOMY LTDA',
  }
  const body = tiss.providerContractXml(config).xml
  assert.match(body, new RegExp(`<tiss:CNPJ>${cnpj}</tiss:CNPJ>`))
  assert.match(body, /<tiss:nomeContratado>BLOOMY LTDA<\/tiss:nomeContratado>/)
})
