import fs from 'node:fs'

const replacements = []
const add = (file, from, to, label) => replacements.push({ file, from, to, label })

// Recursos.jsx
add('src/pages/app/Recursos.jsx',
  '<div className="flex items-center gap-3">\n          <div className="p-2 bg-purple-100 rounded-lg">',
  '<div className="flex flex-col gap-3 sm:flex-row sm:items-center">\n          <div className="p-2 bg-purple-100 rounded-lg self-start">',
  'upload XML layout')
add('src/pages/app/Recursos.jsx',
  'className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 cursor-pointer text-sm flex items-center gap-2"',
  'className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-purple-600 px-4 py-2 text-sm text-white hover:bg-purple-700 sm:w-auto"',
  'botão selecionar XML')
add('src/pages/app/Recursos.jsx',
  '<div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">\n          <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full max-h-[85vh] overflow-hidden flex flex-col">',
  '<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4">\n          <div className="flex max-h-[calc(100dvh-1rem)] w-full flex-col overflow-hidden rounded-xl bg-white shadow-2xl sm:max-h-[85vh] sm:max-w-3xl">',
  'preview XML modal')
add('src/pages/app/Recursos.jsx',
  '<div className="p-4 border-b bg-purple-50 flex justify-between items-center shrink-0">\n              <div>',
  '<div className="flex shrink-0 items-start justify-between gap-3 border-b bg-purple-50 p-3 sm:p-4">\n              <div className="min-w-0">',
  'preview XML header')
add('src/pages/app/Recursos.jsx',
  '<p className="text-xs text-gray-600">\n                  Protocolo: {preview.numeroProtocolo} | Itens: {preview.totalRecursos} | ',
  '<p className="break-words text-xs text-gray-600">\n                  Protocolo: {preview.numeroProtocolo} | Itens: {preview.totalRecursos} | ',
  'preview metadata')
add('src/pages/app/Recursos.jsx',
  '<div className="flex-1 overflow-y-auto p-4 space-y-4">',
  '<div className="flex-1 space-y-4 overflow-y-auto p-3 sm:p-4">',
  'preview body')
add('src/pages/app/Recursos.jsx',
  '<div className="grid grid-cols-2 gap-2 text-xs">',
  '<div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">',
  'preview transaction grid')
add('src/pages/app/Recursos.jsx',
  '<div className="flex justify-between items-start">\n                      <div>',
  '<div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">\n                      <div>',
  'preview resource card')
add('src/pages/app/Recursos.jsx',
  '<div className="text-right">\n                        <p className="font-bold text-purple-600">R$ {recurso.valorRecursado.toFixed(2)}</p>',
  '<div className="text-left sm:text-right">\n                        <p className="font-bold text-purple-600">R$ {recurso.valorRecursado.toFixed(2)}</p>',
  'preview resource amount')
add('src/pages/app/Recursos.jsx',
  '<div className="p-4 border-t bg-gray-50 flex justify-end gap-2 shrink-0">',
  '<div className="flex shrink-0 flex-col-reverse gap-2 border-t bg-gray-50 p-3 sm:flex-row sm:justify-end sm:p-4">',
  'preview footer')
add('src/pages/app/Recursos.jsx',
  'className="px-4 py-2 border rounded-lg text-sm"\n              >\n                Cancelar',
  'className="w-full rounded-lg border px-4 py-2 text-sm sm:w-auto"\n              >\n                Cancelar',
  'preview cancel')
add('src/pages/app/Recursos.jsx',
  'className="px-4 py-2 bg-purple-600 text-white rounded-lg text-sm flex items-center gap-2"\n              >\n                {processing ?',
  'className="flex w-full items-center justify-center gap-2 rounded-lg bg-purple-600 px-4 py-2 text-sm text-white sm:w-auto"\n              >\n                {processing ?',
  'preview confirm')
add('src/pages/app/Recursos.jsx',
  '<div className="flex justify-end gap-2 pt-2 border-t">\n        <button type="button" onClick={onCancel}',
  '<div className="flex flex-col-reverse gap-2 border-t pt-2 sm:flex-row sm:justify-end">\n        <button type="button" onClick={onCancel}',
  'manual form footer')
