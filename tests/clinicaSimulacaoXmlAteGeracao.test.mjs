import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const migration = read('supabase/migrations/20261119190000_clinica_simulacao_permitir_geracao_xml_bloquear_transmissao.sql')
const edge = read('supabase/functions/integracao-tiss/index.ts')
const lotes = read('src/pages/app/clinica/LotesClinicaTiss.jsx')

test('guias de simulacao podem fechar e entrar em lote, mas nao ser transmitidas', () => {
  const inicioGuia = migration.indexOf('create or replace function private.clinica_impedir_envio_guia_simulacao()')
  const fimGuia = migration.indexOf('drop trigger if exists trg_clinica_impedir_envio_guia_simulacao', inicioGuia)
  const protecaoGuia = migration.slice(inicioGuia, fimGuia)
  assert.match(protecaoGuia, /new\.status in \('enviada','protocolada','processada'\)/)
  assert.doesNotMatch(protecaoGuia, /'pronta_envio'|'em_lote'/)
  assert.match(protecaoGuia, /new\.xml_enviado is not null/)
  assert.match(migration, /trg_clinica_impedir_transmissao_lote_simulacao/)
  assert.match(migration, /private\.clinica_marcar_lote_com_guia_simulada/)
  assert.match(migration, /'simulacao_teste',true/)
  assert.match(migration, /new\.status in \('enviado','protocolado','processado'\)/)
})

test('integracao TISS bloqueia o envio de simulacao antes do transporte SOAP', () => {
  const inicio = edge.indexOf("if (action === 'enviar_lote_clinica')")
  const fim = edge.indexOf("if (action === 'importar_retorno_portal_clinica')", inicio)
  assert.ok(inicio > 0 && fim > inicio)
  const envio = edge.slice(inicio, fim)
  const bloqueio = envio.indexOf('LOTE_DE_SIMULACAO_NAO_PODE_SER_ENVIADO:')
  const transporte = envio.indexOf('await fetchTiss(endpoint, config, xml, {preventRedirect:true})')
  assert.ok(bloqueio >= 0 && transporte > bloqueio)
  assert.match(envio, /from\('clinica_lote_guias'\)/)
  assert.match(envio, /from\('clinica_atendimentos'\)/)
  assert.match(envio, /nao_enviar_a_operadora/)
  assert.ok(envio.indexOf("admin.rpc('clinica_iniciar_transmissao_tiss'") > bloqueio)
  assert.ok(envio.indexOf("admin.rpc('clinica_iniciar_transmissao_tiss'") < transporte)
})

test('tela de lotes distingue simulacao e permite gerar XML sem transmitir', () => {
  assert.match(lotes, /loteEmSimulacao\(loteSelecionado\)/)
  assert.match(lotes, /Simulação TISS: você pode finalizar a guia, montar o lote, gerar e baixar o XML/)
  assert.match(lotes, /disabled=\{transmitindo \|\| !loteSelecionado\.xml_enviado \|\| loteEmSimulacao\(loteSelecionado\) \|\| loteSelecionado\.status === 'cancelado'\}/)
  assert.match(lotes, /const gerarXml = async \(\) =>/)
  assert.match(lotes, /const baixarXml = /)
})
