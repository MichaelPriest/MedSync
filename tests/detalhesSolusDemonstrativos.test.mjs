import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { extrairDemonstrativosSolusConciliacao } from '../src/utils/detalhesConciliacaoFinanceiro.js'

const conciliacao = {
  metadata: {
    faturamento_minimo_contratual: {
      faturamentoMinimo: 400000,
      procedimentosForaMinimo: ['99900418', '99900419'],
      valorForaMinimo: 42987.50,
      baseElegivelMinimo: 326762.95,
      complementoCalculado: 73237.05,
      complementoInformado: 73237.05,
      valorPrevistoContratual: 442987.50,
      creditosConsolidados: 446073.63,
      glosasConsolidadas: 3086.13,
      totalAposGlosasConsolidado: 442987.50,
      debitosConsolidados: 30329.85,
      liquidoConsolidado: 415743.78,
      totalTributos: 27243.72,
    },
    importacao_pdf_solus: {
      arquivo: 'producao.pdf',
      quantidade_atendimentos: 2171,
      total: 369750.45,
      creditos: 372836.58,
      debitos: 25825.78,
      liquido: 347010.80,
      glosas_identificadas_relatorio: 3086.13,
      tributos: {
        irrf: 5546.26,
        iss: 0,
        inssPatronal: 0,
        inssTrabalhador: 0,
        pis: 2403.38,
        cofins: 11092.51,
        csll: 3697.50,
      },
      relatorio_complemento: {
        arquivo: 'complemento.pdf',
        total: 73237.05,
        creditos: 73237.05,
        debitos: 4504.07,
        liquido: 68732.98,
        tributos: {
          irrf: 1098.55,
          iss: 0,
          inssPatronal: 0,
          inssTrabalhador: 0,
          pis: 476.04,
          cofins: 2197.11,
          csll: 732.37,
        },
      },
    },
  },
}

test('detalhes preservam valores reais do demonstrativo abaixo da regra do mínimo', () => {
  const dados = extrairDemonstrativosSolusConciliacao(conciliacao)

  assert.equal(dados.regra.minimo, 400000)
  assert.equal(dados.regra.valorPrevistoContratual, 442987.50)

  assert.equal(dados.producao.creditos, 372836.58)
  assert.equal(dados.producao.glosas, 3086.13)
  assert.equal(dados.producao.totalAposGlosas, 369750.45)
  assert.equal(dados.producao.totalTributos, 22739.65)
  assert.equal(dados.producao.debitos, 25825.78)
  assert.equal(dados.producao.liquido, 347010.80)

  assert.equal(dados.complemento.creditos, 73237.05)
  assert.equal(dados.complemento.totalTributos, 4504.07)
  assert.equal(dados.complemento.liquido, 68732.98)

  assert.equal(dados.consolidado.creditos, 446073.63)
  assert.equal(dados.consolidado.glosas, 3086.13)
  assert.equal(dados.consolidado.totalAposGlosas, 442987.50)
  assert.equal(dados.consolidado.tributos, 27243.72)
  assert.equal(dados.consolidado.debitos, 30329.85)
  assert.equal(dados.consolidado.liquido, 415743.78)
})

test('tela mostra regra contratual e valores reais em blocos separados', () => {
  const source = fs.readFileSync(new URL('../src/pages/app/DetalhesConciliacao.jsx', import.meta.url), 'utf8')
  const minimo = source.indexOf('Faturamento mínimo contratual')
  const reais = source.indexOf('Valores reais dos demonstrativos')
  assert.ok(minimo >= 0)
  assert.ok(reais > minimo)
  assert.match(source, /Não substitui os valores reais dos demonstrativos/)
  assert.match(source, /Consolidado real dos demonstrativos/)
  assert.match(source, /Créditos \/ produção/)
  assert.match(source, /Total após glosa/)
  assert.match(source, /Tributos previstos/)
  assert.match(source, /Líquido previsto/)
})
