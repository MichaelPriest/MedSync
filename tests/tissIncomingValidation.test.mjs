import assert from 'node:assert/strict'
import test from 'node:test'
import { validateIncomingTissReturn } from '../supabase/functions/_shared/tissIncomingValidation.mjs'
import { tissFunctionError } from '../src/utils/tissFunctionError.js'

const payment = 'DEMONSTRATIVO_PAGAMENTO'
const invalidLength = new Error("XML TISS 4.02.00 inválido conforme o XSD oficial da ANS (linha 153). Motivo XSD: Element '{http://www.ans.gov.br/padroes/tiss/schemas}descricaoDbCr': [facet 'maxLength'] The value has a length of '42'; this exceeds the allowed maximum length of '40'. Corrija a estrutura antes do envio.")
const approved = { validated: true, version: '4.02.00', schema: 'tissV4_02_00.xsd' }
const text42 = 'A'.repeat(42)
const field = (text) => '<ans:descricaoDbCr>' + text + '</ans:descricaoDbCr>'
const prefix = '<ans:mensagemTISS xmlns:ans="http://www.ans.gov.br/padroes/tiss/schemas"><ans:valorDbCr>123.45</ans:valorDbCr>'
const suffix = '<ans:numeroProtocolo>123456</ans:numeroProtocolo></ans:mensagemTISS>'

test('demonstrativo válido não passa por projeção', () => {
  const original = prefix + field('ABCDE') + suffix
  const seen = []
  const result = validateIncomingTissReturn(original, '4.02.00', payment, (xml) => { seen.push(xml); return approved })
  assert.deepEqual(seen, [original])
  assert.equal(result.validated, true)
  assert.equal(result.projection_validated, false)
})

test('erro de 42 caracteres no débito/crédito admite apenas projeção textual reaprovada', () => {
  const original = prefix + field(text42) + field('B'.repeat(41)) + suffix
  const seen = []
  const result = validateIncomingTissReturn(original, '4.02.00', payment, (xml, version) => {
    assert.equal(version, '4.02.00')
    seen.push(xml)
    if (seen.length === 1) throw invalidLength
    return approved
  })
  assert.deepEqual(seen, [original, prefix + field('A'.repeat(40)) + field('B'.repeat(40)) + suffix])
  assert.equal(result.validated, false)
  assert.equal(result.projection_validated, true)
  assert.deepEqual(result.adjustments.map(a => a.tamanho_original), [42, 41])
  assert.match(result.reason, /XML original/)
  assert.ok(original.includes(text42))
})

test('entidades completas e caracteres Unicode são contabilizados sem editar comentários ou CDATA', () => {
  const comment = '<!-- ' + field(text42) + ' -->'
  const cdata = '<![CDATA[' + field(text42) + ']]>'
  const original = prefix + comment + cdata + field('á'.repeat(38) + '&amp;😀XY') + suffix
  let seen
  let calls = 0
  const result = validateIncomingTissReturn(original, '4.02.00', payment, (xml) => {
    if (++calls === 1) throw invalidLength
    seen = xml
    return approved
  })
  assert.equal(seen, prefix + comment + cdata + field('á'.repeat(38) + '&amp;😀') + suffix)
  assert.equal(result.adjustments.length, 1)
})

test('a projeção não libera erros adicionais de estrutura, códigos ou valores', () => {
  let calls = 0
  assert.throws(() => validateIncomingTissReturn(prefix + field(text42) + suffix, '4.02.00', payment, () => {
    if (++calls === 1) throw invalidLength
    throw new Error('valorDbCr não é decimal')
  }), /valorDbCr não é decimal/)
  assert.equal(calls, 2)
})

