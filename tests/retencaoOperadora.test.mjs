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


const debitos41597 = [
  { indicador: 'D', tipo_debito_credito: '01', valor: 94.20 },
  { indicador: 'D', tipo_debito_credito: '02', valor: 0 },
  { indicador: 'D', tipo_debito_credito: '03', valor: 0 },
  { indicador: 'D', tipo_debito_credito: '04', valor: 44.98 },
  { indicador: 'D', tipo_debito_credito: '05', valor: 207.59 },
  { indicador: 'D', tipo_debito_credito: '06', valor: 69.20 }
]

test('11/fev preserva retenções iguais quando pertencem a convênios distintos', () => {
  const resultado = normalizarRetencoesDuplicadasOperadora([
    { data: '2026-02-11', unidade: 'Bloomy Tatuapé', convenio: 'BRADESCO SAÚDE S/A', registroANS: '005711', numeroDemonstrativo: '521390610', valorBruto: 6280, valorTributos: 415.97, valorLiquido: 5864.03, debitosCreditos: debitos41597 },
    { data: '2026-02-11', unidade: 'Bloomy Tatuapé', convenio: 'BRADESCO SAÚDE - OPERADORA DE PLANOS S/A', registroANS: '005711', numeroDemonstrativo: '521390631', valorBruto: 640, valorTributos: 415.97, valorLiquido: 224.03, debitosCreditos: debitos41597 }
  ])

  assert.equal(resultado.some((item) => item.divergenciaOperadora), false)
  assert.equal(resultado.reduce((soma, item) => soma + item.tributosConsiderados, 0), 831.94)
  assert.equal(Number(resultado.reduce((soma, item) => soma + item.valorLiquidoConsiderado, 0).toFixed(2)), 6088.06)
})

test('09/mar mantém normalização auditada mesmo quando a referência está em outro convênio', () => {
  const resultado = normalizarRetencoesDuplicadasOperadora([
    { data: '2026-03-09', unidade: 'Bloomy Tatuapé', convenio: 'BRADESCO SAÚDE S/A', registroANS: '005711', numeroDemonstrativo: '521351966', valorBruto: 21560, valorTributos: 549.80, valorLiquido: 21010.20, debitosCreditos: debitos54980 },
    { data: '2026-03-09', unidade: 'Bloomy Tatuapé', convenio: 'BRADESCO SAÚDE - OPERADORA DE PLANOS S/A', registroANS: '005711', numeroDemonstrativo: '521352370', valorBruto: 2080, valorTributos: 549.80, valorLiquido: 1530.20, debitosCreditos: debitos54980, normalizacaoFinanceira: { tipo: 'retencao_repetida_operadora', tributo_considerado: 0, impacto: 549.80, divergencia_operadora: true, demonstrativo_referencia: '521351966' } }
  ])

  const auditado = resultado.find((item) => item.numeroDemonstrativo === '521352370')
  assert.equal(auditado.tributosXml, 549.80)
  assert.equal(auditado.tributosConsiderados, 0)
  assert.equal(auditado.valorLiquidoConsiderado, 2080)
  assert.equal(auditado.divergenciaOperadora, true)
  assert.equal(auditado.demonstrativoReferencia, '521351966')
})


