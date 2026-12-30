import test from 'node:test'
import assert from 'node:assert/strict'
import { notasDaConciliacao, mesmoEscopoFiscal, conciliarNotasDosLotes, lotePendenteNF, normalizarNumeroNF } from '../src/lib/clinica/notasFiscais.js'

const scope={tenant_id:'tenant-a',unidade_id:'unidade-a',convenio_id:'convenio-a'}
const lote={...scope,id:'lote-a',status:'protocolado',numero_lote:'00007'}
const conc={...scope,id:'conc-a',numero_lote:'AMB/7',metadata:{clinica_lote_id:lote.id,nota_fiscal:{numero:'275',storage_path:'original.pdf'}}}

test('NF usa identidade clínica estável, independentemente do número exibido',()=>{
  assert.deepEqual(conciliarNotasDosLotes([lote],[conc])[lote.id],{id:conc.id,notas:[conc.metadata.nota_fiscal]})
})
test('ignora coincidência de número e rejeita vínculos ambíguos',()=>{
  assert.deepEqual(conciliarNotasDosLotes([lote],[{...conc,numero_lote:lote.numero_lote,metadata:{}}]),{})
  assert.deepEqual(conciliarNotasDosLotes([lote],[conc,{...conc,id:'duplicada'}]),{})
})
test('não cruza tenant, unidade ou convênio, inclusive valores nulos',()=>{
  for(const key of Object.keys(scope)){
    assert.equal(mesmoEscopoFiscal(lote,{...conc,[key]:'outro'}),false)
    assert.deepEqual(conciliarNotasDosLotes([lote],[{...conc,[key]:'outro'}]),{})
    assert.equal(mesmoEscopoFiscal({...lote,[key]:null},{...conc,[key]:null}),false)
  }
})
test('metadados únicos, múltiplos e históricos',()=>{
  assert.deepEqual(notasDaConciliacao({nota_fiscal:'123'}),['123'])
  assert.deepEqual(notasDaConciliacao({nota_fiscal:'123',notas_fiscais:[{numero:'456'},{numero:'0'}]}),[{numero:'456'}])
  assert.deepEqual(notasDaConciliacao({notas_fiscais_desvinculadas:[{notas:['123']}]}),[])
  assert.equal(normalizarNumeroNF('000275'),'275')
})
test('indicador inclui apenas faturados e distingue vínculo presente',()=>{
  assert.equal(lotePendenteNF(lote,{}),true)
  assert.equal(lotePendenteNF(lote,conciliarNotasDosLotes([lote],[conc])),false)
  assert.equal(lotePendenteNF({...lote,status:'rascunho'},{}),false)
  assert.equal(lotePendenteNF({...lote,status:'cancelado'},{}),false)
})
