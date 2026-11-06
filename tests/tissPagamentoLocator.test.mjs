import test from 'node:test'
import assert from 'node:assert/strict'
import {
  TIPO_PAGAMENTO_TISS,
  criarIndicesPagamentoTiss,
  extrairCodigosPrestador,
  localizarConciliacaoPagamentoTiss,
  normalizarCodigoPrestadorTiss,
  normalizarLoteTiss,
} from '../src/utils/tissPagamento.js'

test('preserva o tipo do lote na normalização', () => {
  assert.equal(normalizarLoteTiss('PS/250'), 'PS:250')
  assert.equal(normalizarLoteTiss('AMB/000250'), 'AMB:250')
  assert.equal(normalizarLoteTiss('INT/250'), 'INT:250')
  assert.equal(normalizarLoteTiss('EXA/250'), 'EXA:250')
  assert.equal(normalizarLoteTiss('SADT/250'), 'SADT:250')
  assert.equal(normalizarLoteTiss('250'), 'REF:250')
})

test('normaliza código do prestador com zeros à esquerda', () => {
  assert.equal(normalizarCodigoPrestadorTiss('00000000975249'), '975249')
})

test('aceita múltiplos códigos cadastrados no mesmo campo', () => {
  assert.deepEqual(extrairCodigosPrestador('56509, 975249'), ['56509', '975249'])
})

test('recurso Bradesco encontra PS/250 por lote e alias do prestador', () => {
  const conciliacao = {
    id: 'c250',
    convenio_id: 'bradesco',
    unidade_id: 'bloomy',
    numero_lote: 'PS/250',
    protocolo: 'PROTOCOLO-FATURAMENTO',
  }
  const indices = criarIndicesPagamentoTiss(
    [conciliacao],
    [],
    [{ convenio_id: 'bradesco', unidade_id: 'bloomy', codigo_prestador: '56509, 975249' }],
  )
  const resultado = localizarConciliacaoPagamentoTiss({
    tipoPagamento: TIPO_PAGAMENTO_TISS.RECURSO_GLOSA,
    numeroProtocolo: '740016322696',
    numeroLote: '250',
    convenioId: 'bradesco',
    codigoPrestador: '00000000975249',
    indices,
  })
  assert.equal(resultado.conciliacao?.id, 'c250')
  assert.equal(resultado.criterio, 'lote_convenio_prestador')
})

test('código de prestador divergente bloqueia vínculo financeiro', () => {
  const conciliacao = {
    id: 'c250', convenio_id: 'bradesco', unidade_id: 'bloomy', numero_lote: 'PS/250',
  }
  const indices = criarIndicesPagamentoTiss(
    [conciliacao],
    [],
    [{ convenio_id: 'bradesco', unidade_id: 'bloomy', codigo_prestador: '56509' }],
  )
  const resultado = localizarConciliacaoPagamentoTiss({
    tipoPagamento: '2',
    numeroLote: '250',
    convenioId: 'bradesco',
    codigoPrestador: '975249',
    indices,
  })
  assert.equal(resultado.conciliacao, null)
  assert.equal(resultado.criterio, 'codigo_prestador_divergente')
  assert.equal(resultado.alerta, 'codigo_prestador_divergente')
})

test('lote sem prefixo não escolhe entre PS/250 e AMB/250', () => {
  const conciliacoes = [
    { id: 'ps250', convenio_id: 'op', unidade_id: 'u1', numero_lote: 'PS/250' },
    { id: 'amb250', convenio_id: 'op', unidade_id: 'u2', numero_lote: 'AMB/250' },
  ]
  const indices = criarIndicesPagamentoTiss(conciliacoes, [])
  const resultado = localizarConciliacaoPagamentoTiss({
    tipoPagamento: '1', numeroLote: '250', convenioId: 'op', indices,
  })
  assert.equal(resultado.conciliacao, null)
  assert.equal(resultado.criterio, 'lote_sem_prefixo_ambiguo')
})

