import assert from 'node:assert/strict'
import test from 'node:test'
import {
  atendimentoFromPreNotaType,
  buildConciliationLot,
  canonicalConciliationLot,
  inferPreNotaTypeFromXml,
  parseConciliationReference,
} from '../src/utils/conciliacaoIdentity.js'
import { obterLeituraHumanaTiss } from '../src/utils/tissRetornoHumano.js'

test('normaliza siglas sem misturar PS, AMB, INT e EXA', () => {
  assert.equal(canonicalConciliationLot('PS/00123'), 'PS:123')
  assert.equal(canonicalConciliationLot('Pronto Socorro - 123'), 'PS:123')
  assert.equal(canonicalConciliationLot('AMB/123'), 'AMB:123')
  assert.equal(canonicalConciliationLot('Internação 123'), 'INT:123')
  assert.equal(canonicalConciliationLot('EXAMES/123'), 'EXA:123')
  assert.equal(canonicalConciliationLot('LIMINAR/00123'), 'LIMINAR:123')
  assert.equal(canonicalConciliationLot('Fechamento Liminar 123'), 'LIMINAR:123')
  assert.notEqual(canonicalConciliationLot('LIMINAR/123'), canonicalConciliationLot('AMB/123'))
  assert.notEqual(canonicalConciliationLot('PS/123'), canonicalConciliationLot('AMB/123'))
  assert.notEqual(canonicalConciliationLot('AMB/123'), canonicalConciliationLot('EXA/123'))
})

test('lote sem sigla não é classificado por aproximação', () => {
  const parsed = parseConciliationReference('00068733')
  assert.equal(parsed.type, '')
  assert.equal(parsed.reference, '68733')
  assert.equal(parsed.canonical, 'REF:68733')
})

test('inferência estrutural só assume internação quando o XML é inequivocamente internação', () => {
  assert.deepEqual(inferPreNotaTypeFromXml({ numeroLote: '99', guiaTipos: ['Internação'] }), {
    type: 'INT', source: 'guias', confidence: 'structural',
  })
  assert.equal(inferPreNotaTypeFromXml({ numeroLote: '99', guiaTipos: ['Ambulatorial'] }).type, '')
  assert.equal(inferPreNotaTypeFromXml({ numeroLote: 'PS/99', guiaTipos: ['Ambulatorial'] }).type, 'PS')
})

test('mapeia tipo de pré-nota para atendimento humano', () => {
  assert.equal(atendimentoFromPreNotaType('INT'), 'Internação')
  assert.equal(atendimentoFromPreNotaType('EXA'), 'Exames')
  assert.equal(atendimentoFromPreNotaType('LIMINAR'), 'Fechamento Liminar')
  assert.equal(buildConciliationLot('LIMINAR', '00042'), 'LIMINAR/42')
  assert.equal(buildConciliationLot('AMB', '00042'), 'AMB/42')
})

test('humaniza pagamento processado em linguagem operacional', () => {
  const leitura = obterLeituraHumanaTiss({
    status_processamento: 'processado',
    tipo_mensagem: 'DEMONSTRATIVO_PAGAMENTO',
    metadata: {
      aplicacao: {
        tipo: 'pagamento',
        aplicacoes: [
          { movimentos_novos: 2, valor_pago_adicionado: 1500, valor_glosa_retorno: 100 },
        ],
      },
    },
  })
  assert.match(leitura.title, /Pagamento aplicado/)
  assert.match(leitura.summary, /R\$\s?1\.500,00/)
  assert.match(leitura.summary, /R\$\s?100,00/)
})

test('humaniza erro de vínculo sem expor somente a mensagem técnica', () => {
  const leitura = obterLeituraHumanaTiss({
    status_processamento: 'erro',
    erro_processamento: 'Não foi possível localizar uma conciliação única para o retorno TISS.',
  })
  assert.match(leitura.summary, /não encontrou uma única conciliação segura/i)
  assert.match(leitura.nextAction, /lote, protocolo, operadora e unidade/i)
})
