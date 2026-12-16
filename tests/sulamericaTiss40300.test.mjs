import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const provider = read('supabase/functions/_shared/tissProviders/sulamerica.ts')
const transport = read('supabase/functions/_shared/tissTransport.ts')
const integration = read('supabase/functions/integracao-tiss/index.ts')
const clinicPage = read('src/pages/app/clinica/LotesClinicaTiss.jsx')
const settings = read('src/pages/app/ConfiguracoesIntegracao.jsx')
const migration = read('supabase/migrations/20261003152000_sulamerica_tiss_40300_provider.sql')

test('provider SulAmérica deriva os dois endpoints documentados por ambiente', () => {
  assert.match(provider, /faturamento-tiss-develop\.executivoslab\.com\.br\/tissws\/tissLoteGuiasV4_03_00/)
  assert.match(provider, /faturamento-tiss-develop\.executivoslab\.com\.br\/tissws\/tissSolicitacaoStatusProtocoloV4_03_00/)
  assert.match(provider, /faturamento-tiss\.paas\.sulamerica\.com\.br\/tissws\/tissLoteGuiasV4_03_00/)
  assert.match(provider, /faturamento-tiss\.paas\.sulamerica\.com\.br\/tissws\/tissSolicitacaoStatusProtocoloV4_03_00/)
  assert.match(provider, /4\.03\.00/)
})

test('provider não inventa serviços não documentados', () => {
  assert.match(transport, /A documentação SulAmérica fornecida não descreve a operação/)
  assert.doesNotMatch(provider, /demonstrativo|recurso_glosa|elegibilidade|status_autorizacao/)
})

test('configuração usa login e senha apenas no cabeçalho TISS', () => {
  assert.match(migration, /'BASIC',[\s\S]*'TISS_HEADER'/)
  assert.match(integration, /\['SULAMERICA','CAREPLUS'\]\.includes\(provider\) \? 'TISS_HEADER' : requestedBasicAuthMode/)
  assert.match(settings, /loginPrestador/)
  assert.match(settings, /senhaPrestador/)
})

test('consulta de status preserva XML completo para o pipeline da Conciliação', () => {
  assert.match(integration, /expectedType: 'STATUS_PROTOCOLO'/)
  assert.match(integration, /persistIncomingXml/)
  assert.match(integration, /valorProcessado/)
  assert.match(integration, /valorGlosa/)
  assert.match(integration, /valorLiberado/)
  assert.match(integration, /mensagem_tiss_id/)
})

test('Clínica oferece consulta de status do lote protocolado', () => {
  assert.match(clinicPage, /consultarStatusProtocoloLoteClinica/)
  assert.match(clinicPage, /Consultar status na operadora/)
  assert.match(clinicPage, /motor da Conciliação/)
})

test('seed SulAmérica nasce seguro e não habilita demonstrativos sem documentação', () => {
  assert.match(migration, /integration_provider[\s\S]*SULAMERICA/)
  assert.match(migration, /array\[\]::text\[\]/)
  assert.match(migration, /false,[\s\S]*false,[\s\S]*array\[\]::text\[\]/)
  assert.match(migration, /lote_max_guias/)
})
