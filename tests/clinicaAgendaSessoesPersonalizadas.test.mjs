import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { construirSessoesPersonalizadas } from '../src/lib/clinica/agendaMultipleDates.js'

const read = (path) => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const migration = read('supabase/migrations/20261119140000_clinica_sessoes_personalizadas_lote.sql')
const agenda = read('src/pages/app/clinica/AgendaClinica.jsx')
const editor = read('src/components/clinica/ClinicCustomSessionsEditor.jsx')
const runtime = read('src/services/clinicaTissRuntimeService.js')

const sessao = (data, horario, profissionalId, tipo = 'terapia') => ({
  data, horario, profissionalId, tipo, duracaoMinutos: 45,
})

test('combina especialistas e horários independentes no mesmo paciente e mês', () => {
  const itens = construirSessoesPersonalizadas([
    sessao('2026-11-23', '08:00', 'psicologo'),
    sessao('2026-11-23', '09:00', 'fonoaudiologo'),
    sessao('2026-11-25', '14:00', 'terapeuta-ocupacional'),
  ])
  assert.equal(itens.length, 3)
  assert.deepEqual(itens.map((item) => item.profissional_id), [
    'psicologo', 'fonoaudiologo', 'terapeuta-ocupacional',
  ])
  assert.equal(new Date(itens[1].inicio).getHours(), 9)
  assert.equal(itens[2].duracao_minutos, 45)
  assert.equal(itens[0].tipo, 'terapia')
})

test('recusa sessão incompleta, mês diferente e sobreposição do paciente', () => {
  const original = sessao('2026-11-23', '08:00', 'psicologo')
  assert.throws(() => construirSessoesPersonalizadas([original]), /2 a 120/)
  assert.throws(() => construirSessoesPersonalizadas([original, sessao('2026-11-24','09:00','')]), /especialista/i)
  assert.throws(() => construirSessoesPersonalizadas([original, sessao('2026-12-01','09:00','fono')]), /mesmo mês/)
  assert.throws(() => construirSessoesPersonalizadas([original, sessao('2026-11-23','08:30','fono')]), /sobrepostos/)
  assert.throws(() => construirSessoesPersonalizadas([original, sessao('2026-11-31','09:00','fono')]), /inexistente/)
})

test('backend cria série na mesma transação usando a rotina existente para cada sessão', () => {
  assert.match(migration, /create or replace function public\.clinica_criar_agendamentos_personalizados/)
  assert.match(migration, /auth\.uid\(\)/)
  assert.match(migration, /p\.tenant_id=p_tenant_id/)
  assert.match(migration, /public\.clinica_criar_agendamento\(/)
  assert.match(migration, /public\.clinica_criar_agendamento_com_sala\(/)
  assert.match(migration, /set serie_id=v_serie/)
  assert.match(migration, /QUANTIDADE_SESSOES_INVALIDA/)
  assert.match(migration, /SESSOES_DEVEM_SER_DO_MESMO_MES/)
  assert.match(migration, /grant execute on function public\.clinica_criar_agendamentos_personalizados/)
  assert.match(runtime, /clinica_criar_agendamentos_personalizados/)
  assert.match(runtime, /construirSessoesPersonalizadas/)
})

test('UI permite data, horário, especialista, tipo e sala em cada item', () => {
  assert.match(agenda, /Vários agendamentos personalizados/)
  assert.match(agenda, /modoAgendamento: 'personalizado'/)
  assert.match(agenda, /ClinicCustomSessionsEditor/)
  assert.match(agenda, /sessoesPersonalizadas: form\.modoAgendamento === 'personalizado'/)
  assert.match(editor, /Data da sessão/)
  assert.match(editor, /Horário da sessão/)
  assert.match(editor, /Especialista responsável/)
  assert.match(editor, /Adicionar outra sessão/)
  assert.match(editor, /convênio e CBO/)
  assert.match(agenda, /Salvar todas as sessões/)
})
