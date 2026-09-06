from pathlib import Path

path = Path('src/components/recursos/BatchRecursoModule.jsx')
text = path.read_text()

# 1. Importa o filtro de recursos elegíveis para envio.
old_import = "import { integracaoTissService } from '../../services/integracaoTissService'"
new_import = old_import + "\nimport { filtrarRecursosPendentesEnvioTiss } from '../../utils/recursoEnvioTiss'"
if "filtrarRecursosPendentesEnvioTiss" not in text:
    if old_import not in text:
        raise SystemExit('import anchor not found')
    text = text.replace(old_import, new_import, 1)

# 2. Calcula somente os recursos ainda elegíveis para envio.
old_hook = """  const codigosGlosaUnicos = useMemo(() => {
    const codigos = new Set()
    itensIndividuais.forEach(item => {
      if (item.codigo_glosa) codigos.add(item.codigo_glosa)
    })
    return Array.from(codigos).sort()
  }, [itensIndividuais])"""
new_hook = old_hook + """

  const recursosPendentesEnvio = useMemo(
    () => filtrarRecursosPendentesEnvioTiss(recursosSalvos),
    [recursosSalvos]
  )"""
if "const recursosPendentesEnvio = useMemo(" not in text:
    if old_hook not in text:
        raise SystemExit('hook anchor not found')
    text = text.replace(old_hook, new_hook, 1)

# 3. Envio webservice sai antes da geração local de XML/MD5.
old_start = """const handleBaixarXml = async (enviarWebservice = false) => {
  if (recursosSalvos.length === 0) {
    notify.error('Nenhum recurso registrado para gerar o XML.')
    return
  }
  
  try {
    // Preparar dados"""
new_start = """const handleBaixarXml = async (enviarWebservice = false) => {
  if (recursosSalvos.length === 0) {
    notify.error('Nenhum recurso registrado para gerar o XML.')
    return
  }

  if (enviarWebservice) {
    if (recursosPendentesEnvio.length === 0) {
      notify.warning('Não há recurso pendente de envio. Recursos protocolados ou finalizados não são reenviados automaticamente.')
      return
    }
    try {
      const envio = await integracaoTissService.enviarRecursoGlosa(
        conciliacao?.id,
        conciliacao?.convenio_id,
        recursosPendentesEnvio.map(recurso => recurso.id)
      )
      notify.success(envio?.protocolo
        ? 'Recurso enviado. Protocolo: ' + envio.protocolo
        : 'Lote TISS enviado com ' + recursosPendentesEnvio.length + ' recurso(s).')
      if (onRefresh) onRefresh()
    } catch (error) {
      console.error('Erro ao enviar recurso TISS:', error)
      notify.error('Erro ao enviar recurso TISS: ' + (error.message || 'Erro desconhecido'))
    }
    return
  }
  
  try {
    // Preparar dados para download manual"""
if "Não há recurso pendente de envio" not in text:
    if old_start not in text:
        raise SystemExit('handle start anchor not found')
    text = text.replace(old_start, new_start, 1)

# 4. Remove o envio antigo depois da montagem do XML.
old_send = """    if (enviarWebservice) {
      const envio = await integracaoTissService.enviarRecursoGlosa(conciliacao?.id, conciliacao?.convenio_id, recursosSalvos.map(recurso => recurso.id))
      notify.success(envio?.protocolo
        ? 'Recurso enviado. Protocolo: ' + envio.protocolo
        : 'Recurso enviado à operadora com sucesso.')
      if (onRefresh) onRefresh()
      return
    }

    // Baixar exatamente em ISO-8859-1, como declarado no XML e usado no hash TISS."""
new_send = """    // Baixar exatamente em ISO-8859-1, como declarado no XML e usado no hash TISS."""
if old_send in text:
    text = text.replace(old_send, new_send, 1)

# 5. Desabilita envio quando não houver item elegível e mostra a quantidade.
old_attrs = """onClick={() => handleBaixarXml(true)}
                    className=\"px-3 py-1.5 text-xs bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 flex items-center gap-1\""" 
new_attrs = """onClick={() => handleBaixarXml(true)}
                    disabled={recursosPendentesEnvio.length === 0}
                    title={recursosPendentesEnvio.length === 0 ? 'Todos os recursos já possuem protocolo ou estão finalizados.' : 'Enviar somente recursos ainda não protocolados.'}
                    className=\"px-3 py-1.5 text-xs bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 flex items-center gap-1 disabled:cursor-not-allowed disabled:opacity-50\""" 
if "disabled={recursosPendentesEnvio.length === 0}" not in text:
    if old_attrs not in text:
        raise SystemExit('send button attrs not found')
    text = text.replace(old_attrs, new_attrs, 1)

old_label = """                    Enviar TISS
                  </button>"""
new_label = """                    Enviar TISS ({recursosPendentesEnvio.length})
                  </button>"""
if "Enviar TISS ({recursosPendentesEnvio.length})" not in text:
    if old_label not in text:
        raise SystemExit('send button label not found')
    text = text.replace(old_label, new_label, 1)

old_flow = '<strong>Fluxo:</strong> Envie direto pelo TISS para registrar o protocolo automaticamente, ou baixe o XML para envio manual.'
new_flow = '<strong>Fluxo:</strong> o envio direto usa geração e validação no servidor e inclui somente recursos ainda não protocolados. O download manual continua disponível separadamente.'
if old_flow in text:
    text = text.replace(old_flow, new_flow, 1)

# Guardas finais: não permitir regressão silenciosa.
required = [
    "filtrarRecursosPendentesEnvioTiss",
    "const recursosPendentesEnvio = useMemo(",
    "Não há recurso pendente de envio",
    "disabled={recursosPendentesEnvio.length === 0}",
    "Enviar TISS ({recursosPendentesEnvio.length})",
]
missing = [item for item in required if item not in text]
if missing:
    raise SystemExit('guardas ausentes: ' + ', '.join(missing))
if "recursosSalvos.map(recurso => recurso.id))" in text:
    raise SystemExit('legacy bulk send still present')

path.write_text(text)
