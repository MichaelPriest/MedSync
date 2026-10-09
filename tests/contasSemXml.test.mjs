import test from 'node:test'
import assert from 'node:assert/strict'
import { lerLinhasContas, normalizarDataConta, parseValorConta, validarContasSemXml } from '../src/lib/operacao/contasSemXml.js'

test('interpreta valores em formato brasileiro e internacional sem perder centavos', () => {
  assert.equal(parseValorConta('R$ 10.680,00'), 10680)
  assert.equal(parseValorConta('1,234.56'), 1234.56)
  assert.equal(parseValorConta('12.345,67'), 12345.67)
  assert.equal(parseValorConta('245,30'), 245.30)
  assert.equal(parseValorConta(99.99), 99.99)
  assert.ok(Number.isNaN(parseValorConta('')))
})

test('converte apenas datas válidas', () => {
  assert.equal(normalizarDataConta('09/10/2026'), '2026-10-09')
  assert.equal(normalizarDataConta('2026-02-29'), '')
  assert.equal(normalizarDataConta('2024-02-29'), '2024-02-29')
})

test('importa colunas com aliases de Excel e CSV sem exigir XML', () => {
  const contas = lerLinhasContas([
    { 'Guia Operadora': '478-01', 'Carteira': 'ABC001', 'Valor Cobrado': '1.500,00', 'Data Atendimento': '08/10/2026', Paciente: 'Paciente Teste' },
    { 'Guia Operadora': '478-02', 'Carteira': 'ABC002', 'Valor Cobrado': 450.50, 'Data Atendimento': '09/10/2026', Paciente: 'Paciente Teste 2' },
  ])
  assert.equal(contas.length, 2)
  assert.equal(contas[0].numero_guia_operadora, '478-01')
  assert.equal(contas[0].data_inicio_fat, '2026-10-08')
  assert.equal(validarContasSemXml(contas).totalCentavos, 195050)
  assert.deepEqual(validarContasSemXml(contas).erros, [])
})

test('recusa planilhas sem colunas de identificação e valor', () => {
  assert.throws(() => lerLinhasContas([{ Paciente: 'Teste' }]), /coluna Valor/)
})

test('recusa duplicidade e valores zerados antes de criar conciliação', () => {
  const resultado = validarContasSemXml([
    { numero_guia_operadora: '999', valor: '0' },
    { numero_guia_operadora: '999', valor: '200,00' },
    { numero_guia_prestador: '22', valor: '40,00' },
  ])
  assert.ok(resultado.erros.some((item) => item.includes('duplicada')))
  assert.ok(resultado.erros.some((item) => item.includes('zerado')))
})
