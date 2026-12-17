// Assistente consultivo local: somente fatos derivados da auditoria e do demonstrativo.
// Não chama serviços externos, não altera registros e não recomenda aceitar glosas automaticamente.
const clean = value => String(value ?? '').trim()
const finite = value => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))
const money = value => 'R$ ' + Number(value).toFixed(2).replace('.', ',')
const unique = values => [...new Set(values)]
const currency = value => finite(value) ? money(value) : null

export function motivosGlosa(glosa = {}) {
  const meta = glosa.metadata || {}
  const additional = Array.isArray(meta.codigos_glosa_demonstrativo) ? meta.codigos_glosa_demonstrativo : []
  return unique([glosa.codigo_glosa, ...additional].flatMap(value => clean(value).split(/[,;|/ ]+/)).filter(value => /^\d{4}$/.test(value)))
}

export function sugerirRecursoGlosa(row, glosa = {}) {
  const codes = motivosGlosa(glosa)
  const pendencias = []
  const evidencias = []
  const valor = currency(row.glosa)
  const informado = currency(row.informado)
  const liberado = currency(row.liberado)
  const tarifa = currency(row.valorUnitario)
  if (valor) evidencias.push('Glosa registrada: ' + valor + '.')
  if (row.valoresConfirmados && informado && liberado) {
    evidencias.push('Demonstrativo: ' + informado + ' informado; ' + liberado + ' liberado.')
  } else pendencias.push('Conferir os valores no demonstrativo original.')
  if (!row.codigo || !row.tabela || !row.dataRealizacao) pendencias.push('Confirmar procedimento, tabela e data de execução.')
  if (!(Number(row.quantidade) > 0)) pendencias.push('Confirmar quantidade executada e comprovante de atendimento.')
  if (!codes.length) pendencias.push('Identificar o motivo de glosa no demonstrativo original.')
  if (tarifa) evidencias.push('Tarifa unitária localizada: ' + tarifa + (row.status === 'comparado' ? '.' : ' (referência indicativa).'))
  if (finite(row.valorContratado) && row.status === 'comparado') evidencias.push('Total contratual calculado: ' + money(row.valorContratado) + '.')
  if (codes.includes('1414')) pendencias.push('Conferir autorização, validade da senha na data do atendimento e eventual prorrogação.')
  const valueReason = codes.includes('1705')
  const compared = row.status === 'comparado' && finite(row.diferenca) && row.valoresConfirmados === true
  if (valueReason && !compared) pendencias.push('Validar de-para, quantidade e contrato vigente antes de concluir a divergência de valor.')
  if (codes.some(code => !['1414','1705'].includes(code))) pendencias.push('Conferir a documentação específica dos demais motivos.')
  const favorable = valueReason && compared && Number(row.diferenca) <= 0
  const above = valueReason && compared && Number(row.diferenca) > 0
  let status = 'revisar'
  let titulo = 'Revisão necessária'
  if (codes.includes('1414') || pendencias.length) {
    status = 'documentacao'; titulo = 'Conferir documentação'
  } else if (valueReason && codes.length === 1 && favorable) {
    status = 'favoravel'; titulo = 'Indício favorável ao recurso'
  } else if (valueReason && codes.length === 1 && above) {
    status = 'divergencia'; titulo = 'Cobrança acima da referência'
  }
  const parts = ['Solicitamos revisão da glosa' + (codes.length ? ' (' + codes.join(', ') + ')' : '') + '.']
  if (valueReason && compared && informado && finite(row.valorContratado)) {
    parts.push('Valor informado: ' + informado + '; referência contratual calculada: ' + money(row.valorContratado) + '.')
    if (favorable) parts.push('Solicitamos reanálise do motivo de valor apresentado a maior.')
    else if (above) parts.push('Solicitamos conferência da diferença com a tabela vigente.')
  } else if (valueReason) parts.push('Solicitamos conferência do valor com a tarifa contratual vigente e a quantidade efetivamente comprovada.')
  if (codes.includes('1414')) parts.push('Solicitamos conferência da autorização e validade da senha na data efetiva do atendimento.')
  if (!valueReason && !codes.includes('1414')) parts.push('Solicitamos conferência do motivo com o demonstrativo e os documentos de atendimento.')
  parts.push('Favor detalhar a fundamentação da glosa e reavaliar conforme documentação aplicável.')
  // Sem dados clínicos, nomes, números de guia ou afirmações não verificadas.
  const justificativa = parts.join(' ')
  return { id: row.id, codes, status, titulo, evidencias, pendencias: unique(pendencias), justificativa: justificativa.length <= 500 ? justificativa : 'Solicitamos revisão dos motivos de glosa conforme o demonstrativo, o contrato vigente e a documentação de atendimento.' }
}
