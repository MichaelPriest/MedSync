import test from 'node:test'
import assert from 'node:assert/strict'
import { obterLeituraHumanaTiss } from '../src/utils/tissRetornoHumano.js'

for (const versao_tiss of ['4.01.00','4.02.00','4.03.00']) {
  test('Resposta incompleta ' + versao_tiss, () => {
    const reading = obterLeituraHumanaTiss({versao_tiss,status_processamento:'erro',erro_processamento:'XML inválido XSD: hash; expected demonstrativoRetorno',metadata:{http_status:200,diagnostico_retorno:{raiz:'demonstrativoRetornoWS',tags:['demonstrativoRetornoWS','cabecalho','hash'],tipo_transacao:'DEMONSTRATIVO_PAGAMENTO'}}})
    assert.equal(reading.title,'Operadora respondeu sem demonstrativo')
    assert.match(reading.effect,/Nenhuma atualização financeira/)
  })
}
test('Não presume pagamento sem valores', () => {
  const reading = obterLeituraHumanaTiss({status_processamento:'processado',metadata:{aplicacao:{tipo:'pagamento',aplicacoes:[]}}})
  assert.match(reading.effect,/não informado/i)
})
test('Não presume ausência de glosa', () => {
  const reading = obterLeituraHumanaTiss({status_processamento:'processado',metadata:{aplicacao:{tipo:'analise_conta'}}})
  assert.match(reading.effect,/não informado/i)
})
