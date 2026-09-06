from pathlib import Path


def patch(path, old, new, expected=1):
    p = Path(path)
    text = p.read_text(encoding='utf-8')
    found = text.count(old)
    if found != expected:
        raise SystemExit(f'{path}: esperado {expected} ocorrência(s), encontrado {found}: {old[:120]!r}')
    p.write_text(text.replace(old, new), encoding='utf-8')


def insert_before(path, marker, content):
    patch(path, marker, content + marker)


# -----------------------------------------------------------------------------
# Credenciais TISS compartilhadas + teste escopado do worker
# -----------------------------------------------------------------------------
path = 'supabase/functions/integracao-tiss/index.ts'
patch(path,
"import { persistIncomingXml } from '../_shared/tissQueue.ts'\n",
"import { persistIncomingXml } from '../_shared/tissQueue.ts'\nimport { resolveSharedIntegrationCredentials } from '../_shared/tissCredentials.ts'\n")
patch(path,
"  if (!data) throw new HttpError(404, 'Integração TISS ainda não configurada para este convênio.')\n  return data\n}",
"  if (!data) throw new HttpError(404, 'Integração TISS ainda não configurada para este convênio.')\n  return resolveSharedIntegrationCredentials(admin, data)\n}")
patch(path,
"  login_configurado: Boolean(config.login),\n",
"  login_configurado: Boolean(config.login),\n  credencial_compartilhada_configurada: Boolean(config.credential_source_integration_id),\n")
patch(path,
"  const { data: existing, error: existingError } = await admin.from('convenios_integracao').select('*').eq('convenio_id', convenioId).maybeSingle()\n  if (existingError) throw existingError\n  const providerCodes = sanitizeProviderCodes(input?.prestador_codigos)\n",
"  const { data: existing, error: existingError } = await admin.from('convenios_integracao').select('*').eq('convenio_id', convenioId).maybeSingle()\n  if (existingError) throw existingError\n  const existingResolved = existing ? await resolveSharedIntegrationCredentials(admin, existing) : existing\n  const providerCodes = sanitizeProviderCodes(input?.prestador_codigos)\n")
patch(path,
"  if (authType === 'BASIC' && (!(trim(input?.login) || trim(existing?.login)) || (!input?.senha && !existing?.senha))) throw new HttpError(400, 'Informe login e senha para Basic Authentication.')\n  if (authType === 'API_KEY' && (!input?.api_key && !existing?.api_key)) throw new HttpError(400, 'Informe a API Key.')\n  if (authType === 'CERTIFICATE' && (!input?.certificado_base64 && !existing?.certificado_base64)) throw new HttpError(400, 'Informe o certificado digital PFX/P12 ou PEM.')\n",
"  if (authType === 'BASIC' && (!(trim(input?.login) || trim(existingResolved?.login)) || (!input?.senha && !existingResolved?.senha))) throw new HttpError(400, 'Informe login e senha para Basic Authentication.')\n  if (authType === 'API_KEY' && (!input?.api_key && !existingResolved?.api_key)) throw new HttpError(400, 'Informe a API Key.')\n  if (authType === 'CERTIFICATE' && (!input?.certificado_base64 && !existingResolved?.certificado_base64)) throw new HttpError(400, 'Informe o certificado digital PFX/P12 ou PEM.')\n")
patch(path,
"    if (!payload.oauth_token_url || !payload.oauth_client_id || (!input?.oauth_client_secret && !existing?.oauth_client_secret)) {\n",
"    if (!payload.oauth_token_url || !payload.oauth_client_id || (!input?.oauth_client_secret && !existingResolved?.oauth_client_secret)) {\n")
patch(path,
"  const { data, error } = await query.select('*').single()\n  if (error) throw error\n  return sanitizeConfig(data)\n}",
"  const { data, error } = await query.select('*').single()\n  if (error) throw error\n  return sanitizeConfig(await resolveSharedIntegrationCredentials(admin, data))\n}")

