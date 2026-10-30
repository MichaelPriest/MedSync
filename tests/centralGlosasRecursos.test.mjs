import assert from 'node:assert/strict'
import fs from 'node:fs'
import { montarCentralGlosas, resumirGlosa, totaisCentralGlosas } from '../src/lib/operacao/centralGlosas.js'

const glosa = { id: 'g1', conciliacao_id: 'c1', valor: 1000 }

const semRecurso = resumirGlosa({ glosa, recursos: [] })
assert.equal(semRecurso.etapa, 'glosa_sem_recurso')
assert.equal(semRecurso.valor_deferido, 0)
assert.equal(semRecurso.saldo_glosa_administrativo, 1000)

const emAndamento = resumirGlosa({
  glosa,
  recursos: [{ id: 'r1', glosa_id: 'g1', status: 'aberto', valor_solicitado: 800, valor_deferido: 0 }],
})
assert.equal(emAndamento.etapa, 'recurso_em_andamento')
assert.equal(emAndamento.recurso_aberto, true)

const parcial = resumirGlosa({
  glosa,
  recursos: [{ id: 'r1', glosa_id: 'g1', status: 'parcialmente_deferido', valor_solicitado: 1000, valor_deferido: 600, valor_indeferido: 400 }],
})
assert.equal(parcial.etapa, 'parcialmente_deferido')
assert.equal(parcial.valor_deferido, 600)
assert.equal(parcial.saldo_glosa_administrativo, 400)

// Duplicidade administrativa: dois deferimentos de R$ 160 vinculados a
// uma única glosa de R$ 160 não podem virar R$ 320 no indicador.
const duplicados = resumirGlosa({
  glosa: { id: 'g-3052', codigo_glosa: '3052', valor: 160 },
  recursos: [
    { id: 'r-1', glosa_id: 'g-3052', status: 'deferido', valor_solicitado: 160, valor_deferido: 160 },
    { id: 'r-2', glosa_id: 'g-3052', status: 'deferido', valor_solicitado: 160, valor_deferido: 160 },
  ],
})
assert.equal(duplicados.valor_deferido_registrado, 320)
assert.equal(duplicados.valor_deferido, 160)
assert.equal(duplicados.valor_deferido_excedente, 160)
assert.equal(duplicados.saldo_glosa_administrativo, 0)
const comExcesso = totaisCentralGlosas([duplicados, duplicados])
assert.equal(comExcesso.total_deferido, 320)
assert.equal(comExcesso.total_deferido_excedente, 320)
assert.equal(comExcesso.glosas_com_excesso, 2)
assert.equal(comExcesso.saldo_glosa_administrativo, 0)

const total = totaisCentralGlosas([semRecurso, parcial])
assert.equal(total.total_glosado, 2000)
assert.equal(total.total_deferido, 600)
assert.equal(total.saldo_glosa_administrativo, 1400)

const central = montarCentralGlosas({ glosas: [glosa], recursos: [], conciliacoes: [{ id: 'c1', numero_lote: '123' }] })
assert.equal(central[0].conciliacao.numero_lote, '123')

const lib = fs.readFileSync(new URL('../src/lib/operacao/centralGlosas.js', import.meta.url), 'utf8')
const page = fs.readFileSync(new URL('../src/pages/app/CentralGlosasRecursos.jsx', import.meta.url), 'utf8')
assert.match(page, /Central de Glosas e Recursos/)
assert.match(page, /somente leitura/i)
assert.match(page, /não representa recebimento financeiro/i)
assert.match(page, /Deferido vinculado a glosas/)
assert.match(page, /total_deferido_excedente/)
assert.match(page, /glosas_com_excesso/)
assert.doesNotMatch(page, /numero_lote,protocolo,competencia,/)
assert.match(page, /numero_lote,protocolo,status,data_competencia/)
assert.match(page, /glosa\?\.conciliacao_id/)
assert.match(page, /role="alert"/)
assert.match(page, /Guia /)
assert.match(page, /Glosa detalhada/)
assert.match(page, /Pagamentos registrados por conciliação/)
assert.match(page, /Pago em lotes sem glosa/)
assert.match(page, /Pago em lotes com glosa ou divergência/)
assert.match(page, /resumirPagamentosCentral/)
assert.match(page, /historico_pagamentos/)
assert.match(page, /valor_glosa_original/)

assert.doesNotMatch(page, />Recuperado</)
assert.doesNotMatch(lib, /valor_recuperado/)
assert.doesNotMatch(page, /\.insert\(/)
assert.doesNotMatch(page, /\.update\(/)
assert.doesNotMatch(page, /\.upsert\(/)
// A central agora lê valor_pago para os KPIs financeiros sem escrever pagamentos.
assert.match(page, /valor_pago/)
assert.doesNotMatch(page, /supabase\.from\('pagamentos'\)/)
// Data real é usada somente para leitura e classificação do pagamento.
assert.match(page, /data_pagamento_realizada/)
assert.match(page, /auditarFontesGlosas/)
assert.match(page, /Glosa atual dos lotes/)
assert.match(page, /Glosa original dos lotes/)
assert.match(page, /Soma bruta das glosas detalhadas/)
assert.match(page, /Saldo teórico das glosas detalhadas/)
assert.match(page, /montarLotesGlosas/)
assert.match(page, /indicadoresLotesGlosas/)
assert.match(page, /filtrarLotesGlosas/)
assert.match(page, /Por conciliação \(lotes\)/)
assert.match(page, /Exportar CSV/)
assert.match(page, /Filtrar unidade/)
assert.match(page, /Filtrar convênio/)
assert.match(page, /Competência inicial/)
assert.match(page, /Competência final/)
assert.doesNotMatch(page, />Saldo glosado administrativo</)

console.log('centralGlosasRecursos tests passed')
