import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const helperPath = path.join(root, 'supabase/functions/_shared/tissStatusProtocolDiagnostic.ts')
const requestSource = fs.readFileSync(path.join(root, 'supabase/functions/_shared/tissRequests.ts'), 'utf8')
const envelopeSource = fs.readFileSync(path.join(root, 'supabase/functions/_shared/tiss.ts'), 'utf8')

const bundleHelper = async () => {
  const out = path.join(os.tmpdir(), `medsync-status-diagnostic-${process.pid}-${Date.now()}.mjs`)
  const result = spawnSync(process.execPath, [
    path.join(root, 'node_modules/esbuild/bin/esbuild'),
    helperPath,
    '--bundle',
    '--platform=node',
    '--format=esm',
    `--outfile=${out}`,
  ], { cwd: root, encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr || result.stdout)
  const module = await import(`${pathToFileURL(out).href}?v=${Date.now()}`)
  fs.rmSync(out, { force: true })
  return module
}

test('diagnóstico sanitizado expõe somente metadados operacionais permitidos', async () => {
  const { buildStatusProtocolRequestDiagnostic } = await bundleHelper()
  const requestXml = `<?xml version="1.0" encoding="utf-8"?><soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:tiss="http://www.ans.gov.br/padroes/tiss/schemas"><soap:Header/><soap:Body><tiss:solicitacaoStatusProtocoloWS><tiss:cabecalho><tiss:identificacaoTransacao><tiss:tipoTransacao>SOLIC_STATUS_PROTOCOLO</tiss:tipoTransacao></tiss:identificacaoTransacao><tiss:origem><tiss:identificacaoPrestador><tiss:codigoPrestadorNaOperadora>975249</tiss:codigoPrestadorNaOperadora></tiss:identificacaoPrestador></tiss:origem><tiss:destino><tiss:registroANS>005711</tiss:registroANS></tiss:destino><tiss:Padrao>4.03.00</tiss:Padrao><tiss:loginSenhaPrestador><tiss:loginPrestador>LOGIN_NAO_PODE_VAZAR</tiss:loginPrestador><tiss:senhaPrestador>HASH_NAO_PODE_VAZAR</tiss:senhaPrestador></tiss:loginSenhaPrestador></tiss:cabecalho><tiss:solicitacaoStatusProtocolo><tiss:dadosPrestador><tiss:codigoPrestadorNaOperadora>975249</tiss:codigoPrestadorNaOperadora></tiss:dadosPrestador><tiss:numeroProtocolo>340228386535</tiss:numeroProtocolo></tiss:solicitacaoStatusProtocolo><tiss:hash>HASH_TISS_NAO_PODE_VAZAR</tiss:hash></tiss:solicitacaoStatusProtocoloWS></soap:Body></soap:Envelope>`

  const diagnostic = buildStatusProtocolRequestDiagnostic({
    config: { integration_provider: 'ORIZON', versao_padrao: '4.03.00' },
    operatorAns: '005711',
    protocol: '340228386535',
    endpoint: 'https://wsp.hom.orizonbrasil.com.br:6281/fature/tiss/v40300/tissSolicitacaoStatusProtocolo',
    requestXml,
  })

  assert.deepEqual(Object.keys(diagnostic).sort(), [
    'ans',
    'chave_presente',
    'codigo_dados_prestador',
    'encoding',
    'endpoint',
    'gzip',
    'identidade_escolhida',
    'login_presente',
    'protocolo',
    'tipo_transacao',
    'versao',
    'wrapper',
  ])
  assert.deepEqual(diagnostic.identidade_escolhida, { tipo: 'codigoPrestadorNaOperadora', valor: '975249' })
  assert.equal(diagnostic.codigo_dados_prestador, '975249')
  assert.equal(diagnostic.tipo_transacao, 'SOLIC_STATUS_PROTOCOLO')
  assert.equal(diagnostic.wrapper, 'solicitacaoStatusProtocoloWS')
  assert.equal(diagnostic.ans, '005711')
  assert.equal(diagnostic.versao, '4.03.00')
  assert.equal(diagnostic.login_presente, true)
  assert.equal(diagnostic.chave_presente, true)
  assert.equal(diagnostic.encoding, 'UTF-8')
  assert.equal(diagnostic.gzip, true)

  const serialized = JSON.stringify(diagnostic)
  assert.doesNotMatch(serialized, /LOGIN_NAO_PODE_VAZAR/)
  assert.doesNotMatch(serialized, /HASH_NAO_PODE_VAZAR/)
  assert.doesNotMatch(serialized, /HASH_TISS_NAO_PODE_VAZAR/)
  assert.doesNotMatch(serialized, /<soap|<tiss/i)
})

test('request MedSync mantém a estrutura do exemplo oficial Orizon TISS 4.03', () => {
  assert.match(requestSource, /wrapper:\s*'solicitacaoStatusProtocoloWS'/)
  assert.match(requestSource, /bodyElement:\s*'solicitacaoStatusProtocolo'/)
  assert.match(requestSource, /buildTissHeader\(config, operatorAns, 'SOLIC_STATUS_PROTOCOLO'\)/)
  assert.match(requestSource, /provider\.xml.*numeroProtocolo/s)
  assert.match(envelopeSource, /xmlns:soap="http:\/\/schemas\.xmlsoap\.org\/soap\/envelope\/"/)
  assert.match(envelopeSource, /<tiss:\$\{wrapper\}>\$\{header\.xml\}<tiss:\$\{bodyElement\}>\$\{bodyXml\}<\/tiss:\$\{bodyElement\}><tiss:hash>/)
  assert.match(envelopeSource, /<tiss:loginSenhaPrestador>/)
  assert.match(envelopeSource, /<tiss:codigoPrestadorNaOperadora>/)
})

test('smoke mantém diagnóstico seguro disponível também quando o provider devolve fault', () => {
  const smoke = fs.readFileSync(path.join(root, 'supabase/functions/tiss-orizon-smoke/index.ts'), 'utf8')
  assert.match(smoke, /buildStatusProtocolRequestDiagnostic/)
  assert.match(smoke, /diagnostico_request:\s*requestDiagnostic/)
  assert.match(smoke, /requestDiagnostic \? \{ diagnostico_request: requestDiagnostic \} : \{\}/)
  assert.match(smoke, /persistiu_retorno:\s*false/)
  assert.match(smoke, /alterou_financeiro:\s*false/)
  assert.doesNotMatch(smoke, /request_xml|xml_bruto|senhaPrestador|loginPrestador|<tiss:hash>/i)
})
