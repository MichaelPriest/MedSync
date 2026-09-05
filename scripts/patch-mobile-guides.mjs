import fs from 'node:fs'

const path = 'src/pages/app/GuiasConciliacao.jsx'
let source = fs.readFileSync(path, 'utf8')

const replaceOnce = (from, to, label) => {
  if (source.includes(to)) return
  if (!source.includes(from)) throw new Error(`Patch Guias não encontrou: ${label}`)
  source = source.replace(from, to)
}

const replaceAll = (from, to, label) => {
  if (!source.includes(from)) {
    if (source.includes(to)) return
    throw new Error(`Patch Guias não encontrou: ${label}`)
  }
  source = source.split(from).join(to)
}

// Modais: viewport móvel, scroll e rodapés touch-friendly
replaceAll(
  'className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"',
  'className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4"',
  'overlays dos modais'
)
replaceAll(
  'className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4"',
  'className="max-h-[calc(100dvh-1rem)] w-full overflow-y-auto rounded-xl bg-white shadow-2xl sm:max-h-[90vh] sm:max-w-md"',
  'modais max-w-md responsivos'
)
replaceOnce(
  'className="bg-white rounded-xl shadow-2xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto"',
  'className="max-h-[calc(100dvh-1rem)] w-full overflow-y-auto rounded-xl bg-white shadow-2xl sm:max-h-[90vh] sm:max-w-2xl"',
  'modal detalhes responsivo'
)
replaceAll(
  'className="p-4 border-t bg-gray-50 flex justify-end gap-2"',
  'className="flex flex-col-reverse gap-2 border-t bg-gray-50 p-4 sm:flex-row sm:justify-end"',
  'rodapés modais'
)
replaceOnce(
  'className="p-4 border-t bg-gray-50 flex justify-end gap-2 sticky bottom-0"',
  'className="sticky bottom-0 flex flex-col-reverse gap-2 border-t bg-gray-50 p-4 sm:flex-row sm:justify-end"',
  'rodapé detalhes sticky'
)
replaceAll(
  'className="px-4 py-2 border rounded-lg hover:bg-white text-sm"',
  'className="w-full rounded-lg border px-4 py-2 text-sm hover:bg-white sm:w-auto"',
  'cancelar modal mobile'
)
replaceAll(
  'className="px-4 py-2 border rounded-lg hover:bg-white text-sm transition-all"',
  'className="w-full rounded-lg border px-4 py-2 text-sm transition-all hover:bg-white sm:w-auto"',
  'fechar/cancelar modal mobile'
)
replaceOnce(
  'className={`px-4 py-2 text-white rounded-lg text-sm flex items-center gap-2 ${colors[type]}`}',
  'className={`flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm text-white sm:w-auto ${colors[type]}`}',
  'confirmar modal mobile'
)
replaceOnce(
  'className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 text-sm flex items-center gap-2 disabled:opacity-50"',
  'className="flex w-full items-center justify-center gap-2 rounded-lg bg-purple-600 px-4 py-2 text-sm text-white hover:bg-purple-700 disabled:opacity-50 sm:w-auto"',
  'batch confirmar mobile'
)
replaceOnce(
  'className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm flex items-center gap-2 transition-all"',
  'className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm text-white transition-all hover:bg-green-700 sm:w-auto"',
  'pagamento confirmar mobile'
)
replaceOnce(
  'className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 text-sm flex items-center gap-2 transition-all"',
  'className="flex w-full items-center justify-center gap-2 rounded-lg bg-purple-600 px-4 py-2 text-sm text-white transition-all hover:bg-purple-700 sm:w-auto"',
  'recurso confirmar mobile'
)

// Detalhes da guia
replaceOnce(
  '<div className="flex items-center justify-between mb-3">\n              <h4 className="font-medium text-gray-700 flex items-center gap-2">',
  '<div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">\n              <h4 className="font-medium text-gray-700 flex items-center gap-2">',
  'status header mobile'
)
replaceOnce(
  '<div className="flex items-center justify-between">\n                <StatusBadge',
  '<div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">\n                <StatusBadge',
  'status atual mobile'
)
replaceOnce(
  '<div className="grid grid-cols-2 gap-2">\n                  {statusOptions.map(option => (',
  '<div className="grid grid-cols-1 gap-2 sm:grid-cols-2">\n                  {statusOptions.map(option => (',
  'status options detalhes mobile'
)
replaceOnce(
  '<div className="grid grid-cols-2 gap-4">\n            <div className="bg-gray-50 p-3 rounded-lg">\n              <p className="text-xs text-gray-500 mb-1">Número da Guia (Prestador)</p>',
  '<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">\n            <div className="bg-gray-50 p-3 rounded-lg">\n              <p className="text-xs text-gray-500 mb-1">Número da Guia (Prestador)</p>',
  'dados guia mobile'
)
replaceOnce(
  '<div className="flex justify-end gap-2 pt-2">',
  '<div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">',
  'ações status mobile'
)
replaceOnce(
  'className="px-3 py-1.5 text-sm border rounded-lg hover:bg-gray-50 transition-all"',
  'className="w-full rounded-lg border px-3 py-1.5 text-sm transition-all hover:bg-gray-50 sm:w-auto"',
  'cancelar status mobile'
)
replaceOnce(
  'className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-1 transition-all disabled:opacity-50"',
  'className="flex w-full items-center justify-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-sm text-white transition-all hover:bg-blue-700 disabled:opacity-50 sm:w-auto"',
  'salvar status mobile'
)

// Batch update: opções maiores e scroll seguro
replaceOnce(
  '<div className="grid grid-cols-2 gap-2">\n              {statusOptions.map(opt => (',
  '<div className="grid grid-cols-1 gap-2 sm:grid-cols-2">\n              {statusOptions.map(opt => (',
  'batch status options mobile'
)

