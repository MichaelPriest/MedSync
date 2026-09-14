import { classificarEtapaFechamento } from './conciliacaoFechamento.js'

const texto = (value) => String(value ?? '').trim().toLowerCase()
const numero = (value) => Number.isFinite(Number(value)) ? Number(value) : 0

const STATUS_GLOSA_DECIDIDA = new Set(['aceito', 'rejeitado'])
const STATUS_RECURSO_TERMINAL = new Set([
  'deferido',
  'indeferido',
  'parcialmente_deferido',
  'cancelado',
  'finalizado',
  'encerrado',
])

export const recursoEstaEmAndamento = (recurso = {}) => {
  const status = texto(recurso.status)
  if (!status) return true
  return !STATUS_RECURSO_TERMINAL.has(status)
}

// Mantém a mesma regra usada pelo BatchRecursoModule: uma glosa só fica
// disponível para decisão quando ainda não foi acatada/rejeitada e não possui
// recurso já criado ou marcado como existente.
export const glosaDisponivelParaDecisao = (glosa = {}, recursos = []) => {
  if (STATUS_GLOSA_DECIDIDA.has(texto(glosa.status))) return false
  if (glosa.possui_recurso === true) return false
  return !(recursos || []).some((recurso) => recurso.glosa_id === glosa.id)
}

export const resumirGlosasDaConciliacao = (glosas = [], recursos = []) => {
  const disponiveis = (glosas || []).filter((glosa) => glosaDisponivelParaDecisao(glosa, recursos))
  const decididas = (glosas || []).filter((glosa) => STATUS_GLOSA_DECIDIDA.has(texto(glosa.status)))
  const comRecurso = (glosas || []).filter((glosa) =>
    glosa.possui_recurso === true || (recursos || []).some((recurso) => recurso.glosa_id === glosa.id)
  )

  return {
    total: (glosas || []).length,
    disponiveis,
    decididas,
    comRecurso,
    valorDisponivel: disponiveis.reduce((sum, glosa) => sum + Math.max(0, numero(glosa.valor)), 0),
  }
}

export const classificarFilaConferencia = (conciliacao = {}, glosas = [], recursos = []) => {
  const resumoGlosas = resumirGlosasDaConciliacao(glosas, recursos)
  const recursosAbertos = (recursos || []).filter(recursoEstaEmAndamento)
  const etapaFechamento = classificarEtapaFechamento(conciliacao, recursos)

  if (resumoGlosas.disponiveis.length > 0) {
    return {
      fila: 'glosas',
      prioridade: 1,
      label: 'Glosas para decisão',
      resumoGlosas,
      recursosAbertos,
      etapaFechamento,
    }
  }

  if (recursosAbertos.length > 0) {
    return {
      fila: 'recursos',
      prioridade: 2,
      label: 'Recursos em andamento',
      resumoGlosas,
      recursosAbertos,
      etapaFechamento,
    }
  }

  if (['com_diferenca', 'devolvida'].includes(etapaFechamento.etapa)) {
    return {
      fila: 'diferencas',
      prioridade: 3,
      label: 'Outras diferenças',
      resumoGlosas,
      recursosAbertos,
      etapaFechamento,
    }
  }

  if (etapaFechamento.etapa === 'fechada') {
    return {
      fila: 'resolvidas',
      prioridade: 9,
      label: 'Resolvida',
      resumoGlosas,
      recursosAbertos,
      etapaFechamento,
    }
  }

  return {
    fila: 'fora_fila',
    prioridade: 99,
    label: etapaFechamento.label,
    resumoGlosas,
    recursosAbertos,
    etapaFechamento,
  }
}
