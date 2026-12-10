import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const worker = read('supabase/migrations/20261119205000_clinica_consolidacao_worker_privado.sql')
const service = read('src/services/clinicaTissRuntimeService.js')
const batch = read('src/services/clinicaBaixaSequencialService.js')
const billing = read('src/pages/app/clinica/FaturamentoClinicaTiss.jsx')
const xml = read('supabase/functions/_shared/tissClinicalLotRequest.ts')
const edge = read('supabase/functions/integracao-tiss/index.ts')
const registry = read('src/utils/tissVersionRegistry.js')
const professionals = read('src/pages/app/clinica/ProfissionaisClinica.jsx')
const supervisionMigration = read('supabase/migrations/20261210160000_clinica_estagiarios_supervisao_tiss.sql')

test('consolidação exige beneficiário, senha, autorização e versão TISS idênticos', () => {
  assert.match(worker, /security definer/)
  assert.match(worker, /p\.id=\(select auth\.uid\(\)\)/)
  assert.match(worker, /g\.beneficiario_id is distinct from v_root\.beneficiario_id/)
  assert.match(worker, /g\.convenio_id is distinct from v_root\.convenio_id/)
  assert.match(worker, /g\.unidade_id is distinct from v_root\.unidade_id/)
  assert.match(worker, /g\.versao_tiss is distinct from v_root\.versao_tiss/)
  assert.match(worker, /a\.senha_autorizacao is distinct from v_auth\.senha_autorizacao/)
  assert.match(worker, /a\.numero_guia_operadora is distinct from v_auth\.numero_guia_operadora/)
  assert.match(worker, /p_data_autorizacao/)
})

test('não agrupa procedimentos fora da cobertura ou guias enviadas', () => {
  assert.match(worker, /g\.status in \('rascunho','pendencia'\)/)
  assert.match(worker, /g\.protocolo is null/)
  assert.match(worker, /g\.xml_enviado is null/)
  assert.match(worker, /l\.status not in \('cancelado','rejeitado'\)/)
  assert.match(worker, /gi\.metadata->>'autorizacao_status'.*'autorizado'/)
  assert.match(worker, /time zone 'America\/Sao_Paulo'\)::date < p_data_autorizacao/)
  assert.match(worker, /v_item_count>9999/)
})

test('lançamentos preservam origem e data individual sem perder valor', () => {
  assert.match(worker, /'origem_item_guia_id'/)
  assert.match(worker, /'origem_guia_id'/)
  assert.match(worker, /'origem_atendimento_id'/)
  assert.match(worker, /'origem_autorizacao_id'/)
  assert.match(worker, /v_total_depois<>v_total_antes/)
  assert.match(worker, /status='cancelada'/)
  assert.match(worker, /'consolidacaoAutorizacao'/)
  assert.match(worker, /'versaoXsd'/)
})

test('XML inclui equipeSadt por item e data concedida de autorização', () => {
  assert.match(xml, /const sadtTeamXml =/)
  assert.match(xml, /<tiss:equipeSadt>/)
  assert.match(xml, /<tiss:grauPart>/)
  assert.match(xml, /<tiss:codProfissional>/)
  assert.match(xml, /<tiss:CBOS>/)
  assert.match(xml, /guia\?\.campos_tiss\?\.consolidacaoAutorizacao/)
  assert.match(xml, /autorizacao_informada/)
  assert.match(edge, /itemProfessionalIds/)
  assert.match(edge, /profissional_execucao/)
})

test('guia consolidada não pode ser transmitida sem XSD validado', () => {
  assert.match(edge, /guia\?\.campos_tiss\?\.consolidacaoAutorizacao/)
  assert.match(edge, /xml_tiss\?\.validacao_xsd !== true/)
  assert.match(edge, /valide o XML com o XSD oficial/)
  assert.match(registry, /version: '4\.03\.00'/)
  assert.match(registry.slice(registry.indexOf("version: '4.03.00'")), /wsdlToken: 'V4_03_00'/)
})

test('fluxo sequencial consolida automaticamente, interface permite agrupar guias', () => {
  assert.match(batch, /const elegiveis =/)
  assert.match(batch, /await consolidarGuiasSadtClinica\(/)
  assert.match(batch, /consolidacaoErro/)
  assert.match(service, /export async function consolidarGuiasSadtClinica/)
  assert.match(billing, /Consolidar SP\/SADT/)
  assert.match(billing, /dataAutorizacaoConsolidacao/)
})

test('estagiário permanece como executor interno e supervisor fornece identidade TISS', () => {
  assert.match(professionals, /supervisorId/)
  assert.match(professionals, /Supervisor responsável/)
  assert.match(service, /supervisor_id: clean\(profissional\.supervisorId\)/)
  assert.match(supervisionMigration, /clinica_profissional_tiss_efetivo/)
  assert.match(supervisionMigration, /SUPERVISOR_SEM_CBO_COMPATIVEL/)
  assert.match(xml, /const resolverProfissionalTiss =/)
  assert.match(xml, /professional\.supervisor/)
  assert.match(xml, /supervisor\.habilitado_tiss !== true/)
  assert.match(xml, /supervisor\.nome/)
  assert.match(edge, /const supervisorIds =/)
  assert.match(edge, /professional\.supervisor = professionalById/)
})