path = 'supabase/functions/tiss-sync-worker/index.ts'
patch(path,
"import { ensureAutoConciliationsFromXml } from '../_shared/tissAutoConciliation.ts'\n",
"import { ensureAutoConciliationsFromXml } from '../_shared/tissAutoConciliation.ts'\nimport { resolveSharedIntegrationCredentials } from '../_shared/tissCredentials.ts'\n")
patch(path,
"async function runConfig(admin: any, config: any, runtime: ProcessorRuntime) {\n  assertTissVersion(config.versao_padrao || TISS_DEFAULT_VERSION)\n",
"async function runConfig(admin: any, config: any, runtime: ProcessorRuntime) {\n  config = await resolveSharedIntegrationCredentials(admin, config)\n  assertTissVersion(config.versao_padrao || TISS_DEFAULT_VERSION)\n")
patch(path,
"    const syncKey = await verifyKey(admin, req)\n    const runtime: ProcessorRuntime = { supabaseUrl, serviceRoleKey, syncKey }\n    const { data: configs, error } = await admin.from('convenios_integracao').select('*').eq('ativo', true).eq('sincronizacao_automatica', true).limit(100)\n    if (error) throw error\n    const due = (configs || []).filter(shouldRun)\n",
"    const syncKey = await verifyKey(admin, req)\n    const runtime: ProcessorRuntime = { supabaseUrl, serviceRoleKey, syncKey }\n    const body = await req.json().catch(() => ({}))\n    const requestedConvenios = [...new Set(asArray(body?.convenio_ids)\n      .map((value) => trim(value))\n      .filter((value) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)))]\n      .slice(0, 10)\n    const scopedForce = body?.force === true && requestedConvenios.length > 0\n\n    let configQuery = admin.from('convenios_integracao').select('*').eq('ativo', true).eq('sincronizacao_automatica', true)\n    if (requestedConvenios.length) configQuery = configQuery.in('convenio_id', requestedConvenios)\n    const { data: configs, error } = await configQuery.limit(100)\n    if (error) throw error\n    const due = scopedForce ? (configs || []) : (configs || []).filter(shouldRun)\n")
patch(path,
"    return json({ success: true, data: { elegiveis: due.length, processados: results.length, resultados: results } })\n",
"    return json({ success: true, data: { modo: requestedConvenios.length ? 'escopado' : 'agendado', forcar: scopedForce, elegiveis: due.length, processados: results.length, resultados: results } })\n")

# -----------------------------------------------------------------------------
# Caixa de Retornos TISS em linguagem operacional
# -----------------------------------------------------------------------------
path = 'src/pages/app/RetornosTiss.jsx'
patch(path,
"} from '../../services/tissMensagensService'\n",
"} from '../../services/tissMensagensService'\nimport { obterLeituraHumanaTiss, TISS_STATUS_HUMAN_LABELS } from '../../utils/tissRetornoHumano'\n")
patch(path,
"    {TISS_STATUS_LABELS[value] || value}\n",
"    {TISS_STATUS_HUMAN_LABELS[value] || TISS_STATUS_LABELS[value] || value}\n")
patch(path,
"      if (convenio !== 'todos' && item.convenio_id !== convenio) return false\n      if (!termo) return true\n\n      return [\n",
"      if (convenio !== 'todos' && item.convenio_id !== convenio) return false\n      const leitura = obterLeituraHumanaTiss(item)\n      if (!termo) return true\n\n      return [\n")
patch(path,
"        item.erro_processamento,\n      ].filter(Boolean).join(' ').toLowerCase().includes(termo)\n",
"        item.erro_processamento,\n        leitura.title,\n        leitura.summary,\n        leitura.nextAction,\n      ].filter(Boolean).join(' ').toLowerCase().includes(termo)\n")
patch(path,
"<td className=\"max-w-[280px] px-5 py-4\"><div className=\"text-sm font-medium text-gray-900\">{TISS_TIPO_LABELS[item.tipo_mensagem] || item.tipo_mensagem}</div><div className=\"mt-0.5 font-mono text-[11px] text-gray-400\" title={item.hash_sha256}>{shortHash(item.hash_sha256)}</div></td>",
"<td className=\"max-w-[360px] px-5 py-4\"><div className=\"text-sm font-semibold text-gray-900\">{obterLeituraHumanaTiss(item).title}</div><div className=\"mt-1 text-xs leading-5 text-gray-600\">{obterLeituraHumanaTiss(item).summary}</div><div className=\"mt-1 text-[11px] text-gray-400\">{TISS_TIPO_LABELS[item.tipo_mensagem] || item.tipo_mensagem} · <span className=\"font-mono\" title={item.hash_sha256}>{shortHash(item.hash_sha256)}</span></div></td>")
patch(path,
"<td className=\"px-5 py-4\"><div className=\"text-sm text-gray-800\">{item.conciliacoes?.numero_lote || 'Não vinculada'}</div>{item.conciliacoes?.status && <div className=\"mt-0.5 text-xs text-gray-500\">{item.conciliacoes.status}</div>}</td>",
"<td className=\"px-5 py-4\"><div className=\"text-sm text-gray-800\">{item.conciliacoes?.numero_lote || 'Não vinculada'}</div>{item.conciliacoes?.status && <div className=\"mt-0.5 text-xs text-gray-500\">{item.conciliacoes.status}</div>}<div className=\"mt-1 text-xs font-medium text-indigo-600\">{obterLeituraHumanaTiss(item).effect}</div></td>")
patch(path,
"<div><p className=\"text-sm font-medium text-gray-800\">{TISS_TIPO_LABELS[item.tipo_mensagem] || item.tipo_mensagem}</p><p className=\"mt-1 text-xs text-gray-500\">Protocolo {item.numero_protocolo || '—'} · TISS {item.versao_tiss || '—'}</p></div>",
"<div><p className=\"text-sm font-semibold text-gray-900\">{obterLeituraHumanaTiss(item).title}</p><p className=\"mt-1 text-xs leading-5 text-gray-600\">{obterLeituraHumanaTiss(item).summary}</p><p className=\"mt-1 text-xs text-gray-500\">Protocolo {item.numero_protocolo || '—'} · TISS {item.versao_tiss || '—'}</p></div>")

