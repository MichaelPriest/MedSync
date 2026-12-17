// Auditoria somente consultiva: nunca altera a glosa ou cria recurso.
const code = v => String(v ?? '').trim()
const normalizedCode = v => code(v).replace(/^0+(?=\d)/, '')
const date = v => /^\d{4}-\d{2}-\d{2}(?:$|T)/.test(code(v)) ? code(v).slice(0, 10) : null
const number = v => v === null || v === undefined || v === '' ? null : Number.isFinite(Number(v)) ? Number(v) : null
const activeAt = (r, day) => !!day && r.vigencia_inicio <= day && (!r.vigencia_fim || r.vigencia_fim >= day)
const cents = v => Math.round(v * 100)

export function inputAuditoriaGlosa(glosa, competencia) {
  const m = glosa.metadata || {}
  // data_identificacao pertence ao demonstrativo, não ao atendimento.
  const dataRealizacao = date(m.data_realizacao)
  return {
    id: glosa.id,
    guia: m.numero_guia_prestador || m.numero_guia || '',
    codigo: code(m.codigo_procedimento),
    tabela: code(m.codigo_tabela),
    codigoGlosa: code(glosa.codigo_glosa),
    descricao: m.descricao_procedimento || '',
    glosa: number(glosa.valor),
    informado: number(m.valor_informado),
    liberado: number(m.valor_liberado),
    quantidade: number(m.quantidade_executada ?? m.quantidade),
    valoresConfirmados: m.valores_demonstrativo_confirmados === true,
    dataRealizacao,
    dataReferencia: dataRealizacao || date(competencia)
  }
}

export function referenciaContratual(input, conciliacao, contracts, items) {
  const result = { ...input, status: 'sem_referencia', motivo: 'Contrato ou procedimento não localizado.' }
  if (!input.codigo || !input.dataReferencia || !input.tabela) return { ...result, motivo: 'Código, tabela ou data não informado.' }
  const valid = contracts.filter(c => c.status === 'ativo' && c.convenio_id === conciliacao.convenio_id &&
    (!c.unidade_id || c.unidade_id === conciliacao.unidade_id) && activeAt(c, input.dataReferencia))
  const exactUnit = valid.filter(c => c.unidade_id && c.unidade_id === conciliacao.unidade_id)
  const candidates = exactUnit.length ? exactUnit : valid
  if (candidates.length !== 1) return { ...result, motivo: candidates.length ? 'Mais de um contrato vigente. Conferir.' : 'Contrato sem vigência localizada.' }
  const c = candidates[0]
  const matches = []
  for (const link of c.clinica_contrato_tabelas_precificacao || []) {
    const t = link.clinica_tabelas_precificacao
    if (!t || t.status !== 'ativo' || !activeAt(t, input.dataReferencia) || !activeAt(link, input.dataReferencia)) continue
    for (const item of items.filter(i => i.tabela_id === link.tabela_id && i.ativo && (link.escopo_categoria === 'todos' || link.escopo_categoria === i.categoria))) {
      const depara = (item.clinica_tabela_depara_tuss || []).filter(d => d.ativo && activeAt(d, input.dataReferencia) &&
        code(d.tabela_tuss) !== '' && Number(d.tabela_tuss) === Number(input.tabela) && normalizedCode(d.codigo_tuss) === normalizedCode(input.codigo))
      // Tabelas próprias sem de-para permitem somente referência indicativa pelo código de origem.
      if (depara.length || (input.tabela === '00' && t.tipo === 'PROPRIA' && normalizedCode(item.codigo_origem) === normalizedCode(input.codigo))) {
        matches.push({ item, link, t, mapped: depara.length === 1 })
      }
    }
  }
  if (matches.length !== 1) return { ...result, contrato: c.nome, motivo: matches.length ? 'Mais de uma tarifa compatível. Conferir.' : 'Procedimento sem tarifa compatível.' }
  const { item, link, t, mapped } = matches[0]
  const base = number(item.valor_base)
  const factor = number(item.multiplicador_padrao)
  const ajuste = number(link.ajuste_percentual)
  const rules = [...(c.clinica_regras_precificacao || []), ...(t.clinica_regras_precificacao || [])].some(r => r.ativo)
  if (t.metodo_calculo !== 'valor_direto' || base === null || base < 0 || factor === null || factor <= 0 || ajuste === null || ajuste <= -100 || rules) {
    return { ...result, contrato: c.nome, motivo: 'Tarifa não direta ou com regras adicionais. Necessária apuração pelo motor de precificação.' }
  }
  const unit = Math.round(base * factor * (1 + ajuste / 100) * 10000) / 10000
  const reference = { ...result, contrato: c.nome, tabelaContrato: t.nome, valorUnitario: unit }
  const missing = []
  if (!mapped) missing.push('de-para TISS')
  if (!input.dataRealizacao) missing.push('data real do atendimento')
  if (!(input.quantidade > 0)) missing.push('quantidade executada')
  if (!input.valoresConfirmados || input.informado === null || input.liberado === null) missing.push('valores do demonstrativo')
  if (missing.length) return { ...reference, status: 'referencia', motivo: 'Conferir: ' + missing.join(', ') + '.' }
  const expected = Math.round(unit * input.quantidade * 10000) / 10000
  // A diferença de tarifa é independente de outras causas (elegibilidade, autorização etc.).
  const diferenca = cents(input.informado) - cents(expected)
  const valorPendente = Math.max(0, cents(expected) - cents(input.liberado)) / 100
  let motivo = diferenca > 0 ? 'Cobrança acima da tarifa contratual.' : diferenca < 0 ? 'Cobrança abaixo da tarifa contratual.' : 'Valor informado coincide com a tarifa contratual.'
  if (input.codigoGlosa !== '1705') motivo += ' O motivo da glosa requer análise própria.'
  else if (diferenca <= 0) motivo += ' Revisar glosa por valor apresentado a maior.'
  return { ...reference, status: 'comparado', valorContratado: expected, diferenca: diferenca / 100, valorPendente, motivo }
}
