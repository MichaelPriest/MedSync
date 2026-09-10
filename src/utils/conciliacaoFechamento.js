export const TOLERANCIA_FECHAMENTO = 0.01

const numero = (value) => Number.isFinite(Number(value)) ? Number(value) : 0
const texto = (value) => String(value ?? '').trim()
const array = (value) => Array.isArray(value) ? value : []

const STATUS_RECURSO_TERMINAIS = new Set([
  'deferido',
  'indeferido',
  'parcialmente_deferido',
  'cancelado',
  'finalizado',
  'encerrado',
])

export const temRecebimentoRegistrado = (conciliacao = {}) => {
  if (numero(conciliacao.valor_pago) > TOLERANCIA_FECHAMENTO) return true
  if (texto(conciliacao.data_pagamento_realizada || conciliacao.data_pagamento)) return true
  return array(conciliacao.historico_pagamentos).length > 0
}

export const recursoEstaAberto = (recurso = {}) => {
  const status = texto(recurso.status).toLowerCase()
  if (!status) return true
  return !STATUS_RECURSO_TERMINAIS.has(status)
}

export const temRecursoEmAberto = (conciliacao = {}, recursos) => {
  // Quando as linhas foram carregadas, elas são a fonte atual de verdade. O
  // agregado pode ficar defasado após uma baixa manual de recurso.
  if (Array.isArray(recursos)) return recursos.some(recursoEstaAberto)
  return numero(conciliacao.valor_recurso_em_aberto) > TOLERANCIA_FECHAMENTO
}

export const calcularConferenciaFinanceira = (conciliacao = {}) => {
  const cobrado = Math.max(0, numero(conciliacao.valor_cobrado))
  const pago = Math.max(0, numero(conciliacao.valor_pago))
  const tributos = Math.max(0, numero(conciliacao.valor_tributos))
  const glosa = Math.max(0, numero(conciliacao.valor_glosa))

  // Há dois padrões históricos no MedSync: em alguns registros `valor_pago`
  // representa o líquido creditado; em outros, o valor bruto antes das retenções.
  // Para não reabrir conciliações antigas de forma artificial, avaliamos os dois
  // cenários e adotamos apenas o que melhor explica o movimento financeiro.
  const diferencaLiquida = cobrado - glosa - tributos - pago
  const diferencaBruta = cobrado - glosa - pago
  const usaValorPagoLiquido = Math.abs(diferencaLiquida) <= Math.abs(diferencaBruta)
  const diferenca = usaValorPagoLiquido ? diferencaLiquida : diferencaBruta

  return {
    cobrado,
    pago,
    tributos,
    glosa,
    esperadoLiquido: Math.max(0, cobrado - glosa - tributos),
    esperadoBruto: Math.max(0, cobrado - glosa),
    diferenca,
    diferencaAbsoluta: Math.abs(diferenca),
    reconciliado: Math.abs(diferenca) <= TOLERANCIA_FECHAMENTO,
    convencaoPagamento: usaValorPagoLiquido ? 'liquido' : 'bruto',
  }
}

export const conciliacaoJaFinalizada = (conciliacao = {}) => {
  const liberacao = texto(conciliacao.liberacao_status)
  if (liberacao === 'liberada') return true

  // Processadores financeiros também usam estes status antes do gate humano.
  // Para histórico legado, exigimos evidência de que houve decisão de liberação.
  return ['conciliada', 'conciliada_com_glosa'].includes(texto(conciliacao.status))
    && Boolean(texto(conciliacao.liberacao_decidida_em))
}

export const classificarEtapaFechamento = (conciliacao = {}, recursos) => {
  const financeiro = calcularConferenciaFinanceira(conciliacao)
  const recebeu = temRecebimentoRegistrado(conciliacao)
  const recursoAberto = temRecursoEmAberto(conciliacao, recursos)
  const finalizada = conciliacaoJaFinalizada(conciliacao)
  const liberacao = texto(conciliacao.liberacao_status) || 'nao_solicitada'

  // Status histórico não pode esconder um residual financeiro real nem um recurso
  // ainda em aberto. Mantemos o registro como fechado somente quando a fotografia
  // financeira continua reconciliada; do contrário ele volta para conferência sem
  // alterar valores automaticamente.
  if (finalizada && financeiro.reconciliado && !recursoAberto) {
    return {
      etapa: 'fechada',
      label: 'Fechada',
      financeiro,
      recebeu,
      recursoAberto,
      podeFechar: false,
      motivoBloqueio: null,
    }
  }

  if (!recebeu && !finalizada) {
    return {
      etapa: 'aguardando_recebimento',
      label: 'Aguardando recebimento',
      financeiro,
      recebeu,
      recursoAberto,
      podeFechar: false,
      motivoBloqueio: 'Ainda não há recebimento registrado para conferir.',
    }
  }

  if (recursoAberto) {
    return {
      etapa: 'em_recurso',
      label: 'Em recurso',
      financeiro,
      recebeu,
      recursoAberto,
      podeFechar: false,
      motivoBloqueio: 'Há recurso de glosa em aberto. Aguarde ou conclua o recurso antes do fechamento final.',
    }
  }

  if (!financeiro.reconciliado) {
    return {
      etapa: 'com_diferenca',
      label: 'Com diferença',
      financeiro,
      recebeu,
      recursoAberto,
      podeFechar: false,
      motivoBloqueio: finalizada
        ? 'O histórico está marcado como fechado, mas os valores atuais possuem diferença financeira. Revise o lançamento antes de manter o encerramento.'
        : 'Existe diferença financeira não conciliada. Corrija os valores ou registre a causa antes de fechar.',
    }
  }

  if (liberacao === 'aguardando') {
    return {
      etapa: 'aguardando_aprovacao',
      label: 'Aguardando aprovação',
      financeiro,
      recebeu,
      recursoAberto,
      podeFechar: true,
      motivoBloqueio: null,
    }
  }

  if (liberacao === 'devolvida') {
    return {
      etapa: 'devolvida',
      label: 'Devolvida para ajuste',
      financeiro,
      recebeu,
      recursoAberto,
      podeFechar: true,
      motivoBloqueio: null,
    }
  }

  return {
    etapa: 'pronta',
    label: 'Pronta para fechar',
    financeiro,
    recebeu,
    recursoAberto,
    podeFechar: true,
    motivoBloqueio: null,
  }
}

export const podeConcluirDireto = (profile = {}) => ['admin_grupo', 'financeiro'].includes(texto(profile.role))

export const statusFinalConciliacao = (conciliacao = {}) =>
  numero(conciliacao.valor_glosa) > TOLERANCIA_FECHAMENTO ? 'conciliada_com_glosa' : 'conciliada'
