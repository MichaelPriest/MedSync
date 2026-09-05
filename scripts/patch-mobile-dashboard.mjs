import fs from 'node:fs'

const path = 'src/pages/app/Dashboard.jsx'
let source = fs.readFileSync(path, 'utf8')

const replaceOnce = (from, to, label) => {
  if (source.includes(to)) return
  if (!source.includes(from)) throw new Error(`Patch Dashboard não encontrou: ${label}`)
  source = source.replace(from, to)
}

replaceOnce(
  '<div className="flex flex-wrap items-center gap-3 bg-white p-2 rounded-xl border border-gray-200 shadow-sm">',
  '<div className="grid w-full grid-cols-1 gap-2 rounded-xl border border-gray-200 bg-white p-3 shadow-sm sm:flex sm:flex-wrap sm:items-center sm:gap-3 sm:p-2">',
  'filtro mês ano mobile'
)
replaceOnce(
  '<div className="flex items-center gap-2 px-3">\n        <Calendar',
  '<div className="flex items-center gap-2 px-1 sm:px-3">\n        <Calendar',
  'rótulo período mobile'
)
replaceOnce(
  'className="px-4 py-1.5 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-lg text-sm hover:from-sky-600 hover:to-indigo-600 flex items-center gap-2 transition shadow-sm"',
  'className="flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-sky-500 to-indigo-500 px-4 py-2 text-sm text-white shadow-sm transition hover:from-sky-600 hover:to-indigo-600 sm:py-1.5"',
  'botão filtrar touch'
)

replaceOnce(
  'className={`${bgColor} border border-${color}-200 rounded-xl p-5 animate-pulse`}',
  'className={`${bgColor} border border-${color}-200 rounded-xl p-3 animate-pulse sm:p-5`}',
  'skeleton quick stat mobile'
)
replaceOnce(
  'className={`${bgColor} border border-${color}-200 rounded-xl p-5 cursor-pointer transition-all duration-200 transform hover:scale-[1.02] hover:shadow-lg`}',
  'className={`${bgColor} border border-${color}-200 rounded-xl p-3 cursor-pointer transition-all duration-200 transform hover:scale-[1.02] hover:shadow-lg sm:p-5`}',
  'quick stat padding mobile'
)
replaceOnce(
  '<p className="text-3xl font-bold text-gray-900 mt-2">{value}</p>',
  '<p className="mt-2 text-2xl font-bold text-gray-900 sm:text-3xl">{value}</p>',
  'quick stat valor mobile'
)
replaceOnce(
  '<div className={`p-3 rounded-xl bg-gradient-to-r ${gradient} shadow-md`}>\n          <Icon className="w-5 h-5 text-white" />',
  '<div className={`rounded-xl bg-gradient-to-r ${gradient} p-2 shadow-md sm:p-3`}>\n          <Icon className="w-5 h-5 text-white" />',
  'quick stat ícone mobile'
)
replaceOnce(
  '<div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-all">',
  '<div className="rounded-xl border border-gray-100 bg-white p-3 shadow-sm transition-all hover:shadow-md sm:p-5">',
  'metric card padding mobile'
)
replaceOnce(
  '<p className="text-2xl font-bold text-gray-900 mt-1">\n        {prefix}{typeof value === \'number\' ? value.toLocaleString(\'pt-BR\') : value}{suffix}\n      </p>',
  '<p className="mt-1 break-words text-lg font-bold text-gray-900 sm:text-2xl">\n        {prefix}{typeof value === \'number\' ? value.toLocaleString(\'pt-BR\') : value}{suffix}\n      </p>',
  'metric card valor mobile'
)

replaceOnce(
  '<div className="overflow-x-auto">\n      <table className="w-full">',
  '<div className="overflow-x-auto overscroll-x-contain">\n      <table className="w-full min-w-[680px]">',
  'últimas conciliações legíveis'
)

replaceOnce(
  '<div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden mx-4 animate-scaleIn">',
  '<div className="mx-3 w-full max-w-4xl max-h-[calc(100dvh-2rem)] overflow-hidden rounded-2xl bg-white shadow-2xl animate-scaleIn sm:mx-4">',
  'modal geral viewport mobile'
)
replaceOnce(
  '<div className="flex items-center justify-between p-5 border-b bg-gradient-to-r from-sky-500 to-indigo-500">\n          <h2 className="text-xl font-bold text-white">{title}</h2>',
  '<div className="flex items-start justify-between gap-2 border-b bg-gradient-to-r from-sky-500 to-indigo-500 p-4 sm:items-center sm:p-5">\n          <h2 className="text-lg font-bold text-white sm:text-xl">{title}</h2>',
  'modal geral header mobile'
)
replaceOnce(
  '<div className="p-6 overflow-y-auto max-h-[calc(90vh-80px)]">\n          {children}',
  '<div className="max-h-[calc(100dvh-7rem)] overflow-y-auto p-4 sm:p-6">\n          {children}',
  'modal geral conteúdo mobile'
)

