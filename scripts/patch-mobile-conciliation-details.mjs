import fs from 'node:fs'

const path = 'src/pages/app/DetalhesConciliacao.jsx'
let source = fs.readFileSync(path, 'utf8')

const replaceOnce = (from, to, label) => {
  if (source.includes(to)) return
  if (!source.includes(from)) throw new Error(`Patch Detalhes não encontrou: ${label}`)
  source = source.replace(from, to)
}

const replaceAll = (from, to, label) => {
  if (!source.includes(from)) {
    if (source.includes(to)) return
    throw new Error(`Patch Detalhes não encontrou: ${label}`)
  }
  source = source.split(from).join(to)
}

// Cards e anexos compartilhados
replaceOnce(
  'className={`bg-gradient-to-r ${gradient} border rounded-xl p-3 transition-all hover:shadow-md relative group`}',
  'className={`group relative rounded-xl border bg-gradient-to-r ${gradient} p-2.5 transition-all hover:shadow-md sm:p-3`}',
  'InfoCard compacto'
)
replaceOnce(
  '<p className="text-lg font-bold text-gray-900">{value}</p>',
  '<p className="break-words text-base font-bold text-gray-900 sm:text-lg">{value}</p>',
  'valor InfoCard responsivo'
)
replaceOnce(
  '<div className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center hover:border-sky-400 transition cursor-pointer bg-white">',
  '<div className="cursor-pointer rounded-xl border-2 border-dashed border-gray-300 bg-white p-4 text-center transition hover:border-sky-400 sm:p-6">',
  'dropzone anexo mobile'
)
replaceOnce(
  '<div className="flex gap-2 pt-2">\n            <button',
  '<div className="flex flex-col gap-2 pt-2 sm:flex-row">\n            <button',
  'ações upload mobile'
)
replaceOnce(
  'className="px-3 py-2 border border-gray-200 rounded-xl hover:bg-gray-100 text-sm transition"',
  'className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm transition hover:bg-gray-100 sm:w-auto"',
  'cancelar upload mobile'
)
replaceOnce(
  '<div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">',
  '<div className="flex shrink-0 items-center gap-1 opacity-100 transition md:opacity-0 md:group-hover:opacity-100">',
  'ações anexos touch'
)

// Pré-notas associadas
replaceOnce(
  'className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 cursor-pointer transition"',
  'className="flex cursor-pointer flex-col gap-2 rounded-lg bg-gray-50 p-3 transition hover:bg-gray-100 sm:flex-row sm:items-center sm:justify-between"',
  'pré-nota mobile'
)
replaceOnce(
  '<div className="text-right">\n                <p className="font-semibold text-gray-900 text-sm">\n                  R$ {(preNota.valor_cobrado || 0).toLocaleString',
  '<div className="text-left sm:text-right">\n                <p className="font-semibold text-gray-900 text-sm">\n                  R$ {(preNota.valor_cobrado || 0).toLocaleString',
  'valor pré-nota mobile'
)

// Cabeçalho principal
replaceOnce(
  '<div className="bg-gradient-to-r from-sky-600 to-indigo-700 text-white px-6 py-5">\n        <div className="flex items-start justify-between">',
  '<div className="bg-gradient-to-r from-sky-600 to-indigo-700 px-3 py-4 text-white sm:px-6 sm:py-5">\n        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">',
  'header principal mobile'
)
replaceOnce(
  '<div className="flex items-center gap-4 text-sm text-sky-100 ml-14">',
  '<div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-sky-100 sm:ml-14 sm:mt-0">',
  'metadados header mobile'
)
replaceOnce(
  '<div className="flex gap-2">\n            <div className="relative">\n              <button\n                onClick={() => setShowExportMenu(!showExportMenu)}',
  '<div className="grid w-full grid-cols-3 gap-2 sm:flex sm:w-auto">\n            <div className="relative">\n              <button\n                onClick={() => setShowExportMenu(!showExportMenu)}',
  'ações header mobile'
)
replaceOnce(
  'className="px-4 py-2 bg-white/20 rounded-xl hover:bg-white/30 text-sm flex items-center gap-2 transition backdrop-blur-sm font-medium"\n              >\n                <Download',
  'className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-white/20 px-2 py-2 text-sm font-medium backdrop-blur-sm transition hover:bg-white/30 sm:w-auto sm:px-4"\n              >\n                <Download',
  'exportar mobile'
)
replaceOnce(
  '<button onClick={handleCopyId} className="px-4 py-2 bg-white/20 rounded-xl hover:bg-white/30 text-sm flex items-center gap-2 transition backdrop-blur-sm font-medium">',
  '<button onClick={handleCopyId} className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-white/20 px-2 py-2 text-sm font-medium backdrop-blur-sm transition hover:bg-white/30 sm:w-auto sm:px-4">',
  'copiar id mobile'
)
replaceOnce(
  '<Link to={`/conciliacao/editar/${id}`} className="px-4 py-2 bg-white text-sky-700 rounded-xl hover:bg-sky-50 flex items-center gap-2 text-sm font-medium transition shadow-md">',
  '<Link to={`/conciliacao/editar/${id}`} className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-white px-2 py-2 text-sm font-medium text-sky-700 shadow-md transition hover:bg-sky-50 sm:w-auto sm:px-4">',
  'editar mobile'
)

