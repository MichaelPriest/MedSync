import test from 'node:test'
import assert from 'node:assert/strict'
import {
  TIPO_PAGAMENTO_TISS,
  calcularEstadoGuiaAposPagamentoRecurso,
  calcularSaldoReceber,
  classificarTipoPagamentoTiss,
  criarIndicesPagamentoTiss,
  dataDentroPeriodo,
  localizarConciliacaoPagamentoTiss,
  obterDataEmissaoNotaFiscal,
  obterValorPagoRecursoConciliacao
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
  assert.equal(resultado.criterio, 'lote_convenio_guia')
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

test('saldo não subtrai duas vezes pagamento efetivo de recurso', () => {
  assert.equal(calcularSaldoReceber({
    valorApresentado: 1200,
    valorPagoBruto: 850,
    valorPagoRecurso: 150,
    valorGlosaAceita: 100,
    valorRecursado: 300
  }), 100)
})

test('valor pago em recurso é deduplicado por demonstrativo/protocolo/lote/data', () => {
  const conciliacao = {
    metadata: {
      demonstrativos_pagamento: [
        { numero_demonstrativo: '519606930', numero_protocolo: '740016322696', numero_lote: '250', data_pagamento: '2026-07-10', tipo_pagamento_tiss: '2', valor_liberado: 150 },
        { numero_demonstrativo: '519606930', numero_protocolo: '740016322696', numero_lote: '250', data_pagamento: '2026-07-10', tipo_pagamento_tiss: '2', valor_liberado: 150 },
        { numero_demonstrativo: '519606931', numero_protocolo: 'P-FAT', numero_lote: '251', data_pagamento: '2026-07-10', tipo_pagamento_tiss: '1', valor_liberado: 500 }
      ]
    }
  }
  assert.equal(obterValorPagoRecursoConciliacao(conciliacao), 150)
})

test('data de emissão da nota fiscal é extraída do metadata importado', () => {
  assert.equal(obterDataEmissaoNotaFiscal({
    metadata: { nota_fiscal: { numero: '113', data_emissao: '2026-08-20' } }
  }), '2026-08-20')
})

test('data de emissão da nota fiscal aceita formatos históricos alternativos', () => {
  assert.equal(obterDataEmissaoNotaFiscal({
    metadata: { data_emissao_nota_fiscal: '2026-07-15', nota_fiscal: '113' }
  }), '2026-07-15')
  assert.equal(obterDataEmissaoNotaFiscal({
    metadata: { notaFiscal: { numero: '114', dataEmissao: '2026-07-16' } }
  }), '2026-07-16')
})

test('filtro por período rejeita pagamento fora da janela', () => {
  assert.equal(dataDentroPeriodo('2026-07-10', '2026-07-01', '2026-07-31'), true)
  assert.equal(dataDentroPeriodo('2026-06-30', '2026-07-01', '2026-07-31'), false)
  assert.equal(dataDentroPeriodo('2026-08-01', '2026-07-01', '2026-07-31'), false)
})

test('pagamento de recurso soma ao pagamento de produção e reduz a glosa', () => {
  const estado = calcularEstadoGuiaAposPagamentoRecurso({
    valor_informado_guia: 1000,
    valor_pago_guia: 700,
    valor_glosa_guia: 300,
    valor_recurso_deferido: 0,
    metadata: {}
  }, {
    numero_demonstrativo: '519606930',
    numero_protocolo: '740016322696',
    numero_guia_prestador: '1617365470',
    data_pagamento: '2026-07-10',
    valor_pago: 300
  })
  assert.equal(estado.valorPagoGuia, 1000)
  assert.equal(estado.valorGlosaGuia, 0)
  assert.equal(estado.valorRecursoDeferido, 300)
})

test('reimportar o mesmo demonstrativo de recurso não duplica pagamento', () => {
  const pagamento = {
    numero_demonstrativo: '519606930',
    numero_protocolo: '740016322696',
    numero_guia_prestador: '1617365470',
    data_pagamento: '2026-07-10',
    valor_pago: 300
  }
  const primeira = calcularEstadoGuiaAposPagamentoRecurso({
    valor_informado_guia: 1000,
    valor_pago_guia: 700,
    valor_glosa_guia: 300,
    valor_recurso_deferido: 0,
    metadata: {}
  }, pagamento)

  const segunda = calcularEstadoGuiaAposPagamentoRecurso({
    valor_informado_guia: 1000,
    valor_pago_guia: primeira.valorPagoGuia,
    valor_glosa_guia: primeira.valorGlosaGuia,
    valor_recurso_deferido: primeira.valorRecursoDeferido,
    metadata: { pagamentos_recurso: primeira.pagamentosRecurso }
  }, pagamento)

  assert.equal(segunda.valorPagoGuia, 1000)
  assert.equal(segunda.valorGlosaGuia, 0)
  assert.equal(segunda.pagamentosRecurso.length, 1)
})

test('importação não duplica deferimento já incorporado pela resposta de recurso', () => {
  const estado = calcularEstadoGuiaAposPagamentoRecurso({
    valor_informado_guia: 1000,
    valor_pago_guia: 1000,
    valor_glosa_guia: 0,
    valor_recurso_deferido: 300,
    metadata: {}
  }, {
    numero_demonstrativo: '519606930',
    numero_protocolo: '740016322696',
    numero_guia_prestador: '1617365470',
    data_pagamento: '2026-07-10',
    valor_pago: 300
  })
  assert.equal(estado.valorPagoGuia, 1000)
  assert.equal(estado.valorGlosaGuia, 0)
  assert.equal(estado.valorRecursoDeferido, 300)
})
