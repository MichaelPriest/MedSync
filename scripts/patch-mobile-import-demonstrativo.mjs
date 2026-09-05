import fs from 'node:fs'

const path = 'src/pages/app/ImportarDemonstrativo.jsx'
let source = fs.readFileSync(path, 'utf8')

const replaceOnce = (from, to, label) => {
  if (source.includes(to)) return
  if (!source.includes(from)) throw new Error(`Patch mobile Importação não encontrou: ${label}`)
  source = source.replace(from, to)
}

replaceOnce(
  '  Circle, CircleCheck, CircleAlert, XCircle,',
  '  Circle, XCircle,',
  'imports Lucide inválidos'
)

replaceOnce(
  '      <div className="px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-sky-50 to-indigo-50">\n        <div className="flex items-center justify-between">',
  '      <div className="px-4 py-4 border-b border-gray-100 bg-gradient-to-r from-sky-50 to-indigo-50 sm:px-6">\n        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">',
  'cabeçalho progresso'
)
replaceOnce(
  '          <div className="flex items-center gap-3">\n            <span className="text-sm font-medium text-sky-600">{Math.round(progress)}%</span>\n            <div className="w-32 h-2 bg-gray-200 rounded-full overflow-hidden">',
  '          <div className="flex w-full items-center gap-3 sm:w-auto">\n            <span className="text-sm font-medium text-sky-600">{Math.round(progress)}%</span>\n            <div className="h-2 flex-1 bg-gray-200 rounded-full overflow-hidden sm:w-32 sm:flex-none">',
  'barra progresso mobile'
)
replaceOnce(
  '      <div className="p-4 grid grid-cols-4 gap-3 border-b border-gray-100">',
  '      <div className="grid grid-cols-2 gap-3 border-b border-gray-100 p-4 sm:grid-cols-4">',
  'métricas progresso'
)

replaceOnce(
  '        className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition"',
  '        className="w-full flex flex-col gap-3 p-4 text-left hover:bg-gray-50 transition sm:flex-row sm:items-center sm:justify-between"',
  'preview arquivo cabeçalho'
)
replaceOnce(
  '        <div className="flex items-center gap-3">\n          {expanded ? <ChevronDown',
  '        <div className="flex w-full min-w-0 items-center gap-3 sm:w-auto">\n          {expanded ? <ChevronDown',
  'preview arquivo identificação'
)
replaceOnce(
  '        <div className="flex items-center gap-3">\n          {dados.tipo === \'DEMONSTRATIVO_PAGAMENTO\' ?',
  '        <div className="flex w-full items-center justify-between gap-3 sm:w-auto sm:justify-end">\n          {dados.tipo === \'DEMONSTRATIVO_PAGAMENTO\' ?',
  'preview arquivo valores'
)
replaceOnce(
  '            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">',
  '            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">',
  'dados demonstrativo mobile'
)
replaceOnce(
  '              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">',
  '              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">',
  'dados bancários mobile'
)
replaceOnce(
  '            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">',
  '            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">',
  'resumo financeiro preview mobile'
)

