import fs from 'node:fs'

const path = 'src/pages/app/DetalhesGuia.jsx'
let source = fs.readFileSync(path, 'utf8')

const replaceOnce = (from, to, label) => {
  if (!source.includes(from)) throw new Error(`Trecho não encontrado: ${label}`)
  source = source.replace(from, to)
}

replaceOnce(
  "  Receipt, Check, Printer, XCircle\n} from 'lucide-react'",
  "  Receipt, Check, Printer, XCircle, FileSpreadsheet, UploadCloud\n} from 'lucide-react'",
  'imports de anexos'
)

replaceOnce(
  '        <div className="p-4">\n          {error && (',
  '        <div className="p-3 sm:p-4">\n          {error && (',
  'padding da seção de anexos'
)

replaceOnce(
  '                <div key={anexo.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50 transition group">',
  '                <div key={anexo.id} className="group flex flex-col gap-3 rounded-lg border p-3 transition hover:bg-gray-50 sm:flex-row sm:items-center sm:justify-between">',
  'card de anexo'
)

replaceOnce(
  '                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">',
  '                  <div className="flex w-full items-center justify-end gap-1 opacity-100 transition sm:w-auto sm:opacity-0 sm:group-hover:opacity-100">',
  'ações touch de anexo'
)

replaceOnce(
  '                className="flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 transition font-medium"',
  '                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-blue-100 px-3 py-2 text-sm font-medium text-blue-600 transition hover:bg-blue-50 hover:text-blue-700 sm:w-auto sm:justify-start sm:border-0 sm:px-0"',
  'botão adicionar anexos'
)

replaceOnce(
  '              <div className="border rounded-lg p-4 bg-gray-50 space-y-3">',
  '              <div className="space-y-3 rounded-lg border bg-gray-50 p-3 sm:p-4">',
  'formulário de upload'
)

replaceOnce(
  '                  <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center hover:border-blue-400 transition cursor-pointer bg-white">',
  '                  <div className="cursor-pointer rounded-lg border-2 border-dashed border-gray-300 bg-white p-3 text-center transition hover:border-blue-400 sm:p-4">',
  'dropzone de upload'
)

replaceOnce(
  '                <div className="flex gap-2 pt-2">',
  '                <div className="flex flex-col gap-2 pt-2 sm:flex-row">',
  'ações do upload'
)

replaceOnce(
  '                    className="px-3 py-2 border rounded-lg hover:bg-gray-100 text-sm transition"',
  '                    className="w-full rounded-lg border px-3 py-2 text-sm transition hover:bg-gray-100 sm:w-auto"',
  'cancelar upload'
)

replaceOnce(
  '    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">\n      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4">',
  '    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4">\n      <div className="max-h-[calc(100dvh-1rem)] w-full overflow-y-auto rounded-xl bg-white shadow-2xl sm:max-h-[90vh] sm:max-w-md">',
  'modal pagamento responsivo'
)

replaceOnce(
  '        <div className="p-4 border-t bg-gray-50 flex justify-end gap-2">',
  '        <div className="flex flex-col-reverse gap-2 border-t bg-gray-50 p-4 sm:flex-row sm:justify-end">',
  'rodapé modal pagamento'
)

replaceOnce(
  '          <button onClick={onClose} className="px-4 py-2 border rounded-lg hover:bg-white text-sm">',
  '          <button onClick={onClose} className="w-full rounded-lg border px-4 py-2 text-sm hover:bg-white sm:w-auto">',
  'cancelar modal pagamento'
)

replaceOnce(
  '          <button onClick={handleConfirm} disabled={loading} className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm flex items-center gap-2">',
  '          <button onClick={handleConfirm} disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm text-white hover:bg-green-700 sm:w-auto">',
  'confirmar modal pagamento'
)

replaceOnce(
  "  const [modalPagamentoOpen, setModalPagamentoOpen] = useState(false)\n  const [formData, setFormData] = useState({",
  "  const [modalPagamentoOpen, setModalPagamentoOpen] = useState(false)\n  const [pageError, setPageError] = useState(null)\n  const [formData, setFormData] = useState({",
  'estado de erro da página'
)

