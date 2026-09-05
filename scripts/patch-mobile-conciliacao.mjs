import fs from 'node:fs'

const path = 'src/pages/app/Conciliacao.jsx'
let source = fs.readFileSync(path, 'utf8')

const replaceOnce = (from, to, label) => {
  if (source.includes(to)) return
  if (!source.includes(from)) throw new Error(`Patch mobile Conciliações não encontrou: ${label}`)
  source = source.replace(from, to)
}

replaceOnce(
  "  const [viewMode, setViewMode] = useState(() => localStorage.getItem(STORAGE_KEYS.VIEW_MODE) || 'table')",
  `  const [viewMode, setViewMode] = useState(() => {\n    const saved = localStorage.getItem(STORAGE_KEYS.VIEW_MODE)\n    if (typeof window !== 'undefined' && window.innerWidth < 768 && (!saved || saved === 'table')) return 'convenio'\n    return saved || 'table'\n  })`,
  'modo mobile padrão'
)

replaceOnce(
  '    <div className="absolute z-50 w-80 bg-white rounded-xl shadow-2xl border border-gray-200 p-4 animate-fadeIn"',
  '    <div className="absolute z-50 w-[min(20rem,calc(100vw-2rem))] bg-white rounded-xl shadow-2xl border border-gray-200 p-4 animate-fadeIn"',
  'quick view responsiva'
)

replaceOnce(
  '          <div className="p-4 bg-gradient-to-r from-gray-50 to-white cursor-pointer hover:bg-gray-50 transition flex items-center justify-between"',
  '          <div className="p-4 bg-gradient-to-r from-gray-50 to-white cursor-pointer hover:bg-gray-50 transition flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"',
  'cabeçalho visão convênio'
)

replaceOnce(
  '            <div className="text-right">\n              <p className="text-sm text-gray-500">Total Faturado</p>',
  '            <div className="w-full text-left sm:w-auto sm:text-right">\n              <p className="text-sm text-gray-500">Total Faturado</p>',
  'total faturado mobile'
)

replaceOnce(
  '              <div className="grid grid-cols-4 gap-4 mb-4 pb-4 border-b border-gray-100">',
  '              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4 mb-4 pb-4 border-b border-gray-100">',
  'métricas convênio mobile'
)

replaceOnce(
  '                  <div key={conc.id} className={`flex items-center justify-between p-3 rounded-xl cursor-pointer hover:bg-gray-100 transition ${conc.data_pagamento_realizada ? \'bg-emerald-50/50\' : \'bg-gray-50\'}`}',
  '                  <div key={conc.id} className={`flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between p-3 rounded-xl cursor-pointer hover:bg-gray-100 transition ${conc.data_pagamento_realizada ? \'bg-emerald-50/50\' : \'bg-gray-50\'}`}',
  'item convênio mobile'
)

replaceOnce(
  '                    <div className="text-right">\n                      <p className="font-semibold text-gray-900">',
  '                    <div className="w-full text-left sm:w-auto sm:text-right">\n                      <p className="font-semibold text-gray-900">',
  'valor item mobile'
)

replaceOnce(
  '      <div className="bg-white border-b border-gray-100 px-6 py-4 sticky top-0 z-10 shadow-sm">\n        <div className="flex items-center justify-between">',
  '      <div className="bg-white border-b border-gray-100 px-4 py-3 sm:px-6 sm:py-4 sticky top-0 z-10 shadow-sm">\n        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">',
  'header responsivo'
)

replaceOnce(
  '            <p className="text-sm text-gray-500 mt-1 flex items-center gap-2">',
  '            <p className="hidden text-sm text-gray-500 mt-1 items-center gap-2 sm:flex">',
  'ocultar atalhos teclado mobile'
)

replaceOnce(
  '          <div className="flex items-center gap-3">\n            <button onClick={() => setTourAberto(true)}',
  '          <div className="flex w-full items-center gap-2 sm:w-auto sm:gap-3">\n            <button onClick={() => setTourAberto(true)}',
  'ações header mobile'
)

replaceOnce(
  '            <button onClick={() => navigate(\'/conciliacao/nova\')} className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl hover:from-emerald-600 hover:to-teal-600 transition shadow-md font-medium">',
  '            <button onClick={() => navigate(\'/conciliacao/nova\')} className="flex flex-1 items-center justify-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl hover:from-emerald-600 hover:to-teal-600 transition shadow-md font-medium sm:flex-none">',
  'botão nova mobile'
)

replaceOnce(
  '      <div className="p-6">',
  '      <div className="p-3 sm:p-6">',
  'padding conteúdo mobile'
)

replaceOnce(
  '          <div className="flex flex-wrap items-center gap-3">\n            <div className="relative flex-1 min-w-[250px]">',
  '          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">\n            <div className="relative w-full flex-1 sm:min-w-[250px]">',
  'busca mobile'
)

replaceOnce(
  '            <div className="filter-buttons flex flex-wrap gap-2">',
  '            <div className="filter-buttons grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">',
  'botões filtro mobile'
)

replaceOnce(
  '        <div className="view-mode-buttons flex gap-2 mb-4">',
  '        <div className="view-mode-buttons -mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1 scrollbar-none">',
  'modos visualização roláveis'
)

replaceOnce(
  '            <button key={mode} onClick={() => setViewMode(mode)} className={`p-2 px-4 rounded-xl text-sm transition ${viewMode === mode ?',
  '            <button key={mode} onClick={() => setViewMode(mode)} className={`shrink-0 p-2 px-4 rounded-xl text-sm transition ${viewMode === mode ?',
  'botões visualização sem encolher'
)

replaceOnce(
  '          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[85vh] overflow-hidden mx-4">',
  '          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[calc(100dvh-2rem)] overflow-hidden mx-3 sm:mx-4">',
  'modal altura mobile'
)

for (let i = 0; i < 3; i += 1) {
  const from = '<div className="grid grid-cols-2 gap-4 mb-5">'
  const to = '<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 mb-5">'
  if (source.includes(from)) source = source.replace(from, to)
}

replaceOnce(
  '                  <div className="grid grid-cols-2 gap-4">',
  '                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">',
  'valores modal mobile'
)

replaceOnce(
  '              <div className="p-6 overflow-y-auto max-h-[calc(85vh-70px)]">',
  '              <div className="p-4 sm:p-6 overflow-y-auto max-h-[calc(100dvh-10rem)]">',
  'conteúdo modal mobile'
)

fs.writeFileSync(path, source)
console.log('Responsividade de Conciliações aplicada')
