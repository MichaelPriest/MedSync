import fs from 'node:fs'

const path = 'src/pages/app/RecebimentoRecurso.jsx'
let source = fs.readFileSync(path, 'utf8')

const replaceOnce = (from, to, label) => {
  if (!source.includes(from)) throw new Error(`Trecho não encontrado: ${label}`)
  source = source.replace(from, to)
}

// Modal de confirmação
replaceOnce(
  '<div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">\n      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4">\n        <div className="p-4 border-b">\n          <h3 className="font-bold text-lg">{title}</h3>',
  '<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4">\n      <div className="max-h-[calc(100dvh-1rem)] w-full overflow-y-auto rounded-xl bg-white shadow-2xl sm:max-h-[90vh] sm:max-w-md">\n        <div className="p-4 border-b">\n          <h3 className="font-bold text-lg">{title}</h3>',
  'modal confirmação viewport'
)
replaceOnce(
  '<div className="p-4 border-t bg-gray-50 flex justify-end gap-2">\n          <button onClick={onClose} className="px-4 py-2 border rounded-lg hover:bg-white text-sm">\n            Cancelar\n          </button>\n          <button onClick={onConfirm} disabled={loading} className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm flex items-center gap-2">',
  '<div className="flex flex-col-reverse gap-2 border-t bg-gray-50 p-4 sm:flex-row sm:justify-end">\n          <button onClick={onClose} className="w-full rounded-lg border px-4 py-2 text-sm hover:bg-white sm:w-auto">\n            Cancelar\n          </button>\n          <button onClick={onConfirm} disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm text-white hover:bg-green-700 sm:w-auto">',
  'modal confirmação ações'
)

// Modal pagamento
replaceOnce(
  '<div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">\n      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4 max-h-[90vh] overflow-y-auto">\n        <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-green-50 to-emerald-50 sticky top-0 z-10">\n          <div>',
  '<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4">\n      <div className="max-h-[calc(100dvh-1rem)] w-full overflow-y-auto rounded-xl bg-white shadow-2xl sm:max-h-[90vh] sm:max-w-md">\n        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b bg-gradient-to-r from-green-50 to-emerald-50 p-3 sm:p-4">\n          <div className="min-w-0">',
  'modal pagamento viewport'
)
replaceOnce(
  '<p className="text-sm text-gray-600">Guia: {guia.numero_guia_prestador || guia.numero_guia_operadora}</p>',
  '<p className="break-all text-sm text-gray-600">Guia: {guia.numero_guia_prestador || guia.numero_guia_operadora}</p>',
  'modal pagamento guia'
)
replaceOnce(
  '<div className="grid grid-cols-2 gap-3">\n                <div>\n                  <label className="block text-xs font-medium text-gray-600 mb-1">\n                    Data do Protocolo',
  '<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">\n                <div>\n                  <label className="block text-xs font-medium text-gray-600 mb-1">\n                    Data do Protocolo',
  'modal pagamento protocolo grid'
)
replaceOnce(
  '<div className="p-4 border-t bg-gray-50 flex justify-end gap-2 sticky bottom-0">\n          <button onClick={onClose} className="px-4 py-2 border rounded-lg hover:bg-white text-sm">\n            Cancelar\n          </button>\n          <button onClick={handleConfirm} disabled={loading} className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm flex items-center gap-2">',
  '<div className="sticky bottom-0 flex flex-col-reverse gap-2 border-t bg-gray-50 p-3 sm:flex-row sm:justify-end sm:p-4">\n          <button onClick={onClose} className="w-full rounded-lg border px-4 py-2 text-sm hover:bg-white sm:w-auto">\n            Cancelar\n          </button>\n          <button onClick={handleConfirm} disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm text-white hover:bg-green-700 sm:w-auto">',
  'modal pagamento ações'
)

