import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const service = read('src/services/clinicaBaixaSequencialService.js')
const page = read('src/pages/app/clinica/AgendaClinica.jsx')

test('baixa sempre segue confirmar, check-in e concluir antes de gerar guia', () => {
  const confirmar = service.indexOf("status: 'confirmado'")
  const checkin = service.indexOf("await checkinAgendaClinica({ tenantId, agendaId: sessao.id })")
  const concluir = service.indexOf("status: 'atendido'")
  const faturamento = service.indexOf('await garantirGuia({')
  assert.ok(confirmar > 0 && checkin > confirmar)
  assert.ok(concluir > checkin && faturamento > concluir)
  assert.match(service, /await carregarRegistroAtual\(\{ tenantId, agendaId: sessao.id \}\)/)
  assert.match(service, /\['agendado', 'confirmado', 'presente', 'atendido'\]/)
})

test('processamento é autenticado, restrito a uma série e aos dados atuais', () => {
  assert.match(service, /await supabase\.auth\.getUser\(\)/)
  assert.match(service, /\.eq\('tenant_id', tenantId\)/)
  assert.match(service, /atual\.serie_id !== sessao\.serie_id/)
  assert.match(service, /atual\.paciente_id !== sessao\.paciente_id/)
  assert.match(service, /atual\.convenio_id !== sessao\.convenio_id/)
  assert.match(service, /atual\.unidade_id !== sessao\.unidade_id/)
  assert.match(service, /series\.size !== 1/)
  assert.match(service, /sessoes\.length > 100/)
})

test('guia e senha são informadas manualmente e não há envio à operadora', () => {
  assert.match(service, /await registrarAutorizacaoManualClinica\(/)
  assert.match(service, /await listarItensGuiaClinica\(/)
  assert.match(service, /await supabase\.rpc\('clinica_regularizar_item_guia_autorizacao'/)
  assert.match(service, /dataLocalSaoPaulo\(atual\.inicio\) < dataAutorizacao/)
  assert.match(service, /status: precisaConferencia \? 'solicitada' : 'autorizada'/)
  assert.match(service, /não verificada na Care Plus/)
  assert.doesNotMatch(service, /enviarLoteClinica|registrarEnvioLotePortalClinica|fetchTiss\(/)
})

test('operador escolhe competência, série e confirma antes de gravar', () => {
  assert.match(page, /Baixa sequencial para faturamento/)
  assert.match(page, /setBaixaCompetencia/)
  assert.match(page, /setBaixaGrupoId/)
  assert.match(page, /setBaixaSelecionadas/)
  assert.match(page, /if \(!baixaDeclaracao\)/)
  assert.match(page, /const confirmada = await clinicConfirm\(/)
  assert.match(page, /await processarBaixaSequencialClinica\(/)
  assert.match(page, /resultado\.falhas\.map\(\(erro\) => erro\.id\)/)
})