replaceOnce(
  '  const carregarDados = async () => {\n    setLoading(true)\n    try {',
  '  const carregarDados = async () => {\n    setLoading(true)\n    setPageError(null)\n    try {',
  'reset erro da página'
)

replaceOnce(
  "      console.error('Erro ao carregar:', error)\n      setError(error.message)",
  "      console.error('Erro ao carregar:', error)\n      setPageError(error.message)",
  'erro de carregamento fora de escopo'
)

replaceOnce(
  '        <p className="text-gray-500">Guia não encontrada</p>',
  '        <p className="text-gray-500">{pageError ? `Erro ao carregar a guia: ${pageError}` : \'Guia não encontrada\'}</p>',
  'mensagem de erro da página'
)

replaceOnce(
  '      <div className="bg-white border-b px-4 py-3">\n        <div className="flex items-center justify-between flex-wrap gap-3">',
  '      <div className="border-b bg-white px-3 py-3 sm:px-4">\n        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">',
  'header principal'
)

replaceOnce(
  '          <div className="flex items-center gap-3">\n            <Link to={`/conciliacao/guias/${guia.conciliacao_id}`}',
  '          <div className="flex min-w-0 items-center gap-3">\n            <Link to={`/conciliacao/guias/${guia.conciliacao_id}`}',
  'lado esquerdo do header'
)

replaceOnce(
  '            <div>\n              <h1 className="text-lg font-bold text-gray-900 flex items-center gap-2">',
  '            <div className="min-w-0">\n              <h1 className="flex flex-wrap items-center gap-2 text-lg font-bold text-gray-900">',
  'título do header'
)

replaceOnce(
  '              <p className="text-sm text-gray-600">\n                {guia.numero_guia_prestador || guia.numero_guia_operadora}\n              </p>',
  '              <p className="break-all text-sm text-gray-600">\n                {guia.numero_guia_prestador || guia.numero_guia_operadora}\n              </p>',
  'número da guia no header'
)

replaceOnce(
  '          <div className="flex items-center gap-2">\n            <StatusBadge',
  '          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">\n            <StatusBadge',
  'ações do header'
)

replaceOnce(
  '                <button onClick={() => setEditMode(true)} className="px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm flex items-center gap-1.5">',
  '                <button onClick={() => setEditMode(true)} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm hover:bg-gray-50 sm:flex-none sm:py-1.5">',
  'editar guia mobile'
)

replaceOnce(
  '                  className="px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm flex items-center gap-1.5"',
  '                  className="flex min-w-[180px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-green-600 px-3 py-2 text-sm text-white hover:bg-green-700 sm:flex-none sm:py-1.5"',
  'pagamento no header'
)

replaceOnce(
  '      <div className="p-4">\n        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">',
  '      <div className="p-3 sm:p-4">\n        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">',
  'conteúdo principal'
)

replaceOnce(
  '                <div className="grid grid-cols-2 gap-4">',
  '                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">',
  'grid informações da guia'
)

replaceOnce(
  '                <div className="grid grid-cols-2 gap-4">',
  '                <div className="grid grid-cols-2 gap-2 sm:gap-4">',
  'grid de valores'
)

source = source.replaceAll('className="text-xl font-bold"', 'className="break-words text-lg font-bold sm:text-xl"')
source = source.replaceAll('className={`text-xl font-bold ${', 'className={`break-words text-lg font-bold sm:text-xl ${')

replaceOnce(
  '                        <div className="grid grid-cols-3 gap-2 mt-2 text-xs">',
  '                        <div className="mt-2 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2 xl:grid-cols-3">',
  'grid de procedimentos'
)

replaceOnce(
  '                    <div className="flex gap-2">\n                      <button\n                        onClick={handleSalvar}',
  '                    <div className="flex flex-col gap-2 sm:flex-row">\n                      <button\n                        onClick={handleSalvar}',
  'ações de edição da guia'
)

replaceOnce(
  '                        className="px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm"',
  '                        className="w-full rounded-lg border px-3 py-2 text-sm hover:bg-gray-50 sm:w-auto sm:py-1.5"',
  'cancelar edição'
)

fs.writeFileSync(path, source)
console.log('Patch mobile de DetalhesGuia aplicado com sucesso.')
