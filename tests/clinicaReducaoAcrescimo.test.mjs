import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

const faturamento = read('src/pages/app/clinica/FaturamentoClinicaTiss.jsx')
const prontuario = read('src/components/clinica/ProntuarioComplementarClinica.jsx')
const runtime = read('src/services/clinicaTissRuntimeService.js')
const workspace = read('src/services/clinicaWorkspaceService.js')

test('fator redução/acréscimo aceita 1 como valor HTML válido', () => {
  assert.match(faturamento, /min="0\.01" step="0\.01"[^>]*value=\{item\.reducaoAcrescimo\}/)
  assert.match(prontuario, /min="0\.01" step="0\.01"[^>]*value=\{procedimentoForm\.reducaoAcrescimo\}/)
  assert.doesNotMatch(faturamento, /min="0\.0001" step="0\.01"/)
  assert.doesNotMatch(prontuario, /min="0\.0001" step="0\.01"/)
})

test('serviços continuam aceitando fator unitário e rejeitando somente zero ou negativo', () => {
  assert.match(runtime, /Number\(item\.reducaoAcrescimo \|\| 1\)/)
  assert.match(runtime, /fator <= 0/)
  assert.match(workspace, /Number\(reducaoAcrescimo \|\| 1\)/)
  assert.match(workspace, /fator <= 0/)
})