// Modal visualização da guia
replaceOnce(
  '<div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">\n      <div className="bg-white rounded-xl shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-hidden flex flex-col">\n        <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50 shrink-0">\n          <div>',
  '<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4">\n      <div className="flex max-h-[calc(100dvh-1rem)] w-full flex-col overflow-hidden rounded-xl bg-white shadow-2xl sm:max-h-[90vh] sm:max-w-5xl">\n        <div className="flex shrink-0 items-start justify-between gap-3 border-b bg-gradient-to-r from-blue-50 to-indigo-50 p-3 sm:items-center sm:p-4">\n          <div className="min-w-0">',
  'modal visualização viewport'
)
replaceOnce(
  '<p className="text-sm text-gray-600">\n              {guia.tipo_guia || \'Guia\'} | {guia.numero_guia_prestador || guia.numero_guia_operadora}\n            </p>',
  '<p className="break-all text-sm text-gray-600">\n              {guia.tipo_guia || \'Guia\'} | {guia.numero_guia_prestador || guia.numero_guia_operadora}\n            </p>',
  'modal visualização identificação'
)
replaceOnce(
  '<div className="flex items-center gap-2">\n            <button onClick={imprimirGuia} className="px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm flex items-center gap-1.5">',
  '<div className="flex shrink-0 items-center gap-2">\n            <button onClick={imprimirGuia} className="hidden items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-sm text-white hover:bg-blue-700 sm:flex">',
  'modal visualização imprimir header'
)
replaceOnce(
  '<div className="p-4 border-t bg-gray-50 flex justify-end gap-2 shrink-0">\n          <button onClick={onClose} className="px-4 py-2 border rounded-lg hover:bg-white text-sm">\n            Fechar\n          </button>\n          <button onClick={() => window.print()} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm flex items-center gap-2">',
  '<div className="flex shrink-0 flex-col-reverse gap-2 border-t bg-gray-50 p-3 sm:flex-row sm:justify-end sm:p-4">\n          <button onClick={onClose} className="w-full rounded-lg border px-4 py-2 text-sm hover:bg-white sm:w-auto">\n            Fechar\n          </button>\n          <button onClick={() => window.print()} className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 sm:w-auto">',
  'modal visualização footer'
)

// Cabeçalho principal
replaceOnce(
  '<div className="bg-white border-b px-4 py-3 flex items-center gap-3 sticky top-0 z-20 shadow-sm">',
  '<div className="sticky top-0 z-20 flex flex-wrap items-start gap-3 border-b bg-white px-3 py-3 shadow-sm sm:px-4">',
  'header principal'
)
replaceOnce(
  '<div className="flex-1">\n          <h1 className="text-lg font-bold text-gray-900 flex items-center gap-2">',
  '<div className="min-w-0 flex-1">\n          <h1 className="flex items-center gap-2 text-lg font-bold text-gray-900">',
  'header título'
)
replaceOnce(
  '<p className="text-sm text-gray-600">Conciliação: {conciliacao?.numero_lote}</p>',
  '<p className="break-all text-sm text-gray-600">Conciliação: {conciliacao?.numero_lote}</p>',
  'header conciliação'
)
replaceOnce(
  '<label className={`px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-2 transition ${importandoRespostaXml ? \'bg-gray-100 text-gray-400 cursor-wait\' : \'bg-purple-600 text-white hover:bg-purple-700 cursor-pointer\'}`}>',
  '<label className={`flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition sm:w-auto ${importandoRespostaXml ? \'bg-gray-100 text-gray-400 cursor-wait\' : \'bg-purple-600 text-white hover:bg-purple-700 cursor-pointer\'}`}>',
  'importar resposta XML mobile'
)
replaceOnce(
  '<button \n          onClick={() => carregarDados(true)} \n          className="p-2 hover:bg-gray-100 rounded-lg transition"',
  '<button \n          onClick={() => carregarDados(true)} \n          className="ml-auto rounded-lg p-2 transition hover:bg-gray-100 sm:ml-0"',
  'atualizar header'
)

// Conteúdo e abas
replaceOnce(
  '<div className="p-4 max-w-full">\n        <div className="flex gap-2 mb-4 border-b">',
  '<div className="max-w-full p-3 sm:p-4">\n        <div className="mb-4 flex gap-2 overflow-x-auto border-b">',
  'conteúdo e abas'
)
replaceOnce(
  'className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${',
  'className={`whitespace-nowrap px-3 py-2 text-sm font-medium border-b-2 transition-colors sm:px-4 ${',
  'primeira aba'
)
replaceOnce(
  'className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${',
  'className={`whitespace-nowrap px-3 py-2 text-sm font-medium border-b-2 transition-colors sm:px-4 ${',
  'segunda aba'
)

