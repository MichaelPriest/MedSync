import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const files=[
  "src/pages/app/clinica/AgendaClinica.jsx",
  "src/pages/app/clinica/UnidadesClinica.jsx",
  "src/pages/app/clinica/ConveniosClinica.jsx",
  "src/pages/app/clinica/PacientesClinica.jsx",
  "src/pages/app/clinica/ProfissionaisClinica.jsx",
  "src/pages/app/clinica/ProntuarioClinica.jsx",
  "src/pages/app/clinica/ContratosTabelasClinica.jsx",
  "src/pages/app/clinica/GlosasRecursosClinica.jsx",
  "src/pages/app/clinica/FaturamentoClinicaTiss.jsx",
  "src/pages/app/clinica/ConfiguracoesClinica.jsx",
  "src/pages/app/clinica/AutorizacoesClinica.jsx",
  "src/pages/app/clinica/LotesClinicaTiss.jsx",
  "src/pages/app/clinica/RecepcaoTabletClinica.jsx",
  "src/pages/app/clinica/AtendimentosClinica.jsx",
  "src/components/clinica/ClinicAgendaBoard.jsx",
  "src/components/clinica/ClinicDataTable.jsx",
  "src/components/clinica/ProntuarioComplementarClinica.jsx"
]
const read=(path)=>fs.readFileSync(new URL(`../${path}`,import.meta.url),'utf8')

test('todos os selects da Clínica foram convertidos para busca digitável',()=>{
  for(const path of files){
    const content=read(path)
    assert.doesNotMatch(content,/<select\b/,path)
    assert.match(content,/ClinicSearchableSelect/,path)
  }
})

test('imports do seletor pesquisável não ficam duplicados',()=>{
  for(const path of files){
    const content=read(path)
    assert.doesNotMatch(content,/ClinicSearchableSelect\s*,\s*ClinicSearchableSelect/,path)
  }
})

test('agendamento permite localizar paciente digitando nome ou CPF',()=>{
  const page=read('src/pages/app/clinica/AgendaClinica.jsx')
  assert.match(page,/ClinicSearchableSelect[\s\S]{0,350}Selecione o paciente/)
  assert.match(page,/pacientes\.map/)
})


test('seletor pesquisável aplica estilo visual ao botão e pesquisa CPF do paciente na Agenda',()=>{
  const ui=read('src/components/clinica/ClinicUI.jsx')
  const agenda=read('src/pages/app/clinica/AgendaClinica.jsx')
  assert.match(ui,/buttonClassName/)
  assert.match(ui,/buttonClassName=\{className\}/)
  assert.match(agenda,/data-description=\{item\.cpf/)
})
