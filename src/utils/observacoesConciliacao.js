const texto = (value) => String(value ?? '').trim()

const classificarEvento = (titulo = '', corpo = '') => {
  const base = `${titulo} ${corpo}`.toLowerCase()
  if (base.includes('demonstrativo')) return 'demonstrativo'
  if (base.includes('recurso')) return 'recurso'
  if (base.includes('glosa')) return 'glosa'
  if (base.includes('pagamento') || base.includes('recebimento')) return 'pagamento'
  if (base.includes('protocolo')) return 'protocolo'
  return 'sistema'
}

const extrairMoeda = (corpo, rotulo) => {
  // Ancora no início da linha ou após "|" para não confundir "Glosa:"
  // com o sufixo de "valor_glosa:" (idem para tributos).
  const match = corpo.match(new RegExp(`(?:^|[|\\n-])\\s*${rotulo}\\s*:\\s*R\\$\\s*([0-9.,]+)`, 'im'))
  return match?.[1] || ''
}


export const normalizarNumeroMoedaLog = (valor) => {
  const raw = texto(valor).replace(/[^0-9,.-]/g, '')
  if (!raw) return null

  const ultimaVirgula = raw.lastIndexOf(',')
  const ultimoPonto = raw.lastIndexOf('.')
  let normalized = raw

  if (ultimaVirgula >= 0 && ultimoPonto >= 0) {
    normalized = ultimaVirgula > ultimoPonto
      ? raw.replace(/\./g, '').replace(',', '.')
      : raw.replace(/,/g, '')
  } else if (ultimaVirgula >= 0) {
    normalized = raw.replace(/\./g, '').replace(',', '.')
  } else {
    normalized = raw
  }

  const numero = Number(normalized)
  return Number.isFinite(numero) ? numero : null
}

export const formatarMoedaLog = (valor) => {
  const numero = normalizarNumeroMoedaLog(valor)
  if (numero === null) return valor ? `R$ ${valor}` : null
  return `R$ ${numero.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export const extrairEventosObservacoes = (observacoes) => {
  const origem = texto(observacoes)
  if (!origem) return { resumo: '', eventos: [] }

  const regex = /^\[([^\]]+)\]\s*([^\n]+)(?:\n|$)/gm
  const matches = [...origem.matchAll(regex)]
  if (matches.length === 0) return { resumo: origem, eventos: [] }

  const primeiroIndice = matches[0].index ?? 0
  const resumo = origem.slice(0, primeiroIndice).trim()
  const eventos = matches.map((match, index) => {
    const inicio = match.index ?? 0
    const fim = index + 1 < matches.length ? (matches[index + 1].index ?? origem.length) : origem.length
    const bloco = origem.slice(inicio, fim).trim()
    const linhas = bloco.split('\n')
    const data = texto(match[1])
    const titulo = texto(match[2])
    const corpo = linhas.slice(1).join('\n').trim()
    const numeroDemonstrativo = titulo.match(/(?:DEMONSTRATIVO|Demonstrativo)\s+(?:\d+_)?(\d+)/)?.[1]
      || corpo.match(/Demonstrativo\s+(\d+)/i)?.[1]
      || ''
    const status = corpo.match(/status\s*:\s*([^\n]+)/i)?.[1]?.trim() || ''
    const dataPagamento = corpo.match(/data_pagamento_realizada\s*:\s*([^\n]+)/i)?.[1]?.trim() || ''
    const guias = corpo.match(/total_guias_processadas\s*:\s*(\d+)/i)?.[1] || ''
    // A linha detalhada do demonstrativo representa o movimento deste evento.
    // Os campos valor_pago/valor_glosa acima dela são snapshots acumulados da conciliação.
    const pagamentoDetalhe = extrairMoeda(corpo, 'Pagamento')
    const glosaDetalhe = extrairMoeda(corpo, 'Glosa')
    const tributosDetalhe = extrairMoeda(corpo, 'Tributos(?: XML)?')
    const snapshotPagamento = extrairMoeda(corpo, 'valor_pago')
    const snapshotGlosa = extrairMoeda(corpo, 'valor_glosa')
    const snapshotTributos = extrairMoeda(corpo, 'valor_tributos')

    return {
      id: `${data}|${titulo}|${index}`,
      data,
      titulo,
      tipo: classificarEvento(titulo, corpo),
      numeroDemonstrativo,
      status,
      dataPagamento,
      guias,
      pagamento: pagamentoDetalhe || snapshotPagamento,
      glosa: glosaDetalhe || snapshotGlosa,
      tributos: tributosDetalhe || snapshotTributos,
      _pagamentoDetalhe: pagamentoDetalhe,
      _glosaDetalhe: glosaDetalhe,
      _snapshotPagamento: snapshotPagamento,
      corpo,
      bruto: bloco,
      ordem: index,
    }
  })

  const eventosNormalizados = eventos.map((evento, index) => {
    if (evento._pagamentoDetalhe || index === 0) {
      const { _pagamentoDetalhe, _glosaDetalhe, _snapshotPagamento, ...publico } = evento
      return publico
    }

    const anterior = eventos[index - 1]
    const atualPago = normalizarNumeroMoedaLog(evento._snapshotPagamento)
    const anteriorPago = normalizarNumeroMoedaLog(anterior?._snapshotPagamento)
    const movimentoPagamento = atualPago !== null && anteriorPago !== null
      ? Math.max(0, atualPago - anteriorPago)
      : 0

    const normalizado = {
      ...evento,
      pagamento: movimentoPagamento > 0 ? movimentoPagamento.toFixed(2) : evento.pagamento,
      // Quando o pagamento é inferido pela variação do acumulado, a redução da
      // glosa acumulada representa recuperação/recurso e não uma nova glosa.
      glosa: movimentoPagamento > 0 && !evento._glosaDetalhe ? '0.00' : evento.glosa,
    }
    const { _pagamentoDetalhe, _glosaDetalhe, _snapshotPagamento, ...publico } = normalizado
    return publico
  })

  return { resumo, eventos: eventosNormalizados }
}

export const filtrarEventosObservacoes = (eventos = [], { busca = '', tipo = 'todos' } = {}) => {
  const termo = texto(busca).toLowerCase()
  return (Array.isArray(eventos) ? eventos : []).filter((evento) => {
    if (tipo !== 'todos' && evento.tipo !== tipo) return false
    if (!termo) return true
    return [
      evento.titulo,
      evento.data,
      evento.numeroDemonstrativo,
      evento.status,
      evento.dataPagamento,
      evento.corpo,
    ].some((valor) => texto(valor).toLowerCase().includes(termo))
  })
}
