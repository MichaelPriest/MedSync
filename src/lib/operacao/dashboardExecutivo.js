const n = (value) => Number(value || 0)

const dataLocal = (value) => {
  const raw = String(value || '').slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null
  const data = new Date(`${raw}T00:00:00`)
  return Number.isNaN(data.getTime()) ? null : data
}

const mesReferencia = (row) => {
  const raw = String(row?.data_competencia || row?.data_processamento || row?.created_at || '').slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw.slice(0, 7) : ''
}

const rotuloMes = (key) => {
  if (!/^\d{4}-\d{2}$/.test(key)) return key
  const [ano, mes] = key.split('-').map(Number)
  return new Intl.DateTimeFormat('pt-BR', { month: 'short', year: '2-digit' })
    .format(new Date(ano, mes - 1, 1))
    .replace('.', '')
}

export const temPagamentoExecutivo = (row) => Boolean(
  row?.data_pagamento_realizada || row?.metadata?.historico_pagamentos?.length
)

const recursoAberto = (recurso) => {
  const status = String(recurso?.status || '').toLowerCase()
  return status && !['deferido', 'indeferido', 'finalizado', 'concluido', 'cancelado'].includes(status)
}

const agregarEntidade = (map, nome, valores) => {
  const key = nome || 'Não informado'
  const atual = map.get(key) || {
    nome: key,
    conciliacoes: 0,
    apresentado: 0,
    glosa: 0,
    pago_evidenciado: 0,
    saldo_operacional: 0,
    tributos: 0,
  }

  atual.conciliacoes += 1
  atual.apresentado += valores.apresentado
  atual.glosa += valores.glosa
  atual.pago_evidenciado += valores.pago
  atual.saldo_operacional += valores.saldo
  atual.tributos += valores.tributos
  map.set(key, atual)
}

const finalizarEntidade = (item, totalApresentado) => ({
  ...item,
  taxa_glosa: item.apresentado > 0 ? (item.glosa / item.apresentado) * 100 : 0,
  taxa_recebimento: item.apresentado > 0 ? (item.pago_evidenciado / item.apresentado) * 100 : 0,
  participacao: totalApresentado > 0 ? (item.apresentado / totalApresentado) * 100 : 0,
})

