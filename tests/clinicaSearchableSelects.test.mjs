import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const root = path.resolve(new URL('..', import.meta.url).pathname)

const read = (relative) => fs.readFileSync(path.join(root, relative), 'utf8')

const collectFiles = (dir) => {
  const result = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) result.push(...collectFiles(full))
    else if (/\.(jsx|tsx)$/.test(entry.name)) result.push(full)
  }
  return result
}

test('ClinicSelect mantém API compatível e busca digitável', () => {
  const ui = read('src/components/clinica/ClinicUI.jsx')
  assert.match(ui, /export function ClinicSelect/)
  assert.match(ui, /searchPlaceholder = 'Digite para buscar\.\.\.'/)
  assert.match(ui, /target: \{ value: String\(nextValue/)
  assert.match(ui, /option\.searchText/)
  assert.match(ui, /child\.props\['data-search'\]/)
})

test('agenda permite buscar paciente digitando nome ou CPF', () => {
  const agenda = read('src/pages/app/clinica/AgendaClinica.jsx')
  assert.match(agenda, /searchPlaceholder="Digite nome ou CPF do paciente\.\.\."/)
  assert.match(agenda, /data-search=\{\`\$\{item\.nome/)
  assert.match(agenda, /\{item\.nome\}\{item\.cpf \?/)
})

test('nenhum formulário da Clínica mantém select HTML nativo', () => {
  const directories = [
    path.join(root, 'src/pages/app/clinica'),
    path.join(root, 'src/components/clinica'),
  ]
  const offenders = directories
    .flatMap(collectFiles)
    .filter((file) => /<select\b/.test(fs.readFileSync(file, 'utf8')))
    .map((file) => path.relative(root, file))

  assert.deepEqual(offenders, [], `Selects nativos encontrados: ${offenders.join(', ')}`)
})

test('fluxos grandes usam ClinicSelect pesquisável', () => {
  const agenda = read('src/pages/app/clinica/AgendaClinica.jsx')
  const profissionais = read('src/pages/app/clinica/ProfissionaisClinica.jsx')
  const lotes = read('src/pages/app/clinica/LotesClinicaTiss.jsx')
  const faturamento = read('src/pages/app/clinica/FaturamentoClinicaTiss.jsx')

  assert.match(agenda, /<ClinicSelect/)
  assert.match(profissionais, /CBO — TUSS 24[\s\S]*?<ClinicSelect/)
  assert.match(lotes, /Convênio \*[\s\S]*?<ClinicSelect/)
  assert.match(faturamento, /<ClinicSelect/)
})
