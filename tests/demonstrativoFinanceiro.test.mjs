import test from 'node:test'
import assert from 'node:assert/strict'
import {
  calcularStatusDemonstrativo,
  calcularTotaisDebitosCreditos,
  calcularTributosOperadora,
  chaveDemonstrativo,
  deduplicarDemonstrativos,
  extrairNumeroDemonstrativo,
  mesmoMovimentoDemonstrativo,
  parseMoneyTiss,
  somarDemonstrativosUnicos,
  upsertDemonstrativo
} from '../src/utils/demonstrativoFinanceiro.js'

test('extrai número do demonstrativo de campo explícito ou nome do arquivo', () => {
  assert.equal(extrairNumeroDemonstrativo({ numero_demonstrativo: '519030904', arquivo: 'outro.xml' }), '519030904')
  assert.equal(extrairNumeroDemonstrativo({ arquivo: '005711_519030904.xml' }), '519030904')
  assert.equal(extrairNumeroDemonstrativo({ arquivo: 'tenant/xmls/005711-519030822.xml' }), '519030822')
})

test('não inventa 6,15% quando o demonstrativo não possui tributo explícito', () => {
  assert.equal(calcularTributosOperadora([]), 0)
  assert.equal(calcularTributosOperadora([{ indicador: 'D', tipo_debito_credito: '99', valor: 61.5 }]), 0)
})

test('soma somente códigos tributários TISS informados como débito', () => {
  assert.equal(calcularTributosOperadora([
    { indicador: 'D', tipo_debito_credito: '01', valor: '10,00' },
    { indicador: '1', tipo_debito_credito: '05', valor: 20 },
    { indicador: 'C', tipo_debito_credito: '05', valor: 30 },
    { indicador: 'D', tipo_debito_credito: '99', valor: 40 },
  ]), 30)
})

test('mantém débitos e créditos separados', () => {
  assert.deepEqual(calcularTotaisDebitosCreditos([
    { indicador: 'D', valor: 50 },
    { indicador: 'C', valor: 10 },
  ]), { debitos: 50, creditos: 10 })
})

test('demonstrativo 100% glosado continua sendo uma conciliação com glosa', () => {
  assert.equal(calcularStatusDemonstrativo({ valorInformado: 160, valorLiberado: 0, valorGlosa: 160 }), 'conciliada_com_glosa')
})

test('reimportar o mesmo movimento com outro número de demonstrativo atualiza sem duplicar', () => {
  const primeira = upsertDemonstrativo([], {
    arquivo: '005711_519606930.xml',
    numero_demonstrativo: '519606930',
    numero_protocolo: '740016322696',
    numero_lote: 'AMB/250',
    data_pagamento: '2026-07-10',
    data_emissao: '2026-08-20',
    tipo_pagamento_tiss: '2',
    guias_movimento: ['1617365470'],
    valor_informado: 300,
    valor_liberado: 300,
    valor_glosa: 0,
    valor_tributos: 18.45,
    data_processamento: '2026-08-20T10:00:00Z'
  })

  const atualizado = upsertDemonstrativo(primeira, {
    arquivo: '005711_519624997.xml',
    numero_demonstrativo: '519624997',
    numero_protocolo: '740016322696',
    numero_lote: '250',
    data_pagamento: '2026-07-10',
    data_emissao: '2026-09-04',
    tipo_pagamento_tiss: '2',
    guias_movimento: ['1617365470'],
    valor_informado: 300,
    valor_liberado: 300,
    valor_glosa: 0,
    valor_tributos: 18.45,
    data_processamento: '2026-09-04T13:37:54Z'
  })

  assert.equal(atualizado.length, 1)
  assert.equal(atualizado[0].numero_demonstrativo, '519624997')
  assert.equal(atualizado[0].qtd_importacoes, 2)
  assert.equal(atualizado[0].historico_versoes.length, 1)
  assert.equal(atualizado[0].historico_versoes[0].numero_demonstrativo, '519606930')
})

test('reimportar exatamente o mesmo demonstrativo não cria versão histórica duplicada', () => {
  const movimento = {
    arquivo: '005711_519624997.xml',
    numero_demonstrativo: '519624997',
    numero_lote: '250',
    data_pagamento: '2026-07-10',
    data_emissao: '2026-09-04',
    tipo_pagamento_tiss: '2',
    guias_movimento: ['1617365470'],
    valor_liberado: 300,
    data_processamento: '2026-09-04T13:37:54Z'
  }
  const primeira = upsertDemonstrativo([], movimento)
  const segunda = upsertDemonstrativo(primeira, { ...movimento, data_processamento: '2026-09-04T14:00:00Z' })

  assert.equal(segunda.length, 1)
  assert.equal(segunda[0].historico_versoes.length, 0)
  assert.equal(segunda[0].qtd_importacoes, 2)
})

