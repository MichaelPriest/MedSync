import test from 'node:test'
import assert from 'node:assert/strict'
import { criarIndicesPagamentoTiss, localizarConciliacaoPagamentoTiss } from '../src/utils/tissPagamento.js'

test('recurso AMB/102 cruza ANS quando protocolo histórico, lote e guia convergem', () => {
  const alvo = {
    id: 'a05b7a09-a094-45c4-9898-94c9db4643fe',
    convenio_id: 'bradesco-421715',
    unidade_id: 'u1',
    numero_lote: 'AMB/102',
    protocolo: '341221334992',
    metadata: {
      demonstrativos_pagamento: [
        { numero_protocolo: '740114433142', numero_lote: 'AMB/102', numero_demonstrativo: '521322189' }
      ]
    }
  }
  const concorrente = { id: 'outro', convenio_id: 'bradesco-005711', unidade_id: 'u2', numero_lote: 'AMB/102', protocolo: 'OUTRO' }
  const indices = criarIndicesPagamentoTiss(
    [alvo, concorrente],
    [{ conciliacao_id: alvo.id, numero_guia_prestador: '1607061460', numero_guia_operadora: '24000000000859399202' }],
    []
  )

  const resultado = localizarConciliacaoPagamentoTiss({
    tipoPagamento: '2',
    numeroProtocolo: '740114433142',
    numeroLote: '102',
    convenioId: 'bradesco-005711',
    codigoPrestador: '00000000056509',
    guias: [{ numeroGuiaPrestador: '1607061460', numeroGuiaOperadora: '24000000000859399202' }],
    indices
  })

  assert.equal(resultado.conciliacao?.id, alvo.id)
  assert.equal(resultado.criterio, 'recurso_protocolo_lote_guia_global')
  assert.equal(resultado.alerta, 'convenio_divergente')
})

test('recurso não cruza convênio apenas por lote e protocolo sem guia confirmatória', () => {
  const alvo = {
    id: 'alvo', convenio_id: 'op-a', unidade_id: 'u1', numero_lote: 'AMB/102',
    metadata: { demonstrativos_pagamento: [{ numero_protocolo: '740114433142' }] }
  }
  const indices = criarIndicesPagamentoTiss([alvo], [], [])
  const resultado = localizarConciliacaoPagamentoTiss({
    tipoPagamento: '2', numeroProtocolo: '740114433142', numeroLote: '102', convenioId: 'op-b', guias: [], indices
  })
  assert.equal(resultado.conciliacao, null)
})

test('importador prioriza protocolos e débitos por data no resumo operacional', async () => {
  const { readFile } = await import('node:fs/promises')
  const source = await readFile(new URL('../src/pages/app/ImportarDemonstrativo.jsx', import.meta.url), 'utf8')
  assert.match(source, /const possuiTotaisProtocolos = protocolosDemonstrativo\.length > 0/)
  assert.match(source, /valorInformadoOperacional = possuiTotaisProtocolos \? valorInformadoProtocolos : valorInformadoBruto/)
  assert.match(source, /const debitosPorDataDemonstrativo = pagamentosPorDataDemo\.flatMap/)
})
