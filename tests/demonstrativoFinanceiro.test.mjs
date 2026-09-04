import test from 'node:test'
import assert from 'node:assert/strict'
import {
  calcularStatusDemonstrativo,
  calcularTotaisDebitosCreditos,
  calcularTributosOperadora,
  chaveDemonstrativo,
  extrairNumeroDemonstrativo,
  parseMoneyTiss,
  somarDemonstrativosUnicos,
  upsertDemonstrativo
} from '../src/utils/demonstrativoFinanceiro.js'

test('extrai número do demonstrativo de campo explícito ou nome do arquivo', () => {
  assert.equal(extrairNumeroDemonstrativo({ numero_demonstrativo: '519030904', arquivo: 'outro.xml' }), '519030904')
  assert.equal(extrairNumeroDemonstrativo({ arquivo: '005711_519030904.xml' }), '519030904')
  assert.equal(extrairNumeroDemonstrativo({ arquivo: 'tenant/xmls/005711-519030822.xml' }), '519030822')
})

test('não inventa 6,15% quando o demonstrativo não possui tributo explícito', () => {
  assert.equal(calcularTributosOperadora([]), 0)
  assert.equal(calcularTributosOperadora([{ indicador: 'D', tipo_debito_credito: '99', valor: 61.5 }]), 0)
})

test('soma somente códigos tributários TISS informados como débito', () => {
  assert.equal(calcularTributosOperadora([
    { indicador: 'D', tipo_debito_credito: '01', valor: '10,00' },
    { indicador: '1', tipo_debito_credito: '05', valor: 20 },
    { indicador: 'C', tipo_debito_credito: '05', valor: 30 },
    { indicador: 'D', tipo_debito_credito: '99', valor: 40 },
  ]), 30)
})

test('mantém débitos e créditos separados', () => {
  assert.deepEqual(calcularTotaisDebitosCreditos([
    { indicador: 'D', valor: 50 },
    { indicador: 'C', valor: 10 },
  ]), { debitos: 50, creditos: 10 })
})

test('demonstrativo 100% glosado continua sendo uma conciliação com glosa', () => {
  assert.equal(calcularStatusDemonstrativo({ valorInformado: 160, valorLiberado: 0, valorGlosa: 160 }), 'conciliada_com_glosa')
})

test('upsert é idempotente por demonstrativo, protocolo, lote e data', () => {
  const base = upsertDemonstrativo([], {
    arquivo: '005711_519030904.xml',
    numero_protocolo: 'PROTO-1',
    numero_lote: '57',
    data_pagamento: '2026-08-24',
    valor_informado: 100,
  })

  const atualizado = upsertDemonstrativo(base, {
    arquivo: 'renomeado_519030904.xml',
    numero_protocolo: 'PROTO-1',
    numero_lote: '57',
    data_pagamento: '2026-08-24',
    valor_informado: 120,
  })

  assert.equal(atualizado.length, 1)
  assert.equal(atualizado[0].numero_demonstrativo, '519030904')
  assert.equal(atualizado[0].valor_informado, 120)
})

test('não duplica valores de demonstrativos reimportados', () => {
  const lista = [
    { numero_demonstrativo: '1', numero_protocolo: 'P', numero_lote: 'L', data_pagamento: '2026-08-01', valor_informado: 100, valor_glosa: 10 },
    { numero_demonstrativo: '1', numero_protocolo: 'P', numero_lote: 'L', data_pagamento: '2026-08-01', valor_informado: 100, valor_glosa: 10 },
    { numero_demonstrativo: '2', numero_protocolo: 'P', numero_lote: 'L', data_pagamento: '2026-08-02', valor_informado: 50, valor_glosa: 50 },
  ]

  assert.deepEqual(somarDemonstrativosUnicos(lista), {
    valorApresentado: 150,
    valorGlosa: 60,
    tributosOperadora: 0,
    valorLiberado: 0,
  })
})

test('parse monetário aceita formato TISS e brasileiro', () => {
  assert.equal(parseMoneyTiss('1234.56'), 1234.56)
  assert.equal(parseMoneyTiss('1.234,56'), 1234.56)
})

test('chave permanece estável quando arquivo muda mas número explícito é o mesmo', () => {
  const a = chaveDemonstrativo({ numero_demonstrativo: '10', arquivo: 'a.xml', numero_protocolo: 'P', numero_lote: 'L', data_pagamento: '2026-08-01' })
  const b = chaveDemonstrativo({ numero_demonstrativo: '10', arquivo: 'b.xml', numero_protocolo: 'P', numero_lote: 'L', data_pagamento: '2026-08-01' })
  assert.equal(a, b)
})
