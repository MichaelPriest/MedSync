import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { extrairPagamentosPorDemonstrativo } from '../src/utils/pagamentoPorData.js'

const source = fs.readFileSync(new URL('../src/pages/app/Relatorios.jsx', import.meta.url), 'utf8')
const obterDatas = source.match(/const obterDatasPagamento = \(conciliacao\) => \{([\s\S]*?)\n\}/)?.[1] || ''

test('relatório usa histórico e data_pagamento_realizada como fallback de data real', () => {
  assert.match(source, /const obterHistoricoPagamentoReal =/)
  assert.match(obterDatas, /obterHistoricoPagamentoReal\(conciliacao\)/)
  assert.match(obterDatas, /data_pagamento_realizada/)
  assert.doesNotMatch(obterDatas, /conciliacao\?\.data_pagamento(?:\s|\)|;)/)
})

test('demonstrativo de pagamento usa a própria data e o próprio valor, sem rateio', () => {
  const pagamentos = extrairPagamentosPorDemonstrativo({
    demonstrativos_pagamento: [
      {
        arquivo: '005711_519030849.xml',
        data_pagamento: '2026-08-24',
        valor_informado: 600,
        valor_glosa: 600,
        valor_tributos: 0,
        total_guias: 4
      },
      {
        arquivo: '005711_519030927.xml',
        data_pagamento: '2026-08-25',
        valor_informado: 8300,
        valor_glosa: 160,
        valor_tributos: 552.89,
        total_guias: 33
      }
    ]
  })

  assert.equal(pagamentos.length, 1)
  assert.equal(pagamentos[0].data, '2026-08-25')
  assert.equal(pagamentos[0].numeroDemonstrativo, '519030927')
  assert.equal(pagamentos[0].valorInformado, 8300)
  assert.equal(pagamentos[0].valorGlosa, 160)
  assert.equal(pagamentos[0].valorBruto, 8140)
  assert.equal(pagamentos[0].valorTributos, 552.89)
  assert.equal(pagamentos[0].valorLiquido, 7587.11)
})

test('valor liberado zero nunca vira pagamento real mesmo com data preenchida', () => {
  const pagamentos = extrairPagamentosPorDemonstrativo({
    demonstrativos_pagamento: [{
      arquivo: '005711_519030849.xml',
      data_pagamento: '2026-08-24',
      valor_informado: 600,
      valor_liberado: 0,
      valor_glosa: 600,
      valor_tributos: 0
    }]
  })

  assert.deepEqual(pagamentos, [])
})

test('baseline de 01/09 usa valor informado menos glosa por lote, não valor liberado agregado', () => {
  const casos = [
    { lote: 'AMB/488', informado: 6960, glosa: 0, liberadoAgregado: 7280, esperado: 6960 },
    { lote: 'AMB/492', informado: 280, glosa: 0, liberadoAgregado: 440, esperado: 280 },
    { lote: 'AMB/495', informado: 6020, glosa: 140, liberadoAgregado: 8140, esperado: 5880 }
  ]

  for (const caso of casos) {
    const pagamentos = extrairPagamentosPorDemonstrativo({
      demonstrativos_pagamento: [{
        arquivo: `005711_${caso.lote.replace(/\D/g, '')}.xml`,
        numero_lote: caso.lote,
        data_pagamento: '2026-07-28',
        valor_informado: caso.informado,
        valor_liberado: caso.liberadoAgregado,
        valor_glosa: caso.glosa,
        valor_tributos: 0,
        total_guias: 1
      }]
    })

    assert.equal(pagamentos.length, 1, caso.lote)
    assert.equal(pagamentos[0].valorBruto, caso.esperado, caso.lote)
    assert.equal(pagamentos[0].valorLiberadoDeclarado, caso.liberadoAgregado, caso.lote)
  }
})

test('valor liberado continua sendo fallback quando o demonstrativo não tem base própria do lote', () => {
  const pagamentos = extrairPagamentosPorDemonstrativo({
    demonstrativos_pagamento: [{
      arquivo: 'operadora-sem-valor-informado.xml',
      data_pagamento: '2026-07-28',
      valor_liberado: 250,
      valor_tributos: 0
    }]
  })

  assert.equal(pagamentos.length, 1)
  assert.equal(pagamentos[0].valorBruto, 250)
})

test('relatório prioriza demonstrativo detalhado e histórico fica como fallback', () => {
  assert.match(source, /extrairPagamentosPorDemonstrativo/)
  assert.match(source, /reconciliarCategoriasPagamento/)
  assert.match(source, /const pagamentosPorDemonstrativo = extrairPagamentosPorDemonstrativo\(metadata\)/)
  const indiceDemo = source.indexOf('if (pagamentosPorDemonstrativo.length > 0)')
  const indiceHistorico = source.indexOf('else if (historicoComValores.length > 0)')
  assert.ok(indiceDemo >= 0)
  assert.ok(indiceHistorico > indiceDemo)
})

test('fallback agregado só atribui valor quando existe exatamente uma data real', () => {
  assert.match(source, /if \(datas\.length === 1 && valorPagoBruto > 0\)/)
  assert.doesNotMatch(source, /valorPago \/ datas\.length/)
  assert.doesNotMatch(source, /valorPagoBruto \/ datas\.length/)
})

