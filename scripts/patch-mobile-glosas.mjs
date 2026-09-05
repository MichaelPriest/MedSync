import fs from 'node:fs'

const path = 'src/pages/app/Glosas.jsx'
let source = fs.readFileSync(path, 'utf8')

const replaceOnce = (from, to, label) => {
  if (!source.includes(from)) throw new Error(`Trecho não encontrado: ${label}`)
  source = source.replace(from, to)
}

replaceOnce(
  '        <label\n          htmlFor="xml-tiss-upload"\n          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer text-sm"',
  '        <label\n          htmlFor="xml-tiss-upload"\n          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 sm:inline-flex sm:w-auto"',
  'botão upload XML'
)

replaceOnce(
  '        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 overflow-y-auto">\n          <div className="bg-white rounded-xl shadow-2xl max-w-6xl w-full max-h-[90vh] overflow-hidden mx-4">',
  '        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-2 sm:p-4">\n          <div className="flex max-h-[calc(100dvh-1rem)] w-full flex-col overflow-hidden rounded-xl bg-white shadow-2xl sm:max-h-[90vh] sm:max-w-6xl">',
  'modal preview XML'
)

replaceOnce(
  '            <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50 sticky top-0">\n              <div>',
  '            <div className="sticky top-0 flex items-start justify-between gap-3 border-b bg-gradient-to-r from-blue-50 to-indigo-50 p-3 sm:p-4">\n              <div className="min-w-0">',
  'header preview XML'
)

replaceOnce(
  '                <p className="text-sm text-gray-600">Versão: {preview.padrao} | Tipo: {preview.tipoTransacao}</p>',
  '                <p className="break-words text-sm text-gray-600">Versão: {preview.padrao} | Tipo: {preview.tipoTransacao}</p>',
  'metadados preview'
)

replaceOnce(
  '            <div className="p-4 overflow-y-auto max-h-[calc(90vh-120px)] space-y-4">',
  '            <div className="flex-1 space-y-4 overflow-y-auto p-3 sm:p-4">',
  'conteúdo preview XML'
)

replaceOnce(
  '                        <div className="flex justify-between items-start">',
  '                        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">',
  'card demonstrativo preview'
)

replaceOnce(
  '                          <div className="text-right">\n                            <p className="text-sm font-semibold text-blue-600">R$ {demo.valorInformado?.toLocaleString',
  '                          <div className="text-left sm:text-right">\n                            <p className="text-sm font-semibold text-blue-600">R$ {demo.valorInformado?.toLocaleString',
  'valores demonstrativo preview'
)

replaceOnce(
  '                        <div className="flex justify-between items-start mb-2">',
  '                        <div className="mb-2 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">',
  'card guia com glosa preview'
)

replaceOnce(
  '                          <div className="text-right">\n                            <p className="font-bold text-red-600">R$ {guia.valor_glosa_guia.toLocaleString',
  '                          <div className="text-left sm:text-right">\n                            <p className="font-bold text-red-600">R$ {guia.valor_glosa_guia.toLocaleString',
  'valor guia preview'
)

replaceOnce(
  '            <div className="p-4 border-t bg-gray-50 flex justify-end gap-2 sticky bottom-0">',
  '            <div className="sticky bottom-0 flex flex-col-reverse gap-2 border-t bg-gray-50 p-3 sm:flex-row sm:justify-end sm:p-4">',
  'footer preview XML'
)

replaceOnce(
  '              <button onClick={handleCancelarPreview} className="px-4 py-2 border rounded-lg hover:bg-white text-sm">',
  '              <button onClick={handleCancelarPreview} className="w-full rounded-lg border px-4 py-2 text-sm hover:bg-white sm:w-auto">',
  'cancelar preview XML'
)

replaceOnce(
  '                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 flex items-center gap-2 text-sm"',
  '                className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm text-white hover:bg-green-700 disabled:opacity-50 sm:w-auto"',
  'confirmar preview XML'
)

replaceOnce(
  '      <div className="bg-white border-b px-4 py-3 flex items-center gap-3">',
  '      <div className="flex items-center gap-3 border-b bg-white px-3 py-3 sm:px-4">',
  'header glosas'
)

replaceOnce(
  '        <div>\n          <h1 className="text-lg font-bold text-gray-900 flex items-center gap-2">',
  '        <div className="min-w-0">\n          <h1 className="flex items-center gap-2 text-lg font-bold text-gray-900">',
  'título glosas'
)

