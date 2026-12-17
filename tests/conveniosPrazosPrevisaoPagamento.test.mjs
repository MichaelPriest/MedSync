import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import {
  adicionarDiasDataIso,
  calcularPrevisaoPagamentoConvenio,
  resolverRegrasConvenioUnidade,
  snapshotRegrasConvenio,
} from '../src/lib/operacao/prazosConvenio.js'

const convenios = fs.readFileSync(new URL('../src/pages/app/Convenios.jsx', import.meta.url), 'utf8')
const nova = fs.readFileSync(new URL('../src/pages/app/NovaConciliacao.jsx', import.meta.url), 'utf8')
const migration = fs.readFileSync(new URL('../supabase/migrations/20261002203000_convenios_prazos_limites_previsao_pagamento.sql', import.meta.url), 'utf8')
const resourcePaymentMigration = fs.readFileSync(new URL('../supabase/migrations/20261217150000_convenios_prazo_pagamento_recurso.sql', import.meta.url), 'utf8')
const minimumMigration = fs.readFileSync(new URL('../supabase/migrations/20261006164500_convenios_faturamento_minimo_contratual.sql', import.meta.url), 'utf8')
const unitMinimumMigration = fs.readFileSync(new URL('../supabase/migrations/20261006203000_convenios_unidades_faturamento_minimo.sql', import.meta.url), 'utf8')

test('calcula previsão somando o prazo do convênio à apresentação', () => {
  assert.equal(adicionarDiasDataIso('2026-10-02', 45), '2026-11-16')
  assert.equal(calcularPrevisaoPagamentoConvenio({ prazo_pagamento_dias: 30 }, '2026-10-02'), '2026-11-01')
  assert.equal(calcularPrevisaoPagamentoConvenio({ prazo_pagamento_dias: null }, '2026-10-02'), '')
})

test('snapshot preserva prazos e limites usados pela conciliação', () => {
  const snapshot = snapshotRegrasConvenio({
    id: 'conv-1',
    prazo_pagamento_dias: 45,
    prazo_faturamento_dias: 60,
    prazo_recurso_glosa_dias: 30,
    tolerancia_atraso_dias: 2,
    limite_glosa_percentual: 5,
    limite_diferenca_pagamento_percentual: 2,
    faturamento_minimo_mensal: 400000,
    procedimentos_fora_faturamento_minimo: ['99900418', '99900419'],
  })
  assert.equal(snapshot.prazo_pagamento_dias, 45)
  assert.equal(snapshot.limite_glosa_percentual, 5)
  assert.equal(snapshot.faturamento_minimo_mensal, 400000)
  assert.deepEqual(snapshot.procedimentos_fora_faturamento_minimo, ['99900418', '99900419'])
})

test('cadastro geral do convênio permite editar prazos e limites', () => {
  assert.match(convenios, /Prazo de pagamento inicial \(dias\)/)
  assert.match(convenios, /Prazo de pagamento de recurso \(dias\)/)
  assert.match(convenios, /value=\{formData\.prazo_pagamento_dias\}/)
  assert.match(convenios, /value=\{formData\.prazo_pagamento_recurso_dias\}/)
  assert.match(convenios, /prazo_pagamento_recurso_dias: formData\.prazo_pagamento_recurso_dias === '' \? null : Number\(formData\.prazo_pagamento_recurso_dias\)/)
  assert.match(convenios, /Prazo para recurso de glosa \(dias\)/)
  assert.match(convenios, /Limite de glosa \(%\)/)
  assert.match(convenios, /Limite diferença de pagamento \(%\)/)
  assert.match(convenios, /Faturamento mínimo padrão mensal \(R\$\)/)
  assert.match(convenios, /Procedimentos fora do faturamento mínimo/)
  assert.match(convenios, /procedimentos_fora_faturamento_minimo/)
})

test('nova conciliação carrega configuração e preenche previsão automaticamente', () => {
  assert.match(nova, /calcularPrevisaoPagamentoConvenio/)
  assert.match(nova, /prazo_pagamento_dias/)
  assert.match(nova, /Calculada automaticamente pelo prazo do convênio/)
  assert.match(nova, /regras_convenio_snapshot/)
})

