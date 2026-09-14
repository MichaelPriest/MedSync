const minutos = (value) => Math.max(15, Number(value || 60))

export function statusAutomacaoTiss(config, agora = new Date()) {
  if (!config) return { estado: 'nao_configurado', devido: false }
  if (config.ativo === false) return { estado: 'inativo', devido: false }
  if (!config.sincronizacao_automatica) return { estado: 'manual', devido: false }

  const ultimoStatus = String(config.ultima_sincronizacao_status || '').toLowerCase()
  if (ultimoStatus === 'erro') return { estado: 'erro', devido: true }
  if (ultimoStatus === 'aguardando_configuracao') return { estado: 'aguardando_configuracao', devido: false }

  const ultimo = config.ultima_sincronizacao_em ? Date.parse(config.ultima_sincronizacao_em) : NaN
  const intervaloMs = minutos(config.intervalo_sincronizacao_minutos) * 60_000
  const agoraMs = agora instanceof Date ? agora.getTime() : Date.parse(agora)
  const devido = !Number.isFinite(ultimo) || (Number.isFinite(agoraMs) && agoraMs - ultimo >= intervaloMs)

  return {
    estado: devido ? 'devido' : 'em_dia',
    devido,
    proxima_execucao_em: Number.isFinite(ultimo) ? new Date(ultimo + intervaloMs).toISOString() : null,
  }
}

export function resumirAutomacoesTiss(configs = [], agora = new Date()) {
  const itens = configs.map((config) => ({ ...config, diagnostico: statusAutomacaoTiss(config, agora) }))
  return {
    itens,
    total: itens.length,
    automaticas: itens.filter((item) => item.ativo !== false && item.sincronizacao_automatica).length,
    devidas: itens.filter((item) => item.diagnostico.devido).length,
    erros: itens.filter((item) => item.diagnostico.estado === 'erro').length,
    aguardando_configuracao: itens.filter((item) => item.diagnostico.estado === 'aguardando_configuracao').length,
  }
}