test('lote tipado só casa com o mesmo prefixo', () => {
  const conciliacoes = [
    { id: 'ps250', convenio_id: 'op', unidade_id: 'u1', numero_lote: 'PS/250', protocolo: 'P1' },
    { id: 'amb250', convenio_id: 'op', unidade_id: 'u2', numero_lote: 'AMB/250', protocolo: 'P2' },
  ]
  const indices = criarIndicesPagamentoTiss(conciliacoes, [])
  const resultado = localizarConciliacaoPagamentoTiss({
    tipoPagamento: '1', numeroLote: 'AMB/250', numeroProtocolo: 'P2', convenioId: 'op', indices,
  })
  assert.equal(resultado.conciliacao?.id, 'amb250')
  assert.equal(resultado.criterio, 'protocolo_lote_producao')
})

test('lote sozinho não é suficiente para vínculo automático', () => {
  const conciliacao = { id: 'c1', convenio_id: 'op', unidade_id: 'u1', numero_lote: 'PS/250' }
  const indices = criarIndicesPagamentoTiss([conciliacao], [])
  const resultado = localizarConciliacaoPagamentoTiss({
    tipoPagamento: '1', numeroLote: 'PS/250', convenioId: 'op', indices,
  })
  assert.equal(resultado.conciliacao, null)
  assert.equal(resultado.criterio, 'producao_nao_localizada')
})

test('produção aceita código de prestador divergente quando lote e protocolo confirmam uma única conciliação', () => {
  const conciliacao = {
    id: 'amb416',
    convenio_id: 'bradesco-421715',
    unidade_id: 'bloomy',
    numero_lote: 'AMB/416',
    protocolo: '341226805174',
  }
  const indices = criarIndicesPagamentoTiss(
    [conciliacao],
    [],
    [{ convenio_id: 'bradesco-421715', unidade_id: 'bloomy', codigo_prestador: 'CODIGO-CADASTRADO' }],
  )
  const resultado = localizarConciliacaoPagamentoTiss({
    tipoPagamento: '1',
    numeroLote: 'AMB/416',
    numeroProtocolo: '341226805174',
    convenioId: 'bradesco-421715',
    codigoPrestador: 'CODIGO-XML-DIFERENTE',
    indices,
  })
  assert.equal(resultado.conciliacao?.id, 'amb416')
  assert.equal(resultado.criterio, 'protocolo_lote_producao')
  assert.equal(resultado.alerta, 'codigo_prestador_divergente')
})

test('produção recupera conciliação por lote e protocolo quando registro ANS do XML diverge', () => {
  const conciliacoes = [
    {
      id: 'amb424',
      convenio_id: 'bradesco-421715',
      unidade_id: 'bloomy',
      numero_lote: 'AMB/424',
      protocolo: '341226814269',
    },
    {
      id: 'outro',
      convenio_id: 'bradesco-005711',
      unidade_id: 'bloomy',
      numero_lote: 'AMB/999',
      protocolo: 'OUTRO-PROTOCOLO',
    },
  ]
  const indices = criarIndicesPagamentoTiss(conciliacoes, [])
  const resultado = localizarConciliacaoPagamentoTiss({
    tipoPagamento: '1',
    numeroLote: 'AMB/424',
    numeroProtocolo: '341226814269',
    convenioId: 'bradesco-005711',
    indices,
  })
  assert.equal(resultado.conciliacao?.id, 'amb424')
  assert.equal(resultado.criterio, 'protocolo_lote_global_operadora_divergente')
  assert.equal(resultado.alerta, 'convenio_divergente')
})

