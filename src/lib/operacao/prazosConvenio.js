const dataIsoValida = (value) => /^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))

export function adicionarDiasDataIso(dataBase, dias) {
  if (!dataIsoValida(dataBase)) return ''
  const prazo = Number(dias)
  if (!Number.isFinite(prazo) || prazo < 0) return ''

  const [ano, mes, dia] = String(dataBase).split('-').map(Number)
  const data = new Date(Date.UTC(ano, mes - 1, dia))
  data.setUTCDate(data.getUTCDate() + Math.trunc(prazo))
  return data.toISOString().slice(0, 10)
}

export function calcularPrevisaoPagamentoConvenio(convenio, dataApresentacao) {
  const prazo = Number(convenio?.prazo_pagamento_dias)
  if (!Number.isFinite(prazo) || prazo <= 0) return ''
  return adicionarDiasDataIso(dataApresentacao, prazo)
}


export function resolverRegrasConvenioUnidade(convenio, associacaoUnidade) {
  if (!convenio) return null

  const temMinimoUnidade = associacaoUnidade?.faturamento_minimo_mensal !== null
    && associacaoUnidade?.faturamento_minimo_mensal !== undefined
    && associacaoUnidade?.faturamento_minimo_mensal !== ''
  const temProcedimentosUnidade = associacaoUnidade?.procedimentos_fora_faturamento_minimo !== null
    && associacaoUnidade?.procedimentos_fora_faturamento_minimo !== undefined

  return {
    ...convenio,
    faturamento_minimo_mensal: temMinimoUnidade
      ? Number(associacaoUnidade.faturamento_minimo_mensal)
      : convenio.faturamento_minimo_mensal,
    procedimentos_fora_faturamento_minimo: temProcedimentosUnidade
      ? (Array.isArray(associacaoUnidade.procedimentos_fora_faturamento_minimo)
        ? associacaoUnidade.procedimentos_fora_faturamento_minimo.map(String)
        : [])
      : (Array.isArray(convenio.procedimentos_fora_faturamento_minimo)
        ? convenio.procedimentos_fora_faturamento_minimo.map(String)
        : []),
    regra_unidade_id: associacaoUnidade?.unidade_id || null,
    faturamento_minimo_origem: temMinimoUnidade ? 'unidade' : 'convenio',
    procedimentos_fora_minimo_origem: temProcedimentosUnidade ? 'unidade' : 'convenio',
  }
}

export function snapshotRegrasConvenio(convenio) {
  if (!convenio?.id) return null
  const numeroOuNull = (value) => {
    if (value === '' || value == null) return null
    const numero = Number(value)
    return Number.isFinite(numero) ? numero : null
  }

  return {
    convenio_id: convenio.id,
    unidade_id: convenio.regra_unidade_id || null,
    prazo_pagamento_dias: numeroOuNull(convenio.prazo_pagamento_dias),
    prazo_faturamento_dias: numeroOuNull(convenio.prazo_faturamento_dias),
    prazo_recurso_glosa_dias: numeroOuNull(convenio.prazo_recurso_glosa_dias),
    tolerancia_atraso_dias: numeroOuNull(convenio.tolerancia_atraso_dias) || 0,
    limite_glosa_percentual: numeroOuNull(convenio.limite_glosa_percentual),
    limite_diferenca_pagamento_percentual: numeroOuNull(convenio.limite_diferenca_pagamento_percentual),
    faturamento_minimo_mensal: numeroOuNull(convenio.faturamento_minimo_mensal),
    faturamento_minimo_origem: convenio.faturamento_minimo_origem || 'convenio',
    procedimentos_fora_minimo_origem: convenio.procedimentos_fora_minimo_origem || 'convenio',
    procedimentos_fora_faturamento_minimo: Array.isArray(convenio.procedimentos_fora_faturamento_minimo)
      ? convenio.procedimentos_fora_faturamento_minimo.map(String)
      : [],
  }
}