// Aba recebimento
replaceOnce(
  '<div className="flex items-center justify-between mb-4">\n                  <h3 className="font-medium text-sm flex items-center gap-2">',
  '<div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">\n                  <h3 className="font-medium text-sm flex items-center gap-2">',
  'recebimento header card'
)
replaceOnce(
  '<div className="flex flex-wrap items-center gap-2 mb-4 bg-gray-50 p-2 rounded-lg">\n                  <div className="relative flex-1 min-w-[200px]">',
  '<div className="mb-4 flex flex-col gap-2 rounded-lg bg-gray-50 p-2 sm:flex-row sm:flex-wrap sm:items-center">\n                  <div className="relative w-full min-w-0 sm:flex-1 sm:min-w-[200px]">',
  'filtros recursos'
)
replaceOnce(
  'className="px-3 py-1.5 text-xs border rounded-lg bg-white focus:ring-1 focus:ring-green-500"',
  'className="w-full rounded-lg border bg-white px-3 py-1.5 text-xs focus:ring-1 focus:ring-green-500 sm:w-auto"',
  'filtro status recurso'
)
replaceOnce(
  '<div className="grid grid-cols-2 gap-2 text-sm">\n                          <div>\n                            <p className="text-xs text-gray-500">Nº Guia</p>',
  '<div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">\n                          <div>\n                            <p className="text-xs text-gray-500">Nº Guia</p>',
  'resumo recurso selecionado'
)
replaceOnce(
  '<div className="flex justify-end gap-2 pt-3 border-t">\n                    <Link to="/conciliacao" className="px-4 py-2 border rounded-lg hover:bg-gray-50 text-sm">',
  '<div className="flex flex-col-reverse gap-2 border-t pt-3 sm:flex-row sm:justify-end">\n                    <Link to="/conciliacao" className="flex w-full items-center justify-center rounded-lg border px-4 py-2 text-sm hover:bg-gray-50 sm:w-auto">',
  'form recebimento cancelar'
)
replaceOnce(
  'className="px-5 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 text-sm flex items-center gap-2"',
  'className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 px-5 py-2 text-sm text-white hover:bg-green-700 disabled:opacity-50 sm:w-auto"',
  'form recebimento submit'
)

// Aba conciliação de guias
replaceOnce(
  '<div className="flex flex-wrap gap-2 mb-4">\n              <Tooltip content="Concilia todas as guias da lista">',
  '<div className="mb-4 grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">\n              <Tooltip content="Concilia todas as guias da lista">',
  'ações rápidas guias'
)
replaceOnce(
  'className="px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm flex items-center gap-1.5"',
  'className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-green-600 px-3 py-2 text-sm text-white hover:bg-green-700 sm:w-auto sm:py-1.5"',
  'conciliar todas mobile'
)
replaceOnce(
  'className="px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm flex items-center gap-1.5"',
  'className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm text-white hover:bg-blue-700 sm:w-auto sm:py-1.5"',
  'conciliar sem glosa mobile'
)
replaceOnce(
  'className="px-3 py-1.5 bg-purple-600 text-white rounded-lg hover:bg-purple-700 text-sm flex items-center gap-1.5"',
  'className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-purple-600 px-3 py-2 text-sm text-white hover:bg-purple-700 sm:w-auto sm:py-1.5"',
  'conciliar selecionadas mobile'
)
replaceOnce(
  '<div className="flex flex-wrap items-center gap-3">\n                <div className="relative flex-1 min-w-[250px]">',
  '<div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3">\n                <div className="relative col-span-2 w-full min-w-0 sm:flex-1 sm:min-w-[250px]">',
  'filtros guias'
)
replaceOnce(
  'className="px-3 py-1.5 border rounded-lg text-sm bg-white"',
  'className="col-span-2 w-full rounded-lg border bg-white px-3 py-2 text-sm sm:w-auto sm:py-1.5"',
  'status filter guias'
)
replaceOnce(
  '<button onClick={() => carregarDados(true)} className="p-2 border rounded-lg hover:bg-gray-50" title="Forçar recarregamento">',
  '<button onClick={() => carregarDados(true)} className="flex items-center justify-center rounded-lg border p-2 hover:bg-gray-50" title="Forçar recarregamento">',
  'refresh filtro guias'
)
replaceOnce(
  '<button onClick={handleExportGuias} className="px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm flex items-center gap-1.5">',
  '<button onClick={handleExportGuias} className="flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm hover:bg-gray-50 sm:py-1.5">',
  'export filtro guias'
)
replaceOnce(
  '<div className="overflow-x-auto">\n                <table className="w-full text-sm">',
  '<div className="overflow-x-auto overscroll-x-contain">\n                <table className="w-full min-w-[2200px] text-sm">',
  'tabela 18 colunas'
)

// Cards financeiros: evitar quebra ruim de valores muito longos
source = source.replaceAll('className="text-lg font-bold text-blue-600"', 'className="break-words text-base font-bold text-blue-600 sm:text-lg"')
source = source.replaceAll('className="text-lg font-bold text-red-600"', 'className="break-words text-base font-bold text-red-600 sm:text-lg"')
source = source.replaceAll('className="text-lg font-bold text-emerald-600"', 'className="break-words text-base font-bold text-emerald-600 sm:text-lg"')
source = source.replaceAll('className="text-lg font-bold text-orange-600"', 'className="break-words text-base font-bold text-orange-600 sm:text-lg"')
source = source.replaceAll('className="text-lg font-bold text-green-600"', 'className="break-words text-base font-bold text-green-600 sm:text-lg"')

fs.writeFileSync(path, source)
console.log('Patch mobile de RecebimentoRecurso aplicado com sucesso.')
