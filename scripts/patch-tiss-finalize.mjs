import fs from 'node:fs'

const path = 'src/components/recursos/BatchRecursoModule.jsx'
let source = fs.readFileSync(path, 'utf8')

const replaceOnce = (from, to, label) => {
  if (source.includes(to)) return
  if (!source.includes(from)) throw new Error(`Patch TISS não encontrou: ${label}`)
  source = source.replace(from, to)
}

replaceOnce(
  "import { notify } from '../../lib/notify'",
  "import { notify } from '../../lib/notify'\nimport { integracaoTissService } from '../../services/integracaoTissService'",
  'import integracaoTissService'
)

replaceOnce(
  '  const bytes = new TextEncoder().encode(valor)',
  `  const bytes = Uint8Array.from(Array.from(String(valor ?? '')).map((char) => {\n    const code = char.codePointAt(0) ?? 0\n    if (code > 0xff) throw new Error('O XML TISS contém caractere fora do ISO-8859-1: ' + char)\n    return code\n  }))`,
  'MD5 ISO-8859-1'
)

replaceOnce(
  'const handleBaixarXml = async () => {',
  'const handleBaixarXml = async (enviarWebservice = false) => {',
  'modo download/envio'
)

replaceOnce(
  '    // Dados do XML\n    const agora = new Date()',
  `    // A versão do recurso segue a configuração TISS do convênio.\n    const parametrosTiss = await integracaoTissService.obterParametros(conciliacao?.convenio_id)\n    const versaoTiss = parametrosTiss?.versao_padrao || '4.03.00'\n\n    // Dados do XML\n    const agora = new Date()`,
  'versão configurada'
)

replaceOnce(
  "    let xml = '<?xml version=\"1.0\" encoding=\"UTF-8\"?>\\n'",
  "    let xml = '<?xml version=\"1.0\" encoding=\"ISO-8859-1\"?>\\n'",
  'declaração ISO-8859-1'
)

replaceOnce(
  "    xml += '    <ans:Padrao>4.02.00</ans:Padrao>\\n'",
  "    xml += '    <ans:Padrao>' + escapeXml(versaoTiss) + '</ans:Padrao>\\n'",
  'Padrao com namespace'
)
replaceOnce(
  "    xml += '    <Padrao>4.02.00</Padrao>\\n'",
  "    xml += '    <Padrao>' + escapeXml(versaoTiss) + '</Padrao>\\n'",
  'Padrao sem namespace'
)

replaceOnce(
  '    // Baixar o arquivo\n    var blob = new Blob([xml], { type: \'application/xml;charset=utf-8\' })',
  `    if (enviarWebservice) {\n      const envio = await integracaoTissService.enviarRecursoGlosa(conciliacao?.id, conciliacao?.convenio_id, xml)\n      notify.success(envio?.protocolo\n        ? 'Recurso enviado. Protocolo: ' + envio.protocolo\n        : 'Recurso enviado à operadora com sucesso.')\n      if (onRefresh) onRefresh()\n      return\n    }\n\n    // Baixar exatamente em ISO-8859-1, como declarado no XML e usado no hash TISS.\n    const xmlBytes = Uint8Array.from(Array.from(xml).map((char) => {\n      const code = char.codePointAt(0) ?? 0\n      if (code > 0xff) throw new Error('O XML TISS contém caractere fora do ISO-8859-1: ' + char)\n      return code\n    }))\n    var blob = new Blob([xmlBytes], { type: 'application/xml;charset=iso-8859-1' })`,
  'envio webservice e blob latin1'
)

replaceOnce(
  '                  <button\n                    onClick={handleBaixarXml}\n                    className="px-3 py-1.5 text-xs bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 flex items-center gap-1"',
  `                  <button\n                    onClick={() => handleBaixarXml(true)}\n                    className="px-3 py-1.5 text-xs bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 flex items-center gap-1"\n                  >\n                    <Send className="w-3.5 h-3.5" />\n                    Enviar TISS\n                  </button>\n                  <button\n                    onClick={() => handleBaixarXml(false)}\n                    className="px-3 py-1.5 text-xs bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 flex items-center gap-1"`,
  'botão Enviar TISS'
)

replaceOnce(
  '<strong>Fluxo:</strong> 1. Baixe o XML → 2. Envie para a operadora → 3. Insira o protocolo',
  '<strong>Fluxo:</strong> Envie direto pelo TISS para registrar o protocolo automaticamente, ou baixe o XML para envio manual.',
  'texto do fluxo'
)

fs.writeFileSync(path, source)
console.log('Patch TISS aplicado ao BatchRecursoModule.jsx')
