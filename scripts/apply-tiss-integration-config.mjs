import fs from 'node:fs'

const updateFile = (file, transform) => {
  const before = fs.readFileSync(file, 'utf8')
  const after = transform(before).replace(/[ \t]+$/gm, '')
  if (after !== before) fs.writeFileSync(file, after)
}

updateFile('src/pages/app/ConfiguracoesIntegracao.jsx', (source) =>
  source.replace('<option value="OAUTH">OAuth 2.0</option>', '<option value="OAUTH2">OAuth 2.0</option>')
)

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
  if (!next.includes('  Inbox,\n')) next = next.replace('  ExternalLink\n', '  ExternalLink,\n  Inbox\n')
  if (!next.includes("href: '/integracoes/tiss/retornos'")) {
    const anchor = `        { \n          href: '/conciliacao/importar-demonstrativo', \n          label: 'Importar Demonstrativo', \n          icon: FileSpreadsheet, \n          color: 'text-cyan-600',\n          badge: null,\n          description: 'Importar arquivos de demonstrativo'\n        },`
    if (!next.includes(anchor)) throw new Error('Âncora do menu Importar Demonstrativo não encontrada.')
    next = next.replace(anchor, `${anchor}\n        {\n          href: '/integracoes/tiss/retornos',\n          label: 'Retornos TISS',\n          icon: Inbox,\n          color: 'text-violet-600',\n          badge: null,\n          description: 'Mensagens recebidas das operadoras'\n        },`)
  }
  return next
})

updateFile('supabase/functions/integracao-convenio/index.ts', (source) => {
  if (source.includes("action === 'reprocessar_mensagem_tiss'")) return source

  const anchor = `    if (action === 'salvar_configuracao') {\n      requireRole(profile, ADMIN_ROLES)\n      const data = await saveConfig(admin, profile.tenant_id, convenioId, body?.config || {})\n      return jsonResponse({ success: true, data }, 200, req)\n    }\n\n    const config = await loadConfig(admin, profile.tenant_id, convenioId)`
  if (!source.includes(anchor)) throw new Error('Âncora das ações administrativas da integração não encontrada.')

  const replacement = `    if (action === 'salvar_configuracao') {\n      requireRole(profile, ADMIN_ROLES)\n      const data = await saveConfig(admin, profile.tenant_id, convenioId, body?.config || {})\n      return jsonResponse({ success: true, data }, 200, req)\n    }\n\n    if (action === 'reprocessar_mensagem_tiss') {\n      requireRole(profile, ADMIN_ROLES)\n      const messageId = trim(body?.mensagem_id)\n      if (!messageId) throw new HttpError(400, 'Mensagem TISS não informada.')\n      const { data: message, error: messageError } = await admin\n        .from('tiss_mensagens_recebidas')\n        .select('id, convenio_id, status_processamento, metadata')\n        .eq('id', messageId)\n        .eq('tenant_id', profile.tenant_id)\n        .eq('convenio_id', convenioId)\n        .maybeSingle()\n      if (messageError) throw messageError\n      if (!message) throw new HttpError(404, 'Mensagem TISS não encontrada nesta organização.')\n      if (message.status_processamento === 'processando') throw new HttpError(409, 'A mensagem já está sendo processada.')\n      const { data, error } = await admin\n        .from('tiss_mensagens_recebidas')\n        .update({\n          status_processamento: 'pendente',\n          erro_processamento: null,\n          processado_em: null,\n          updated_at: nowIso(),\n          metadata: { ...(message.metadata || {}), reprocessamento_solicitado_em: nowIso(), reprocessamento_solicitado_por: user.id },\n        })\n        .eq('id', messageId)\n        .eq('tenant_id', profile.tenant_id)\n        .select('id, status_processamento, tentativas, updated_at')\n        .single()\n      if (error) throw error\n      return jsonResponse({ success: true, data }, 200, req)\n    }\n\n    if (action === 'ignorar_mensagem_tiss') {\n      requireRole(profile, ADMIN_ROLES)\n      const messageId = trim(body?.mensagem_id)\n      if (!messageId) throw new HttpError(400, 'Mensagem TISS não informada.')\n      const { data: message, error: messageError } = await admin\n        .from('tiss_mensagens_recebidas')\n        .select('id, convenio_id, status_processamento, metadata')\n        .eq('id', messageId)\n        .eq('tenant_id', profile.tenant_id)\n        .eq('convenio_id', convenioId)\n        .maybeSingle()\n      if (messageError) throw messageError\n      if (!message) throw new HttpError(404, 'Mensagem TISS não encontrada nesta organização.')\n      if (message.status_processamento === 'processado') throw new HttpError(409, 'Mensagem já processada não pode ser ignorada.')\n      if (message.status_processamento === 'processando') throw new HttpError(409, 'Aguarde o processamento em andamento antes de ignorar.')\n      const { data, error } = await admin\n        .from('tiss_mensagens_recebidas')\n        .update({\n          status_processamento: 'ignorado',\n          updated_at: nowIso(),\n          metadata: { ...(message.metadata || {}), ignorado_em: nowIso(), ignorado_por: user.id },\n        })\n        .eq('id', messageId)\n        .eq('tenant_id', profile.tenant_id)\n        .select('id, status_processamento, tentativas, updated_at')\n        .single()\n      if (error) throw error\n      return jsonResponse({ success: true, data }, 200, req)\n    }\n\n    const config = await loadConfig(admin, profile.tenant_id, convenioId)`
  return source.replace(anchor, replacement)
})

console.log('Pacote TISS de configuração, navegação e ações operacionais aplicado.')