add('src/pages/app/Recursos.jsx',
  'className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">\n          Cancelar',
  'className="w-full rounded-lg border px-4 py-2 text-sm hover:bg-gray-50 sm:w-auto">\n          Cancelar',
  'manual form cancel')
add('src/pages/app/Recursos.jsx',
  'className="px-5 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 text-sm flex items-center gap-2">',
  'className="flex w-full items-center justify-center gap-2 rounded-lg bg-purple-600 px-5 py-2 text-sm text-white hover:bg-purple-700 disabled:opacity-50 sm:w-auto">',
  'manual form submit')
add('src/pages/app/Recursos.jsx',
  '<div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">\n      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">',
  '<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4">\n      <div className="max-h-[calc(100dvh-1rem)] w-full overflow-y-auto rounded-xl bg-white shadow-2xl sm:max-h-[90vh] sm:max-w-md">',
  'protocol modal')
add('src/pages/app/Recursos.jsx',
  '<div className="flex justify-end gap-2 pt-2 border-t">\n            <button type="button" onClick={onClose}',
  '<div className="flex flex-col-reverse gap-2 border-t pt-2 sm:flex-row sm:justify-end">\n            <button type="button" onClick={onClose}',
  'protocol modal footer')
add('src/pages/app/Recursos.jsx',
  'className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">\n              Cancelar',
  'className="w-full rounded-lg border px-4 py-2 text-sm hover:bg-gray-50 sm:w-auto">\n              Cancelar',
  'protocol modal cancel')
add('src/pages/app/Recursos.jsx',
  'className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm flex items-center gap-2">',
  'className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 sm:w-auto">',
  'protocol modal save')
add('src/pages/app/Recursos.jsx',
  '<div className="bg-white border-b px-4 py-3 flex items-center gap-3 sticky top-0 z-10 shadow-sm">',
  '<div className="sticky top-0 z-10 flex flex-wrap items-start gap-3 border-b bg-white px-3 py-3 shadow-sm sm:px-4">',
  'main header')
add('src/pages/app/Recursos.jsx',
  '<div>\n          <h1 className="text-lg font-bold flex items-center gap-2">\n            <Scale',
  '<div className="min-w-0 flex-1">\n          <h1 className="flex items-center gap-2 text-lg font-bold">\n            <Scale',
  'main title')
add('src/pages/app/Recursos.jsx',
  '<p className="text-sm text-gray-600">Lote: {conciliacao?.numero_lote}</p>',
  '<p className="break-all text-sm text-gray-600">Lote: {conciliacao?.numero_lote}</p>',
  'main lote')
add('src/pages/app/Recursos.jsx',
  '<div className="ml-auto flex items-center gap-3">',
  '<div className="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto sm:justify-end sm:gap-3">',
  'main header actions')
add('src/pages/app/Recursos.jsx',
  'className="px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 text-xs flex items-center gap-1"',
  'className="flex w-full items-center justify-center gap-1 rounded-lg bg-green-600 px-3 py-2 text-xs text-white hover:bg-green-700 sm:w-auto sm:py-1.5"',
  'main generate XML')
add('src/pages/app/Recursos.jsx',
  '<div className="border-b bg-white px-4">\n        <div className="flex gap-1">',
  '<div className="border-b bg-white px-3 sm:px-4">\n        <div className="flex gap-1 overflow-x-auto">',
  'tabs')
add('src/pages/app/Recursos.jsx',
  '<div className="p-4">\n        {abaAtiva === \'recursos\' ? (\n          <div className="grid grid-cols-1 lg:grid-cols-3 gap-0">',
  '<div className="p-3 sm:p-4">\n        {abaAtiva === \'recursos\' ? (\n          <div className="grid grid-cols-1 gap-0 lg:grid-cols-3">',
  'main content')
add('src/pages/app/Recursos.jsx',
  '<div className={`${sidebarCollapsed ? \'lg:col-span-3\' : \'lg:col-span-2\'} border-r transition-all duration-300`}>\n              <div className="p-4">',
  '<div className={`${sidebarCollapsed ? \'lg:col-span-3\' : \'lg:col-span-2\'} transition-all duration-300 lg:border-r`}>\n              <div className="p-0 sm:p-4">',
  'main left pane')