test('pagamento sem data real fica fora do relatório Pagamentos por Data', () => {
  assert.doesNotMatch(source, /Data real não registrada/)
  assert.doesNotMatch(source, /semDataReal:\s*true/)
  assert.match(source, /const pagamentosPorDataFiltrados = pagamentosPorData\.filter\(item => \{\s*if \(!item\?\.data\) return false/)
})

test('pagamento sem data real não é tratado como data no gráfico', () => {
  assert.match(source, /dadosFiltrados\.forEach\(row => \{\s*if \(!row\.data\) return/)
})

test('data de emissão da nota fiscal é preservada na linha do pagamento por data', () => {
  assert.match(source, /dataEmissaoNotaFiscal: item\.dataEmissaoNotaFiscal \|\| null/)
})


test('detalhes de pagamento preservam protocolo e guias do demonstrativo', () => {
  const pagamentos = extrairPagamentosPorDemonstrativo({
    demonstrativos_pagamento: [{
      numero_demonstrativo: '522224419',
      numero_lote: 'AMB/287',
      numero_protocolo: '740016318779',
      data_pagamento: '2026-07-14',
      valor_informado: 300,
      valor_glosa: 0,
      valor_liberado: 300,
      total_guias: 1,
      guias_movimento: ['1666074053'],
      tipo_pagamento_tiss: '2'
    }]
  })

  assert.equal(pagamentos[0].numeroProtocolo, '740016318779')
  assert.deepEqual(pagamentos[0].guiasMovimento, ['1666074053'])
  assert.equal(pagamentos[0].categoriaPagamento, 'recurso')
})

test('relatório permite abrir detalhes de recebimento e decisões de recurso', () => {
  assert.match(source, /formatterDetalheFinanceiro\('valorPagoRecurso'\)/)
  assert.match(source, /formatterDetalheFinanceiro\('valorRecursado'\)/)
  assert.match(source, /formatterDetalheFinanceiro\('valorRecursoDeferido'\)/)
  assert.match(source, /formatterDetalheFinanceiro\('valorRecursoIndeferido'\)/)
  assert.match(source, /Pagamentos de recurso/)
  assert.match(source, /Detalhamento do recurso/)
})

test('resumo por data é recolhível e soma o valor específico de cada movimento', () => {
  assert.match(source, /resumoPorDataAberto/)
  assert.match(source, /setResumoPorDataAberto/)
  assert.match(source, /const movimentos = Array\.isArray\(p\.pagamentosPorData\)/)
  assert.match(source, /mapa\[data\]\.valorPago \+= Number\(item\.valorLiquido \?\? item\.valorBruto \?\? 0\)/)
  assert.doesNotMatch(source, /mapa\[data\]\.valorPago \+= Number\(p\.valorPago\)/)
})


test('Recurso Deferido do relatório vem exclusivamente de pagamentos de recurso', () => {
  assert.match(source, /const valorRecursoDeferido = Number\(valorPagoRecursoPeriodo\.toFixed\(2\)\)/)
  assert.match(source, /valorRecursado - valorRecursoDeferido - valorRecursoIndeferido/)
  assert.match(source, /Recurso Deferido.*efetivamente pago em demonstrativo TISS/s)
  assert.match(source, /campo === 'valorPagoRecurso' \|\| campo === 'valorRecursoDeferido'/)
  assert.doesNotMatch(source, /const valorRecursoDeferido = recursosConsolidados\.deferido/)
})

test('valor acatado da resposta só pode atuar como pista técnica de compatibilidade legada', () => {
  assert.match(source, /const referenciaLegadaPagamentoRecurso = recursosConsolidados\.deferido/)
  assert.match(source, /Esse valor NÃO entra/)
  assert.match(source, /reconciliarCategoriasPagamento\(\s*pagamentosPorData,\s*referenciaLegadaPagamentoRecurso/s)
})


test('relatório exibe card de glosas em aberto usando a regra oficial de glosa ainda não recursada', () => {
  assert.match(source, /resumirGlosasDaConciliacao/)
  assert.match(source, /const valorGlosaEmAberto = Number\(resumoGlosas\.valorDisponivel \|\| 0\)/)
  assert.match(source, /const qtdGlosasEmAberto = resumoGlosas\.disponiveis\.length/)
  assert.match(source, /title="Glosas em Aberto"/)
  assert.match(source, /Glosas pendentes ainda não recursadas e sem decisão definitiva/)
})

test('glosas em aberto acompanham filtros e agrupamento do relatório', () => {
  assert.match(source, /valorGlosaEmAberto: acc\.valorGlosaEmAberto \+ \(Number\(p\.valorGlosaEmAberto\) \|\| 0\)/)
  assert.match(source, /qtdGlosasEmAberto: acc\.qtdGlosasEmAberto \+ \(Number\(p\.qtdGlosasEmAberto\) \|\| 0\)/)
  assert.match(source, /item\.valorGlosaEmAberto \+= p\.valorGlosaEmAberto/)
  assert.match(source, /item\.qtdGlosasEmAberto \+= p\.qtdGlosasEmAberto/)
})


test('Tributos NF 6,15% usam Total recebido como base, nunca o faturado', () => {
  assert.match(source, /const tributosNF = calcularTributoNF\(valorPagoBruto\)/)
  assert.match(source, /const valorPagoComDescTributosNF = Math\.max\(0, valorPagoBruto - tributosNF\)/)
  assert.doesNotMatch(source, /valor \* TAXA_TRIBUTOS_NF/)
  assert.doesNotMatch(source, /const tributosNF = Number\(\(valor \*/)
  assert.match(source, /6,15% sobre o total recebido bruto/)
})

test('card Líquido NF desconta os 6,15% da mesma base recebida', () => {
  assert.match(source, /total recebido bruto menos 6,15% calculado sobre o próprio total recebido/)
  assert.match(source, /tributosNF: a\.tributosNF \+ p\.tributosNF/)
  assert.match(source, /valorPagoComDescTributosNF: a\.valorPagoComDescTributosNF \+ p\.valorPagoComDescTributosNF/)
})