test('05/dez aplica retenção compartilhada auditada entre NF 113 e NF 114', () => {
  const debitos56205 = [
    { indicador: 'D', tipo_debito_credito: '01', valor: 129.60 },
    { indicador: 'D', tipo_debito_credito: '04', valor: 60.45 },
    { indicador: 'D', tipo_debito_credito: '05', valor: 279.00 },
    { indicador: 'D', tipo_debito_credito: '06', valor: 93.00 }
  ]

  const resultado = normalizarRetencoesDuplicadasOperadora([
    { data: '2025-12-05', unidade: 'Bloomy Tatuapé', convenio: 'BRADESCO SAÚDE S/A', numeroDemonstrativo: '521533959', valorBruto: 4640, valorTributos: 113.19, valorLiquido: 4526.81, debitosCreditos: debitos56205, normalizacaoFinanceira: { tipo: 'retencao_compartilhada_operadora', tributo_considerado: 107.01, impacto: 6.18, divergencia_operadora: true, demonstrativo_referencia: '521533994' } },
    { data: '2025-12-05', unidade: 'Bloomy Tatuapé', convenio: 'BRADESCO SAÚDE S/A', numeroDemonstrativo: '521533959', valorBruto: 3680, valorTributos: 89.77, valorLiquido: 3590.23, debitosCreditos: debitos56205, normalizacaoFinanceira: { tipo: 'retencao_compartilhada_operadora', tributo_considerado: 84.87, impacto: 4.90, divergencia_operadora: true, demonstrativo_referencia: '521533994' } },
    { data: '2025-12-05', unidade: 'Bloomy Tatuapé', convenio: 'BRADESCO SAÚDE S/A', numeroDemonstrativo: '521533959', valorBruto: 3680, valorTributos: 89.77, valorLiquido: 3590.23, debitosCreditos: debitos56205, normalizacaoFinanceira: { tipo: 'retencao_compartilhada_operadora', tributo_considerado: 84.87, impacto: 4.90, divergencia_operadora: true, demonstrativo_referencia: '521533994' } },
    { data: '2025-12-05', unidade: 'Bloomy Tatuapé', convenio: 'BRADESCO SAÚDE S/A', numeroDemonstrativo: '521533959', valorBruto: 6560, valorTributos: 160.03, valorLiquido: 6399.97, debitosCreditos: debitos56205, normalizacaoFinanceira: { tipo: 'retencao_compartilhada_operadora', tributo_considerado: 151.29, impacto: 8.74, divergencia_operadora: true, demonstrativo_referencia: '521533994' } },
    { data: '2025-12-05', unidade: 'Bloomy Tatuapé', convenio: 'BRADESCO SAÚDE S/A', numeroDemonstrativo: '521533959', valorBruto: 4480, valorTributos: 109.29, valorLiquido: 4370.71, debitosCreditos: debitos56205, normalizacaoFinanceira: { tipo: 'retencao_compartilhada_operadora', tributo_considerado: 103.32, impacto: 5.97, divergencia_operadora: true, demonstrativo_referencia: '521533994' } },
    { data: '2025-12-05', unidade: 'Bloomy Tatuapé', convenio: 'BRADESCO SAÚDE - OPERADORA DE PLANOS S/A', numeroDemonstrativo: '521533994', valorBruto: 1760, valorTributos: 562.05, valorLiquido: 1197.95, debitosCreditos: debitos56205, normalizacaoFinanceira: { tipo: 'retencao_compartilhada_operadora', tributo_considerado: 30.69, impacto: 531.36, divergencia_operadora: true, demonstrativo_referencia: '521533959' } }
  ])

  const nf113 = resultado.filter(item => item.numeroDemonstrativo === '521533959')
  const nf114 = resultado.find(item => item.numeroDemonstrativo === '521533994')

  assert.equal(Number(nf113.reduce((s, item) => s + item.tributosConsiderados, 0).toFixed(2)), 531.36)
  assert.equal(Number(nf113.reduce((s, item) => s + item.valorLiquidoConsiderado, 0).toFixed(2)), 22508.64)
  assert.equal(nf114.tributosConsiderados, 30.69)
  assert.equal(nf114.valorLiquidoConsiderado, 1729.31)
  assert.equal(Number(resultado.reduce((s, item) => s + item.tributosConsiderados, 0).toFixed(2)), 562.05)
  assert.equal(Number(resultado.reduce((s, item) => s + item.valorLiquidoConsiderado, 0).toFixed(2)), 24237.95)
  assert.equal(resultado.every(item => item.tipoDivergencia === 'retencao_compartilhada_operadora'), true)
})
