import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizarRetencoesDuplicadasOperadora } from '../src/utils/retencaoOperadora.js'

const debitos54980 = [
  { indicador: 'D', tipo_debito_credito: '01', valor: 134.09 },
  { indicador: 'D', tipo_debito_credito: '02', valor: 0 },
  { indicador: 'D', tipo_debito_credito: '03', valor: 0 },
  { indicador: 'D', tipo_debito_credito: '04', valor: 58.11 },
  { indicador: 'D', tipo_debito_credito: '05', valor: 268.20 },
  { indicador: 'D', tipo_debito_credito: '06', valor: 89.40 }
]

const debitos11686 = [
  { indicador: 'D', tipo_debito_credito: '01', valor: 28.51 },
  { indicador: 'D', tipo_debito_credito: '04', valor: 12.35 },
  { indicador: 'D', tipo_debito_credito: '05', valor: 57.00 },
  { indicador: 'D', tipo_debito_credito: '06', valor: 19.00 }
]

test('preserva tributos XML e zera somente a repetição no consolidado', () => {
  const pagamentos = [
    { data: '2026-03-09', unidade: 'Unidade A', registroANS: '005711', numeroDemonstrativo: '521351966', valorBruto: 2080, valorTributos: 53.04, valorLiquido: 2026.96, debitosCreditos: debitos54980 },
    { data: '2026-03-09', unidade: 'Unidade A', registroANS: '005711', numeroDemonstrativo: '521351966', valorBruto: 2560, valorTributos: 65.28, valorLiquido: 2494.72, debitosCreditos: debitos54980 },
    { data: '2026-03-09', unidade: 'Unidade A', registroANS: '005711', numeroDemonstrativo: '521351966', valorBruto: 2200, valorTributos: 56.10, valorLiquido: 2143.90, debitosCreditos: debitos54980 },
    { data: '2026-03-09', unidade: 'Unidade A', registroANS: '005711', numeroDemonstrativo: '521351966', valorBruto: 2560, valorTributos: 65.28, valorLiquido: 2494.72, debitosCreditos: debitos54980 },
    { data: '2026-03-09', unidade: 'Unidade A', registroANS: '005711', numeroDemonstrativo: '521351966', valorBruto: 4320, valorTributos: 110.17, valorLiquido: 4209.83, debitosCreditos: debitos54980 },
    { data: '2026-03-09', unidade: 'Unidade A', registroANS: '005711', numeroDemonstrativo: '521351966', valorBruto: 3040, valorTributos: 77.53, valorLiquido: 2962.47, debitosCreditos: debitos54980 },
    { data: '2026-03-09', unidade: 'Unidade A', registroANS: '005711', numeroDemonstrativo: '521351966', valorBruto: 2720, valorTributos: 69.36, valorLiquido: 2650.64, debitosCreditos: debitos54980 },
    { data: '2026-03-09', unidade: 'Unidade A', registroANS: '005711', numeroDemonstrativo: '521351966', valorBruto: 2080, valorTributos: 53.04, valorLiquido: 2026.96, debitosCreditos: debitos54980 },
    { data: '2026-03-09', unidade: 'Unidade A', registroANS: '005711', numeroDemonstrativo: '521352370', valorBruto: 2080, valorTributos: 549.80, valorLiquido: 1530.20, debitosCreditos: debitos54980 }
  ]

  const resultado = normalizarRetencoesDuplicadasOperadora(pagamentos)
  const repetido = resultado.find((item) => item.numeroDemonstrativo === '521352370')

  assert.equal(repetido.tributosXml, 549.80)
  assert.equal(repetido.valorLiquidoXml, 1530.20)
  assert.equal(repetido.tributosConsiderados, 0)
  assert.equal(repetido.valorLiquidoConsiderado, 2080)
  assert.equal(repetido.divergenciaOperadora, true)
  assert.equal(repetido.demonstrativoReferencia, '521351966')
  assert.equal(repetido.impactoNormalizacao, 549.80)

  const referencia = resultado.find((item) => item.numeroDemonstrativo === '521351966')
  assert.equal(referencia.divergenciaOperadora, false)
  assert.equal(referencia.tributosConsiderados, referencia.tributosXml)
})

test('detecta o segundo grupo repetido de 116,86', () => {
  const resultado = normalizarRetencoesDuplicadasOperadora([
    { data: '2026-03-09', unidade: 'Unidade A', registroANS: '005711', numeroDemonstrativo: '521353298', valorBruto: 1420, valorTributos: 116.86, valorLiquido: 1303.14, debitosCreditos: debitos11686 },
    { data: '2026-03-09', unidade: 'Unidade A', registroANS: '005711', numeroDemonstrativo: '521353660', valorBruto: 480, valorTributos: 116.86, valorLiquido: 363.14, debitosCreditos: debitos11686 }
  ])

  const repetido = resultado.find((item) => item.numeroDemonstrativo === '521353660')
  assert.equal(repetido.divergenciaOperadora, true)
  assert.equal(repetido.demonstrativoReferencia, '521353298')
  assert.equal(repetido.tributosConsiderados, 0)
  assert.equal(repetido.impactoNormalizacao, 116.86)
})

test('não normaliza por coincidência de valor sem fechamento exato da assinatura', () => {
  const resultado = normalizarRetencoesDuplicadasOperadora([
    { data: '2026-03-09', unidade: 'Unidade A', registroANS: '005711', numeroDemonstrativo: 'A', valorBruto: 2000, valorTributos: 549.80, valorLiquido: 1450.20, debitosCreditos: debitos54980 },
    { data: '2026-03-09', unidade: 'Unidade A', registroANS: '005711', numeroDemonstrativo: 'B', valorBruto: 1000, valorTributos: 100, valorLiquido: 900, debitosCreditos: debitos54980 }
  ])

  assert.equal(resultado.some((item) => item.divergenciaOperadora), false)
})

test('não normaliza demonstrativos de datas diferentes', () => {
  const resultado = normalizarRetencoesDuplicadasOperadora([
    { data: '2026-03-09', unidade: 'Unidade A', registroANS: '005711', numeroDemonstrativo: 'A', valorBruto: 2000, valorTributos: 549.80, valorLiquido: 1450.20, debitosCreditos: debitos54980 },
    { data: '2026-03-10', unidade: 'Unidade A', registroANS: '005711', numeroDemonstrativo: 'B', valorBruto: 1000, valorTributos: 549.80, valorLiquido: 450.20, debitosCreditos: debitos54980 }
  ])

  assert.equal(resultado.some((item) => item.divergenciaOperadora), false)
})
