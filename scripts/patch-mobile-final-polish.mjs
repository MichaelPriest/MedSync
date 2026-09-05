import fs from 'node:fs'

const ops = [
  // Unidades
  ['src/pages/app/Unidades.jsx', 'fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn', 'fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 backdrop-blur-sm animate-fadeIn sm:p-4'],
  ['src/pages/app/Unidades.jsx', 'bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-hidden mx-4 animate-scaleIn', 'flex max-h-[calc(100dvh-1rem)] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl animate-scaleIn sm:max-h-[90vh] sm:max-w-3xl'],
  ['src/pages/app/Unidades.jsx', 'relative flex-1 min-w-[250px]', 'relative w-full min-w-0 flex-1 sm:min-w-[250px]'],

  // Convênios
  ['src/pages/app/Convenios.jsx', 'fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn', 'fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 backdrop-blur-sm animate-fadeIn sm:p-4'],
  ['src/pages/app/Convenios.jsx', 'bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden mx-4 animate-scaleIn', 'flex max-h-[calc(100dvh-1rem)] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl animate-scaleIn sm:max-h-[90vh] sm:max-w-4xl'],
  ['src/pages/app/Convenios.jsx', 'bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[85vh] overflow-hidden mx-4 animate-scaleIn', 'flex max-h-[calc(100dvh-1rem)] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl animate-scaleIn sm:max-h-[85vh] sm:max-w-4xl'],
  ['src/pages/app/Convenios.jsx', 'relative flex-1 min-w-[250px]', 'relative w-full min-w-0 flex-1 sm:min-w-[250px]'],

  // Upload de protocolo
  ['src/pages/app/UploadProtocolo.jsx', 'fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50', 'fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 backdrop-blur-sm sm:p-4'],
  ['src/pages/app/UploadProtocolo.jsx', 'bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[85vh] overflow-hidden mx-4', 'flex max-h-[calc(100dvh-1rem)] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl sm:max-h-[85vh] sm:max-w-2xl'],

  // Upload XML
  ['src/pages/app/UploadXML.jsx', 'fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn', 'fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 backdrop-blur-sm animate-fadeIn sm:p-4'],
  ['src/pages/app/UploadXML.jsx', 'bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[85vh] overflow-hidden mx-4 animate-scaleIn', 'flex max-h-[calc(100dvh-1rem)] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl animate-scaleIn sm:max-h-[85vh] sm:max-w-4xl'],

  // Listar conciliações
  ['src/pages/app/ListarConciliacoes.jsx', 'fixed inset-0 bg-black/50 flex items-center justify-center z-50', 'fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4'],
  ['src/pages/app/ListarConciliacoes.jsx', 'bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[85vh] overflow-hidden mx-4', 'flex max-h-[calc(100dvh-1rem)] w-full flex-col overflow-hidden rounded-xl bg-white shadow-2xl sm:max-h-[85vh] sm:max-w-4xl'],
  ['src/pages/app/ListarConciliacoes.jsx', 'bg-white rounded-xl shadow-2xl max-w-md w-full mx-4', 'max-h-[calc(100dvh-1rem)] w-full overflow-y-auto rounded-xl bg-white shadow-2xl sm:max-w-md'],
  ['src/pages/app/ListarConciliacoes.jsx', 'relative flex-1 min-w-[250px]', 'relative w-full min-w-0 flex-1 sm:min-w-[250px]'],

  // Upload de nota fiscal
  ['src/pages/app/UploadNotaFiscal.jsx', 'fixed inset-0 bg-black/50 flex items-center justify-center z-50', 'fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4'],
  ['src/pages/app/UploadNotaFiscal.jsx', 'bg-white rounded-xl shadow-2xl max-w-md w-full mx-4 p-6', 'max-h-[calc(100dvh-1rem)] w-full overflow-y-auto rounded-xl bg-white p-4 shadow-2xl sm:max-w-md sm:p-6'],

  // Configurações do sistema
  ['src/pages/app/ConfiguracoesSistema.jsx', 'fixed inset-0 bg-black/50 flex items-center justify-center z-50', 'fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4'],
  ['src/pages/app/ConfiguracoesSistema.jsx', 'bg-white rounded-xl shadow-2xl max-w-md w-full mx-4', 'max-h-[calc(100dvh-1rem)] w-full overflow-y-auto rounded-xl bg-white shadow-2xl sm:max-w-md'],

  // Dashboard - modal residual
  ['src/pages/app/Dashboard.jsx', 'fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn', 'fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 backdrop-blur-sm animate-fadeIn sm:p-4'],
  ['src/pages/app/Dashboard.jsx', 'bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden mx-4 animate-scaleIn', 'flex max-h-[calc(100dvh-1rem)] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl animate-scaleIn sm:max-h-[90vh] sm:max-w-4xl'],

  // Conciliação - modais residuais
  ['src/pages/app/Conciliacao.jsx', 'fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn', 'fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 backdrop-blur-sm animate-fadeIn sm:p-4'],
  ['src/pages/app/Conciliacao.jsx', 'bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[85vh] overflow-hidden mx-4', 'flex max-h-[calc(100dvh-1rem)] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl sm:max-h-[85vh] sm:max-w-4xl'],
  ['src/pages/app/Conciliacao.jsx', 'bg-white rounded-2xl shadow-2xl max-w-md w-full mx-4 p-6', 'max-h-[calc(100dvh-1rem)] w-full overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl sm:max-w-md sm:p-6'],

  // Editar conciliação - confirmação residual
  ['src/pages/app/EditarConciliacao.jsx', 'fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn', 'fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 backdrop-blur-sm animate-fadeIn sm:p-4'],
  ['src/pages/app/EditarConciliacao.jsx', 'bg-white rounded-2xl shadow-2xl max-w-md w-full mx-4 animate-scaleIn', 'max-h-[calc(100dvh-1rem)] w-full overflow-y-auto rounded-2xl bg-white shadow-2xl animate-scaleIn sm:max-w-md']
]

const grouped = new Map()
for (const [file, from, to] of ops) {
  if (!grouped.has(file)) grouped.set(file, [])
  grouped.get(file).push([from, to])
}

let total = 0
for (const [file, replacements] of grouped) {
  let source = fs.readFileSync(file, 'utf8')
  let changed = 0
  for (const [from, to] of replacements) {
    const occurrences = source.split(from).length - 1
    if (occurrences === 0) throw new Error(`Trecho não encontrado em ${file}: ${from}`)
    source = source.split(from).join(to)
    changed += occurrences
    total += occurrences
  }
  fs.writeFileSync(file, source)
  console.log(`${file}: ${changed} substituição(ões)`)
}
console.log(`Acabamento mobile aplicado: ${total} substituições.`)
