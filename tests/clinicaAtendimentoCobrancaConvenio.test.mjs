import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

const atendimento = read('src/pages/app/clinica/AtendimentosClinica.jsx')
const prontuario = read('src/pages/app/clinica/ProntuarioClinica.jsx')
const convenios = read('src/pages/app/clinica/ConveniosClinica.jsx')
const cadastros = read('src/services/clinicaCadastrosService.js')
const runtime = read('src/services/clinicaTissRuntimeService.js')
const migration = read('supabase/migrations/20261002152000_clinica_convenio_codigos_cobranca.sql')

test('Atendimento concentra ações clínicas do episódio que estavam no Prontuário', () => {
  assert.match(atendimento, /ProntuarioComplementarClinica/)
  for (const tab of ['triagem','anamnese','procedimentos','avaliacoes','laudos','documentos']) {
    assert.match(atendimento, new RegExp(`value:'${tab}'`))
  }
  assert.match(atendimento, /Registrar no episódio atual/)
  assert.match(atendimento, /<Link to=\{\x27\/clinica\/prontuario\?paciente=[^\n]+Abrir prontuário<\/Link>/)
})

test('Prontuário fica em modo longitudinal e direciona escrita para Atendimento', () => {
  assert.match(prontuario, /const somenteLeitura = true/)
  assert.match(prontuario, /somenteLeitura && <ClinicFormHint>[^\n]+<Link to=\{\x27\/clinica\/atendimentos\?paciente=[^\n]+atendimento deste episódio<\/Link>/)
  for (const tab of ['triagem','anamnese','procedimentos','avaliacoes','laudos','documentos','encerramento']) {
    assert.doesNotMatch(prontuario, new RegExp(`value: '${tab}'`))
  }
})

test('Convênio configura código de cobrança separado do Tipo de Atendimento TISS', () => {
  assert.match(convenios, /Código operacional por tipo de atendimento \(legado\)/)
  assert.match(convenios, /Código de cobrança da operadora/)
  assert.match(convenios, /Ex.: consulta 56509, terapia 975249/)
  assert.match(convenios, /TUSS 22 correspondente \(opcional\)/)
  assert.match(cadastros, /salvarCodigoCobrancaConvenioClinica/)
  assert.match(cadastros, /resolverCodigoCobrancaConvenioClinica/)
  assert.match(cadastros, /clinica_codigos_cobranca/)
})

test('Atendimento persiste tipo operacional e guia recebe snapshot da regra do convênio', () => {
  assert.match(runtime, /tipo_cobranca: tipoCobranca/)
  assert.match(runtime, /codigoCobrancaOperadora/)
  assert.match(runtime, /codigoTussCobranca/)
  assert.match(runtime, /resolverCodigoCobrancaConvenioClinica/)
})

test('schema protege códigos por tenant e concede acesso explícito ao Data API autenticado', () => {
  assert.match(migration, /create table if not exists public\.clinica_convenio_codigos_cobranca/)
  assert.match(migration, /alter table public\.clinica_convenio_codigos_cobranca enable row level security/)
  assert.match(migration, /to authenticated/)
  assert.match(migration, /grant select, insert, update on table public\.clinica_convenio_codigos_cobranca to authenticated/)
  assert.match(migration, /clinica_atendimentos_tipo_cobranca_check/)
})