path = 'src/pages/app/DetalheRetornoTiss.jsx'
patch(path,
"} from '../../services/tissMensagensService'\n",
"} from '../../services/tissMensagensService'\nimport { obterLeituraHumanaTiss, TISS_STATUS_HUMAN_LABELS } from '../../utils/tissRetornoHumano'\n")
patch(path,
"const STATUS_STYLES = {\n  pendente: 'border-amber-200 bg-amber-50 text-amber-800',\n  processando: 'border-blue-200 bg-blue-50 text-blue-800',\n  processado: 'border-emerald-200 bg-emerald-50 text-emerald-800',\n  ignorado: 'border-gray-200 bg-gray-100 text-gray-700',\n  erro: 'border-red-200 bg-red-50 text-red-800',\n}\n",
"const STATUS_STYLES = {\n  pendente: 'border-amber-200 bg-amber-50 text-amber-800',\n  processando: 'border-blue-200 bg-blue-50 text-blue-800',\n  processado: 'border-emerald-200 bg-emerald-50 text-emerald-800',\n  ignorado: 'border-gray-200 bg-gray-100 text-gray-700',\n  erro: 'border-red-200 bg-red-50 text-red-800',\n}\n\nconst READING_STYLES = {\n  success: 'border-emerald-200 bg-emerald-50 text-emerald-950',\n  danger: 'border-red-200 bg-red-50 text-red-950',\n  warning: 'border-amber-200 bg-amber-50 text-amber-950',\n  info: 'border-blue-200 bg-blue-50 text-blue-950',\n  neutral: 'border-gray-200 bg-gray-50 text-gray-900',\n}\n")
patch(path,
"  const metadata = mensagem?.metadata && typeof mensagem.metadata === 'object' ? mensagem.metadata : {}\n  const metadataEntries = useMemo(\n",
"  const metadata = mensagem?.metadata && typeof mensagem.metadata === 'object' ? mensagem.metadata : {}\n  const leitura = useMemo(() => obterLeituraHumanaTiss(mensagem || {}), [mensagem])\n  const metadataEntries = useMemo(\n")
patch(path,
"            <h1 className=\"text-2xl font-bold text-gray-900\">{TISS_TIPO_LABELS[mensagem.tipo_mensagem] || mensagem.tipo_mensagem}</h1>\n            <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${statusStyle}`}>{TISS_STATUS_LABELS[mensagem.status_processamento] || mensagem.status_processamento}</span>\n",
"            <h1 className=\"text-2xl font-bold text-gray-900\">{leitura.title}</h1>\n            <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${statusStyle}`}>{TISS_STATUS_HUMAN_LABELS[mensagem.status_processamento] || TISS_STATUS_LABELS[mensagem.status_processamento] || mensagem.status_processamento}</span>\n")
patch(path,
"          <p className=\"mt-2 text-sm text-gray-500\">Recebido em {formatDateTime(mensagem.recebido_em)} · TISS {mensagem.versao_tiss || 'não identificada'}</p>\n",
"          <p className=\"mt-2 text-sm text-gray-500\">{TISS_TIPO_LABELS[mensagem.tipo_mensagem] || mensagem.tipo_mensagem} · Recebido em {formatDateTime(mensagem.recebido_em)} · TISS {mensagem.versao_tiss || 'não identificada'}</p>\n")
old_error = """      {mensagem.status_processamento === 'erro' && (\n        <div className=\"rounded-2xl border border-red-200 bg-red-50 p-4\">\n          <div className=\"flex items-start gap-3\">\n            <AlertTriangle className=\"mt-0.5 h-5 w-5 flex-none text-red-600\" />\n            <div><h2 className=\"font-semibold text-red-900\">Falha no processamento</h2><p className=\"mt-1 whitespace-pre-wrap text-sm text-red-800\">{mensagem.erro_processamento || 'O processador marcou esta mensagem com erro sem detalhe adicional.'}</p></div>\n          </div>\n        </div>\n      )}\n"""
new_error = """      <div className={`rounded-2xl border p-5 ${READING_STYLES[leitura.tone] || READING_STYLES.neutral}`}>\n        <div className=\"flex items-start gap-3\">\n          {leitura.tone === 'success' ? <ShieldCheck className=\"mt-0.5 h-5 w-5 flex-none text-emerald-600\" /> : <AlertTriangle className=\"mt-0.5 h-5 w-5 flex-none\" />}\n          <div className=\"min-w-0\">\n            <h2 className=\"font-semibold\">{leitura.title}</h2>\n            <p className=\"mt-1 text-sm leading-6\">{leitura.summary}</p>\n            <div className=\"mt-3 rounded-xl bg-white/70 p-3 text-sm\"><strong>Próximo passo:</strong> {leitura.nextAction}</div>\n            {leitura.effect && <p className=\"mt-2 text-xs font-semibold\">Efeito financeiro: {leitura.effect}</p>}\n          </div>\n        </div>\n      </div>\n\n      {leitura.technicalDetail && (\n        <details className=\"rounded-2xl border border-gray-200 bg-white p-4 text-sm text-gray-700\">\n          <summary className=\"cursor-pointer font-medium text-gray-800\">Ver detalhe técnico</summary>\n          <p className=\"mt-3 whitespace-pre-wrap font-mono text-xs leading-5 text-gray-600\">{leitura.technicalDetail}</p>\n        </details>\n      )}\n"""
patch(path, old_error, new_error)
patch(path,
"{TISS_STATUS_LABELS[mensagem.status_processamento] || mensagem.status_processamento}</span></Info>",
"{TISS_STATUS_HUMAN_LABELS[mensagem.status_processamento] || TISS_STATUS_LABELS[mensagem.status_processamento] || mensagem.status_processamento}</span></Info>")