export function montarDashboardExecutivo(conciliacoes = [], { hoje: hojeInformado } = {}) {
  const hoje = hojeInformado ? new Date(hojeInformado) : new Date()
  hoje.setHours(0, 0, 0, 0)

  const resumo = {
    conciliacoes: conciliacoes.length,
    valor_apresentado: 0,
    valor_glosa: 0,
    valor_pago_evidenciado: 0,
    valor_tributos: 0,
    saldo_operacional: 0,
    com_pagamento_evidenciado: 0,
    aguardando_pagamento: 0,
    previsao_vencida: 0,
    valor_previsao_vencida: 0,
    recursos_abertos: 0,
    valor_recursos_abertos: 0,
    valor_recursos_solicitados: 0,
    valor_recuperado_recursos: 0,
    ticket_medio: 0,
    taxa_glosa: 0,
    taxa_recebimento_evidenciado: 0,
    taxa_recuperacao_recursos: 0,
    maior_concentracao_convenio: 0,
    maior_convenio: '',
  }

  const porConvenio = new Map()
  const porUnidade = new Map()
  const porMes = new Map()
  const aging = [
    { id: 'ate_30', faixa: '1–30 dias', minimo: 1, maximo: 30, conciliacoes: 0, valor: 0 },
    { id: '31_60', faixa: '31–60 dias', minimo: 31, maximo: 60, conciliacoes: 0, valor: 0 },
    { id: '61_90', faixa: '61–90 dias', minimo: 61, maximo: 90, conciliacoes: 0, valor: 0 },
    { id: 'mais_90', faixa: 'Mais de 90 dias', minimo: 91, maximo: Infinity, conciliacoes: 0, valor: 0 },
  ]
  const criticas = []

  conciliacoes.forEach((row) => {
    const apresentado = n(row.valor_cobrado)
    const glosa = n(row.valor_glosa)
    const pago = temPagamentoExecutivo(row) ? n(row.valor_pago) : 0
    const tributos = n(row.valor_tributos)
    const saldo = Math.max(0, apresentado - glosa - pago)
    const recursos = Array.isArray(row.recursos) ? row.recursos : []
    const recuperado = recursos.length
      ? recursos.reduce((acc, r) => acc + n(r.valor_deferido), 0)
      : n(row.valor_recurso_deferido)
    const solicitado = recursos.length
      ? recursos.reduce((acc, r) => acc + n(r.valor_solicitado), 0)
      : n(row.valor_recurso)
    const recursosAbertos = recursos.filter(recursoAberto)
    const aberto = row.valor_recurso_em_aberto != null
      ? n(row.valor_recurso_em_aberto)
      : recursosAbertos.reduce((acc, r) => acc + Math.max(0, n(r.valor_solicitado) - n(r.valor_deferido) - n(r.valor_indeferido)), 0)

    resumo.valor_apresentado += apresentado
    resumo.valor_glosa += glosa
    resumo.valor_pago_evidenciado += pago
    resumo.valor_tributos += tributos
    resumo.valor_recuperado_recursos += recuperado
    resumo.valor_recursos_solicitados += solicitado
    resumo.recursos_abertos += recursosAbertos.length
    resumo.valor_recursos_abertos += aberto

    if (temPagamentoExecutivo(row)) resumo.com_pagamento_evidenciado += 1
    else resumo.aguardando_pagamento += 1

    let diasAtraso = 0
    if (!temPagamentoExecutivo(row) && row.data_pagamento) {
      const prevista = dataLocal(row.data_pagamento)
      if (prevista && prevista < hoje) {
        diasAtraso = Math.max(1, Math.floor((hoje.getTime() - prevista.getTime()) / 86400000))
        resumo.previsao_vencida += 1
        resumo.valor_previsao_vencida += saldo

        const faixa = aging.find((item) => diasAtraso >= item.minimo && diasAtraso <= item.maximo)
        if (faixa) {
          faixa.conciliacoes += 1
          faixa.valor += saldo
        }

        criticas.push({
          id: row.id,
          numero_lote: row.numero_lote || 'Sem identificação',
          convenio: row.convenios?.nome || 'Sem convênio',
          unidade: row.unidades?.nome || 'Sem unidade',
          data_pagamento: row.data_pagamento,
          dias_atraso: diasAtraso,
          saldo,
          apresentado,
          glosa,
          status: row.status || 'pendente',
        })
      }
    }

    const valores = { apresentado, glosa, pago, saldo, tributos }
    agregarEntidade(porConvenio, row.convenios?.nome || 'Sem convênio', valores)
    agregarEntidade(porUnidade, row.unidades?.nome || 'Sem unidade', valores)

    const mes = mesReferencia(row)
    if (mes) {
      const atual = porMes.get(mes) || { mes, label: rotuloMes(mes), apresentado: 0, pago_evidenciado: 0, glosa: 0, saldo_operacional: 0 }
      atual.apresentado += apresentado
      atual.pago_evidenciado += pago
      atual.glosa += glosa
      atual.saldo_operacional += saldo
      porMes.set(mes, atual)
    }
  })

  resumo.saldo_operacional = Math.max(0, resumo.valor_apresentado - resumo.valor_glosa - resumo.valor_pago_evidenciado)
  resumo.ticket_medio = resumo.conciliacoes > 0 ? resumo.valor_apresentado / resumo.conciliacoes : 0
  resumo.taxa_glosa = resumo.valor_apresentado > 0 ? (resumo.valor_glosa / resumo.valor_apresentado) * 100 : 0
  resumo.taxa_recebimento_evidenciado = resumo.valor_apresentado > 0 ? (resumo.valor_pago_evidenciado / resumo.valor_apresentado) * 100 : 0
  resumo.taxa_recuperacao_recursos = resumo.valor_recursos_solicitados > 0
    ? (resumo.valor_recuperado_recursos / resumo.valor_recursos_solicitados) * 100
    : 0

  const convenios = [...porConvenio.entries()]
    .map(([convenio, item]) => ({ convenio, ...finalizarEntidade(item, resumo.valor_apresentado) }))
    .sort((a, b) => b.apresentado - a.apresentado)

  const unidades = [...porUnidade.entries()]
    .map(([unidade, item]) => ({ unidade, ...finalizarEntidade(item, resumo.valor_apresentado) }))
    .sort((a, b) => b.apresentado - a.apresentado)

  resumo.maior_convenio = convenios[0]?.convenio || ''
  resumo.maior_concentracao_convenio = convenios[0]?.participacao || 0

  return {
    resumo,
    convenios,
    unidades,
    tendenciaMensal: [...porMes.values()].sort((a, b) => a.mes.localeCompare(b.mes)),
    aging,
    criticas: criticas.sort((a, b) => b.dias_atraso - a.dias_atraso || b.saldo - a.saldo),
  }
}
