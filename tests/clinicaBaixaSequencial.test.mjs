import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const service = read('src/services/clinicaBaixaSequencialService.js')
const page = read('src/pages/app/clinica/AgendaClinica.jsx')
const sql = read('supabase/migrations/20261125001000_clinica_baixa_sequencial_integrada.sql')
const cobertura = read('supabase/migrations/20261125005000_clinica_periodo_cobertura_autorizacao.sql')

// Isola o cliente Supabase; nenhuma sessão, guia ou saldo real é alterado.
const mock = { calls: [], result: { data: { processadas: 1 }, error: null },
  async rpc(name, args) { this.calls.push({ name, args }); return this.result } }
const source = service.replace("import { supabase } from '../lib/supabase/client'", 'const supabase = globalThis.__medsyncBaixaTestMock')
assert.notEqual(source, service)
globalThis.__medsyncBaixaTestMock = mock
const runtime = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))
delete globalThis.__medsyncBaixaTestMock
const sessao = { id: 's1', paciente_id: 'p1', beneficiario_id: 'b1', convenio_id: 'c1', unidade_id: 'u1', profissional_id: 'pr1', serie_id: 'serie1', tipo: 'terapia', codigo_tuss_previsto: '123', codigo_tabela_previsto: '22', status: 'confirmado', inicio: '2020-01-10T10:00:00Z', fim: '2020-01-10T11:00:00Z' }

test('servidor exige autorização administrativa, confirmação e sessões distintas', () => {
  const rpc = sql.slice(sql.indexOf('create or replace function public.clinica_baixa_sequencial_integrada('))
  assert.match(rpc, /auth\.uid\(\)/)
  assert.match(rpc, /ACESSO_RESTRITO_BAIXA/)
  assert.match(rpc, /CONFIRME_REALIZACAO_EFETIVA/)
  assert.match(rpc, /SELECIONE_1_A_100_SESSOES_DISTINTAS/)
  assert.match(rpc, /SESSAO_INCOMPATIVEL_OU_FUTURA/)
  assert.match(rpc, /order by id for update/i)
  assert.match(rpc, /AUTORIZACAO_INCOMPATIVEL_OU_SEM_SALDO_PARA_TODA_SELECAO/)
  assert.match(rpc, /CONSUMO_AUTORIZACAO_NAO_CONFIRMADO/)
  const confirmar = rpc.indexOf("set status='confirmado'")
  const checkin = rpc.indexOf('perform public.clinica_checkin_agenda')
  const concluir = rpc.indexOf("set status='atendido'")
  assert.ok(confirmar > 0 && checkin > confirmar && concluir > checkin)
  assert.match(rpc, /LANCAMENTO_NAO_CONFIRMADO/)
  assert.match(cobertura, /clinica_data_na_cobertura/)
  assert.match(cobertura, /AUTORIZACAO_PREVIA_INCOMPATIVEL_VENCIDA_JA_VINCULADA_OU_SEM_SALDO/)
  assert.doesNotMatch(service, /enviarLoteClinica|registrarEnvioLotePortalClinica|fetchTiss\(/)
})

test('seleção inválida não dispara RPC', async () => {
  mock.calls.length = 0
  const base = { tenantId: 't1', sessoes: [sessao], confirmouRealizacao: true }
  await assert.rejects(runtime.processarBaixaSequencialClinica({ ...base, confirmouRealizacao: false }))
  await assert.rejects(runtime.processarBaixaSequencialClinica({ ...base, sessoes: [sessao, sessao] }), /duplicadas/)
  await assert.rejects(runtime.processarBaixaSequencialClinica({ ...base, sessoes: [{ ...sessao, status: 'cancelado' }] }))
  await assert.rejects(runtime.processarBaixaSequencialClinica({ ...base, sessoes: [{ ...sessao, fim: '2999-01-01T00:00:00Z' }] }))
  await assert.rejects(runtime.processarBaixaPacienteClinica({ tenantId: 't1', confirmouRealizacao: true, grupos: [{ sessoes: [sessao] }, { sessoes: [sessao] }] }), /duplicadas/)
  assert.equal(mock.calls.length, 0)
})

test('baixa usa a RPC correta e exige confirmação da quantidade', async () => {
  mock.calls.length = 0
  mock.result = { data: { processadas: 1 }, error: null }
  const base = { tenantId: 't1', sessoes: [sessao], confirmouRealizacao: true }
  await runtime.processarBaixaSequencialClinica({ ...base, autorizacao: { guia_id: 'g1', item_id: 'i1' } })
  assert.deepEqual(mock.calls[0], { name: 'clinica_baixa_sequencial_integrada', args: { p_tenant_id: 't1', p_agenda_ids: ['s1'], p_confirmou_realizacao: true, p_guia_id: 'g1', p_item_id: 'i1' } })
  await runtime.processarBaixaSequencialClinica({ ...base, autorizacao: { previa_id: 'prev1' } })
  assert.equal(mock.calls[1].name, 'clinica_baixa_sequencial_previa')
  mock.result = { data: { processadas: 0 }, error: null }
  await assert.rejects(runtime.processarBaixaSequencialClinica(base), /Resposta não confirmada/)
  mock.result = { data: null, error: { message: 'SEM_SALDO' } }
  await assert.rejects(runtime.processarBaixaSequencialClinica(base), /atualize a Agenda/)
})

test('grupos posteriores não são executados após falha', async () => {
  mock.calls.length = 0
  mock.result = { data: null, error: { message: 'SEM_SALDO' } }
  const resultado = await runtime.processarBaixaPacienteClinica({ tenantId: 't1', confirmouRealizacao: true, grupos: [{ codigo: '123', tabela: '22', sessoes: [sessao] }, { codigo: '123', tabela: '22', sessoes: [{ ...sessao, id: 's2' }] }] })
  assert.equal(mock.calls.length, 1)
  assert.equal(resultado.processadas, 0)
  assert.equal(resultado.falhas.length, 2)
  assert.match(resultado.falhas[1].motivo, /Não processada/)
})

test('operador escolhe competência e paciente e confirma antes de gravar', () => {
  for (const marker of ['Baixa sequencial para faturamento', 'setBaixaCompetencia', 'setBaixaGrupoId', 'setBaixaSelecionadas', 'baixaDeclaracao', 'await clinicConfirm(', 'await processarBaixaPacienteClinica(', 'resultado.falhas.length']) assert.ok(page.includes(marker), marker)
})