# -----------------------------------------------------------------------------
# Detalhes da conciliação: competência MM/AAAA e anexos TISS visíveis
# -----------------------------------------------------------------------------
path = 'src/pages/app/DetalhesConciliacao.jsx'
insert_before(path,
"// =============================================\n// FUNÇÃO: formatar múltiplas datas de pagamento\n// =============================================\n",
"const formatarCompetencia = (value) => {\n  if (!value) return 'N/A'\n  const match = String(value).trim().match(/^(\\d{4})-(\\d{2})/)\n  if (!match) return 'N/A'\n  return `${match[2]}/${match[1]}`\n}\n\n")
patch(path,
"Competência: {preNota.data_competencia ? formatarData(preNota.data_competencia) : 'N/A'}",
"Competência: {preNota.data_competencia ? formatarCompetencia(preNota.data_competencia) : 'N/A'}")
patch(path,
"const SecaoAnexos = ({ titulo, categoria, anexos, conciliacaoId, tenantId, onRefresh }) => {\n  const [expanded, setExpanded] = useState(true)\n  const anexosFiltrados = anexos.filter(a => a.categoria === categoria)\n",
"const SecaoAnexos = ({ titulo, categoria, categorias = null, anexos, conciliacaoId, tenantId, onRefresh, permitirUpload = true }) => {\n  const [expanded, setExpanded] = useState(true)\n  const categoriasAceitas = new Set(Array.isArray(categorias) && categorias.length ? categorias : [categoria])\n  const anexosFiltrados = anexos.filter(a => categoriasAceitas.has(a.categoria || 'geral'))\n")
patch(path,
"  const formatFileSize = (bytes) => {\n    if (bytes === 0) return '0 Bytes'\n    const k = 1024\n    const sizes = ['Bytes', 'KB', 'MB', 'GB']\n    const i = Math.floor(Math.log(bytes) / Math.log(k))\n    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]\n  }\n",
"  const formatFileSize = (bytes) => {\n    const value = Number(bytes)\n    if (!Number.isFinite(value) || value < 0) return 'Tamanho não informado'\n    if (value === 0) return '0 Bytes'\n    const k = 1024\n    const sizes = ['Bytes', 'KB', 'MB', 'GB']\n    const i = Math.min(sizes.length - 1, Math.floor(Math.log(value) / Math.log(k)))\n    return parseFloat((value / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]\n  }\n")
patch(path,
"          <UploadAnexo\n            conciliacaoId={conciliacaoId}\n            categoria={categoria}\n            tenantId={tenantId}\n            onUploaded={onRefresh}\n          />\n",
"          {permitirUpload && (\n            <UploadAnexo\n              conciliacaoId={conciliacaoId}\n              categoria={categoria}\n              tenantId={tenantId}\n              onUploaded={onRefresh}\n            />\n          )}\n")
patch(path,
"  const historicoPagamentos = conciliacao?.historico_pagamentos || []\n",
"  const historicoPagamentos = conciliacao?.historico_pagamentos || []\n  const categoriasAnexoConhecidas = new Set(['geral', 'pagamento', 'nota_fiscal', 'glosa', 'recurso', 'xml', 'xml_tiss_webservice', 'protocolo'])\n  const categoriasAnexosExtras = [...new Set((anexos || []).map((item) => item.categoria || 'geral').filter((categoria) => !categoriasAnexoConhecidas.has(categoria)))]\n")
patch(path,
"{conciliacao.data_competencia ? formatarData(conciliacao.data_competencia) : 'N/A'}</p></div>",
"{conciliacao.data_competencia ? formatarCompetencia(conciliacao.data_competencia) : 'N/A'}</p></div>")
patch(path,
"              <SecaoAnexos titulo=\"Arquivos XML\" categoria=\"xml\" anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />\n              <SecaoAnexos titulo=\"Protocolos de Envio\" categoria=\"protocolo\" anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />\n",
"              <SecaoAnexos titulo=\"Retornos TISS / XML do Webservice\" categoria=\"xml\" categorias={['xml', 'xml_tiss_webservice']} anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />\n              <SecaoAnexos titulo=\"Protocolos de Envio\" categoria=\"protocolo\" anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} />\n              {categoriasAnexosExtras.length > 0 && (\n                <SecaoAnexos titulo=\"Outros documentos\" categoria={categoriasAnexosExtras[0]} categorias={categoriasAnexosExtras} anexos={anexos} conciliacaoId={id} tenantId={conciliacao.tenant_id} onRefresh={carregarDados} permitirUpload={false} />\n              )}\n")

