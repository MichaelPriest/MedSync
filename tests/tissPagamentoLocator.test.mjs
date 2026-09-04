import test from 'node:test'
import assert from 'node:assert/strict'
import {
  TIPO_PAGAMENTO_TISS,
  criarIndicesPagamentoTiss,
  extrairCodigosPrestador,
  localizarConciliacaoPagamentoTiss,
  normalizarCodigoPrestadorTiss,
  normalizarLoteTiss
} from '../src/utils/tissPagamento.js'

test('normaliza lote PS/250 para 250', () => {
  assert.equal(normalizarLoteTiss('PS/250'), '250')
  assert.equal(normalizarLoteTiss('AMB/000250'), '250')
})

test('normaliza código do prestador com zeros à esquerda', () => {
  assert.equal(normalizarCodigoPrestadorTiss('00000000975249'), '975249')
})

test('aceita múltiplos códigos cadastrados no mesmo campo', () => {
  assert.deepEqual(extrairCodigosPrestador('56509, 975249'), ['56509', '975249'])
})

test('recurso Bradesco encontra PS/250 por convênio e alias 975249', () => {
  const conciliacao = {
    id: 'c250',
    convenio_id: 'bradesco',
    unidade_id: 'bloomy',
    numero_lote: 'PS/250',
    protocolo: 'PROTOCOLO-FATURAMENTO'
  }
  const indices = criarIndicesPagamentoTiss(
    [conciliacao],
    [],
    [{ convenio_id: 'bradesco', unidade_id: 'bloomy', codigo_prestador: '56509, 975249' }]
  )
  const resultado = localizarConciliacaoPagamentoTiss({
    tipoPagamento: TIPO_PAGAMENTO_TISS.RECURSO_GLOSA,
    numeroProtocolo: '740016322696',
    numeroLote: '250',
    convenioId: 'bradesco',
    codigoPrestador: '00000000975249',
    indices
  })
  assert.equal(resultado.conciliacao?.id, 'c250')
  assert.equal(resultado.criterio, 'lote_convenio_prestador')
})

test('não usa lote sozinho quando há código cadastrado divergente', () => {
  const conciliacao = {
    id: 'c250', convenio_id: 'bradesco', unidade_id: 'bloomy', numero_lote: 'PS/250'
  }
  const indices = criarIndicesPagamentoTiss(
    [conciliacao],
    [],
    [{ convenio_id: 'bradesco', unidade_id: 'bloomy', codigo_prestador: '56509' }]
  )
  const resultado = localizarConciliacaoPagamentoTiss({
    tipoPagamento: '2',
    numeroLote: '250',
    convenioId: 'bradesco',
    codigoPrestador: '975249',
    indices
  })
  assert.equal(resultado.conciliacao?.id, 'c250')
  assert.equal(resultado.criterio, 'lote_convenio_unico_codigo_nao_cadastrado')
  assert.equal(resultado.alerta, 'codigo_prestador_divergente')
})
