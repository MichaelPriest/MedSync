import test from 'node:test'
import assert from 'node:assert/strict'
import { conferirDadosTissReanalise } from '../src/utils/recursoInstanciaTissPreflight.js'

const recurso = {
  numero_protocolo:'RECURSO1', numero_protocolo_origem:'COBRANCA1',
  metadata:{
    numero_guia_origem:'123',numero_guia_operadora:'456',
    numero_lote_origem:'L123',data_realizacao:'2026-10-20',
    codigo_tabela:'22',codigo_procedimento:'10101012',
  },
}
const instancia = { protocolo_anterior:'RECURSO1', justificativa:'Reanálise do indeferimento',valor_contestado:100 }
test('pré-checagem mantém protocolo da cobrança separado do recurso anterior', () => {
  const x = conferirDadosTissReanalise({ recurso, instancia, glosa:{codigo_glosa:'2902'} })
  assert.equal(x.completo,true)
  assert.equal(x.campos.find((v)=>v.id==='protocoloCobranca').valor,'COBRANCA1')
  assert.equal(x.campos.find((v)=>v.id==='protocoloAnterior').valor,'RECURSO1')
  assert.match(x.observacoes.join(' '),/NÃO substitui/)
})
test('não supõe que protocolo do recurso é protocolo da cobrança glosada', () => {
  const x = conferirDadosTissReanalise({
    recurso:{ ...recurso, numero_protocolo_origem:null },
    instancia,
    glosa:{codigo_glosa:'2902'},
  })
  assert.equal(x.completo,false)
  assert.ok(x.faltantes.some((v)=>v.id==='protocoloCobranca'))
})
test('identifica obrigatoriedade dos campos do item sem fabricar valores padrão', () => {
  const x = conferirDadosTissReanalise({ recurso:{status:'indeferido'}, instancia:{valor_contestado:0}, glosa:{} })
  assert.equal(x.completo,false)
  assert.ok(x.faltantes.some((v)=>v.id==='numeroGuiaOperadora'))
  assert.ok(x.faltantes.some((v)=>v.id==='codigoProcedimento'))
  assert.ok(x.faltantes.some((v)=>v.id==='valor'))
})
