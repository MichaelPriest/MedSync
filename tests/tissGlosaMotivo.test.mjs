import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveTissGlosaMotivo } from '../supabase/functions/_shared/tissGlosaMotivo.mjs'

test('motivos ANS têm precedência e preservam a descrição do procedimento', () => {
  for (const [codigo, descricao] of [
    ['1006','ATENDIMENTO APÓS O DESLIGAMENTO DO BENEFICIÁRIO'],
    ['1705','VALOR APRESENTADO A MAIOR'],
  ]) {
    const result = resolveTissGlosaMotivo({codigo_glosa:codigo,descricao_procedimento:'Sessão de terapia'},descricao)
    assert.equal(result.motivo,descricao)
    assert.equal(result.descricaoProcedimento,'Sessão de terapia')
  }
})

test('sem catálogo, usa detalhe explícito da glosa e não o procedimento', () => {
  assert.equal(resolveTissGlosaMotivo({codigo_glosa:'9999',descricao_glosa:'Motivo informado',descricao_procedimento:'Sessão'}).motivo,'Motivo informado')
  assert.equal(resolveTissGlosaMotivo({codigo_glosa:'9999',descricao_procedimento:'Sessão'}).motivo,'Glosa TISS 9999')
  assert.equal(resolveTissGlosaMotivo({codigo_glosa:'9999',descricao_procedimento:'Sessão',descricao_glosa:'SESSÃO'}).motivo,'Glosa TISS 9999')
  assert.equal(resolveTissGlosaMotivo({descricao_procedimento:'Sessão'}).motivo,'Glosa informada no demonstrativo TISS')
})