replaceOnce(
  '          <p className="text-sm text-gray-600">Conciliação: {conciliacao?.numero_lote}</p>',
  '          <p className="break-all text-sm text-gray-600">Conciliação: {conciliacao?.numero_lote}</p>',
  'lote no header'
)

replaceOnce(
  '      <div className="grid grid-cols-1 lg:grid-cols-3 gap-0">\n        <div className="lg:col-span-2 border-r">\n          <div className="p-4">',
  '      <div className="grid grid-cols-1 gap-0 lg:grid-cols-3">\n        <div className="lg:col-span-2 lg:border-r">\n          <div className="p-3 sm:p-4">',
  'layout principal glosas'
)

replaceOnce(
  '              <div className="grid grid-cols-3 gap-4">',
  '              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-4">',
  'resumo financeiro glosas'
)

replaceOnce(
  '                  <div className="flex justify-end gap-2 pt-2 border-t">',
  '                  <div className="flex flex-col-reverse gap-2 border-t pt-2 sm:flex-row sm:justify-end">',
  'ações formulário manual'
)

replaceOnce(
  '                      className="px-4 py-2 border rounded-lg hover:bg-gray-50 text-sm"',
  '                      className="w-full rounded-lg border px-4 py-2 text-sm hover:bg-gray-50 sm:w-auto"',
  'cancelar formulário manual'
)

replaceOnce(
  '                      className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm flex items-center gap-1.5"',
  '                      className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-sm text-white hover:bg-red-700 sm:w-auto"',
  'adicionar glosa manual'
)

replaceOnce(
  '                      <div className="flex items-start justify-between">\n                        <div>\n                          <p className="font-medium text-sm">Guia:',
  '                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">\n                        <div>\n                          <p className="font-medium text-sm">Guia:',
  'card guia importada'
)

replaceOnce(
  '                        <div className="text-right">\n                          <p className="text-sm">Informado: R$ {guia.valor_informado_guia?.toLocaleString',
  '                        <div className="text-left sm:text-right">\n                          <p className="text-sm">Informado: R$ {guia.valor_informado_guia?.toLocaleString',
  'valores guia importada'
)

replaceOnce(
  '                      <div className="flex items-start justify-between">\n                        <div className="flex-1">',
  '                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">\n                        <div className="flex-1">',
  'card glosa adicionada'
)

replaceOnce(
  '                        <div className="text-right">\n                          <p className="font-bold text-red-600">R$ {glosa.valor?.toLocaleString',
  '                        <div className="text-left sm:text-right">\n                          <p className="font-bold text-red-600">R$ {glosa.valor?.toLocaleString',
  'valores glosa adicionada'
)

replaceOnce(
  '            <div className="flex justify-end gap-2 mt-4">',
  '            <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">',
  'ações finais glosas'
)

replaceOnce(
  '              <Link to="/conciliacao" className="px-4 py-2 border rounded-lg hover:bg-gray-50 flex items-center gap-1.5">',
  '              <Link to="/conciliacao" className="flex w-full items-center justify-center gap-1.5 rounded-lg border px-4 py-2 hover:bg-gray-50 sm:w-auto">',
  'cancelar final glosas'
)

replaceOnce(
  '                <button onClick={handleIrParaRecurso} className="px-5 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 flex items-center gap-1.5">',
  '                <button onClick={handleIrParaRecurso} className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-orange-600 px-5 py-2 text-white hover:bg-orange-700 sm:w-auto">',
  'ir para recursos'
)

replaceOnce(
  '                <button onClick={handleVoltar} className="px-5 py-2 bg-gray-400 text-white rounded-lg hover:bg-gray-500 flex items-center gap-1.5">',
  '                <button onClick={handleVoltar} className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-gray-400 px-5 py-2 text-white hover:bg-gray-500 sm:w-auto">',
  'voltar glosas'
)

replaceOnce(
  '        <div className="lg:col-span-1 bg-gray-50">\n          <div className="p-4">',
  '        <div className="bg-gray-50 lg:col-span-1">\n          <div className="p-3 sm:p-4">',
  'sidebar anexos glosas'
)

fs.writeFileSync(path, source)
console.log('Patch mobile de Glosas aplicado com sucesso.')
