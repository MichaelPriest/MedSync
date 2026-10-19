const n = (value) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}
const positive = (value) => Math.max(0, n(value))
const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

export const consolidarRecursos = (recursos = []) => {
  const rows = Array.isArray(recursos) ? recursos : []
  let solicitado = 0
  let deferido = 0
  let indeferido = 0
  let emAberto = 0
  const guias = new Set()

  for (const recurso of rows) {
    const req = positive(recurso?.valor_solicitado ?? recurso?.valor ?? recurso?.valor_glosa)
    let def = clamp(positive(recurso?.valor_deferido), 0, req)
    const metaIndeferido = recurso?.metadata && typeof recurso.metadata === 'object'
      ? recurso.metadata.valor_indeferido
      : 0
    const valorIndeferido = positive(recurso?.valor_indeferido) > 0
      ? recurso.valor_indeferido
      : metaIndeferido
    let ind = clamp(positive(valorIndeferido), 0, Math.max(0, req - def))
    const status = String(recurso?.status || '').toLowerCase()

    if (status === 'indeferido' && ind === 0) ind = Math.max(0, req - def)
    if (status === 'deferido' && def === 0 && ind === 0 && req > 0) def = req

    const aberto = ['deferido', 'indeferido'].includes(status)
      ? 0
      : Math.max(0, req - def - ind)

    solicitado += req
    deferido += def
    indeferido += ind
    emAberto += aberto

    const guiaKey = recurso?.guia_tiss_id
      || recurso?.glosas?.guia_tiss_id
      || recurso?.metadata?.guia_id
      || recurso?.metadata?.numero_guia
      || recurso?.metadata?.numero_guia_prestador
      || recurso?.glosa_id
    if (guiaKey) guias.add(String(guiaKey))
  }

  return {
    solicitado: Number(solicitado.toFixed(2)),
    deferido: Number(deferido.toFixed(2)),
    indeferido: Number(indeferido.toFixed(2)),
    emAberto: Number(emAberto.toFixed(2)),
    qtdGuias: guias.size,
  }
}

export const extrairRecursosMetadata = (metadata = {}) => {
  const protocolos = Array.isArray(metadata?.protocolos) ? metadata.protocolos : []
  return protocolos
    .filter((item) => item?.tipo === 'recurso' && (item?.numero || item?.valor_glosa))
    .map((item) => ({
      numero_protocolo: item.numero || null,
      valor_solicitado: positive(item.valor_glosa),
      valor_deferido: 0,
      valor_indeferido: 0,
      status: 'aberto',
      data_protocolo: item.data_registro || null,
      metadata: { origem: 'metadata_legado', observacao: item.observacao || '' },
    }))
}

export const consolidarRecursosComFallback = ({ recursos = [], conciliacao = {}, metadata = {} } = {}) => {
  if (Array.isArray(recursos) && recursos.length > 0) return consolidarRecursos(recursos)

  const solicitadoConciliacao = positive(conciliacao?.valor_recurso)
  if (solicitadoConciliacao > 0) {
    const deferido = clamp(positive(conciliacao?.valor_recurso_deferido), 0, solicitadoConciliacao)
    const indeferido = clamp(
      positive(conciliacao?.valor_recurso_indeferido),
      0,
      Math.max(0, solicitadoConciliacao - deferido)
    )
    const restante = Math.max(0, solicitadoConciliacao - deferido - indeferido)
    const abertoInformado = positive(conciliacao?.valor_recurso_em_aberto)
    const emAberto = abertoInformado > 0 ? Math.min(restante, abertoInformado) : restante
    const guiasMetadata = Array.isArray(metadata?.guias_recursadas) ? metadata.guias_recursadas.length : 0
    return { solicitado: solicitadoConciliacao, deferido, indeferido, emAberto, qtdGuias: guiasMetadata }
  }

  const recursosMetadata = extrairRecursosMetadata(metadata)
  const consolidado = consolidarRecursos(recursosMetadata)
  const qtdGuiasMetadata = Array.isArray(metadata?.guias_recursadas) ? metadata.guias_recursadas.length : 0
  return { ...consolidado, qtdGuias: qtdGuiasMetadata || consolidado.qtdGuias }
}

export const calcularGlosaOriginal = ({ conciliacao = {}, valorRecursado = 0, valorGlosaAtual, valorGlosaAceita } = {}) => {
  const metadata = conciliacao?.metadata || {}
  const atual = positive(valorGlosaAtual ?? conciliacao?.valor_glosa)
  const aceita = positive(valorGlosaAceita ?? conciliacao?.valor_glosa_aceito)
  const persistida = positive(conciliacao?.valor_glosa_original)
  const calculada = Math.max(atual, aceita + positive(valorRecursado))

  // Metadata é apenas fallback legado. Nunca deve sobrescrever uma base
  // financeira persistida/calculável, pois pode representar snapshot antigo.
  if (persistida > 0 || calculada > 0) return Math.max(persistida, calculada)
  return positive(metadata?.valor_glosa)
}
