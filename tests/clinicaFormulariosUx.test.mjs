import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const clinicPages = [
  'ConveniosClinica.jsx',
  'UnidadesClinica.jsx',
  'AgendaClinica.jsx',
  'FinanceiroClinica.jsx',
  'ProntuarioClinica.jsx',
  'PacientesClinica.jsx',
  'ContratosTabelasClinica.jsx',
  'AtendimentosClinica.jsx',
  'LotesClinicaTiss.jsx',
  'ProfissionaisClinica.jsx',
  'RecepcaoTabletClinica.jsx',
  'FaturamentoClinicaTiss.jsx',
].map((file) => 'src/pages/app/clinica/' + file)

clinicPages.push('src/components/clinica/ProntuarioComplementarClinica.jsx')

const ui = fs.readFileSync('src/components/clinica/ClinicUI.jsx', 'utf8')
const overlay = fs.readFileSync('src/components/clinica/ClinicOverlay.jsx', 'utf8')
const unidades = fs.readFileSync('src/pages/app/clinica/UnidadesClinica.jsx', 'utf8')
const pacientes = fs.readFileSync('src/pages/app/clinica/PacientesClinica.jsx', 'utf8')
const profissionais = fs.readFileSync('src/pages/app/clinica/ProfissionaisClinica.jsx', 'utf8')

test('todos os controles editaveis dos formularios da clinica usam o campo visual padrao', () => {
  for (const path of clinicPages) {
    const source = fs.readFileSync(path, 'utf8')
    const forms = [...source.matchAll(/<form\b[\s\S]*?<\/form>/g)].map((match) => match[0])
    for (const form of forms) {
      const controls = [...form.matchAll(/<(input|select|textarea)\b[^>]*>/g)].map((match) => match[0])
      for (const control of controls) {
        if (/type=["'](?:checkbox|file|radio|hidden)["']/.test(control)) continue
        assert.match(control, /clinicFieldClass/, path + ' possui campo fora do padrao: ' + control.slice(0, 100))
      }
    }
  }
})


test('todos os formularios da clinica usam rotulos visuais compartilhados', () => {
  for (const path of clinicPages) {
    const source = fs.readFileSync(path, 'utf8')
    const forms = [...source.matchAll(/<form\b[\s\S]*?<\/form>/g)].map((match) => match[0])
    for (const form of forms) {
      const controls = [...form.matchAll(/<(input|select|textarea)\b[^>]*>/g)]
        .map((match) => match[0])
        .filter((control) => !/type=["'](?:checkbox|file|radio|hidden)["']/.test(control))
      if (!controls.length) continue
      assert.match(form, /ClinicFormField/, path + ' possui formulario sem ClinicFormField')
    }
  }
})

test('campos compartilhados suportam foco, toque e destaque de validacao', () => {
  assert.match(ui, /data-\[clinic-invalid=true\]:border-rose-400/)
  assert.match(ui, /focus:ring-4 focus:ring-blue-50/)
  assert.match(ui, /sm:text-sm md:min-h-12/)
  assert.match(ui, /onInvalidCapture=\{handleInvalid\}/)
})

test('modais e drawers exibem progresso e levam o usuario ao primeiro campo invalido', () => {
  assert.match(overlay, /campos obrigatórios preenchidos/)
  assert.match(overlay, /scrollIntoView/)
  assert.match(overlay, /ClinicFormCompletion/)
  assert.match(overlay, /requestSubmit/)
  assert.match(overlay, /event\.ctrlKey \|\| event\.metaKey/)
})

test('cadastros principais usam secoes, rotulos e dicas explicitas', () => {
  for (const source of [unidades, pacientes, profissionais]) {
    assert.match(source, /ClinicFormSection/)
    assert.match(source, /ClinicFormField/)
    assert.match(source, /ClinicFormGrid/)
  }
  assert.match(unidades, /Identificação da unidade/)
  assert.match(pacientes, /Revisão do cadastro/)
  assert.match(profissionais, /Habilitação profissional TISS/)
})
