import test from 'node:test'
import assert from 'node:assert/strict'
import { somarDiasCorridos, resolverRegraReanalise, verificarPrazoReanalise } from '../src/utils/prazoRecursoInstancias.js'

const geral = { id:'geral', convenio_id:'c', unidade_id:null, instancia:2, permitido:true, prazo_dias:10, canal:'portal' }
const local = { ...geral, id:'local', unidade_id:'u', permitido:false, prazo_dias:5 }
test('regra de unidade bloqueada prevalece sobre regra geral autorizada', () => {
  assert.equal(resolverRegraReanalise({ regras:[geral,local], convenioId:'c', unidadeId:'u', instancia:2 }).id, 'local')
  assert.equal(resolverRegraReanalise({ regras:[geral,local], convenioId:'c', unidadeId:'outra', instancia:2 }).id, 'geral')
  assert.equal(resolverRegraReanalise({ regras:[geral], convenioId:'c', unidadeId:'u', instancia:3 }), null)
})
test('somar dias corridos em datas ISO sem erro de fuso e mês', () => {
  assert.equal(somarDiasCorridos('2026-10-30', 2), '2026-11-01')
  assert.equal(somarDiasCorridos('2026-02-28', 1), '2026-03-01')
  assert.equal(somarDiasCorridos('2026-02-29', 1), null)
  assert.equal(somarDiasCorridos('2026-11-01', -1), null)
})
test('bloqueia ausência de regra, não autorização, ciência e atraso', () => {
  const args = { regra:geral, ciencia:'2026-10-30', protocolo:'2026-11-10' }
  assert.equal(verificarPrazoReanalise({ ...args, regra:null }).valido, false)
  assert.equal(verificarPrazoReanalise({ ...args, regra:local }).valido, false)
  assert.equal(verificarPrazoReanalise({ ...args, ciencia:'' }).valido, false)
  assert.equal(verificarPrazoReanalise(args).valido, false)
  assert.equal(verificarPrazoReanalise({ ...args, protocolo:'2026-11-09' }).valido, true)
})
test('ciência não pode antecipar a decisão anterior e dia de vencimento é incluso', () => {
  const args = { regra:geral, ciencia:'2026-10-30', protocolo:'2026-11-09', retornoAnterior:'2026-10-31' }
  assert.equal(verificarPrazoReanalise(args).valido, false)
  const ok = verificarPrazoReanalise({ ...args, retornoAnterior:'2026-10-29' })
  assert.equal(ok.valido, true)
  assert.equal(ok.limite, '2026-11-09')
})
