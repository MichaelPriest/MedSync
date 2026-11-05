import test from 'node:test'
import assert from 'node:assert/strict'
import { filtrarUnidadesVinculadas, unidadeEstaVinculada } from '../src/utils/unidadesPorConvenio.js'

const unidades = [
  { id: 'a', nome: 'Unidade A', status: 'ativo' },
  { id: 'b', nome: 'Unidade B', status: 'ativo' },
  { id: 'c', nome: 'Unidade C', status: 'inativo' },
]

test('mostra somente unidades ativas vinculadas ao convênio', () => {
  assert.deepEqual(filtrarUnidadesVinculadas(unidades, ['a', 'c']).map((unidade) => unidade.id), ['a'])
  assert.deepEqual(filtrarUnidadesVinculadas(unidades, ['b']).map((unidade) => unidade.id), ['b'])
})

test('não mostra nenhuma unidade sem convênio, vínculo ou acesso', () => {
  assert.deepEqual(filtrarUnidadesVinculadas(unidades, []), [])
  assert.deepEqual(filtrarUnidadesVinculadas(unidades, ['inexistente']), [])
  assert.deepEqual(filtrarUnidadesVinculadas([], ['a']), [])
  assert.deepEqual(filtrarUnidadesVinculadas(null, null), [])
})

test('impede escolher unidade fora dos vínculos retornados', () => {
  const permitidas = filtrarUnidadesVinculadas(unidades, ['a'])
  assert.equal(unidadeEstaVinculada('a', permitidas), true)
  assert.equal(unidadeEstaVinculada('b', permitidas), false)
  assert.equal(unidadeEstaVinculada('', permitidas), false)
})