# -----------------------------------------------------------------------------
# Nova/Edita conciliação: identidade de lote, siglas e duplicidade amigável
# -----------------------------------------------------------------------------
path = 'src/pages/app/NovaConciliacao.jsx'
patch(path,
"import autoTable from 'jspdf-autotable'\n",
"import autoTable from 'jspdf-autotable'\nimport { atendimentoFromPreNotaType, buildConciliationLot, canonicalConciliationLot, inferPreNotaTypeFromXml } from '../../utils/conciliacaoIdentity'\n")
patch(path,
"        xmlDoc: xmlDoc\n",
"        xmlDoc: xmlDoc,\n        guiaTipos: guiasList.map((guia) => guia.tipo).filter(Boolean)\n")
patch(path, "    pre_nota_tipo: 'PS',\n", "    pre_nota_tipo: '',\n", expected=2)
patch(path,
"  useEffect(() => {\n    if (formData.pre_nota_tipo === 'PS') {\n      setFormData(prev => ({ ...prev, tipo_atendimento: 'Pronto Socorro' }))\n    } else if (formData.pre_nota_tipo === 'INT') {\n      setFormData(prev => ({ ...prev, tipo_atendimento: 'Internação' }))\n    } else if (formData.pre_nota_tipo === 'AMB') {\n      setFormData(prev => ({ ...prev, tipo_atendimento: 'Ambulatorial' }))\n    }\n  }, [formData.pre_nota_tipo])\n",
"  useEffect(() => {\n    setFormData(prev => ({ ...prev, tipo_atendimento: atendimentoFromPreNotaType(formData.pre_nota_tipo) }))\n  }, [formData.pre_nota_tipo])\n")
patch(path,
"      setFormData(prev => ({\n        ...prev,\n        pre_nota_numero: previewData.numeroLote || prev.pre_nota_numero,\n",
"      const inferenciaTipo = inferPreNotaTypeFromXml({ numeroLote: previewData.numeroLote, guiaTipos: previewData.guiaTipos })\n      if (!inferenciaTipo.type && !formData.pre_nota_tipo) {\n        alertType = 'warning'\n        alertMessage += ' | Selecione PS, AMB ou EXA: uma guia SP/SADT não define essa categoria sozinha.'\n      }\n\n      setFormData(prev => ({\n        ...prev,\n        pre_nota_tipo: inferenciaTipo.type || prev.pre_nota_tipo,\n        pre_nota_numero: previewData.numeroLote || prev.pre_nota_numero,\n")
patch(path,
"    if (!formData.pre_nota_numero.trim()) newErrors.pre_nota_numero = 'Pré-nota é obrigatória'\n",
"    if (!formData.pre_nota_tipo) newErrors.pre_nota_tipo = 'Selecione PS, INT, AMB ou EXA'\n    if (!formData.pre_nota_numero.trim()) newErrors.pre_nota_numero = 'Pré-nota é obrigatória'\n")
patch(path,
"      const preNotaCompleta = `${formData.pre_nota_tipo}/${formData.pre_nota_numero}`\n",
"      const preNotaCompleta = buildConciliationLot(formData.pre_nota_tipo, formData.pre_nota_numero)\n")
patch(path,
"      const conciliacaoData = {\n",
"      const { data: duplicadas, error: duplicateError } = await supabase.rpc('find_conciliacao_duplicate', {\n        p_tenant_id: tenantAtual.id,\n        p_convenio_id: formData.convenio_id,\n        p_unidade_id: formData.unidade_id,\n        p_numero_lote: preNotaCompleta,\n        p_exclude_id: null\n      })\n      if (duplicateError) throw duplicateError\n      if (duplicadas?.length) {\n        const existente = duplicadas[0]\n        setAlert({ type: 'error', message: `Esta conciliação já existe (${existente.numero_lote}, status ${existente.status || 'N/A'}). O cadastro duplicado foi bloqueado.` })\n        return\n      }\n\n      const conciliacaoData = {\n")
patch(path,
"          tipo_atendimento: formData.tipo_atendimento,\n          qtd_contas: parseInt(formData.qtd_contas),\n",
"          tipo_atendimento: formData.tipo_atendimento,\n          tipo_pre_nota: formData.pre_nota_tipo,\n          identidade_lote: canonicalConciliationLot(preNotaCompleta),\n          qtd_contas: parseInt(formData.qtd_contas),\n")
patch(path,
"      setAlert({ type: 'error', message: `Erro ao criar conciliação: ${error.message}` })\n",
"      if (error?.code === '23505') setAlert({ type: 'error', message: 'Esta conciliação já está cadastrada para a mesma operadora, unidade e lote/pré-nota.' })\n      else setAlert({ type: 'error', message: `Erro ao criar conciliação: ${error.message}` })\n")
patch(path,
"                      <option value=\"PS\">PS</option>\n",
"                      <option value=\"\">Selecione</option>\n                      <option value=\"PS\">PS</option>\n")

