import test from 'node:test'
import assert from 'node:assert/strict'
import {
  TIPO_PAGAMENTO_TISS,
  calcularSaldoReceber,
  classificarTipoPagamentoTiss,
  criarIndicesPagamentoTiss,
  dataDentroPeriodo,
  localizarConciliacaoPagamentoTiss,
  obterDataEmissaoNotaFiscal
} from '../src/utils/tissPagamento.js'

test('TISS tipoPagamento 1 é produção médica e 2 é recurso de glosa', () => {
  assert.equal(classificarTipoPagamentoTiss('1').chave, 'producao_medica')
  assert.equal(classificarTipoPagamentoTiss('2').chave, 'recurso_glosa')
  assert.equal(classificarTipoPagamentoTiss('2').ehRecurso, true)
})

test('pagamento de recurso prioriza guia/lote mesmo com protocolo diferente do faturamento', () => {
  const conciliacao = { id: 'c250', numero_lote: '250', protocolo: 'PROTOCOLO-FATURAMENTO' }
  const indices = criarIndicesPagamentoTiss([conciliacao], [{
    conciliacao_id: 'c250',
    numero_guia_prestador: '1617365470',
    numero_guia_operadora: '24000000000859157387',
    numero_carteira: 'CARTEIRA-1'
  }])

  const resultado = localizarConciliacaoPagamentoTiss({
    tipoPagamento: TIPO_PAGAMENTO_TISS.RECURSO_GLOSA,
    numeroProtocolo: '740016322696',
    numeroLote: '250',
    guias: [{ numeroGuiaPrestador: '1617365470', numeroGuiaOperadora: '24000000000859157387' }],
    indices
  })

  assert.equal(resultado.conciliacao?.id, 'c250')
  assert.equal(resultado.criterio, 'guia_recurso')
})

test('produção médica prioriza protocolo de faturamento', () => {
  const conciliacao = { id: 'c1', numero_lote: '250', protocolo: 'P-FAT' }
  const indices = criarIndicesPagamentoTiss([conciliacao], [])
  const resultado = localizarConciliacaoPagamentoTiss({
    tipoPagamento: '1', numeroProtocolo: 'P-FAT', numeroLote: '999', indices
  })
  assert.equal(resultado.conciliacao?.id, 'c1')
  assert.equal(resultado.criterio, 'protocolo_producao')
})

test('saldo a receber usa explicitamente glosa aceita e valor recursado', () => {
  assert.equal(calcularSaldoReceber({
    valorApresentado: 1000,
    valorPagoBruto: 700,
    valorGlosaAceita: 100,
    valorRecursado: 150
  }), 50)
})

test('data de emissão da nota fiscal é extraída do metadata importado', () => {
  assert.equal(obterDataEmissaoNotaFiscal({
    metadata: { nota_fiscal: { numero: '113', data_emissao: '2026-08-20' } }
  }), '2026-08-20')
})

test('filtro por período rejeita pagamento fora da janela', () => {
  assert.equal(dataDentroPeriodo('2026-07-10', '2026-07-01', '2026-07-31'), true)
  assert.equal(dataDentroPeriodo('2026-06-30', '2026-07-01', '2026-07-31'), false)
  assert.equal(dataDentroPeriodo('2026-08-01', '2026-07-01', '2026-07-31'), false)
})