test('correção de valores do mesmo movimento substitui o atual e preserva a versão anterior', () => {
  const primeira = upsertDemonstrativo([], {
    numero_demonstrativo: '100', numero_lote: '250', data_pagamento: '2026-07-10',
    data_emissao: '2026-09-04', tipo_pagamento_tiss: '2', guias_movimento: ['G1'], valor_liberado: 300
  })
  const segunda = upsertDemonstrativo(primeira, {
    numero_demonstrativo: '100', numero_lote: '250', data_pagamento: '2026-07-10',
    data_emissao: '2026-09-04', tipo_pagamento_tiss: '2', guias_movimento: ['G1'], valor_liberado: 280
  })

  assert.equal(segunda.length, 1)
  assert.equal(segunda[0].valor_liberado, 280)
  assert.equal(segunda[0].historico_versoes.length, 1)
  assert.equal(segunda[0].historico_versoes[0].valor_liberado, 300)
})

test('demonstrativo mais antigo importado depois não regride o movimento atual', () => {
  const atual = upsertDemonstrativo([], {
    numero_demonstrativo: '519624997', numero_lote: '250', data_pagamento: '2026-07-10',
    data_emissao: '2026-09-04', tipo_pagamento_tiss: '2', guias_movimento: ['G1'], valor_liberado: 300
  })
  const depois = upsertDemonstrativo(atual, {
    numero_demonstrativo: '519606930', numero_lote: '250', data_pagamento: '2026-07-10',
    data_emissao: '2026-08-20', tipo_pagamento_tiss: '2', guias_movimento: ['G1'], valor_liberado: 300
  })

  assert.equal(depois.length, 1)
  assert.equal(depois[0].numero_demonstrativo, '519624997')
  assert.equal(depois[0].historico_versoes.some(v => v.numero_demonstrativo === '519606930'), true)
})

test('movimentos diferentes na mesma data não são mesclados quando as guias diferem', () => {
  const a = { numero_lote: '250', data_pagamento: '2026-07-10', tipo_pagamento_tiss: '2', guias_movimento: ['G1'] }
  const b = { numero_lote: '250', data_pagamento: '2026-07-10', tipo_pagamento_tiss: '2', guias_movimento: ['G2'] }
  assert.equal(mesmoMovimentoDemonstrativo(a, b), false)
})

test('histórico legado sem tipo/guias é reconhecido por lote + data + protocolo', () => {
  const antigo = {
    arquivo: '005711_513437697.xml',
    numero_protocolo: '340227618392',
    numero_lote: 'AMB/467',
    data_pagamento: '2026-07-01',
    data_emissao: '2026-08-01',
    valor_liberado: 800
  }
  const novo = {
    arquivo: '01-07-2026-56509.xml',
    numero_demonstrativo: '519629692',
    numero_protocolo: '340227618392',
    numero_lote: '467',
    data_pagamento: '2026-07-01',
    data_emissao: '2026-09-04',
    tipo_pagamento_tiss: '1',
    guias_movimento: ['1721260663'],
    valor_liberado: 160
  }

  assert.equal(mesmoMovimentoDemonstrativo(antigo, novo), true)
  const unicos = deduplicarDemonstrativos([antigo, novo])
  assert.equal(unicos.length, 1)
  assert.equal(extrairNumeroDemonstrativo(unicos[0]), '519629692')
  assert.equal(unicos[0].valor_liberado, 160)
})

test('mesmo lote e data com protocolos diferentes continuam movimentos distintos', () => {
  const a = { arquivo: '005711_100.xml', numero_lote: '467', data_pagamento: '2026-07-01', numero_protocolo: 'PROTO-1', valor_liberado: 160 }
  const b = { arquivo: '005711_101.xml', numero_lote: '467', data_pagamento: '2026-07-01', numero_protocolo: 'PROTO-2', valor_liberado: 160 }
  assert.equal(mesmoMovimentoDemonstrativo(a, b), false)
  assert.equal(deduplicarDemonstrativos([a, b]).length, 2)
})

test('não duplica valores de reemissões do mesmo movimento', () => {
  const lista = [
    { numero_demonstrativo: '519606930', numero_lote: '250', data_pagamento: '2026-07-10', data_emissao: '2026-08-20', tipo_pagamento_tiss: '2', guias_movimento: ['G1'], valor_informado: 300, valor_liberado: 300, valor_glosa: 0 },
    { numero_demonstrativo: '519624997', numero_lote: '250', data_pagamento: '2026-07-10', data_emissao: '2026-09-04', tipo_pagamento_tiss: '2', guias_movimento: ['G1'], valor_informado: 300, valor_liberado: 300, valor_glosa: 0 },
    { numero_demonstrativo: '519624942', numero_lote: '332', data_pagamento: '2026-07-10', data_emissao: '2026-09-04', tipo_pagamento_tiss: '2', guias_movimento: ['G2'], valor_informado: 160, valor_liberado: 160, valor_glosa: 0 }
  ]

  assert.deepEqual(somarDemonstrativosUnicos(lista), {
    valorApresentado: 460,
    valorGlosa: 0,
    tributosOperadora: 0,
    valorLiberado: 460,
  })
})

