import assert from 'node:assert/strict'
import test from 'node:test'
import { MAX_GUIAS_LOTE_TISS, planejarLotesTiss } from '../src/lib/clinica/tissLotePlanner.js'

const guia = (id, tipo = 'CONSULTA', extras = {}) => ({
  id: String(id),
  convenio_id: extras.convenio_id || 'conv-1',
  convenio_nome: extras.convenio_nome || 'Convênio Teste',
  unidade_id: extras.unidade_id || 'uni-1',
  versao_tiss: extras.versao_tiss || '4.01.00',
  tipo_guia: tipo,
  numero_guia_prestador: String(id).padStart(6, '0'),
  valor_total: 100,
})

test('regra TISS limita cada lote a no máximo 100 guias', () => {
  assert.equal(MAX_GUIAS_LOTE_TISS, 100)
  const planos = planejarLotesTiss(Array.from({ length: 100 }, (_, index) => guia(index + 1)))
  assert.equal(planos.length, 1)
  assert.equal(planos[0].quantidadeGuias, 100)
})

test('101 guias viram 2 lotes: 100 + 1', () => {
  const planos = planejarLotesTiss(Array.from({ length: 101 }, (_, index) => guia(index + 1)))
  assert.deepEqual(planos.map((item) => item.quantidadeGuias), [100, 1])
})

test('250 guias viram 3 lotes: 100 + 100 + 50', () => {
  const planos = planejarLotesTiss(Array.from({ length: 250 }, (_, index) => guia(index + 1)))
  assert.deepEqual(planos.map((item) => item.quantidadeGuias), [100, 100, 50])
})

test('tipos de guia diferentes nunca são misturados no mesmo lote', () => {
  const guias = [
    ...Array.from({ length: 150 }, (_, index) => guia(index + 1, 'CONSULTA')),
    ...Array.from({ length: 80 }, (_, index) => guia(1000 + index, 'SP_SADT')),
  ]
  const planos = planejarLotesTiss(guias)
  assert.deepEqual(planos.map((item) => [item.tipoGuia, item.quantidadeGuias]), [
    ['CONSULTA', 100],
    ['CONSULTA', 50],
    ['SP_SADT', 80],
  ])
  assert.ok(planos.every((item) => item.quantidadeGuias <= 100))
})

test('operadora, unidade e versão TISS também separam os lotes', () => {
  const planos = planejarLotesTiss([
    guia(1),
    guia(2, 'CONSULTA', { convenio_id: 'conv-2' }),
    guia(3, 'CONSULTA', { unidade_id: 'uni-2' }),
    guia(4, 'CONSULTA', { versao_tiss: '4.02.00' }),
  ])
  assert.equal(planos.length, 4)
})
