export const TIPO_PAGAMENTO_TISS = Object.freeze({
  PRODUCAO_MEDICA: '1',
  RECURSO_GLOSA: '2'
})

export const normalizarIdentificadorTiss = (valor) => String(valor ?? '')
  .trim()
  .replace(/^0+(?=\d)/, '')

const LOT_PREFIX_ALIASES = Object.freeze({
  PRONTOSOCORRO: 'PS',
  PS: 'PS',
  INTERNACAO: 'INT',
  INT: 'INT',
  AMBULATORIAL: 'AMB',
  AMB: 'AMB',
  EXAMES: 'EXA',
  EXAME: 'EXA',
  EXA: 'EXA',
  LIMINAR: 'LIMINAR',
  SADT: 'SADT'
})

const compactarLoteTiss = (valor) => String(valor ?? '')
  .trim()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toUpperCase()
  .replace(/[^A-Z0-9]/g, '')

const normalizarReferenciaLoteTiss = (valor) => {
  const texto = String(valor ?? '').trim().toUpperCase()
  if (!texto) return ''
  return /^\d+$/.test(texto) ? texto.replace(/^0+(?=\d)/, '') : texto
}

export const decomporLoteTiss = (valor) => {
  const source = compactarLoteTiss(valor)
  if (!source) return { tipo: '', referencia: '', canonical: '' }

  for (const [alias, tipo] of Object.entries(LOT_PREFIX_ALIASES).sort((a, b) => b[0].length - a[0].length)) {
    if (!source.startsWith(alias) || source.length === alias.length) continue
    const referencia = normalizarReferenciaLoteTiss(source.slice(alias.length))
    if (referencia) return { tipo, referencia, canonical: `${tipo}:${referencia}` }
  }

  const tipado = source.match(/^([A-Z]+)(\d+)$/)
  if (tipado) {
    const tipo = LOT_PREFIX_ALIASES[tipado[1]] || tipado[1]
    const referencia = normalizarReferenciaLoteTiss(tipado[2])
    return { tipo, referencia, canonical: `${tipo}:${referencia}` }
  }

  const referencia = normalizarReferenciaLoteTiss(source)
  return { tipo: '', referencia, canonical: referencia ? `REF:${referencia}` : '' }
}

export const normalizarLoteTiss = (valor) => decomporLoteTiss(valor).canonical

export const normalizarCodigoPrestadorTiss = (valor) => {
  const texto = String(valor ?? '').trim()
  if (!texto) return ''
  const somenteNumeros = texto.replace(/\D/g, '')
  return somenteNumeros
    ? normalizarIdentificadorTiss(somenteNumeros)
    : texto.toUpperCase()
}

export const extrairCodigosPrestador = (valor) => {
  if (Array.isArray(valor)) {
    return [...new Set(valor.flatMap(extrairCodigosPrestador).filter(Boolean))]
  }
  return [...new Set(
    String(valor ?? '')
      .split(/[,;|\s/]+/)
      .map(normalizarCodigoPrestadorTiss)
      .filter(Boolean)
  )]
}

export const classificarTipoPagamentoTiss = (tipo) => {
  const codigo = String(tipo ?? '').trim()
  if (codigo === TIPO_PAGAMENTO_TISS.PRODUCAO_MEDICA) {
    return { codigo, chave: 'producao_medica', label: 'Produção Médica', ehRecurso: false }
  }
  if (codigo === TIPO_PAGAMENTO_TISS.RECURSO_GLOSA) {
    return { codigo, chave: 'recurso_glosa', label: 'Recurso de Glosa', ehRecurso: true }
  }
  return { codigo, chave: 'desconhecido', label: 'Não identificado', ehRecurso: false }
}

export const obterDataEmissaoNotaFiscal = (conciliacao) => {
  const metadata = conciliacao?.metadata || {}
  const notas = [metadata?.nota_fiscal, metadata?.notaFiscal, conciliacao?.nota_fiscal]
    .flatMap((nota) => Array.isArray(nota) ? nota : [nota])
    .filter(Boolean)

  for (const nota of notas) {
    if (nota && typeof nota === 'object') {
      const data = nota.data_emissao || nota.dataEmissao || nota.emissao || nota.data_emissao_nf || nota.dataEmissaoNotaFiscal || nota.data
      if (data && String(data).trim()) return String(data).trim()
    }
  }

  const candidatos = [
    metadata?.nota_fiscal_data,
    metadata?.data_emissao_nota_fiscal,
    metadata?.data_emissao_nf,
    metadata?.nf_data_emissao,
    conciliacao?.nota_fiscal_data,
    conciliacao?.data_emissao_nota_fiscal,
    conciliacao?.data_emissao_nf
  ]
  const encontrado = candidatos.find((valor) => valor && String(valor).trim())
  return encontrado ? String(encontrado).trim() : null
}

export const normalizarDataISO = (valor) => {
  if (!valor) return null
  const texto = String(valor).trim()
  if (!texto) return null
  const data = new Date(texto.includes('T') ? texto : `${texto}T00:00:00`)
  return Number.isNaN(data.getTime()) ? null : data
}