test('fallback entre operadoras não escolhe quando lote e protocolo são ambíguos', () => {
  const conciliacoes = [
    { id: 'a', convenio_id: 'op-a', unidade_id: 'u1', numero_lote: 'AMB/424', protocolo: 'P424' },
    { id: 'b', convenio_id: 'op-b', unidade_id: 'u2', numero_lote: 'AMB/424', protocolo: 'P424' },
  ]
  const indices = criarIndicesPagamentoTiss(conciliacoes, [])
  const resultado = localizarConciliacaoPagamentoTiss({
    tipoPagamento: '1', numeroLote: 'AMB/424', numeroProtocolo: 'P424', convenioId: 'op-xml', indices,
  })
  assert.equal(resultado.conciliacao, null)
  assert.equal(resultado.criterio, 'protocolo_lote_global_ambiguo')
})


test('produção global ambígua usa código de prestador para excluir conciliação sem associação', () => {
  const conciliacoes = [
    {
      id: 'tatuape',
      convenio_id: 'bradesco-421715',
      unidade_id: 'tatuape',
      numero_lote: 'AMB/110',
      protocolo: '341222080662',
    },
    {
      id: 'teste',
      convenio_id: 'bradesco-legado',
      unidade_id: 'teste',
      numero_lote: 'AMB/110',
      protocolo: '341222080662',
    },
  ]

  const indices = criarIndicesPagamentoTiss(
    conciliacoes,
    [],
    [{
      convenio_id: 'bradesco-421715',
      unidade_id: 'tatuape',
      codigo_prestador: '00000000975249, 0000000056509',
    }],
  )

  const resultado = localizarConciliacaoPagamentoTiss({
    tipoPagamento: '1',
    numeroLote: '110',
    numeroProtocolo: '341222080662',
    convenioId: 'bradesco-005711',
    codigoPrestador: '00000000056509',
    indices,
  })

  assert.equal(resultado.conciliacao?.id, 'tatuape')
  assert.equal(resultado.criterio, 'protocolo_lote_prestador_global_operadora_divergente')
  assert.equal(resultado.alerta, 'convenio_divergente')
})

test('produção global continua bloqueada se código do prestador não eliminar a ambiguidade', () => {
  const conciliacoes = [
    { id: 'a', convenio_id: 'op-a', unidade_id: 'u1', numero_lote: 'AMB/110', protocolo: 'P110' },
    { id: 'b', convenio_id: 'op-b', unidade_id: 'u2', numero_lote: 'AMB/110', protocolo: 'P110' },
  ]
  const indices = criarIndicesPagamentoTiss(
    conciliacoes,
    [],
    [
      { convenio_id: 'op-a', unidade_id: 'u1', codigo_prestador: '56509' },
      { convenio_id: 'op-b', unidade_id: 'u2', codigo_prestador: '56509' },
    ],
  )

  const resultado = localizarConciliacaoPagamentoTiss({
    tipoPagamento: '1',
    numeroLote: '110',
    numeroProtocolo: 'P110',
    convenioId: 'op-xml',
    codigoPrestador: '00000000056509',
    indices,
  })

  assert.equal(resultado.conciliacao, null)
  assert.equal(resultado.criterio, 'protocolo_lote_global_ambiguo')
})


test('recurso recupera vínculo único por protocolo e lote no mesmo convênio sem guia indexada', () => {
  const conciliacao = {
    id: 'amb477',
    convenio_id: 'bradesco',
    unidade_id: 'u1',
    numero_lote: 'AMB/477',
    metadata: {
      demonstrativos_pagamento: [{ numero_protocolo: '740117555449', numero_lote: 'AMB/477' }],
    },
  }
  const indices = criarIndicesPagamentoTiss([conciliacao], [])
  const resultado = localizarConciliacaoPagamentoTiss({
    tipoPagamento: TIPO_PAGAMENTO_TISS.RECURSO_GLOSA,
    numeroProtocolo: '740117555449',
    numeroLote: 'AMB/477',
    convenioId: 'bradesco',
    indices,
  })
  assert.equal(resultado.conciliacao?.id, 'amb477')
  assert.equal(resultado.criterio, 'recurso_protocolo_lote_convenio')
})