replaceOnce(
  '      <div className="bg-white border-b border-gray-100 px-6 py-4 sticky top-0 z-10 shadow-sm">\n        <div className="flex items-center justify-between max-w-[90%] mx-auto">',
  '      <div className="sticky top-0 z-10 border-b border-gray-100 bg-white px-4 py-3 shadow-sm sm:px-6 sm:py-4">\n        <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">',
  'cabeçalho página mobile'
)
replaceOnce(
  '          <div className="flex items-center gap-3">\n            <Link to="/conciliacao"',
  '          <div className="flex min-w-0 items-start gap-2 sm:items-center sm:gap-3">\n            <Link to="/conciliacao"',
  'título página mobile'
)
replaceOnce(
  '              <h1 className="text-2xl font-bold bg-gradient-to-r from-sky-700 to-indigo-700 bg-clip-text text-transparent flex items-center gap-2">',
  '              <h1 className="flex items-center gap-2 bg-gradient-to-r from-sky-700 to-indigo-700 bg-clip-text text-xl font-bold leading-tight text-transparent sm:text-2xl">',
  'título responsivo'
)
replaceOnce(
  '              <p className="text-sm text-gray-500 mt-1">\n                Processamento automático de múltiplos XML TISS - DEMONSTRATIVO_PAGAMENTO\n              </p>',
  '              <p className="mt-1 text-xs text-gray-500 sm:text-sm">\n                Processamento automático de múltiplos XML TISS - DEMONSTRATIVO_PAGAMENTO\n              </p>',
  'subtítulo responsivo'
)
replaceOnce(
  '      <div className="p-6">\n        <div className="max-w-[90%] mx-auto">',
  '      <div className="p-3 sm:p-6">\n        <div className="mx-auto w-full max-w-7xl">',
  'container página mobile'
)
replaceOnce(
  '            <div className="px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white flex items-center justify-between">',
  '            <div className="flex flex-col gap-3 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">',
  'cabeçalho painel upload'
)
replaceOnce(
  '            <div className="p-6 space-y-6">',
  '            <div className="space-y-5 p-4 sm:space-y-6 sm:p-6">',
  'conteúdo painel upload'
)
replaceOnce(
  '                className={`border-2 border-dashed rounded-xl p-12 text-center transition-all ${',
  '                className={`border-2 border-dashed rounded-xl p-6 text-center transition-all sm:p-12 ${',
  'dropzone mobile'
)
replaceOnce(
  '                    <CheckCircle className="w-20 h-20 mx-auto mb-4 text-emerald-500" />',
  '                    <CheckCircle className="mx-auto mb-4 h-14 w-14 text-emerald-500 sm:h-20 sm:w-20" />',
  'ícone conclusão mobile'
)
replaceOnce(
  '                    <FolderSync className="w-20 h-20 text-gray-400 mx-auto mb-4" />',
  '                    <FolderSync className="mx-auto mb-4 h-14 w-14 text-gray-400 sm:h-20 sm:w-20" />',
  'ícone upload mobile'
)
replaceOnce(
  '                      className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl cursor-pointer hover:from-sky-600 hover:to-indigo-600 transition shadow-md font-medium text-base"',
  '                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 px-6 py-3 text-base font-medium text-white shadow-md transition hover:from-sky-600 hover:to-indigo-600 sm:w-auto"',
  'botão selecionar mobile'
)
replaceOnce(
  '                          className={`flex items-center justify-between p-4 rounded-lg border transition-all duration-500 ${',
  '                          className={`flex flex-col gap-3 rounded-lg border p-4 transition-all duration-500 sm:flex-row sm:items-center sm:justify-between ${',
  'arquivo selecionado mobile'
)
replaceOnce(
  '                          <div className="flex items-center gap-4 flex-1 min-w-0">',
  '                          <div className="flex w-full min-w-0 flex-1 items-center gap-3 sm:gap-4">',
  'conteúdo arquivo mobile'
)

replaceOnce(
  '              <div className="p-6 bg-gradient-to-r from-sky-50 to-indigo-50 rounded-xl border border-sky-100">\n                <div className="flex items-start gap-4">',
  '              <div className="rounded-xl border border-sky-100 bg-gradient-to-r from-sky-50 to-indigo-50 p-4 sm:p-6">\n                <div className="flex flex-col gap-4 sm:flex-row sm:items-start">',
  'card explicativo mobile'
)
replaceOnce(
  '              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">',
  '              <div className="flex flex-col-reverse gap-3 border-t border-gray-100 pt-4 sm:flex-row sm:justify-end">',
  'ações finais mobile'
)
replaceOnce(
  '                  className="px-6 py-3 border border-gray-200 rounded-xl hover:bg-gray-50 text-gray-700 transition font-medium"',
  '                  className="w-full rounded-xl border border-gray-200 px-6 py-3 text-center font-medium text-gray-700 transition hover:bg-gray-50 sm:w-auto"',
  'cancelar mobile'
)
replaceOnce(
  '                  className="px-8 py-3 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl hover:from-emerald-600 hover:to-teal-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition shadow-md font-medium text-base"',
  '                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-8 py-3 text-base font-medium text-white shadow-md transition hover:from-emerald-600 hover:to-teal-600 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"',
  'processar mobile'
)
replaceOnce(
  '              <div className="px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white">',
  '              <div className="border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white px-4 py-4 sm:px-6">',
  'cabeçalho resumo final'
)
replaceOnce(
  '              <div className="p-6">\n                <div className="grid grid-cols-2 md:grid-cols-5 gap-4">',
  '              <div className="p-4 sm:p-6">\n                <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-5">',
  'resumo final mobile'
)
replaceOnce(
  '                <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mt-4">',
  '                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 md:grid-cols-5">',
  'valores resumo final mobile'
)

fs.writeFileSync(path, source)
console.log('Responsividade da Importação de Demonstrativos aplicada')