add('src/pages/app/Recursos.jsx',
  '<div className="px-4 py-2.5 border-b bg-gray-50 flex justify-between items-center">\n                    <h3',
  '<div className="flex flex-col gap-2 border-b bg-gray-50 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between">\n                    <h3',
  'registered resources header')
add('src/pages/app/Recursos.jsx',
  '<div className="flex items-start justify-between">\n                              <div className="flex-1">',
  '<div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">\n                              <div className="flex-1">',
  'registered resource card')
add('src/pages/app/Recursos.jsx',
  '<div className="text-right">\n                                <p className="font-bold text-purple-600">R$ {recurso.valor_solicitado?.toFixed(2)}</p>',
  '<div className="text-left sm:text-right">\n                                <p className="font-bold text-purple-600">R$ {recurso.valor_solicitado?.toFixed(2)}</p>',
  'registered resource amounts')
add('src/pages/app/Recursos.jsx',
  '<div className="mt-1 flex flex-col items-end gap-1">',
  '<div className="mt-2 flex flex-col items-start gap-2 sm:mt-1 sm:items-end sm:gap-1">',
  'registered resource actions')
add('src/pages/app/Recursos.jsx',
  '<div className="lg:col-span-1 bg-gray-50 p-4">',
  '<div className="bg-gray-50 p-3 sm:p-4 lg:col-span-1">',
  'sidebar wrapper')
add('src/pages/app/Recursos.jsx',
  '<div className={`bg-white rounded-lg border overflow-hidden sticky top-20 transition-all duration-300 ${isCollapsed ? \'shadow-sm\' : \'\'}`}>',
  '<div className={`overflow-hidden rounded-lg border bg-white transition-all duration-300 lg:sticky lg:top-20 ${isCollapsed ? \'shadow-sm\' : \'\'}`}>',
  'sidebar sticky mobile')

// BatchRecursoModule.jsx
add('src/components/recursos/BatchRecursoModule.jsx',
  '<div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">\n      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">',
  '<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4">\n      <div className="max-h-[calc(100dvh-1rem)] w-full overflow-y-auto rounded-xl bg-white shadow-2xl sm:max-h-[90vh] sm:max-w-md">',
  'batch protocol modal')
add('src/components/recursos/BatchRecursoModule.jsx',
  '<div className="flex justify-end gap-2 pt-2 border-t">\n            <button type="button" onClick={onClose}',
  '<div className="flex flex-col-reverse gap-2 border-t pt-2 sm:flex-row sm:justify-end">\n            <button type="button" onClick={onClose}',
  'batch protocol footer')
add('src/components/recursos/BatchRecursoModule.jsx',
  'className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">\n              Cancelar',
  'className="w-full rounded-lg border px-4 py-2 text-sm hover:bg-gray-50 sm:w-auto">\n              Cancelar',
  'batch modal cancel')
add('src/components/recursos/BatchRecursoModule.jsx',
  'className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm flex items-center gap-2">',
  'className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 sm:w-auto">',
  'batch modal save')
add('src/components/recursos/BatchRecursoModule.jsx',
  '<div className="flex flex-wrap items-center justify-between gap-3">\n                <div className="flex flex-wrap gap-2">',
  '<div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">\n                <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">',
  'batch toolbar')
add('src/components/recursos/BatchRecursoModule.jsx',
  '<div className="text-sm flex items-center gap-3">',
  '<div className="flex flex-wrap items-center gap-2 text-sm sm:gap-3">',
  'batch toolbar totals')
add('src/components/recursos/BatchRecursoModule.jsx',
  '<div className="flex flex-wrap items-center gap-3 bg-gray-50 p-3 rounded-lg">\n                <div className="flex-1 min-w-[200px]">',
  '<div className="flex flex-col gap-2 rounded-lg bg-gray-50 p-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">\n                <div className="w-full min-w-0 sm:flex-1 sm:min-w-[200px]">',
  'batch filters')
