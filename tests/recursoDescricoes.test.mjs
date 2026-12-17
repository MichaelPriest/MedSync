import assert from 'node:assert/strict'
import { descricaoProcedimentoRecurso, descricaoProcedimentoSalvo } from '../src/utils/recursoDescricoes.js'
const glosa = {
 codigo_glosa: '1705', descricao: 'VALOR APRESENTADO A MAIOR',
 metadata: { codigo_procedimento: '0084250895', descricao_procedimento: 'PSICO', descricao_glosa_catalogo: 'VALOR APRESENTADO A MAIOR' }
}
assert.equal(descricaoProcedimentoRecurso(glosa), 'PSICO')
assert.equal(descricaoProcedimentoRecurso({...glosa, codigo_glosa: '1006', descricao:'ATENDIMENTO APÓS O DESLIGAMENTO DO BENEFICIÁRIO',metadata:{...glosa.metadata, codigo_procedimento:'0084250909',descricao_procedimento:'FONO'}}), 'FONO')
assert.equal(descricaoProcedimentoRecurso({descricao:'VALOR APRESENTADO A MAIOR'}), '')
assert.equal(descricaoProcedimentoRecurso({descricao:'MOTIVO'}, {descricao_procedimento:'FONO'}), 'FONO')
assert.equal(descricaoProcedimentoSalvo({descricao:'MOTIVO',glosas:glosa}), 'PSICO')
assert.equal(descricaoProcedimentoSalvo({metadata:{descricao_glosa:'MOTIVO'}}), '')
assert.equal(descricaoProcedimentoRecurso({codigo_glosa:'1705', descricao:'PSICO', motivo:'Glosa TISS 1705', metadata:{origem:'webservice_tiss'}}), 'PSICO')
assert.equal(descricaoProcedimentoRecurso(glosa,{codigo_procedimento:'84250895',descricao_procedimento:'PSICO XML'}),'PSICO')

