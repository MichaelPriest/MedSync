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

const excesso = resumirGlosa({
  glosa,
  recursos: [
    { id: 'r1', glosa_id: 'g1', status: 'deferido', valor_solicitado: 800, valor_deferido: 800 },
    { id: 'r2', glosa_id: 'g1', status: 'deferido', valor_solicitado: 700, valor_deferido: 700 },
  ],
})
assert.equal(excesso.valor_deferido, 1000)
assert.equal(excesso.saldo_glosa_administrativo, 0)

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
assert.match(page, /não comprovam recebimento financeiro/i)
assert.match(page, /Deferido em recurso/)
assert.doesNotMatch(page, />Recuperado</)
assert.doesNotMatch(lib, /valor_recuperado/)
assert.doesNotMatch(page, /\.insert\(/)
assert.doesNotMatch(page, /\.update\(/)
assert.doesNotMatch(page, /\.upsert\(/)
assert.doesNotMatch(page, /valor_pago/)
assert.doesNotMatch(page, /data_pagamento_realizada/)

console.log('centralGlosasRecursos tests passed')
