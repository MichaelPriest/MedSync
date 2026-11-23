import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const provider = read('supabase/functions/_shared/tissProviders/careplus.ts')
const transport = read('supabase/functions/_shared/tissTransport.ts')
const edge = read('supabase/functions/integracao-tiss/index.ts')
const configUi = read('src/pages/app/ConfiguracoesIntegracao.jsx')
const migration = read('supabase/migrations/20261123141500_careplus_webservice_tiss_40300.sql')
const guide = read('docs/tiss/CARE_PLUS_TISS_40300.md')

const operations = [
  ['lote_anexo', 'tissLoteAnexoV4_03_00.svc'],
  ['lote_guias', 'tissLoteGuiasV4_03_00.svc'],
  ['status_protocolo', 'tissSolicitacaoStatusProtocoloV4_03_00.svc'],
  ['cancelamento', 'tissCancelaGuiaV4_03_00.svc'],
  ['solicitacao_demonstrativo', 'tissSolicitacaoDemonstrativoRetornoV4_03_00.svc'],
  ['recurso_glosa', 'tissRecursoGlosaV4_03_00.svc'],
  ['status_recurso_glosa', 'tissSolicitacaoStatusRecursoGlosaV4_03_00.svc'],
]

test('Care Plus declara sete URLs documentadas, versão 4.03.00 e domínio HTTPS', () => {
  assert.match(provider, /https:\/\/ws\.careplus\.com\.br\/tiss3\//)
  assert.equal(operations.length, 7)
  for (const [key, endpoint] of operations) {
    assert.ok(provider.includes(key + ':'), key)
    assert.ok(provider.includes(endpoint), endpoint)
    assert.ok(migration.includes(endpoint), endpoint)
  }
  assert.match(provider, /versionInput\) !== '4\.03\.00'/)
  assert.match(provider, /'PRODUCTION'/)
})

test('rotas não documentadas e URLs externas são recusadas', () => {
  assert.match(transport, /if \(isCarePlusProvider\(config\)\)/)
  assert.match(transport, /const mapping = CAREPLUS_KIND_MAP\[kind\]/)
  assert.match(transport, /if \(!mapping\)/)
  assert.match(transport, /isManagedCarePlusEndpoint\(checked\)/)
  assert.match(provider, /url\.protocol === 'https:'/)
  assert.match(provider, /url\.hostname\.toLowerCase\(\) === 'ws\.careplus\.com\.br'/)
})

test('configuração backend segura aceita apenas versão 4.03.00 e login TISS', () => {
  assert.match(edge, /'CAREPLUS'/)
  assert.match(edge, /provider === 'CAREPLUS' && \(version !== '4\.03\.00' \|\| environment !== 'PRODUCTION'\)/)
  assert.match(edge, /\['SULAMERICA','CAREPLUS'\]\.includes\(provider\) \? 'BASIC'/)
  assert.match(edge, /\['SULAMERICA','CAREPLUS'\]\.includes\(provider\) \? 'TISS_HEADER'/)
  assert.match(edge, /payload\.ativo === true/)
  assert.match(edge, /url_lote_anexo/)
  assert.match(edge, /url_cancelamento/)
})

test('migração nasce sem credenciais, sem envio, sem alterar portal_xml', () => {
  assert.match(migration, /'BASIC','TISS_HEADER',false,false,60/)
  assert.match(migration, /on conflict \(convenio_id\) do nothing/)
  assert.doesNotMatch(migration, /insert into public\.clinica_lotes_tiss|update public\.clinica_lotes_tiss/i)
  assert.doesNotMatch(migration, /senha_configurada|senhaPrestador>|C9E4604A/i)
  assert.match(guide, /sem login\/senha salvos/i)
})

test('interface oferece endpoints extras e alerta de autenticação', () => {
  assert.match(configUi, /const isCarePlus =/)
  assert.match(configUi, /Lote de anexos/)
  assert.match(configUi, /Cancelamento de guia/)
  assert.match(configUi, /Care Plus · WebService TISS 4\.03\.00/)
  assert.match(configUi, /A sincronização automática permanece desligada/)
})