// Cabeçalho principal
replaceOnce(
  '<div className="bg-white border-b px-4 py-3 sticky top-0 z-30">',
  '<div className="sticky top-0 z-30 border-b bg-white px-3 py-3 sm:px-4">',
  'header principal'
)
replaceOnce(
  '<div className="flex items-center gap-3 mb-2">\n          <Link to={`/conciliacao/glosas/${id}`}',
  '<div className="mb-2 flex flex-wrap items-start gap-3">\n          <Link to={`/conciliacao/glosas/${id}`}',
  'linha header mobile'
)
replaceOnce(
  '<div className="flex-1">\n            <h1 className="text-lg font-bold text-gray-900 flex items-center gap-2">',
  '<div className="min-w-0 flex-1">\n            <h1 className="flex flex-wrap items-center gap-2 text-lg font-bold text-gray-900">',
  'título header mobile'
)
replaceOnce(
  '<p className="text-sm text-gray-600">\n              📋 {conciliacao?.numero_lote} • 🏢 {conciliacao?.unidades?.nome} • 🏥 {conciliacao?.convenios?.nome}\n            </p>',
  '<p className="break-words text-sm text-gray-600">\n              📋 {conciliacao?.numero_lote} • 🏢 {conciliacao?.unidades?.nome} • 🏥 {conciliacao?.convenios?.nome}\n            </p>',
  'metadata header mobile'
)
replaceOnce(
  '<button onClick={handleExport} className="px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm flex items-center gap-1.5 transition-all">\n            <Download className="w-4 h-4" />\n            Exportar\n          </button>',
  '<button onClick={handleExport} className="flex w-full items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm transition-all hover:bg-gray-50 sm:w-auto sm:py-1.5">\n            <Download className="w-4 h-4" />\n            Exportar\n          </button>',
  'export header mobile'
)

// Ações em massa: mais largas no toque
replaceOnce(
  '<div className="flex flex-wrap gap-2 mt-3 pt-3 border-t">',
  '<div className="mt-3 flex flex-wrap gap-2 border-t pt-3">',
  'ações massa wrapper'
)
replaceAll(
  'className="px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm flex items-center gap-1.5 transition-all"',
  'className="flex min-w-[145px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-green-600 px-3 py-2 text-sm text-white transition-all hover:bg-green-700 sm:flex-none sm:py-1.5"',
  'conciliar todas touch'
)
replaceAll(
  'className="px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm flex items-center gap-1.5 transition-all"',
  'className="flex min-w-[145px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm text-white transition-all hover:bg-blue-700 sm:flex-none sm:py-1.5"',
  'conciliar sem glosa touch'
)
replaceAll(
  'className="px-3 py-1.5 bg-purple-600 text-white rounded-lg hover:bg-purple-700 text-sm flex items-center gap-1.5 transition-all"',
  'className="flex min-w-[145px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-purple-600 px-3 py-2 text-sm text-white transition-all hover:bg-purple-700 sm:flex-none sm:py-1.5"',
  'conciliar selecionadas touch'
)
replaceAll(
  'className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm flex items-center gap-1.5 transition-all"',
  'className="flex min-w-[145px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm text-white transition-all hover:bg-indigo-700 sm:flex-none sm:py-1.5"',
  'status em massa touch'
)

// KPIs e filtros
replaceOnce(
  '<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-3 mt-3 pt-3 border-t">',
  '<div className="mt-3 grid grid-cols-2 gap-2 border-t pt-3 sm:grid-cols-4 sm:gap-3 lg:grid-cols-7">',
  'stats mobile'
)
replaceOnce(
  '<div className="p-4">\n        <div className="bg-white rounded-lg shadow-sm p-3 mb-4">',
  '<div className="p-3 sm:p-4">\n        <div className="mb-4 rounded-lg bg-white p-3 shadow-sm">',
  'conteúdo mobile'
)
replaceOnce(
  '<div className="flex flex-wrap items-center gap-3">\n            <div className="relative flex-1 min-w-[250px]">',
  '<div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3">\n            <div className="relative col-span-2 w-full min-w-0 sm:flex-1 sm:min-w-[250px]">',
  'filtros mobile'
)
replaceOnce(
  'className="px-3 py-1.5 border rounded-lg text-sm bg-white focus:ring-2 focus:ring-blue-500"',
  'className="col-span-2 w-full rounded-lg border bg-white px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 sm:w-auto sm:py-1.5"',
  'select filtro mobile'
)
replaceOnce(
  '<button onClick={carregarDados} className="p-2 border rounded-lg hover:bg-gray-50 transition-all">',
  '<button onClick={carregarDados} className="flex items-center justify-center rounded-lg border p-2 transition-all hover:bg-gray-50">',
  'refresh filtro mobile'
)
replaceOnce(
  '<button onClick={handleExport} className="px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm flex items-center gap-1.5 transition-all">',
  '<button onClick={handleExport} className="flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm transition-all hover:bg-gray-50 sm:py-1.5">',
  'export filtro mobile'
)

// Tabela mantém legibilidade por scroll horizontal
replaceOnce(
  '<div className="overflow-x-auto">\n            <table className="w-full">\n              <thead className="bg-gray-50 border-b sticky top-0">',
  '<div className="overflow-x-auto overscroll-x-contain">\n            <table className="w-full min-w-[1500px]">\n              <thead className="bg-gray-50 border-b sticky top-0">',
  'tabela guias mobile'
)

fs.writeFileSync(path, source)
console.log('Guias da Conciliação adaptada para mobile')
