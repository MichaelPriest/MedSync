const XML_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

const decodeXml = (value = '') => String(value)
  .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
  .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(Number.parseInt(code, 16)))
  .replace(/&(amp|lt|gt|quot|apos);/g, (match, name) => XML_ENTITIES[name] || match)
  .trim()

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const tagRegex = (tag, global = false) => new RegExp(
  `<(?:[A-Za-z_][\\w.-]*:)?${escapeRegex(tag)}\\b[^>]*>([\\s\\S]*?)<\\/(?:[A-Za-z_][\\w.-]*:)?${escapeRegex(tag)}\\s*>`,
  global ? 'gi' : 'i',
)

const first = (xml, tags = []) => {
  for (const tag of tags) {
    const match = String(xml || '').match(tagRegex(tag))
    if (match?.[1] !== undefined) return decodeXml(match[1].replace(/<[^>]+>/g, ''))
  }
  return ''
}

const blocks = (xml, tags = []) => {
  const result = []
  for (const tag of tags) {
    const regex = tagRegex(tag, true)
    let match
    while ((match = regex.exec(String(xml || ''))) !== null) {
      result.push(match[1])
      if (match.index === regex.lastIndex) regex.lastIndex += 1
    }
  }
  return result
}

const money = (value) => {
  const raw = String(value ?? '').trim()
  if (!raw) return 0
  const normalized = raw.includes(',') && raw.includes('.') ? raw.replace(/\./g, '').replace(',', '.') : raw.replace(',', '.')
  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : 0
}
const firstMoney = (xml, tags) => money(first(xml, tags))

const acceptedStatus = (value) => {
  const text = String(value ?? '').trim().toUpperCase()
  if (['1', 'S', 'SIM', 'TRUE', 'DEFERIDO', 'ACATADO'].includes(text)) return 'DEFERIDO'
  if (['0', 'N', 'NAO', 'NÃO', 'FALSE', 'INDEFERIDO', 'NAO_ACATADO', 'NÃO_ACATADO'].includes(text)) return 'INDEFERIDO'
  return text
}

const itemBlocks = (xml) => {
  const leafSets = [
    ['respostaGuiaItens'],
    ['respostaGuia'],
    ['respostaRecursoItemOdonto'],
    ['respostaRecursoGuiaOdonto'],
    ['recursoProcedimento'],
    ['itemRecurso'],
    ['itensGuia'],
  ]
  for (const tags of leafSets) {
    const found = blocks(xml, tags)
    if (found.length) return found
  }
  return []
}

const normalizeItem = (xml) => {
  const recursado = firstMoney(xml, ['valorRecursado', 'valorRecurso'])
  const deferido = firstMoney(xml, ['valorAcatadado', 'valorAcatado', 'valorDeferido'])
  const indeferidoExplicito = firstMoney(xml, ['valorIndeferido'])
  const acatado = acceptedStatus(first(xml, ['recursoAcatado', 'recursoGuiaAcatado', 'recursoAcatadoGuia', 'itemAcatado', 'statusRecurso', 'situacaoRecurso']))
  const indeferido = indeferidoExplicito || (recursado > 0 ? Math.max(0, recursado - deferido) : 0)
  return {
    numero_guia_prestador: first(xml, ['numeroGuiaPrestador', 'numeroGuiaOrigem']),
    numero_guia_operadora: first(xml, ['numeroGuiaOperadora']),
    sequencial_item: first(xml, ['sequencialItem']),
    codigo_tabela: first(xml, ['codigoTabela']),
    codigo_procedimento: first(xml, ['codigoProcedimento']),
    codigo_glosa: first(xml, ['codGlosaItem', 'codGlosaProc', 'codGlosaGuia', 'codGlosa', 'codigoGlosa', 'tipoGlosa']),
    valor_recursado: recursado,
    valor_deferido: deferido,
    valor_indeferido: indeferido,
    justificativa: first(xml, ['justificativaOperadora', 'justificativaOPSnaoAcatadoGuia', 'justificativaItem', 'parecer']),
    status: acatado,
  }
}

const normalizeGroup = (xml, type) => {
  const itens = itemBlocks(xml).map(normalizeItem).filter((item) => (
    item.numero_guia_prestador || item.numero_guia_operadora || item.codigo_procedimento || item.valor_recursado || item.status
  ))
  const recursadoItens = itens.reduce((sum, item) => sum + Math.max(0, item.valor_recursado), 0)
  const deferidoItens = itens.reduce((sum, item) => sum + Math.max(0, item.valor_deferido), 0)
  const indeferidoItens = itens.reduce((sum, item) => sum + Math.max(0, item.valor_indeferido), 0)
  const recursado = firstMoney(xml, ['valorTotalRecursado', 'valorRecursado']) || recursadoItens
  const deferido = firstMoney(xml, ['valorTotalAcatado', 'valorTotalDeferido', 'valorAcatadado', 'valorAcatado', 'valorDeferido']) || deferidoItens
  const indeferidoExplicito = firstMoney(xml, ['valorTotalIndeferido', 'valorIndeferido'])
  const indeferido = indeferidoExplicito || indeferidoItens || (recursado > 0 ? Math.max(0, recursado - deferido) : 0)
  const status = acceptedStatus(first(xml, ['situacaoRecurso', 'statusRecurso', 'recursoAcatado', 'situacaoProtocolo']))
  return {
    tipo: type,
    numero_protocolo: first(xml, [
      'nrProtocoloRecursoGlosa',
      'numeroProtocoloRecurso',
      'protocoloRecursoGlosa',
      'numeroProtocolo',
    ]),
    numero_protocolo_recursado: first(xml, ['nrProtocoloRecursado', 'numeroProtocoloRecursado']),
    numero_lote: first(xml, ['numeroLote', 'numeroLotePrestador']),
    data_resposta: first(xml, ['dataRecebimentoRecurso', 'dataResposta', 'dataProcessamento', 'dataRegistroTransacao', 'dataRecurso', 'dataSituacao']),
    status,
    valor_recursado: recursado,
    valor_deferido: deferido,
    valor_indeferido: indeferido,
    itens,
  }
}

const firstNonEmptyBlocks = (xml, candidates) => {
  for (const tags of candidates) {
    const found = blocks(xml, tags)
    if (found.length) return found
  }
  return []
}

export const normalizeResourceReturnGroups = (xml, type = 'RETORNO_RECURSO_GLOSA') => {
  const source = String(xml || '').trim()
  if (!source) return []
  const statusOnly = String(type) === 'STATUS_RECURSO_GLOSA'
  const groups = firstNonEmptyBlocks(source, statusOnly
    ? [['reciboGlosaStatus'], ['situacaoProtocoloRecurso'], ['situacaoRecursoGlosa'], ['statusRecursoGlosa']]
    : [['reciboGlosa'], ['reciboGlosaOdonto'], ['glosaRecibo'], ['glosaReciboOdonto'], ['recursoGlosa'], ['respostaRecursoGlosa'], ['retornoRecursoGlosa']])
  const normalized = (groups.length ? groups : [source]).map((group) => normalizeGroup(group, type))
  const unique = new Map()
  for (const group of normalized) {
    const key = [
      String(group.numero_protocolo || '').trim(),
      String(group.numero_lote || '').trim(),
      String(group.data_resposta || '').trim(),
      group.itens.map((item) => [item.numero_guia_prestador, item.numero_guia_operadora, item.codigo_procedimento, item.sequencial_item].join(':')).join(','),
    ].join('|')
    if (key !== '|||') unique.set(key, group)
  }
  return [...unique.values()]
}
