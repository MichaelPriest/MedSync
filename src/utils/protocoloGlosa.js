const texto = (value) => String(value ?? '').trim()

const unicos = (values) => [...new Set(values.map(texto).filter(Boolean))]

/**
 * Resolve o protocolo da glosa sem confundir o protocolo do demonstrativo
 * de pagamento/analise de conta com o protocolo original da glosa.
 */
export function resolverProtocoloGlosa(recurso = {}, conciliacao = {}) {
  const glosaMeta = recurso.glosas?.metadata || {}
  const recursoMeta = recurso.metadata || {}
  const protocoloExplicito = [
    recurso.numero_protocolo_origem,
    glosaMeta.numero_protocolo,
    glosaMeta.protocolo,
    recursoMeta.numero_protocolo_glosa,
    recursoMeta.protocolo_glosa,
    recursoMeta.numero_protocolo_origem,
    // Recursos importados especificamente de lote de glosas carregam o protocolo
    // original em protocolo_geral. Não usar esse campo em recursos de outras
    // origens, pois pode representar apenas o protocolo da conciliação.
    recursoMeta.origem === 'LOTE_GLOSA' ? recursoMeta.protocolo_geral : '',
  ].map(texto).find(Boolean)

  if (protocoloExplicito) {
    return { protocolo: protocoloExplicito, conflito: false }
  }

  const loteMeta = conciliacao.metadata || {}
  const protocolosDoLote = unicos([
    loteMeta.protocolo,
    ...(Array.isArray(loteMeta.protocolos)
      ? loteMeta.protocolos.map((item) => item?.numero)
      : []),
  ])

  if (protocolosDoLote.length === 1) {
    return { protocolo: protocolosDoLote[0], conflito: false }
  }

  return { protocolo: '', conflito: protocolosDoLote.length > 1 }
}
