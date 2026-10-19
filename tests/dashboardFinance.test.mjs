import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import {
  calcularTempoMedioPagamentoRealizado,
  gerarCsvDashboard,
  nomeArquivoDashboard,
} from '../src/utils/dashboardFinance.js'

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('tempo médio ignora previsão e usa somente pagamento efetivamente realizado', () => {
  const media = calcularTempoMedioPagamentoRealizado([
    {
      data_processamento: '2026-09-01',
      data_pagamento: '2026-09-04',
      data_pagamento_realizada: null,
    },
    {
      data_processamento: '2026-09-01',
      data_pagamento: '2026-09-30',
      data_pagamento_realizada: '2026-09-06',
    },
    {
      data_processamento: '2026-09-10',
      data_pagamento_realizada: '2026-09-13',
    },
  ])

  assert.equal(media, 4)
})

test('tempo médio ignora cronologia inválida em vez de usar valor absoluto', () => {
  const media = calcularTempoMedioPagamentoRealizado([
    { data_processamento: '2026-09-10', data_pagamento_realizada: '2026-09-01' },
    { data_processamento: 'data-invalida', data_pagamento_realizada: '2026-09-20' },
    { data_processamento: '2026-09-01', data_pagamento_realizada: '2026-09-11' },
  ])

  assert.equal(media, 10)
})

test('CSV separa previsão de data efetiva e neutraliza fórmula em identificadores', () => {
  const csv = gerarCsvDashboard([
    {
      numero_lote: '=1+1',
      protocolo: '+55119999',
      unidades: { nome: 'Unidade A' },
      convenios: { nome: 'Convênio X' },
      data_competencia: '2026-09-01',
      status: 'pendente',
      valor_cobrado: 1234.5,
      valor_pago: '1000.25',
      valor_glosa: '234,50',
      valor_recurso: 50,
      data_pagamento: '2026-09-20',
      data_pagamento_realizada: '2026-09-22',
    },
  ])

  assert.match(csv, /"Previsão de pagamento";"Data efetiva do pagamento"/)
  assert.match(csv, /"'=1\+1"/)
  assert.match(csv, /"'\+55119999"/)
  assert.match(csv, /"1234,50"/)
  assert.match(csv, /"1000,25"/)
  assert.match(csv, /"234,50"/)
  assert.match(csv, /"20\/09\/2026";"22\/09\/2026"/)
})

test('nome do arquivo inclui período e unidade sem caracteres inseguros', () => {
  assert.equal(
    nomeArquivoDashboard({ ano: 2026, mes: 8, unidadeNome: 'Hospital São José / Centro' }),
    'dashboard-conciliacao_2026-09_hospital-sao-jose-centro.csv',
  )
})

test('Dashboard usa pagamento efetivo, exportação real e não altera ano durante renderização', () => {
  const dashboard = read('src/pages/app/Dashboard.jsx')

  assert.match(dashboard, /data_pagamento_realizada/)
  assert.match(dashboard, /calcularTempoMedioPagamentoRealizado\(conciliacoes \|\| \[\]\)/)
  assert.match(dashboard, /gerarCsvDashboard\(conciliacoes\)/)
  assert.match(dashboard, /new Blob\(\[csv\]/)
  assert.match(dashboard, /notify\.success\('Relatório CSV exportado com sucesso\.'\)/)
  assert.doesNotMatch(dashboard, /\balert\s*\(/)
  assert.doesNotMatch(dashboard, /Math\.abs\(pagamento - processamento\)/)
  assert.doesNotMatch(dashboard, /setAnoSelecionado\(primeiroAno\)/)
})