replaceOnce(
  '<div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden mx-4 animate-scaleIn">',
  '<div className="mx-3 w-full max-w-2xl max-h-[calc(100dvh-2rem)] overflow-hidden rounded-2xl bg-white shadow-2xl animate-scaleIn sm:mx-4">',
  'modal conciliação viewport mobile'
)
replaceOnce(
  '<div className="flex items-center justify-between p-5 border-b bg-gradient-to-r from-sky-500 to-indigo-500">\n          <div>\n            <h2 className="text-xl font-bold text-white">Detalhes da Conciliação</h2>',
  '<div className="flex items-start justify-between gap-2 border-b bg-gradient-to-r from-sky-500 to-indigo-500 p-4 sm:items-center sm:p-5">\n          <div className="min-w-0">\n            <h2 className="text-lg font-bold text-white sm:text-xl">Detalhes da Conciliação</h2>',
  'modal conciliação header mobile'
)
replaceOnce(
  '<div className="flex items-center gap-2">\n            <PrintPDFButton',
  '<div className="flex shrink-0 items-center gap-1 sm:gap-2">\n            <PrintPDFButton',
  'ações modal conciliação'
)
replaceOnce(
  '<div className="p-6 overflow-y-auto max-h-[calc(90vh-100px)]">',
  '<div className="max-h-[calc(100dvh-10rem)] overflow-y-auto p-4 sm:p-6">',
  'conteúdo modal conciliação'
)
replaceOnce(
  '<div className="grid grid-cols-2 gap-4 mb-6">\n                <div className="bg-gray-50 p-4 rounded-xl">',
  '<div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">\n                <div className="bg-gray-50 p-4 rounded-xl">',
  'unidade convênio modal'
)
replaceOnce(
  '<div className="grid grid-cols-3 gap-4 mb-6">',
  '<div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">',
  'datas modal mobile'
)
replaceOnce(
  '<div className="grid grid-cols-3 gap-3 text-center">',
  '<div className="grid grid-cols-1 gap-3 text-center sm:grid-cols-3">',
  'resumo guias modal'
)
replaceOnce(
  '<div className="p-5 border-t bg-gray-50 flex justify-end gap-3 rounded-b-2xl">',
  '<div className="flex flex-col-reverse gap-2 rounded-b-2xl border-t bg-gray-50 p-4 sm:flex-row sm:justify-end sm:gap-3 sm:p-5">',
  'footer modal mobile'
)
replaceOnce(
  'className="px-4 py-2 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl hover:from-sky-600 hover:to-indigo-600 transition flex items-center gap-2 shadow-sm"',
  'className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 px-4 py-2 text-white shadow-sm transition hover:from-sky-600 hover:to-indigo-600 sm:w-auto"',
  'ação completa modal mobile'
)
replaceOnce(
  'className="px-4 py-2 border border-gray-200 text-gray-700 rounded-xl hover:bg-white transition"',
  'className="w-full rounded-xl border border-gray-200 px-4 py-2 text-gray-700 transition hover:bg-white sm:w-auto"',
  'fechar modal mobile'
)

replaceOnce(
  '<div className="p-6 lg:p-8 bg-gradient-to-br from-gray-50 to-gray-100 min-h-screen">',
  '<div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-3 sm:p-6 lg:p-8">',
  'padding dashboard mobile'
)
replaceOnce(
  '<div className="mb-8">\n        <div className="flex items-center justify-between flex-wrap gap-4">',
  '<div className="mb-6 sm:mb-8">\n        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">',
  'header dashboard mobile'
)
replaceOnce(
  '<h1 className="text-3xl lg:text-4xl font-bold bg-gradient-to-r from-sky-700 to-indigo-700 bg-clip-text text-transparent flex items-center gap-2">',
  '<h1 className="flex items-center gap-2 bg-gradient-to-r from-sky-700 to-indigo-700 bg-clip-text text-2xl font-bold text-transparent sm:text-3xl lg:text-4xl">',
  'título dashboard mobile'
)
replaceOnce(
  '<div className="flex items-center gap-3">\n            <button \n              onClick={handleRefresh}',
  '<div className="flex w-full items-center gap-2 sm:w-auto sm:gap-3">\n            <button \n              onClick={handleRefresh}',
  'ações dashboard mobile'
)
replaceOnce(
  'className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl hover:from-sky-600 hover:to-indigo-600 transition shadow-md font-medium"',
  'className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 px-4 py-2 font-medium text-white shadow-md transition hover:from-sky-600 hover:to-indigo-600 sm:flex-none"',
  'exportar dashboard mobile'
)
replaceOnce(
  '<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">',
  '<div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5 lg:gap-4">',
  'quick stats duas colunas'
)
replaceOnce(
  '<div className="bg-gradient-to-r from-sky-600 to-indigo-700 rounded-2xl shadow-lg p-6 mb-6 text-white">\n        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">',
  '<div className="mb-6 rounded-2xl bg-gradient-to-r from-sky-600 to-indigo-700 p-4 text-white shadow-lg sm:p-6">\n        <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-6">',
  'resumo financeiro mobile'
)
replaceOnce(
  '<div className="flex items-center justify-end">\n            <div className="text-right">',
  '<div className="flex items-center justify-start md:justify-end">\n            <div className="text-left md:text-right">',
  'glosa resumo alinhamento'
)
replaceOnce(
  '<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-6">',
  '<div className="mb-6 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">',
  'métricas principais mobile'
)
replaceOnce(
  '<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">',
  '<div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">',
  'métricas avançadas mobile'
)

const cardFrom = 'className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6"'
const cardTo = 'className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6"'
let cardCount = 0
while (source.includes(cardFrom)) {
  source = source.replace(cardFrom, cardTo)
  cardCount += 1
}
if (cardCount === 0 && !source.includes(cardTo)) throw new Error('Patch Dashboard não encontrou cards p-6')

replaceOnce(
  '<div className="flex justify-between text-xs text-gray-500">\n                    <span>Ticket:',
  '<div className="flex flex-wrap justify-between gap-1 text-xs text-gray-500">\n                    <span>Ticket:',
  'performance convênio mobile'
)

fs.writeFileSync(path, source)
console.log(`Dashboard mobile atualizado; ${cardCount} card(s) com padding responsivo`)