path = 'src/pages/app/EditarConciliacao.jsx'
patch(path,
"import { notify } from '../../lib/notify'\n",
"import { notify } from '../../lib/notify'\nimport { buildConciliationLot, canonicalConciliationLot, parseConciliationReference } from '../../utils/conciliacaoIdentity'\n")
patch(path, "    pre_nota_tipo: 'PS',\n", "    pre_nota_tipo: '',\n")
patch(path,
"      const preNotaParts = data.numero_lote?.split('/') || ['PS', '']\n      const metadata = data.metadata || {}\n",
"      const preNotaRef = parseConciliationReference(data.numero_lote)\n      const metadata = data.metadata || {}\n")
patch(path,
"        pre_nota_tipo: preNotaParts[0] || 'PS',\n        pre_nota_numero: preNotaParts[1] || '',\n",
"        pre_nota_tipo: preNotaRef.type || metadata.tipo_pre_nota || '',\n        pre_nota_numero: preNotaRef.reference || '',\n")
patch(path,
"    if (!formData.pre_nota_numero.trim()) newErrors.pre_nota_numero = 'Pré-nota é obrigatória'\n",
"    if (!formData.pre_nota_tipo) newErrors.pre_nota_tipo = 'Selecione PS, INT, AMB ou EXA'\n    if (!formData.pre_nota_numero.trim()) newErrors.pre_nota_numero = 'Pré-nota é obrigatória'\n")
patch(path,
"      const preNotaCompleta = `${formData.pre_nota_tipo}/${formData.pre_nota_numero}`\n",
"      const preNotaCompleta = buildConciliationLot(formData.pre_nota_tipo, formData.pre_nota_numero)\n")
patch(path,
"      // Construir metadata\n      const metadata = {\n        tipo_atendimento: formData.tipo_atendimento,\n",
"      const { data: duplicadas, error: duplicateError } = await supabase.rpc('find_conciliacao_duplicate', {\n        p_tenant_id: tenantAtual.id,\n        p_convenio_id: formData.convenio_id,\n        p_unidade_id: formData.unidade_id,\n        p_numero_lote: preNotaCompleta,\n        p_exclude_id: id\n      })\n      if (duplicateError) throw duplicateError\n      if (duplicadas?.length) throw new Error(`Duplicidade bloqueada: já existe ${duplicadas[0].numero_lote} para a mesma operadora e unidade.`)\n\n      // Construir metadata\n      const metadata = {\n        tipo_atendimento: formData.tipo_atendimento,\n        tipo_pre_nota: formData.pre_nota_tipo,\n        identidade_lote: canonicalConciliationLot(preNotaCompleta),\n")
patch(path,
"      notify.error(`Erro ao atualizar conciliação: ${error.message}`)\n",
"      if (error?.code === '23505') notify.error('Já existe uma conciliação com a mesma operadora, unidade e lote/pré-nota.')\n      else notify.error(`Erro ao atualizar conciliação: ${error.message}`)\n")
patch(path,
"                        <option value=\"PS\">PS</option>\n",
"                        <option value=\"\">Selecione</option>\n                        <option value=\"PS\">PS</option>\n")

