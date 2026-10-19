import test from 'node:test'
import assert from 'node:assert/strict'
import {
  TIPO_PAGAMENTO_TISS,
  calcularEstadoGuiaAposPagamentoRecurso,
  calcularSaldoReceber,
  chaveMovimentoPagamentoConciliacao,
  classificarTipoPagamentoTiss,
  criarIndicesPagamentoTiss,
  dataDentroPeriodo,
  localizarConciliacaoPagamentoTiss,
  obterDataEmissaoNotaFiscal,
  obterValorPagoRecursoConciliacao,
  upsertPagamentoRecurso,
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
    numero_carteira: 'CARTEIRA-1',
  }])

  const resultado = localizarConciliacaoPagamentoTiss({
    tipoPagamento: TIPO_PAGAMENTO_TISS.RECURSO_GLOSA,
    numeroProtocolo: '740016322696',
    numeroLote: '250',
    guias: [{ numeroGuiaPrestador: '1617365470', numeroGuiaOperadora: '24000000000859157387' }],
    indices,
  })

  assert.equal(resultado.conciliacao?.id, 'c250')
  assert.equal(resultado.criterio, 'lote_convenio_guia')
})

test('produção médica rejeita conflito entre protocolo e lote', () => {
  const conciliacoes = [
    { id: 'c1', numero_lote: 'PS/250', protocolo: 'P-FAT' },
    { id: 'c2', numero_lote: 'PS/999', protocolo: 'P-OUTRO' },
  ]
  const indices = criarIndicesPagamentoTiss(conciliacoes, [])
  const resultado = localizarConciliacaoPagamentoTiss({
    tipoPagamento: '1', numeroProtocolo: 'P-FAT', numeroLote: 'PS/999', indices,
  })
  assert.equal(resultado.conciliacao, null)
  assert.equal(resultado.criterio, 'protocolo_lote_conflitantes')
})

test('protocolo sozinho não é chave suficiente para produção médica', () => {
  const conciliacao = { id: 'c1', numero_lote: 'PS/250', protocolo: 'P-FAT' }
  const indices = criarIndicesPagamentoTiss([conciliacao], [])
  const resultado = localizarConciliacaoPagamentoTiss({
    tipoPagamento: '1', numeroProtocolo: 'P-FAT', indices,
  })
  assert.equal(resultado.conciliacao, null)
  assert.equal(resultado.criterio, 'producao_nao_localizada')
})

test('saldo a receber inclui recurso ainda em aberto', () => {
  assert.equal(calcularSaldoReceber({
    valorApresentado: 1000,
    valorPagoBruto: 700,
    valorGlosaAceita: 100,
    valorRecursoIndeferido: 0,
  }), 200)
})

test('saldo a receber exclui recurso indeferido como perda definitiva', () => {
  assert.equal(calcularSaldoReceber({
    valorApresentado: 1200,
    valorPagoBruto: 850,
    valorGlosaAceita: 100,
    valorRecursoIndeferido: 50,
  }), 200)
})

test('saldo não subtrai novamente recurso já incluído no pagamento efetivo', () => {
  assert.equal(calcularSaldoReceber({
    valorApresentado: 1200,
    valorPagoBruto: 850,
    valorGlosaAceita: 100,
    valorRecursoIndeferido: 0,
    valorPagoRecurso: 150,
    valorRecursado: 300,
  }), 250)
})

test('valor pago em recurso é deduplicado pelo movimento mesmo com número de demonstrativo diferente', () => {
  const conciliacao = {
    metadata: {
      demonstrativos_pagamento: [
        { numero_demonstrativo: '519606930', numero_lote: '250', data_pagamento: '2026-07-10', tipo_pagamento_tiss: '2', guias_movimento: ['1617365470'], valor_liberado: 300 },
        { numero_demonstrativo: '519624997', numero_lote: '250', data_pagamento: '2026-07-10', tipo_pagamento_tiss: '2', guias_movimento: ['1617365470'], valor_liberado: 300 },
        { numero_demonstrativo: '519624942', numero_lote: '332', data_pagamento: '2026-07-10', tipo_pagamento_tiss: '2', guias_movimento: ['1673749809'], valor_liberado: 160 },
        { numero_demonstrativo: '519606931', numero_lote: '251', data_pagamento: '2026-07-10', tipo_pagamento_tiss: '1', valor_liberado: 500 },
      ],
    },
  }
  assert.equal(obterValorPagoRecursoConciliacao(conciliacao), 460)
})

test('chave de pagamento ignora variação de grafia do lote quando a guia identifica o mesmo movimento', () => {
  const antigo = chaveMovimentoPagamentoConciliacao({
    numero_demonstrativo: '519606930', numero_lote: 'AMB/250', data_pagamento: '2026-07-10',
    tipo_pagamento_tiss: '2', guias_movimento: ['1617365470'],
  })
  const novo = chaveMovimentoPagamentoConciliacao({
    numero_demonstrativo: '519624997', numero_lote: '250', data_pagamento: '2026-07-10',
    tipo_pagamento_tiss: '2', guias_movimento: ['1617365470'],
  })
  assert.equal(antigo, novo)
})

test('data de emissão da nota fiscal é extraída do metadata importado', () => {
  assert.equal(obterDataEmissaoNotaFiscal({
    metadata: { nota_fiscal: { numero: '113', data_emissao: '2026-08-20' } },
  }), '2026-08-20')
})

