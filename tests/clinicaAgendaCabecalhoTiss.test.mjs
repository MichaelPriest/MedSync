import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const migration = read('supabase/migrations/20261119162500_clinica_cabecalho_tiss_no_agendamento.sql')
const agenda = read('src/pages/app/clinica/AgendaClinica.jsx')
const editor = read('src/components/clinica/ClinicCustomSessionsEditor.jsx')
const service = read('src/services/clinicaTissRuntimeService.js')
const pdf = read('src/services/tiss/officialGuideRenderer.js')

test('agenda armazena cabecalho TISS e repassa no check-in por trigger', () => {
  for (const field of ['tiss_indicador_acidente', 'tiss_regime_atendimento', 'tiss_tipo_atendimento', 'tiss_tipo_consulta']) {
    assert.match(migration, new RegExp('add column if not exists ' + field))
    assert.match(migration, new RegExp('new\\.' + field))
  }
  assert.match(migration, /clinica_definir_cabecalho_tiss_agendamentos/)
  assert.match(migration, /USUARIO_SEM_ACESSO_A_ORGANIZACAO/)
  assert.match(migration, /v_agenda\.tenant_id|a\.tenant_id=p_tenant_id/)
  assert.match(migration, /before insert or update of agenda_id/)
})

test('formulario inclui cabecalho TISS antes de confirmar um agendamento', () => {
  assert.match(agenda, /Cabeçalho TISS do agendamento/)
  assert.match(agenda, /TISS_INDICADOR_ACIDENTE/)
  assert.match(agenda, /TISS_REGIME_ATENDIMENTO/)
  assert.match(agenda, /TISS_TIPO_ATENDIMENTO/)
  assert.match(agenda, /TISS_TIPO_CONSULTA/)
  assert.match(agenda, /Preencha o indicador de acidente e o regime de atendimento TISS/)
  assert.match(agenda, /tissIndicadorAcidente: '9'/)
  assert.match(agenda, /tissRegimeAtendimento: '01'/)
  assert.match(agenda, /tissIndicadorAcidente/)
  assert.match(agenda, /tissRegimeAtendimento/)
})

test('agendamentos simples e em lote gravam cabecalho por RPC antes de abrir atendimento', () => {
  assert.match(service, /validarCabecalhoTissAntesDeAgendar\(payload\)/)
  assert.match(service, /clinica_definir_cabecalho_tiss_agendamentos/)
  assert.match(service, /p_agendamentos: linhas/)
  assert.match(service, /tissTipoConsulta/)
  assert.match(service, /tipoTissPadraoAgendamento/)
  assert.match(service, /payload\.tissIndicadorAcidente \|\| '9'/)
  assert.match(service, /payload\.tissRegimeAtendimento \|\| '01'/)
  assert.match(editor, /sessao\.tissTipoAtendimento/)
  assert.match(editor, /sessao\.tissTipoConsulta/)
})

test('PDF SP-SADT tolera ausencia de autorizacao', () => {
  assert.match(pdf, /au = d\.autorizacao \|\| \{\}/)
  assert.match(pdf, /au\.resposta\?\.data_autorizacao_informada/)
  assert.match(pdf, /au\.respondido_em/)
  assert.match(pdf, /au\.solicitado_em/)
  assert.match(pdf, /au\.validade_senha/)
})