test('parse monetário aceita formato TISS e brasileiro', () => {
  assert.equal(parseMoneyTiss('1234.56'), 1234.56)
  assert.equal(parseMoneyTiss('1.234,56'), 1234.56)
})

test('chave do movimento é estável quando muda apenas o número do demonstrativo', () => {
  const a = chaveDemonstrativo({ numero_demonstrativo: '519606930', numero_lote: 'AMB/250', data_pagamento: '2026-07-10', tipo_pagamento_tiss: '2', guias_movimento: ['G1'] })
  const b = chaveDemonstrativo({ numero_demonstrativo: '519624997', numero_lote: '250', data_pagamento: '2026-07-10', tipo_pagamento_tiss: '2', guias_movimento: ['G1'] })
  assert.equal(a, b)
})


test('reemissão do portal com novo demonstrativo/protocolo não duplica o mesmo pagamento', () => {
  const original = {
    numero_demonstrativo: '514516200', numero_protocolo: 'PROTO-ORIGINAL', numero_lote: 'AMB/479',
    data_pagamento: '2026-07-28', data_emissao: '2026-07-29', valor_informado: 320,
    valor_liberado: 320, valor_glosa: 0, valor_tributos: 21.45, total_guias: 1
  }
  const reemitido = {
    numero_demonstrativo: '519605108', numero_protocolo: 'PROTO-REEMITIDO', numero_lote: '479',
    data_pagamento: '2026-07-28', data_emissao: '2026-09-16', valor_informado: 320,
    valor_liberado: 320, valor_glosa: 0, valor_tributos: 21.45, total_guias: 1
  }

  assert.equal(mesmoMovimentoDemonstrativo(original, reemitido), true)
  const unicos = deduplicarDemonstrativos([original, reemitido])
  assert.equal(unicos.length, 1)
  assert.equal(extrairNumeroDemonstrativo(unicos[0]), '519605108')
  assert.deepEqual(somarDemonstrativosUnicos([original, reemitido]), {
    valorApresentado: 320, valorGlosa: 0, tributosOperadora: 21.45, valorLiberado: 320,
  })
})

test('pagamentos realmente diferentes no mesmo lote e dia continuam separados', () => {
  const a = {
    numero_demonstrativo: 'A', numero_protocolo: 'P1', numero_lote: 'AMB/479', data_pagamento: '2026-07-28',
    valor_informado: 320, valor_liberado: 320, valor_glosa: 0, valor_tributos: 21.45, total_guias: 1
  }
  const b = {
    numero_demonstrativo: 'B', numero_protocolo: 'P2', numero_lote: 'AMB/479', data_pagamento: '2026-07-28',
    valor_informado: 160, valor_liberado: 160, valor_glosa: 0, valor_tributos: 10.72, total_guias: 1
  }

  assert.equal(mesmoMovimentoDemonstrativo(a, b), false)
  assert.equal(deduplicarDemonstrativos([a, b]).length, 2)
})

test('SulAmérica: dois XMLs de mesmo lote, protocolo, data e tipo não eliminam a primeira parcela', () => {
  const comum = { numero_lote: '260810004538', numero_protocolo: '6300000012', data_pagamento: '2026-09-24', tipo_pagamento_tiss: '1', origem: 'webservice_tiss' }
  const primeiro = { ...comum, numero_demonstrativo: '262452212101', tiss_mensagem_id: 'msg-1', valor_informado: 66200, valor_liberado: 65800, valor_glosa: 400, valor_tributos: 4046.70 }
  const segundo = { ...comum, numero_demonstrativo: '262452212105', tiss_mensagem_id: 'msg-2', valor_informado: 11600, valor_liberado: 11600, valor_glosa: 0, valor_tributos: 713.40 }
  assert.equal(mesmoMovimentoDemonstrativo(primeiro, segundo), false)
  assert.equal(deduplicarDemonstrativos([primeiro, segundo, primeiro, segundo]).length, 2)
  assert.equal(upsertDemonstrativo(upsertDemonstrativo([], primeiro), segundo).length, 2)
  assert.deepEqual(somarDemonstrativosUnicos([primeiro, segundo]), {
    valorApresentado: 77800, valorGlosa: 400, tributosOperadora: 4760.10, valorLiberado: 77400
  })
  assert.equal(mesmoMovimentoDemonstrativo(primeiro, { ...primeiro, numero_demonstrativo: 'outro', tiss_mensagem_id: 'msg-3' }), false)
  assert.equal(mesmoMovimentoDemonstrativo(primeiro, { ...primeiro, guias_movimento: ['A'] }), true)
})