test('data de emissão da nota fiscal aceita formatos históricos alternativos', () => {
  assert.equal(obterDataEmissaoNotaFiscal({
    metadata: { data_emissao_nota_fiscal: '2026-07-15', nota_fiscal: '113' },
  }), '2026-07-15')
  assert.equal(obterDataEmissaoNotaFiscal({
    metadata: { notaFiscal: { numero: '114', dataEmissao: '2026-07-16' } },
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
    metadata: {},
  }, {
    numero_demonstrativo: '519606930',
    numero_protocolo: '740016322696',
    numero_lote: '250',
    numero_guia_prestador: '1617365470',
    data_pagamento: '2026-07-10',
    data_emissao: '2026-08-20',
    valor_pago: 300,
  })
  assert.equal(estado.valorPagoGuia, 1000)
  assert.equal(estado.valorGlosaGuia, 0)
  assert.equal(estado.valorRecursoDeferido, 300)
})

test('reemitir o mesmo pagamento de recurso com outro demonstrativo atualiza sem somar novamente', () => {
  const antigo = {
    numero_demonstrativo: '519606930',
    numero_protocolo: '740016322696',
    numero_lote: '250',
    numero_guia_prestador: '1617365470',
    data_pagamento: '2026-07-10',
    data_emissao: '2026-08-20',
    data_processamento: '2026-08-20T10:00:00Z',
    valor_pago: 300,
  }
  const novo = {
    ...antigo,
    numero_demonstrativo: '519624997',
    data_emissao: '2026-09-04',
    data_processamento: '2026-09-04T13:37:54Z',
  }

  const primeira = calcularEstadoGuiaAposPagamentoRecurso({
    valor_informado_guia: 1000,
    valor_pago_guia: 700,
    valor_glosa_guia: 300,
    valor_recurso_deferido: 0,
    metadata: {},
  }, antigo)

  const segunda = calcularEstadoGuiaAposPagamentoRecurso({
    valor_informado_guia: 1000,
    valor_pago_guia: primeira.valorPagoGuia,
    valor_glosa_guia: primeira.valorGlosaGuia,
    valor_recurso_deferido: primeira.valorRecursoDeferido,
    metadata: { pagamentos_recurso: primeira.pagamentosRecurso },
  }, novo)

  assert.equal(segunda.valorPagoGuia, 1000)
  assert.equal(segunda.valorGlosaGuia, 0)
  assert.equal(segunda.valorRecursoDeferido, 300)
  assert.equal(segunda.pagamentosRecurso.length, 1)
  assert.equal(segunda.pagamentosRecurso[0].numero_demonstrativo, '519624997')
  assert.equal(segunda.pagamentosRecurso[0].historico_versoes.length, 1)
  assert.equal(segunda.pagamentosRecurso[0].historico_versoes[0].numero_demonstrativo, '519606930')
})

test('reimportar exatamente o mesmo pagamento incrementa auditoria sem criar versão financeira duplicada', () => {
  const pagamento = {
    numero_demonstrativo: '519624997',
    numero_protocolo: '740016322696',
    numero_lote: '250',
    numero_guia_prestador: '1617365470',
    data_pagamento: '2026-07-10',
    data_emissao: '2026-09-04',
    data_processamento: '2026-09-04T13:37:54Z',
    valor_pago: 300,
  }
  const primeira = upsertPagamentoRecurso([], pagamento)
  const segunda = upsertPagamentoRecurso(primeira, { ...pagamento, data_processamento: '2026-09-04T14:00:00Z' })

  assert.equal(segunda.length, 1)
  assert.equal(segunda[0].historico_versoes.length, 0)
  assert.equal(segunda[0].qtd_importacoes, 2)
})

test('demonstrativo de recurso mais antigo importado depois não substitui a versão corrente', () => {
  const atual = upsertPagamentoRecurso([], {
    numero_demonstrativo: '519624997', numero_lote: '250', numero_guia_prestador: '1617365470',
    data_pagamento: '2026-07-10', data_emissao: '2026-09-04', valor_pago: 300,
  })
  const depois = upsertPagamentoRecurso(atual, {
    numero_demonstrativo: '519606930', numero_lote: '250', numero_guia_prestador: '1617365470',
    data_pagamento: '2026-07-10', data_emissao: '2026-08-20', valor_pago: 300,
  })

  assert.equal(depois.length, 1)
  assert.equal(depois[0].numero_demonstrativo, '519624997')
  assert.equal(depois[0].historico_versoes.some(v => v.numero_demonstrativo === '519606930'), true)
})

test('importação não duplica deferimento já incorporado pela resposta de recurso', () => {
  const estado = calcularEstadoGuiaAposPagamentoRecurso({
    valor_informado_guia: 1000,
    valor_pago_guia: 1000,
    valor_glosa_guia: 0,
    valor_recurso_deferido: 300,
    metadata: {},
  }, {
    numero_demonstrativo: '519606930',
    numero_protocolo: '740016322696',
    numero_lote: '250',
    numero_guia_prestador: '1617365470',
    data_pagamento: '2026-07-10',
    valor_pago: 300,
  })
  assert.equal(estado.valorPagoGuia, 1000)
  assert.equal(estado.valorGlosaGuia, 0)
  assert.equal(estado.valorRecursoDeferido, 300)
})

test('reemitir pagamento de recurso com lote legado e tipado não duplica crédito', () => {
  const base = {
    numero_demonstrativo: '519606930',
    numero_guia_prestador: '1617365470',
    data_pagamento: '2026-07-10',
    data_emissao: '2026-09-04',
    valor_pago: 300,
  }
  const primeira = upsertPagamentoRecurso([], { ...base, numero_lote: '250' })
  const segunda = upsertPagamentoRecurso(primeira, {
    ...base,
    numero_demonstrativo: '519624997',
    numero_lote: 'AMB/250',
  })

  assert.equal(segunda.length, 1)
  assert.equal(segunda[0].qtd_importacoes, 2)
})