add('src/components/recursos/BatchRecursoModule.jsx',
  'className="px-3 py-1.5 border rounded-lg text-sm bg-white focus:ring-2 focus:ring-indigo-500"',
  'className="w-full rounded-lg border bg-white px-3 py-1.5 text-sm focus:ring-2 focus:ring-indigo-500 sm:w-auto"',
  'batch glosa filter')
add('src/components/recursos/BatchRecursoModule.jsx',
  '<div className="flex items-start gap-2">\n                      <input',
  '<div className="flex flex-col gap-2 sm:flex-row sm:items-start">\n                      <input',
  'batch protocol justification row')
add('src/components/recursos/BatchRecursoModule.jsx',
  '<div className="flex flex-col gap-1 shrink-0">',
  '<div className="flex w-full flex-col gap-1 sm:w-auto sm:shrink-0">',
  'batch justification actions')
add('src/components/recursos/BatchRecursoModule.jsx',
  'className="text-xs border rounded px-2 py-1 bg-white"',
  'className="w-full rounded border bg-white px-2 py-1 text-xs"',
  'batch mode select')
add('src/components/recursos/BatchRecursoModule.jsx',
  'className="px-4 py-1 text-sm rounded-lg bg-amber-600 text-white hover:bg-amber-700 transition flex items-center gap-2 disabled:opacity-50"',
  'className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm text-white transition hover:bg-amber-700 disabled:opacity-50 sm:py-1"',
  'batch apply justification')
add('src/components/recursos/BatchRecursoModule.jsx',
  'className="w-full px-4 py-3 bg-gray-50 hover:bg-gray-100 border-b flex items-center justify-between transition text-left"',
  'className="w-full border-b bg-gray-50 px-3 py-3 text-left transition hover:bg-gray-100 sm:px-4"',
  'batch guide header button')
add('src/components/recursos/BatchRecursoModule.jsx',
  '<div className="flex items-center gap-3 flex-1">',
  '<div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">',
  'batch guide header layout')
add('src/components/recursos/BatchRecursoModule.jsx',
  '<div className="flex items-center gap-2 flex-1">',
  '<div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">',
  'batch guide badges')
add('src/components/recursos/BatchRecursoModule.jsx',
  '<div className="flex items-center gap-4 text-xs text-gray-600">',
  '<div className="flex flex-wrap items-center gap-2 text-xs text-gray-600 sm:gap-4">',
  'batch guide stats')
add('src/components/recursos/BatchRecursoModule.jsx',
  '<div className="overflow-x-auto">\n                              <table className="w-full text-sm">',
  '<div className="overflow-x-auto overscroll-x-contain">\n                              <table className="w-full min-w-[1120px] text-sm">',
  'batch table width')
add('src/components/recursos/BatchRecursoModule.jsx',
  '<div className="bg-gray-50 border rounded-lg p-3 flex flex-wrap items-center justify-between gap-3">',
  '<div className="flex flex-col gap-3 rounded-lg border bg-gray-50 p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">',
  'batch totals')
add('src/components/recursos/BatchRecursoModule.jsx',
  '<div className="flex gap-4 text-sm">',
  '<div className="grid w-full grid-cols-2 gap-3 text-sm sm:flex sm:w-auto sm:gap-4">',
  'batch amount totals')
add('src/components/recursos/BatchRecursoModule.jsx',
  '<div className="flex items-center justify-between gap-3 pt-2 border-t">\n                <div></div>\n                <div className="flex gap-2">',
  '<div className="flex flex-col gap-3 border-t pt-2 sm:flex-row sm:items-center sm:justify-between">\n                <div></div>\n                <div className="flex w-full gap-2 sm:w-auto">',
  'batch final actions')
add('src/components/recursos/BatchRecursoModule.jsx',
  'className="px-5 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition text-sm flex items-center gap-2"',
  'className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 px-5 py-2 text-sm text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"',
  'batch register button')

for (const item of replacements) {
  let source = fs.readFileSync(item.file, 'utf8')
  if (!source.includes(item.from)) throw new Error(`Trecho não encontrado [${item.file}]: ${item.label}`)
  source = source.replace(item.from, item.to)
  fs.writeFileSync(item.file, source)
}

console.log(`Patch mobile de Recursos aplicado: ${replacements.length} substituições.`)