export const dataDentroPeriodo = (valor, inicio, fim) => {
  const data = normalizarDataISO(valor)
  if (!data) return false
  const dataInicio = normalizarDataISO(inicio)
  const dataFim = normalizarDataISO(fim)
  if (dataInicio && data < dataInicio) return false
  if (dataFim) {
    const limiteFim = new Date(dataFim)
    limiteFim.setHours(23, 59, 59, 999)
    if (data > limiteFim) return false
  }
  return true
}

const ehPagamentoRecurso = (item = {}) => {
  const tipo = String(item?.tipo_pagamento_tiss || item?.tipoPagamentoTiss || '').trim()
  if (tipo === TIPO_PAGAMENTO_TISS.RECURSO_GLOSA) return true
  const tipos = Array.isArray(item?.tipos_pagamento_tiss) ? item.tipos_pagamento_tiss.map(String) : []
  return tipos.includes(TIPO_PAGAMENTO_TISS.RECURSO_GLOSA)
}

const obterGuiasMovimentoPagamento = (item = {}) => {
  const fontes = [item?.guias_movimento, item?.guiasMovimento, item?.numeros_guias, item?.numerosGuias]
  const valores = fontes.find(Array.isArray) || []
  return [...new Set(valores.map(valor => String(valor || '').trim()).filter(Boolean))].sort()
}

export const chaveMovimentoPagamentoConciliacao = (item = {}) => {
  const lote = normalizarLoteTiss(item?.numero_lote || item?.numeroLote)
  const data = String(item?.data_pagamento || item?.dataPagamento || '').trim()
  const tipoDireto = String(item?.tipo_pagamento_tiss || item?.tipoPagamentoTiss || '').trim()
  const tipos = Array.isArray(item?.tipos_pagamento_tiss)
    ? item.tipos_pagamento_tiss.map(String).map(v => v.trim()).filter(Boolean).sort().join(',')
    : ''
  const tipo = tipoDireto || tipos
  const guias = obterGuiasMovimentoPagamento(item)

  if (lote && data && tipo) {
    return guias.length
      ? `MOV|${lote}|${data}|${tipo}|G:${guias.join(',')}`
      : `MOV|${lote}|${data}|${tipo}`
  }

  if (item?.chave_movimento) return String(item.chave_movimento)

  return [
    'DOC',
    item?.numero_demonstrativo || item?.arquivo || '',
    item?.numero_protocolo || '',
    lote,
    data
  ].join('|')
}

export const obterValorPagoRecursoConciliacao = (conciliacao = {}) => {
  const demonstrativos = Array.isArray(conciliacao?.metadata?.demonstrativos_pagamento)
    ? conciliacao.metadata.demonstrativos_pagamento
    : []

  const demonstrativosRecurso = demonstrativos.filter(ehPagamentoRecurso)
  if (demonstrativosRecurso.length > 0) {
    const unicos = new Map()
    for (const item of demonstrativosRecurso) {
      const chave = chaveMovimentoPagamentoConciliacao(item)
      unicos.set(chave, item)
    }
    return [...unicos.values()].reduce(
      (soma, item) => soma + Math.max(0, Number(item?.valor_liberado ?? item?.valor_pago ?? 0) || 0),
      0
    )
  }

  const historico = Array.isArray(conciliacao?.historico_pagamentos)
    ? conciliacao.historico_pagamentos
    : []
  const unicos = new Map()
  for (const item of historico.filter(ehPagamentoRecurso)) {
    const chave = chaveMovimentoPagamentoConciliacao(item)
    unicos.set(chave, item)
  }
  return [...unicos.values()].reduce(
    (soma, item) => soma + Math.max(0, Number(item?.valor_pago ?? item?.valor_liberado ?? 0) || 0),
    0
  )
}

export const calcularSaldoReceber = ({
  valorApresentado = 0,
  valorPagoBruto = 0,
  valorGlosaAceita = 0,
  valorRecursoIndeferido = 0
} = {}) => {
  // Saldo financeiro = tudo o que ainda pode entrar no caixa.
  // Recursos em aberto e deferidos sem pagamento continuam a receber.
  // Só saem do saldo valores efetivamente recebidos e perdas definitivas
  // (glosa aceita e recurso indeferido).
  const pagoTotal = Math.max(0, Number(valorPagoBruto || 0))
  const glosaAceita = Math.max(0, Number(valorGlosaAceita || 0))
  const recursoIndeferido = Math.max(0, Number(valorRecursoIndeferido || 0))

  return Math.max(
    0,
    Number(valorApresentado || 0)
      - pagoTotal
      - glosaAceita
      - recursoIndeferido
  )
}

export const obterChaveBeneficiario = (guia) => {
  const carteira = String(guia?.numero_carteira || '').trim()
  if (carteira) return carteira
  const nome = String(guia?.nome_beneficiario || '').trim().toUpperCase()
  if (nome) return `SEM_CARTEIRA:${nome}`
  const referencia = guia?.id || guia?.numero_guia_prestador || guia?.numero_guia_operadora || 'DESCONHECIDO'
  return `SEM_IDENTIFICACAO:${referencia}`
}