test('recurso Bradesco associa por lote + convênio mesmo com protocolo diferente do faturamento', () => {
  const conciliacao = {
    id: 'amb477',
    convenio_id: 'bradesco',
    unidade_id: 'u1',
    numero_lote: 'AMB/477',
    protocolo: '341228372017',
  }
  const indices = criarIndicesPagamentoTiss([conciliacao], [])
  const resultado = localizarConciliacaoPagamentoTiss({
    tipoPagamento: TIPO_PAGAMENTO_TISS.RECURSO_GLOSA,
    numeroProtocolo: '740117555449',
    numeroLote: 'AMB/477',
    convenioId: 'bradesco',
    indices,
  })
  assert.equal(resultado.conciliacao?.id, 'amb477')
  assert.equal(resultado.criterio, 'recurso_lote_convenio')
})

test('recurso não associa automaticamente quando lote + convênio encontra mais de uma conciliação', () => {
  const conciliacoes = [
    { id: 'amb477-a', convenio_id: 'bradesco', unidade_id: 'u1', numero_lote: 'AMB/477', protocolo: '341228372017' },
    { id: 'amb477-b', convenio_id: 'bradesco', unidade_id: 'u2', numero_lote: 'AMB/477', protocolo: '341228372018' },
  ]
  const indices = criarIndicesPagamentoTiss(conciliacoes, [])
  const resultado = localizarConciliacaoPagamentoTiss({
    tipoPagamento: TIPO_PAGAMENTO_TISS.RECURSO_GLOSA,
    numeroProtocolo: '740117555449',
    numeroLote: 'AMB/477',
    convenioId: 'bradesco',
    indices,
  })
  assert.equal(resultado.conciliacao, null)
  assert.equal(resultado.criterio, 'recurso_lote_convenio_ambiguo')
})

test('recurso continua sem vínculo quando lote e guias apontam para conciliações diferentes', () => {
  const conciliacoes = [
    { id: 'alvo-lote', convenio_id: 'bradesco', unidade_id: 'u1', numero_lote: 'AMB/477' },
    { id: 'alvo-guia', convenio_id: 'bradesco', unidade_id: 'u1', numero_lote: 'AMB/478' },
  ]
  const indices = criarIndicesPagamentoTiss(
    conciliacoes,
    [{
      conciliacao_id: 'alvo-guia',
      numero_guia_prestador: '32865236530607185430',
      numero_guia_operadora: '14000000000117445872',
    }],
  )
  const resultado = localizarConciliacaoPagamentoTiss({
    tipoPagamento: TIPO_PAGAMENTO_TISS.RECURSO_GLOSA,
    numeroProtocolo: '740117555449',
    numeroLote: 'AMB/477',
    convenioId: 'bradesco',
    guias: [{
      numeroGuiaPrestador: '32865236530607185430',
      numeroGuiaOperadora: '14000000000117445872',
    }],
    indices,
  })
  assert.equal(resultado.conciliacao, null)
  assert.equal(resultado.criterio, 'lote_guia_conflitantes')
})


test('recurso Bradesco usa lote global único quando o ANS do demonstrativo diverge', () => {
  const conciliacoes = [
    { id: 'amb477', convenio_id: 'bradesco-421715', unidade_id: 'u1', numero_lote: 'AMB/477', protocolo: '341228372017' },
    { id: 'amb470', convenio_id: 'bradesco-005711', unidade_id: 'u1', numero_lote: 'AMB/470', protocolo: '340228386764' },
  ]
  const indices = criarIndicesPagamentoTiss(conciliacoes, [])
  const resultado = localizarConciliacaoPagamentoTiss({
    tipoPagamento: TIPO_PAGAMENTO_TISS.RECURSO_GLOSA,
    numeroProtocolo: '740117555449',
    numeroLote: 'AMB/477',
    convenioId: 'bradesco-005711',
    codigoPrestador: '00000000975249',
    indices,
  })
  assert.equal(resultado.conciliacao?.id, 'amb477')
  assert.equal(resultado.criterio, 'recurso_lote_global_unico')
  assert.equal(resultado.alerta, 'convenio_divergente')
})

