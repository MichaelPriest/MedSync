import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const read = (path) => fs.readFileSync(path, 'utf8')

test('regras CBO sao isoladas por operadora, unidade, tabela e procedimento', () => {
  const sql = read('supabase/migrations/20261124180000_clinica_convenio_cbo_tabelas_proprias.sql')
  assert.match(sql, /clinica_convenio_cbo_ativo_uk/)
  assert.match(sql, /convenio_id,coalesce\(unidade_id,/)
  assert.match(sql, /cbo,tipo_agendamento,codigo_tabela,codigo_tuss/)
  assert.match(sql, /codigo_tabela ~ '\^\[0-9\]\{2\}\$'/)
  assert.match(sql, /REGRA_CBO_NAO_COMPATIVEL_COM_CONVENIO_UNIDADE_PROFISSIONAL/)
})

test('mediservice tatuape possui regras para TISS 00 e CBO por procedimento', () => {
  const sql = read('supabase/migrations/20261124181000_seed_cbo_mediservice_tatuape.sql')
  assert.match(sql, /'00',r.codigo/)
  for (const codigo of [
    '84250895','84250909','84250917','84250925','84250933',
    '84250950','84005793','84250119','84250127','84250267',
  ]) assert.ok(sql.includes(codigo), 'Codigo ausente: ' + codigo)
})

test('materializacao e precificacao preservam a tabela contratada', () => {
  const sql = read('supabase/migrations/20261124182000_clinica_procedimento_guia_tiss_tabela_real.sql')
  assert.match(sql, /coalesce\(r\.codigo_tabela,'22'\)/)
  assert.match(sql, /v_tabela_tuss := p_codigo_tabela::integer/)
  assert.match(sql, /'tabela', p_codigo_tabela/)
  assert.doesNotMatch(sql, /PROCEDIMENTO_EXIGE_TUSS22/)
})

test('agenda exige escolha quando ha mais de um procedimento por CBO', () => {
  const agenda = read('src/pages/app/clinica/AgendaClinica.jsx')
  const personalizados = read('src/components/clinica/ClinicCustomSessionsEditor.jsx')
  const runtime = read('src/services/clinicaTissRuntimeService.js')
  assert.match(agenda, /regrasCobrancaDisponiveis\.length > 1/)
  assert.match(personalizados, /regraCboId/)
  assert.match(runtime, /regra_cbo_id: dadosSessao\.regraCboId \|\| null/)
  assert.match(runtime, /regra_cbo_id: payload\.regraCboId \|\| null/)
  assert.match(runtime, /supabase\.rpc\('clinica_definir_cabecalho_tiss_agendamentos',\s*\{\s*p_tenant_id: tenantId,\s*p_agendamentos: linhas,/)
  const rpc = read('supabase/migrations/20261124200000_clinica_especialidades_por_agendamento.sql')
  assert.match(rpc, /codigo_convenio_cbo_id=case when v_entrada \? 'regra_cbo_id' then nullif\(v_entrada->>'regra_cbo_id',''\)::uuid/)
  assert.match(rpc, /where a\.id=v_id and a\.tenant_id=p_tenant_id/)
})

test('tabela 00 e exibida com zero a esquerda na precificacao', () => {
  const tela = read('src/pages/app/clinica/ContratosTabelasClinica.jsx')
  assert.match(tela, /String\(depara\.tabela_tuss\)\.padStart\(2, '0'\)/)
})