test('outros erros, outros tipos de mensagem e DTD continuam bloqueados', () => {
  for (const [xml, type, error] of [
    [prefix + field(text42) + suffix, 'DEMONSTRATIVO_ANALISE_CONTA', invalidLength],
    [prefix + field(text42) + suffix, payment, new Error('numeroProtocolo excede o tamanho máximo')],
    ['<!DOCTYPE mensagemTISS>' + prefix + field(text42) + suffix, payment, invalidLength],
    [prefix + '<!--' + field(text42) + '-->' + suffix, payment, invalidLength],
  ]) {
    let calls = 0
    assert.throws(() => validateIncomingTissReturn(xml, '4.02.00', type, () => { calls++; throw error }), error)
    assert.equal(calls, 1)
  }
})

test('falha da Edge Function mostra o erro XSD retornado pelo servidor', async () => {
  const error = await tissFunctionError({
    message: 'Edge Function returned a non-2xx status code',
    context: new Response(JSON.stringify({ error: invalidLength.message }), { status: 400 }),
  })
  assert.match(error.message, /^HTTP 400:/)
  assert.match(error.message, /descricaoDbCr/)
  assert.match(error.message, /40/)
})

test('falha sem resposta JSON preserva diagnóstico de rede e HTTP', async () => {
  const error = await tissFunctionError({ message: 'Falha de rede', context: new Response('Bad Gateway', { status: 502 }) })
  assert.equal(error.message, 'HTTP 502: Falha de rede')
})

const analysis = 'DEMONSTRATIVO_ANALISE_CONTA'
const invalidStatus = new Error("XML TISS 4.02.00 inválido conforme o XSD oficial da ANS (linha 41). Motivo XSD: Element '{http://www.ans.gov.br/padroes/tiss/schemas}situacaoProtocolo': [facet 'enumeration'] The value '[valor]' is not an element of the set.")
const statusField = value => '<ans:situacaoProtocolo>' + value + '</ans:situacaoProtocolo>'

test('análise 4.02 aceita revisão XSD do rótulo exato de pagamento sem alterar valor ou original', () => {
  const original = prefix + statusField('Pagamento Efetuado') + '<ans:situacaoGuia>4</ans:situacaoGuia>' + suffix
  const seen = []
  const result = validateIncomingTissReturn(original, '4.02.00', analysis, xml => {
    seen.push(xml)
    if (seen.length === 1) throw invalidStatus
    return approved
  })
  assert.equal(seen[1], original.replace(statusField('Pagamento Efetuado'), statusField('6')))
  assert.equal(result.validated, false)
  assert.equal(result.projection_validated, true)
  assert.deepEqual(result.adjustments, [{ campo:'situacaoProtocolo', valor_original:'Pagamento Efetuado', codigo_ans:'6' }])
  assert.ok(original.includes('Pagamento Efetuado'))
})

test('rótulos desconhecidos, versão diferente, outro tipo, comentários, CDATA e DTD nunca são liberados', () => {
  for (const [xml, version, type] of [
    [prefix + statusField('Pagamento pendente') + suffix, '4.02.00', analysis],
    [prefix + statusField('Pagamento Efetuado') + suffix, '4.03.00', analysis],
    [prefix + statusField('Pagamento Efetuado') + suffix, '4.02.00', payment],
    [prefix + '<!--' + statusField('Pagamento Efetuado') + '-->' + suffix, '4.02.00', analysis],
    [prefix + '<![CDATA[' + statusField('Pagamento Efetuado') + ']]>' + suffix, '4.02.00', analysis],
    ['<!DOCTYPE mensagemTISS>' + prefix + statusField('Pagamento Efetuado') + suffix, '4.02.00', analysis],
  ]) {
    let calls = 0
    assert.throws(() => validateIncomingTissReturn(xml, version, type, () => { calls++; throw invalidStatus }), invalidStatus)
    assert.equal(calls, 1)
  }
})

test('se outro erro XSD restar após normalizar protocolo, a análise permanece bloqueada', () => {
  let calls = 0
  assert.throws(() => validateIncomingTissReturn(prefix + statusField('Pagamento Efetuado') + suffix, '4.02.00', analysis, () => {
    if (++calls === 1) throw invalidStatus
    throw new Error('valorGlosaProtocolo inválido')
  }), /valorGlosaProtocolo inválido/)
})
