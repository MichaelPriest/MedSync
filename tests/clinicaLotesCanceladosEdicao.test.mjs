import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (name) => readFileSync(new URL('../' + name, import.meta.url), 'utf8')
const page = read('src/pages/app/clinica/LotesClinicaTiss.jsx')
const service = read('src/services/clinicaTissRuntimeService.js')
const migration = read('supabase/migrations/20261119195000_clinica_editar_composicao_lote_tiss.sql')

test('lote cancelado conserva historico e pode ser refeito em um novo numero', () => {
  assert.match(page, /const refazerLoteCancelado = async \(lote\)/)
  assert.match(page, /lote\.status !== 'cancelado'/)
  assert.match(page, /Refazer lote com edição das guias/)
  assert.match(page, /Refação do lote cancelado #/)
  assert.match(page, /setLoteOrigemCancelado\(lote\)/)
  assert.match(page, /setSelecionadas\(idsAproveitaveis\)/)
  assert.match(page, /setCompetencia\(lote\.competencia/)
  assert.match(page, /loteOrigemCancelado \? \x60Refazer lote cancelado/)
  assert.match(page, /criarLotesClinica\(/)
})

test('lote em elaboracao aceita adicionar/remover guias com selecao individual', () => {
  assert.match(page, /const editarLoteAberto = async \(lote\)/)
  assert.match(page, /\['rascunho','pronto_envio'\]/)
  assert.match(page, /Editar guias do lote/)
  assert.match(page, /setSelecionadas\(vinculadas\.map\(\(g\) => g\.id\)\)/)
  assert.match(page, /guiasParaEscolha/)
  assert.match(page, /setSelecionadas\(\(atual\) => atual\.includes\(guia\.id\)/)
  assert.match(page, /await atualizarGuiasLoteClinica\(/)
  assert.match(page, /await gerarXmlLoteClinica\(/)
})

test('API restringe tenant e permite editar so lotes nao transmitidos', () => {
  assert.match(service, /export async function atualizarGuiasLoteClinica/)
  assert.match(service, /clinica_atualizar_guias_lote_tiss/)
  assert.match(service, /export async function listarGuiasVinculadasLoteClinica/)
  assert.match(migration, /create or replace function public\.clinica_atualizar_guias_lote_tiss/)
  assert.match(migration, /auth\.uid\(\)/)
  assert.match(migration, /l\.tenant_id=v_tenant/)
  assert.match(migration, /v_lote\.status not in \('rascunho','pronto_envio'\)/)
  assert.match(migration, /v_lote\.protocolo is not null/)
  assert.match(migration, /v_lote\.data_envio is not null/)
  assert.match(migration, /and l\.status not in \('cancelado','rejeitado'\)/)
  assert.match(migration, /between 1 and 100/)
})

test('alteracao e atomica e invalida XML preparado e recalcula total', () => {
  assert.match(migration, /delete from public\.clinica_lote_guias/)
  assert.match(migration, /insert into public\.clinica_lote_guias/)
  assert.match(migration, /quantidade_guias=v_count/)
  assert.match(migration, /valor_total=v_valor/)
  assert.match(migration, /xml_enviado=null/)
  assert.match(migration, /xml_gerado_em=null/)
  assert.match(migration, /- 'xml_tiss'/)
  assert.match(migration, /status='pronta_envio',numero_lote=null/)
  assert.match(migration, /status='em_lote',numero_lote=v_lote\.numero_lote/)
  assert.match(migration, /grant execute on function public\.clinica_atualizar_guias_lote_tiss/)
})
