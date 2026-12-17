// A descrição da glosa e a do procedimento são campos distintos.
const firstText = (...values) => values.find(value =>
  typeof value === 'string' && value.trim()
) || ''

const normalizedCode = value => String(value ?? '').trim().replace(/^0+(?=\d)/, '')

export function descricaoProcedimentoRecurso(glosa = {}, item = null) {
  const metadata = glosa?.metadata || {}
  const codigoGlosa = normalizedCode(metadata.codigo_procedimento)
  const codigoItem = normalizedCode(item?.codigo_procedimento)
  const itemCompativel = !codigoGlosa || !codigoItem || codigoGlosa === codigoItem

  const explicit = firstText(
    itemCompativel ? metadata.descricao_procedimento : '',
    item?.descricao_procedimento
  )
  if (explicit) return explicit

  // Compatibilidade com importações antigas do Web Service, que guardavam
  // o procedimento em descricao e o motivo genérico em motivo.
  if (metadata.origem === 'webservice_tiss' &&
      !metadata.descricao_glosa_catalogo && !metadata.descricao_glosa &&
      String(glosa?.motivo || '').trim() === `Glosa TISS ${glosa?.codigo_glosa || ''}`) {
    return firstText(glosa?.descricao)
  }

  return ''
}

export function descricaoProcedimentoSalvo(recurso) {
  return firstText(
    recurso?.metadata?.descricao_procedimento,
    descricaoProcedimentoRecurso(recurso?.glosas)
  )
}
