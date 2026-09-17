import fs from 'node:fs'

const replaceRequired = (source, before, after, label) => {
  if (!source.includes(before)) throw new Error(`Trecho não encontrado: ${label}`)
  return source.replace(before, after)
}

const retPath = 'src/utils/retencaoOperadora.js'
let ret = fs.readFileSync(retPath, 'utf8')
ret = replaceRequired(ret,
`const chaveEscopo = (item, assinatura) => {
  const data = String(item?.data || item?.dataPagamento || '').trim()
  const unidade = String(item?.unidadeId || item?.unidade || '').trim().toLowerCase()
  const ans = String(item?.registroANS || item?.registro_ans || '').trim()
  return \`\${data}|\${unidade}|\${ans}|\${assinatura}\`
}`,
`const chaveEscopo = (item, assinatura) => {
  const data = String(item?.data || item?.dataPagamento || '').trim()
  const unidade = String(item?.unidadeId || item?.unidade || '').trim().toLowerCase()
  const convenio = String(item?.convenioId || item?.convenio_id || item?.convenio || '').trim().toLowerCase()
  const ans = String(item?.registroANS || item?.registro_ans || '').trim()
  return \`\${data}|\${unidade}|\${convenio}|\${ans}|\${assinatura}\`
}`,
'convênio na chave de retenção')

ret = replaceRequired(ret,
`  const lista = (Array.isArray(pagamentos) ? pagamentos : []).map((item) => ({
    ...item,
    tributosXml: numero(item?.tributosXml ?? item?.valorTributos ?? item?.tributosOperadora ?? 0),
    valorLiquidoXml: numero(item?.valorLiquidoXml ?? item?.valorLiquido ?? item?.valorLiquidoOperadora ?? 0),
    tributosConsiderados: numero(item?.tributosXml ?? item?.valorTributos ?? item?.tributosOperadora ?? 0),
    valorLiquidoConsiderado: numero(item?.valorLiquidoXml ?? item?.valorLiquido ?? item?.valorLiquidoOperadora ?? 0),
    divergenciaOperadora: false,
    tipoDivergencia: '',
    demonstrativoReferencia: '',
    impactoNormalizacao: 0
  }))`,
`  const lista = (Array.isArray(pagamentos) ? pagamentos : []).map((item) => {
    const tributosXml = numero(item?.tributosXml ?? item?.valorTributos ?? item?.tributosOperadora ?? 0)
    const valorLiquidoXml = numero(item?.valorLiquidoXml ?? item?.valorLiquido ?? item?.valorLiquidoOperadora ?? 0)
    const base = {
      ...item,
      tributosXml,
      valorLiquidoXml,
      tributosConsiderados: tributosXml,
      valorLiquidoConsiderado: valorLiquidoXml,
      divergenciaOperadora: false,
      tipoDivergencia: '',
      demonstrativoReferencia: '',
      impactoNormalizacao: 0,
      __normalizacaoPersistida: false
    }

    const normalizacao = item?.normalizacaoFinanceira || item?.normalizacao_financeira
    if (!normalizacao || normalizacao?.tipo !== 'retencao_repetida_operadora') return base

    const possuiTributoConsiderado = Object.prototype.hasOwnProperty.call(normalizacao, 'tributo_considerado')
    const tributosConsiderados = possuiTributoConsiderado
      ? numero(normalizacao.tributo_considerado)
      : tributosXml
    const impacto = Object.prototype.hasOwnProperty.call(normalizacao, 'impacto')
      ? numero(normalizacao.impacto)
      : moeda(Math.max(0, tributosXml - tributosConsiderados))

    return {
      ...base,
      tributosConsiderados,
      valorLiquidoConsiderado: moeda(Math.max(0, numero(item?.valorBruto) - tributosConsiderados)),
      divergenciaOperadora: normalizacao?.divergencia_operadora !== false,
      tipoDivergencia: normalizacao?.tipo || 'retencao_repetida_operadora',
      demonstrativoReferencia: String(normalizacao?.demonstrativo_referencia || ''),
      impactoNormalizacao: impacto,
      __normalizacaoPersistida: true
    }
  })`,
'normalização financeira persistida')

ret = replaceRequired(ret,
`  lista.forEach((item, index) => {
    const assinatura = criarAssinaturaRetencaoOperadora(item?.debitosCreditos || item?.debitos_creditos || [])`,
`  lista.forEach((item, index) => {
    if (item.__normalizacaoPersistida) return
    const assinatura = criarAssinaturaRetencaoOperadora(item?.debitosCreditos || item?.debitos_creditos || [])`,
'não renormalizar auditoria persistida')

ret = replaceRequired(ret,
`  return lista
}`,
`  return lista.map(({ __normalizacaoPersistida: _persistida, ...item }) => item)
}`,
'remover marcador interno')
fs.writeFileSync(retPath, ret)

const relPath = 'src/pages/app/Relatorios.jsx'
let rel = fs.readFileSync(relPath, 'utf8')
rel = replaceRequired(rel,
`              const valorLiquidoOperadora = Math.max(0, valorBruto - tributosOperadora)
              const valorLiquidoNF = Math.max(0, valorBruto - tributosNF)
              
              pagamentosPorData.push({`,
`              const valorLiquidoOperadora = Math.max(0, valorBruto - tributosOperadora)
              const valorLiquidoNF = Math.max(0, valorBruto - tributosNF)
              const demonstrativoFonte = (Array.isArray(p.metadata?.demonstrativos_pagamento)
                ? p.metadata.demonstrativos_pagamento
                : []).find((demo) => {
                  const numeroDemo = String(demo?.numero_demonstrativo || demo?.numeroDemonstrativo || '').trim()
                  const dataDemo = String(demo?.data_pagamento || demo?.dataPagamento || '').trim()
                  return numeroDemo === String(item.numeroDemonstrativo || '').trim() && dataDemo === String(item.data || '').trim()
                })
              const normalizacaoFinanceira = demonstrativoFonte?.normalizacao_financeira || demonstrativoFonte?.normalizacaoFinanceira || null
              
              pagamentosPorData.push({`,
'localizar normalização persistida no relatório')

rel = replaceRequired(rel,
`                unidadeId: item.unidadeId || p.unidadeId || '',
                tributosOperadora: tributosOperadora,`,
`                unidadeId: item.unidadeId || p.unidadeId || '',
                normalizacaoFinanceira,
                tributosOperadora: tributosOperadora,`,
'propagar normalização no relatório')
fs.writeFileSync(relPath, rel)

const testPath = 'tests/retencaoOperadora.test.mjs'
let tests = fs.readFileSync(testPath, 'utf8')
tests += `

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
  assert.equal(resultado.reduce((soma, item) => soma + item.valorLiquidoConsiderado, 0), 6088.06)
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
`
fs.writeFileSync(testPath, tests)
