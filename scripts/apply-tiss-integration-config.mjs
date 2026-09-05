import fs from 'node:fs'

const updateFile = (file, transform) => {
  const before = fs.readFileSync(file, 'utf8')
  const after = transform(before).replace(/[ \t]+$/gm, '')
  if (after !== before) fs.writeFileSync(file, after)
}

updateFile('src/pages/app/ConfiguracoesIntegracao.jsx', (source) => {
  let next = source
  next = next.replace('<option value="OAUTH">OAuth 2.0</option>', '<option value="OAUTH2">OAuth 2.0</option>')
  return next
})

updateFile('src/App.jsx', (source) => {
  let next = source
  if (!next.includes("import RetornosTiss from './pages/app/RetornosTiss'")) {
    next = next.replace(
      "import ConfiguracoesIntegracao from './pages/app/ConfiguracoesIntegracao'",
      "import ConfiguracoesIntegracao from './pages/app/ConfiguracoesIntegracao'\nimport RetornosTiss from './pages/app/RetornosTiss'\nimport DetalheRetornoTiss from './pages/app/DetalheRetornoTiss'",
    )
  }

  if (!next.includes('path="/integracoes/tiss/retornos"')) {
    next = next.replace(
      '          <Route path="/configuracoes/integracao" element={',
      '          <Route path="/integracoes/tiss/retornos" element={<ProtectedRoute requiredPlan="basic"><RetornosTiss /></ProtectedRoute>} />\n          <Route path="/integracoes/tiss/retornos/:id" element={<ProtectedRoute requiredPlan="basic"><DetalheRetornoTiss /></ProtectedRoute>} />\n\n          <Route path="/configuracoes/integracao" element={',
    )
  }
  return next
})

updateFile('src/components/layout/AppSidebar.jsx', (source) => {
  let next = source
  if (!next.includes('  Inbox,\n')) {
    next = next.replace('  ExternalLink\n', '  ExternalLink,\n  Inbox\n')
  }

  if (!next.includes("href: '/integracoes/tiss/retornos'")) {
    const anchor = `        { \n          href: '/conciliacao/importar-demonstrativo', \n          label: 'Importar Demonstrativo', \n          icon: FileSpreadsheet, \n          color: 'text-cyan-600',\n          badge: null,\n          description: 'Importar arquivos de demonstrativo'\n        },`
    const addition = `${anchor}\n        {\n          href: '/integracoes/tiss/retornos',\n          label: 'Retornos TISS',\n          icon: Inbox,\n          color: 'text-violet-600',\n          badge: null,\n          description: 'Mensagens recebidas das operadoras'\n        },`
    if (!next.includes(anchor)) throw new Error('Âncora do menu Importar Demonstrativo não encontrada.')
    next = next.replace(anchor, addition)
  }
  return next
})

console.log('Navegação e configuração TISS atualizadas de forma idempotente.')
