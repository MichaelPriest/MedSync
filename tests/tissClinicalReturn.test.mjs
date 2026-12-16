import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { clinicalAuthorizationStatus, clinicalEligibilityStatus, clinicalXmlLeaf, clinicalXmlLeaves } from '../supabase/functions/_shared/tissClinicalReturn.mjs'

test('domínio oficial de autorização distingue os sete estados', () => {
  assert.deepEqual(['1','2','3','4','5','6','7'].map(x => clinicalAuthorizationStatus(x)?.status), ['autorizada','solicitada','negada','solicitada','solicitada','cancelada','parcial'])
  for (const invalid of ['', '8', 'AUTORIZADO', 'constructor']) assert.equal(clinicalAuthorizationStatus(invalid), null)
})
test('elegibilidade desconhecida não vira negativa', () => {
  assert.equal(clinicalEligibilityStatus('S'), true)
  assert.equal(clinicalEligibilityStatus('N'), false)
  for (const invalid of ['', '1', '0', 'erro']) assert.equal(clinicalEligibilityStatus(invalid), null)
})
test('extração clínica exige elemento folha exato e rejeita duplicidade', () => {
  const xml = '<ans:statusAutorizacao>7</ans:statusAutorizacao><ans:statusSolicitacao>2</ans:statusSolicitacao><ans:senhaExtra>fake</ans:senhaExtra><ans:senha>123</ans:senha><ans:codigoGlosa><ans:codigoGlosa>12345</ans:codigoGlosa></ans:codigoGlosa>'
  assert.equal(clinicalXmlLeaf(xml,'statusSolicitacao'),'2')
  assert.equal(clinicalXmlLeaf(xml,'senha'),'123')
  assert.deepEqual(clinicalXmlLeaves(xml,'codigoGlosa'),['12345'])
  assert.equal(clinicalXmlLeaf(xml+'<ans:senha>456</ans:senha>','senha'),'')
})
test('consulta de autorização não substitui vínculo existente nem grava saldo', () => {
  const source = readFileSync(new URL('../src/services/clinicaTissRuntimeService.js',import.meta.url),'utf8')
  const block = source.split('export async function consultarAutorizacaoClinica')[1].split('export async function listarEvolucoesClinica')[0]
  assert.match(block,/validado_xsd !== true/)
  assert.match(block,/consulta_apenas: true/)
  assert.doesNotMatch(block,/\.insert\(|\.update\(|\.delete\(/)
})

test('histórico da consulta é limitado ao snapshot existente com proteção de concorrência', () => {
  const source = readFileSync(new URL('../supabase/functions/integracao-tiss/index.ts',import.meta.url),'utf8')
  const block = source.split("if (action === 'consultar_status_autorizacao')")[1].split("if (action === 'verificar_elegibilidade')")[0]
  assert.match(block,/consulta_autorizacao:/)
  assert.match(block,/\.eq\('updated_at', current.updated_at\)/)
  assert.doesNotMatch(block,/\.from\('clinica_autorizacoes_tiss'\)|\.from\('clinica_autorizacao_itens'\)/)
})