// Resumo e abas
replaceOnce(
  '<div className="px-6 py-4 bg-white border-b border-gray-100">\n        <div className="grid grid-cols-2 lg:grid-cols-10 gap-3">',
  '<div className="border-b border-gray-100 bg-white px-3 py-3 sm:px-6 sm:py-4">\n        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-6 xl:grid-cols-11">',
  'resumo cards mobile'
)
replaceOnce(
  '<div className="px-6 pt-4 bg-white border-b border-gray-100">\n        <nav className="flex gap-1 overflow-x-auto">',
  '<div className="border-b border-gray-100 bg-white px-3 pt-3 sm:px-6 sm:pt-4">\n        <nav className="flex gap-1 overflow-x-auto pb-1 overscroll-x-contain">',
  'tabs mobile'
)
replaceOnce(
  'className={`flex items-center gap-2 px-5 py-3 text-sm font-medium rounded-t-xl transition-all whitespace-nowrap ${',
  'className={`flex items-center gap-1.5 whitespace-nowrap rounded-t-xl px-3 py-2.5 text-sm font-medium transition-all sm:gap-2 sm:px-5 sm:py-3 ${',
  'botões tabs mobile'
)
replaceOnce(
  '<div className="p-6">\n        <div className="space-y-5">',
  '<div className="p-3 sm:p-6">\n        <div className="space-y-4 sm:space-y-5">',
  'conteúdo tabs mobile'
)

// Grades de informações gerais
replaceOnce(
  '<div className="grid grid-cols-2 lg:grid-cols-3 gap-5">',
  '<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">',
  'informações conciliação mobile'
)
replaceOnce(
  '<div className="grid grid-cols-2 gap-3">\n                            <div>\n                              <p className="text-xs text-gray-500">Data(s) do Pagamento</p>',
  '<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">\n                            <div>\n                              <p className="text-xs text-gray-500">Data(s) do Pagamento</p>',
  'pagamento realizado mobile'
)
replaceAll(
  '<div className="grid grid-cols-2 gap-5">',
  '<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">',
  'grids unidade/convênio mobile'
)
replaceAll(
  'className="col-span-2"',
  'className="sm:col-span-2"',
  'col-span mobile'
)

// Valores e históricos
replaceOnce(
  '<div className="grid grid-cols-2 gap-4 mt-6 pt-5 border-t border-gray-100">',
  '<div className="mt-6 grid grid-cols-1 gap-3 border-t border-gray-100 pt-5 sm:grid-cols-2 sm:gap-4">',
  'totais descontos mobile'
)
replaceOnce(
  '<div className="flex items-center justify-between">\n                        <div>\n                          <p className="text-xs text-gray-500">Saldo a Receber (Líquido)</p>',
  '<div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">\n                        <div>\n                          <p className="text-xs text-gray-500">Saldo a Receber (Líquido)</p>',
  'saldo mobile'
)
replaceOnce(
  '<div key={idx} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-100">',
  '<div key={idx} className="flex flex-col gap-2 rounded-lg border border-gray-100 bg-gray-50 p-3 sm:flex-row sm:items-center sm:justify-between">',
  'histórico pagamentos mobile'
)

// Cabeçalhos de Glosas/Recursos e itens
replaceAll(
  'className="px-5 py-4 border-b bg-gradient-to-r from-gray-50 to-white rounded-t-2xl flex items-center justify-between"',
  'className="flex flex-col gap-3 rounded-t-2xl border-b bg-gradient-to-r from-gray-50 to-white px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"',
  'cabeçalhos cards ações mobile'
)
replaceOnce(
  '<div className="flex items-start justify-between">\n                            <div className="flex-1">\n                              <p className="font-medium text-gray-900">{glosa.descricao}</p>',
  '<div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">\n                            <div className="flex-1">\n                              <p className="font-medium text-gray-900">{glosa.descricao}</p>',
  'item glosa mobile'
)
replaceOnce(
  '<div className="flex items-center gap-3 mt-3">\n                                <StatusBadge status={glosa.status} />',
  '<div className="mt-3 flex flex-wrap items-center gap-2 sm:gap-3">\n                                <StatusBadge status={glosa.status} />',
  'metadados glosa mobile'
)
replaceOnce(
  '<div className="flex items-center justify-between">\n                            <div className="flex items-center gap-3">\n                              <StatusBadge status={recurso.status} />',
  '<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">\n                            <div className="flex flex-wrap items-center gap-2 sm:gap-3">\n                              <StatusBadge status={recurso.status} />',
  'item recurso mobile'
)

// Tabela de guias legível no mobile
replaceOnce(
  '<div className="overflow-x-auto">\n                <table className="w-full">\n                  <thead className="bg-gray-50 border-b border-gray-100">',
  '<div className="overflow-x-auto overscroll-x-contain">\n                <table className="w-full min-w-[860px]">\n                  <thead className="bg-gray-50 border-b border-gray-100">',
  'tabela guias mobile'
)

fs.writeFileSync(path, source)
console.log('Detalhes da Conciliação adaptado para mobile')