test('recurso Bradesco não escolhe lote global duplicado entre dois convênios sem guia desambiguadora', () => {
  const conciliacoes = [
    { id: 'amb477-a', convenio_id: 'bradesco-421715', unidade_id: 'u1', numero_lote: 'AMB/477' },
    { id: 'amb477-b', convenio_id: 'bradesco-005711', unidade_id: 'u2', numero_lote: 'AMB/477' },
  ]
  const indices = criarIndicesPagamentoTiss(conciliacoes, [])
  const resultado = localizarConciliacaoPagamentoTiss({
    tipoPagamento: TIPO_PAGAMENTO_TISS.RECURSO_GLOSA,
    numeroProtocolo: '740117555449',
    numeroLote: 'AMB/477',
    convenioId: 'bradesco-005711',
    indices,
  })
  assert.equal(resultado.conciliacao, null)
  assert.equal(resultado.criterio, 'recurso_lote_global_ambiguo')
})


test('Bradesco lote 475 aceita guia do prestador reutilizada no lote 495 quando protocolo histórico e guia operadora distinguem', () => {
  const alvo = {
    id: 'lote475', convenio_id: 'bradesco', unidade_id: 'salto', numero_lote: 'AMB/475',
    protocolo: '340228386766',
    metadata: { demonstrativos_pagamento: [{ numero_protocolo: '740017555039', numero_lote: 'AMB/475' }] },
  }
  const concorrente = { id: 'lote495', convenio_id: 'bradesco', unidade_id: 'outra-unidade', numero_lote: 'AMB/495' }
  const indices = criarIndicesPagamentoTiss(
    [alvo, concorrente],
    [
      { conciliacao_id: 'lote495', numero_guia_prestador: '21326071559187704098', numero_guia_operadora: '14000000000117449158' },
      { conciliacao_id: 'lote495', numero_guia_prestador: '54255590770568602895', numero_guia_operadora: '14000000000117449162' },
    ],
    [{ convenio_id: 'bradesco', unidade_id: 'salto', codigo_prestador: '975249' }],
  )
  const parametros = {
    tipoPagamento: '2', numeroProtocolo: '740017555039', numeroLote: '475',
    convenioId: 'bradesco', codigoPrestador: '00000000975249', indices,
    guias: [
      { numeroGuiaPrestador: '21326071559187704098', numeroGuiaOperadora: '14000000000117445774' },
      { numeroGuiaPrestador: '54255590770568602895', numeroGuiaOperadora: '14000000000117445764' },
    ],
  }
  const resultado = localizarConciliacaoPagamentoTiss(parametros)
  assert.equal(resultado.conciliacao?.id, 'lote475')
  assert.equal(resultado.criterio, 'recurso_lote_protocolo_guia_prestador_reutilizado')
  assert.equal(resultado.alerta, 'numero_guia_prestador_reutilizado')

  for (const guias of [
    [{ numeroGuiaPrestador: '21326071559187704098', numeroGuiaOperadora: '14000000000117449158' }],
    [{ numeroGuiaPrestador: '21326071559187704098' }],
  ]) {
    const inseguro = localizarConciliacaoPagamentoTiss({ ...parametros, guias })
    assert.equal(inseguro.conciliacao, null)
    assert.equal(inseguro.criterio, 'lote_guia_conflitantes')
  }

  const protocoloNaoConfirmado = localizarConciliacaoPagamentoTiss({
    ...parametros, numeroProtocolo: 'OUTRO-PROTOCOLO',
  })
  assert.equal(protocoloNaoConfirmado.conciliacao, null)
  assert.equal(protocoloNaoConfirmado.criterio, 'lote_guia_conflitantes')
})