# -----------------------------------------------------------------------------
# Regressões estáticas para os novos gates
# -----------------------------------------------------------------------------
path = 'tests/tissEdgeScopeGuards.test.mjs'
text = Path(path).read_text(encoding='utf-8')
append = """

test('worker aceita execução interna escopada sem ampliar automação', () => {
  const worker = read('supabase/functions/tiss-sync-worker/index.ts')
  assert.match(worker, /requestedConvenios/)
  assert.match(worker, /scopedForce/)
  assert.match(worker, /\.in\('convenio_id', requestedConvenios\)/)
  assert.match(worker, /resolveSharedIntegrationCredentials/)
})

test('integração TISS resolve credencial compartilhada apenas no servidor', () => {
  const integration = read('supabase/functions/integracao-tiss/index.ts')
  const credentials = read('supabase/functions/_shared/tissCredentials.ts')
  assert.match(integration, /resolveSharedIntegrationCredentials/)
  assert.match(credentials, /Campos cadastrados diretamente na integração sempre têm/)
  assert.doesNotMatch(credentials, /console\.log/)
})
"""
if "worker aceita execução interna escopada" not in text:
    Path(path).write_text(text.rstrip() + append + '\n', encoding='utf-8')

print('PR #48 follow-up patch aplicado com sucesso.')
