import fs from 'node:fs'

const path = 'src/pages/Notificacoes.jsx'
let source = fs.readFileSync(path, 'utf8')

const from = `<select
                  value={prioridadeFiltro}
                  onChange={(e) => setPrioridadeFiltro(e.target.value)}
                  className="px-3 py-2 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"`
const to = `<select
                  value={prioridadeFiltro}
                  onChange={(e) => setPrioridadeFiltro(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 sm:w-auto"`

if (!source.includes(to)) {
  if (!source.includes(from)) throw new Error('Filtro de prioridade não encontrado')
  source = source.replace(from, to)
  fs.writeFileSync(path, source)
}
