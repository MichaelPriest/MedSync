import fs from 'node:fs'

const path = 'src/pages/Notificacoes.jsx'
let source = fs.readFileSync(path, 'utf8')

const replaceOnce = (from, to, label) => {
  if (source.includes(to)) return
  if (!source.includes(from)) throw new Error(`Patch Notificações não encontrou: ${label}`)
  source = source.replace(from, to)
}

replaceOnce(
  '<div className="p-8 lg:p-10">\n        <div className="max-w-7xl mx-auto">',
  '<div className="px-3 py-4 sm:p-6 lg:p-10">\n        <div className="mx-auto max-w-7xl">',
  'container principal mobile'
)
replaceOnce(
  '<div className="mb-8">\n            <div className="flex items-center justify-between flex-wrap gap-4">',
  '<div className="mb-6 sm:mb-8">\n            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">',
  'header mobile'
)
replaceOnce(
  '<div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl flex items-center justify-center shadow-lg">',
  '<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 shadow-lg sm:h-12 sm:w-12 sm:rounded-2xl">',
  'ícone header mobile'
)
replaceOnce(
  '<h1 className="text-3xl lg:text-4xl font-bold bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-transparent">',
  '<h1 className="bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-2xl font-bold text-transparent sm:text-3xl lg:text-4xl">',
  'título mobile'
)
replaceOnce(
  '<div className="flex gap-3">\n                <button',
  '<div className="flex w-full gap-2 sm:w-auto sm:gap-3">\n                <button',
  'ações header mobile'
)
replaceOnce(
  'className="px-4 py-2.5 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-all duration-200 text-sm font-medium text-gray-700 flex items-center gap-2 shadow-sm"',
  'className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm font-medium text-gray-700 shadow-sm transition-all duration-200 hover:bg-gray-50 sm:flex-none sm:px-4"',
  'botão estatísticas mobile'
)

replaceOnce(
  '<div className="group bg-white rounded-2xl p-6 shadow-sm hover:shadow-md transition-all duration-300 border border-gray-100">',
  '<div className="group rounded-2xl border border-gray-100 bg-white p-4 shadow-sm transition-all duration-300 hover:shadow-md sm:p-6">',
  'stat card padding mobile'
)
replaceOnce(
  '<p className="text-3xl font-bold text-gray-900">{value}</p>',
  '<p className="text-2xl font-bold text-gray-900 sm:text-3xl">{value}</p>',
  'stat card valor mobile'
)
replaceOnce(
  '<div className={`w-12 h-12 rounded-xl bg-${color}-100 flex items-center justify-center group-hover:scale-110 transition-transform`}>',
  '<div className={`flex h-10 w-10 items-center justify-center rounded-xl bg-${color}-100 transition-transform group-hover:scale-110 sm:h-12 sm:w-12`}>',
  'stat card ícone mobile'
)
replaceOnce(
  '<div className="grid grid-cols-2 lg:grid-cols-4 gap-5 mb-8">',
  '<div className="mb-6 grid grid-cols-2 gap-3 sm:gap-5 lg:mb-8 lg:grid-cols-4">',
  'stats grid mobile'
)

replaceOnce(
  '<div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 mb-6">',
  '<div className="mb-6 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-5">',
  'filtros card mobile'
)
replaceOnce(
  '<div className="flex gap-2 bg-gray-100 p-1 rounded-xl">',
  '<div className="grid w-full grid-cols-3 gap-1 rounded-xl bg-gray-100 p-1 sm:flex sm:w-auto sm:gap-2">',
  'segmento status mobile'
)
replaceOnce(
  'className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${',
  'className={`whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-medium transition-all sm:px-4 sm:text-sm ${',
  'botões status mobile'
)
replaceOnce(
  '<div className="flex items-center gap-3">\n                {/* Tipo Filter */}',
  '<div className="grid w-full grid-cols-1 gap-2 sm:flex sm:w-auto sm:items-center sm:gap-3">\n                {/* Tipo Filter */}',
  'filtros selects mobile'
)
replaceOnce(
  'className="px-3 py-2 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"',
  'className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 sm:w-auto"',
  'select tipo mobile'
)
replaceOnce(
  'className="px-3 py-2 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"',
  'className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 sm:w-auto"',
  'select prioridade mobile'
)
replaceOnce(
  'className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-medium transition-all duration-200 flex items-center gap-2 shadow-sm"',
  'className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition-all duration-200 hover:bg-blue-700 sm:w-auto"',
  'aplicar filtros mobile'
)
replaceOnce(
  '<div className="flex items-center gap-3 mt-4 pt-4 border-t border-gray-100">',
  '<div className="mt-4 flex flex-col gap-2 border-t border-gray-100 pt-4 sm:flex-row sm:items-center sm:gap-3">',
  'ações rápidas mobile'
)
replaceOnce(
  'className="text-sm text-blue-600 hover:text-blue-700 flex items-center gap-1"',
  'className="flex w-full items-center gap-1 text-sm text-blue-600 hover:text-blue-700 sm:w-auto"',
  'marcar todas mobile'
)
replaceOnce(
  'className="text-sm text-rose-600 hover:text-rose-700 flex items-center gap-1"',
  'className="flex w-full items-center gap-1 text-sm text-rose-600 hover:text-rose-700 sm:w-auto"',
  'limpar antigas mobile'
)

replaceOnce(
  '<div className="flex flex-col items-center justify-center py-20">',
  '<div className="flex flex-col items-center justify-center py-14 sm:py-20">',
  'loading mobile'
)
replaceOnce(
  '<div className="text-center py-20">',
  '<div className="px-4 py-14 text-center sm:py-20">',
  'empty state mobile'
)
replaceOnce(
  '<div className="p-6">\n                      <div className="flex items-start gap-4">',
  '<div className="p-4 sm:p-6">\n                      <div className="flex items-start gap-3 sm:gap-4">',
  'item notificação mobile'
)
replaceOnce(
  '<div className={`p-3 rounded-xl ${getBgPorTipo(notif.tipo)} transition-transform group-hover:scale-105`}>',
  '<div className={`shrink-0 rounded-xl p-2.5 ${getBgPorTipo(notif.tipo)} transition-transform group-hover:scale-105 sm:p-3`}>',
  'ícone notificação mobile'
)
replaceOnce(
  '<div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">',
  '<div className="flex shrink-0 items-center gap-1 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100">',
  'ações toque sempre visíveis'
)
replaceOnce(
  '<div className="mt-3 ml-16">',
  '<div className="mt-3 sm:ml-16">',
  'ação admin mobile'
)
replaceOnce(
  '<div className="mt-6 flex items-center justify-between text-sm">',
  '<div className="mt-6 flex flex-col gap-2 text-sm sm:flex-row sm:items-center sm:justify-between">',
  'footer mobile'
)
replaceOnce(
  '<div className="flex items-center gap-2">\n                <Sparkles',
  '<div className="flex items-start gap-2 sm:items-center">\n                <Sparkles',
  'footer retenção mobile'
)

fs.writeFileSync(path, source)
console.log('Central de Notificações adaptada para mobile')