test('banco também garante previsão automática e snapshot das regras', () => {
  assert.match(migration, /create or replace function public\.conciliacao_aplicar_regras_convenio/)
  assert.match(migration, /new\.data_pagamento := v_base \+ v_convenio\.prazo_pagamento_dias/)
  assert.match(migration, /regras_convenio_snapshot/)
  assert.match(migration, /security invoker/i)
  assert.match(migration, /revoke all on function public\.conciliacao_aplicar_regras_convenio/)
})


test('migration adiciona configuração de faturamento mínimo e códigos fora do mínimo', () => {
  assert.match(minimumMigration, /faturamento_minimo_mensal numeric/)
  assert.match(minimumMigration, /procedimentos_fora_faturamento_minimo text\[\]/)
  assert.match(minimumMigration, /faturamento_minimo_mensal_check/)
})


test('regra por unidade sobrescreve mínimo do convênio sem alterar o padrão', () => {
  const convenio = {
    id: 'conv-1',
    faturamento_minimo_mensal: 400000,
    procedimentos_fora_faturamento_minimo: ['99900418', '99900419'],
  }
  const salto = resolverRegrasConvenioUnidade(convenio, {
    unidade_id: 'salto',
    faturamento_minimo_mensal: 200000,
    procedimentos_fora_faturamento_minimo: null,
  })
  const itu = resolverRegrasConvenioUnidade(convenio, {
    unidade_id: 'itu',
    faturamento_minimo_mensal: 400000,
    procedimentos_fora_faturamento_minimo: null,
  })

  assert.equal(salto.faturamento_minimo_mensal, 200000)
  assert.equal(salto.faturamento_minimo_origem, 'unidade')
  assert.deepEqual(salto.procedimentos_fora_faturamento_minimo, ['99900418', '99900419'])
  assert.equal(itu.faturamento_minimo_mensal, 400000)
  assert.equal(convenio.faturamento_minimo_mensal, 400000)
})

test('configuração do convênio expõe mínimo e procedimentos por unidade', () => {
  assert.match(convenios, /Faturamento mínimo \(R\$\)/)
  assert.match(convenios, /Em branco = herdar padrão/)
  assert.match(convenios, /handleFaturamentoMinimoChange/)
  assert.match(convenios, /handleProcedimentosForaMinimoChange/)
  assert.match(convenios, /faturamento_minimo_mensal: dados\.faturamentoMinimo/)
})

test('nova conciliação resolve a regra da unidade antes de calcular o Solus', () => {
  assert.match(nova, /buscarRegraConvenioUnidade/)
  assert.match(nova, /resolverRegrasConvenioUnidade\(convenio, associacaoUnidade\)/)
  assert.match(nova, /faturamentoMinimo: convenioEfetivo\?\.faturamento_minimo_mensal/)
  assert.match(nova, /regraConvenioUnidade: snapshotRegrasConvenio\(convenioEfetivo\)/)
})

test('migration cria overrides por unidade e configura Salto e Itu', () => {
  assert.match(unitMinimumMigration, /add column if not exists faturamento_minimo_mensal numeric/)
  assert.match(unitMinimumMigration, /add column if not exists procedimentos_fora_faturamento_minimo text\[\]/)
  assert.match(unitMinimumMigration, /set faturamento_minimo_mensal = 200000[\s\S]*?20384928000558/)
  assert.match(unitMinimumMigration, /set faturamento_minimo_mensal = 400000[\s\S]*?20384928000396/)
  assert.match(unitMinimumMigration, /create or replace function public\.conciliacao_aplicar_regras_convenio/)
  assert.match(unitMinimumMigration, /'faturamento_minimo_mensal', v_minimo/)
  assert.match(unitMinimumMigration, /'faturamento_minimo_origem', v_minimo_origem/)
  assert.match(unitMinimumMigration, /'procedimentos_fora_faturamento_minimo'/)
})


test('migration separa prazo de pagamento do recurso e valida seu intervalo', () => {
  assert.match(resourcePaymentMigration, /add column if not exists prazo_pagamento_recurso_dias integer/)
  assert.match(resourcePaymentMigration, /prazo_pagamento_recurso_dias between 1 and 3650/)
})
