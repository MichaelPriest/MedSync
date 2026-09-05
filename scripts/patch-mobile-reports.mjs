import fs from 'node:fs'

const appPath = 'src/pages/app/Relatorios.jsx'
const saasPath = 'src/pages/saas/relatorios.jsx'
let app = fs.readFileSync(appPath, 'utf8')
let saas = fs.readFileSync(saasPath, 'utf8')

const replaceApp = (from, to, label) => {
  if (app.includes(to)) return
  if (!app.includes(from)) throw new Error(`Patch Relatórios não encontrou: ${label}`)
  app = app.replace(from, to)
}

replaceApp(
  '<div className="relative" ref={seletorRef}>',
  '<div className="relative w-full sm:w-auto" ref={seletorRef}>',
  'seletor de colunas responsivo'
)
replaceApp(
  'className="px-3 py-2 text-sm border border-gray-200 rounded-xl hover:bg-gray-50 flex items-center gap-2 transition bg-white shadow-sm"',
  'className="flex w-full items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm shadow-sm transition hover:bg-gray-50 sm:w-auto"',
  'botão seletor de colunas'
)
replaceApp(
  'className="absolute right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg p-3 z-30 min-w-[220px] max-h-[350px] overflow-y-auto"',
  'className="absolute right-0 z-30 mt-1 max-h-[350px] w-[min(280px,calc(100vw-2rem))] overflow-y-auto rounded-xl border border-gray-200 bg-white p-3 shadow-lg"',
  'dropdown seletor mobile'
)
replaceApp(
  '<div className="relative inline-block">\n      <span onMouseEnter',
  '<div className="relative inline-block shrink-0">\n      <span onMouseEnter',
  'tooltip exportação não encolher'
)
replaceApp(
  '<div className="text-center mb-6 pb-4 border-b border-gray-100">',
  '<div className="mb-6 border-b border-gray-100 pb-4 text-center">',
  'header relatório base'
)
replaceApp(
  '<h2 className="text-2xl font-bold bg-gradient-to-r from-gray-900 to-gray-600 bg-clip-text text-transparent">{title}</h2>',
  '<h2 className="bg-gradient-to-r from-gray-900 to-gray-600 bg-clip-text text-xl font-bold text-transparent sm:text-2xl">{title}</h2>',
  'título report responsivo'
)
replaceApp(
  '<div className="flex justify-center gap-4 mt-2 text-xs text-gray-400">',
  '<div className="mt-2 flex flex-col items-center justify-center gap-1 text-xs text-gray-400 sm:flex-row sm:gap-4">',
  'metadados report mobile'
)
replaceApp(
  '<div className="px-5 py-4 border-b bg-gradient-to-r from-gray-50 to-white">',
  '<div className="border-b bg-gradient-to-r from-gray-50 to-white px-4 py-4 sm:px-5">',
  'toolbar tabela padding'
)
replaceApp(
  '<div className="flex items-center gap-2 flex-wrap">\n            <SeletorColunas',
  '<div className="grid w-full grid-cols-1 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">\n            <SeletorColunas',
  'controles tabela mobile'
)
replaceApp(
  '<div className="overflow-x-auto">\n        <table className="w-full">',
  '<div className="overflow-x-auto overscroll-x-contain">\n        <table className="w-full min-w-[760px]">',
  'tabela detalhada rolável'
)
replaceApp(
  '<div className="bg-white rounded-xl border border-gray-100 p-5 mb-6 shadow-sm">',
  '<div className="mb-6 rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:p-5">',
  'filterbar padding'
)
replaceApp(
  '<div className="grid grid-cols-1 md:grid-cols-8 gap-4">',
  '<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-8">',
  'filterbar grid responsivo'
)

const sevenColFrom = '<div className="grid grid-cols-1 md:grid-cols-7 gap-4 mb-6">'
const sevenColTo = '<div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-7">'
let sevenCount = 0
while (app.includes(sevenColFrom)) {
  app = app.replace(sevenColFrom, sevenColTo)
  sevenCount += 1
}
if (sevenCount === 0 && !app.includes(sevenColTo)) throw new Error('Patch Relatórios não encontrou grids KPI de 7 colunas')

replaceApp(
  '<div className="bg-white border-b border-gray-100 py-4 px-0 sticky top-0 z-10 shadow-sm">\n        <div className="px-6">',
  '<div className="sticky top-0 z-10 border-b border-gray-100 bg-white px-4 py-3 shadow-sm sm:px-6 sm:py-4">\n        <div>',
  'cabeçalho página relatórios'
)
replaceApp(
  '<h1 className="text-2xl font-bold bg-gradient-to-r from-blue-700 to-indigo-700 bg-clip-text text-transparent flex items-center gap-2">',
  '<h1 className="flex items-center gap-2 bg-gradient-to-r from-blue-700 to-indigo-700 bg-clip-text text-xl font-bold text-transparent sm:text-2xl">',
  'título página relatórios'
)
replaceApp(
  '<p className="text-sm text-gray-500 mt-1">Gere relatórios detalhados do sistema com seleção de colunas</p>',
  '<p className="mt-1 text-xs text-gray-500 sm:text-sm">Gere relatórios detalhados do sistema com seleção de colunas</p>',
  'subtítulo página relatórios'
)
replaceApp(
  '<div className="py-6 px-0">\n        <div className="max-w-full mx-auto px-0">',
  '<div className="px-3 py-4 sm:px-6 sm:py-6">\n        <div className="mx-auto w-full max-w-[1600px]">',
  'container relatórios mobile'
)
replaceApp(
  '<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-6">',
  '<div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">',
  'cards tipos relatório'
)
replaceApp(
  '<div className="bg-white rounded-xl border border-gray-100 mb-4 p-4 flex items-center justify-between sticky top-0 z-10 shadow-md">',
  '<div className="sticky top-0 z-10 mb-4 flex flex-col gap-3 rounded-xl border border-gray-100 bg-white p-3 shadow-md sm:flex-row sm:items-center sm:justify-between sm:p-4">',
  'toolbar preview mobile'
)
replaceApp(
  '<div className="flex items-center gap-2">\n                  <CustomTooltip content="Exportar CSV">',
  '<div className="flex w-full items-center gap-2 overflow-x-auto pb-1 scrollbar-none sm:w-auto sm:overflow-visible sm:pb-0">\n                  <CustomTooltip content="Exportar CSV">',
  'ações exportação roláveis'
)
replaceApp(
  '<div ref={previewRef} className="bg-white rounded-xl border border-gray-100 p-6 shadow-sm">',
  '<div ref={previewRef} className="rounded-xl border border-gray-100 bg-white p-3 shadow-sm sm:p-6">',
  'preview padding mobile'
)

if (!saas.includes('HandCoins')) {
  // already fixed
} else {
  saas = saas.replace('  LayoutGrid, Wallet, BadgeCheck, HandCoins\n', '  LayoutGrid, Wallet, BadgeCheck\n')
  if (saas.includes('HandCoins')) throw new Error('HandCoins permaneceu após correção')
}

fs.writeFileSync(appPath, app)
fs.writeFileSync(saasPath, saas)
console.log(`Relatórios mobile atualizados; ${sevenCount} grid(s) KPI de 7 colunas ajustados`)
