import test from 'node:test'
import assert from 'node:assert/strict'
import { montarDadosDossie } from '../src/utils/recursoInstanciaDossie.js'

test('dossiê inclui protocolos separados e evidências sem dados privados do paciente', () => {
  const d = montarDadosDossie({
    recurso: { id: 'rec-x', numero_protocolo:'TISS-001', valor_solicitado:100, valor_deferido:0, valor_indeferido:100, metadata:{numero_guia_origem:'123'} },
    glosa: { codigo_glosa:'2902', descricao:'Glosa contratual' },
    instancias: [
      { id:'r3', instancia:3, protocolo_anterior:'REPL-2', numero_protocolo:'TRE-3', valor_contestado:30,
        valor_deferido:20, valor_indeferido:10, status:'parcialmente_deferido', justificativa:'Fundamento da tréplica' },
      { id:'r2', instancia:2, protocolo_anterior:'TISS-001', numero_protocolo:'REPL-2', valor_contestado:100,
        valor_deferido:70, valor_indeferido:30, status:'parcialmente_deferido', justificativa:'Fundamento da réplica' },
    ],
    evidencias: { r2:[{name:'f19.pdf'}],r3:[{name:'b37.png'}] },
  })
  assert.equal(d.etapas.length, 2)
  assert.equal(d.etapas[0].protocoloAnterior, 'TISS-001')
  assert.equal(d.etapas[1].protocoloAnterior, 'REPL-2')
  assert.equal(d.etapas[0].arquivos[0].titulo, 'Comprovante 1 (PDF)')
  assert.equal(d.etapas[1].arquivos[0].titulo, 'Comprovante 1 (PNG)')
  assert.match(d.aviso, /NÃO comprova envio/)
  assert.match(d.valorOriginal, /R\$\s*100,00/)
  assert.match(d.indeferidoResidual, /R\$\s*10,00/)
  assert.match(d.deferidoAcumulado, /R\$\s*90,00/)
})
