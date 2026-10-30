const TERMINAIS = new Set(['deferido', 'indeferido', 'parcialmente_deferido', 'cancelado', 'finalizado', 'encerrado'])

const n = (value) => Number(value || 0)
const status = (value) => String(value || '').trim().toLowerCase()

export const recursoTerminal = (recurso = {}) => TERMINAIS.has(status(recurso.status))

export const resumirGlosa = ({ glosa = {}, recursos = [] } = {}) => {
  const valorGlosa = n(glosa.valor)
  const ligados = recursos.filter((recurso) => recurso.glosa_id === glosa.id)
  const abertos = ligados.filter((recurso) => !recursoTerminal(recurso))
  const deferido = ligados.reduce((sum, recurso) => sum + n(recurso.valor_deferido), 0)
  const indeferido = ligados.reduce((sum, recurso) => sum + n(recurso.valor_indeferido), 0)
  const solicitado = ligados.reduce((sum, recurso) => sum + n(recurso.valor_solicitado), 0)
  // Deferimento é resultado administrativo do recurso e NÃO comprova recebimento financeiro.
  // Vários recursos podem compartilhar a mesma glosa. O consolidado deve
  // limitar o deferimento ao valor glosado e mostrar excessos separadamente.
  const deferidoAdministrativo = Math.min(Math.max(deferido, 0), Math.max(valorGlosa, 0))
  const deferidoExcedente = Math.max(0, Math.round((Math.max(deferido, 0) - deferidoAdministrativo) * 100) / 100)
  const saldoAdministrativo = Math.max(0, valorGlosa - deferidoAdministrativo)

  let etapa = 'glosa_sem_recurso'
  if (ligados.length && abertos.length) etapa = 'recurso_em_andamento'
  else if (ligados.some((recurso) => status(recurso.status) === 'parcialmente_deferido')) etapa = 'parcialmente_deferido'
  else if (ligados.length && ligados.every((recurso) => status(recurso.status) === 'deferido')) etapa = 'deferido'
  else if (ligados.length && ligados.every((recurso) => status(recurso.status) === 'indeferido')) etapa = 'indeferido'
  else if (ligados.length) etapa = 'recurso_concluido'

  return {
    glosa,
    recursos: ligados,
    etapa,
    valor_glosa: valorGlosa,
    valor_solicitado: solicitado,
    valor_deferido: deferidoAdministrativo,
    valor_deferido_registrado: deferido,
    valor_deferido_excedente: deferidoExcedente,
    valor_indeferido: indeferido,
    saldo_glosa_administrativo: saldoAdministrativo,
    recurso_aberto: abertos.length > 0,
  }
}

export const montarCentralGlosas = ({ glosas = [], recursos = [], conciliacoes = [] } = {}) => {
  const conciliacaoPorId = new Map(conciliacoes.map((item) => [item.id, item]))
  return glosas.map((glosa) => ({
    ...resumirGlosa({ glosa, recursos }),
    conciliacao: conciliacaoPorId.get(glosa.conciliacao_id) || null,
  }))
}

export const totaisCentralGlosas = (itens = []) => itens.reduce((acc, item) => {
  acc.total_glosado += n(item.valor_glosa)
  acc.total_recursado += n(item.valor_solicitado)
  acc.total_deferido += n(item.valor_deferido)
  acc.total_deferido_registrado += n(item.valor_deferido_registrado)
  acc.total_deferido_excedente += n(item.valor_deferido_excedente)
  if (n(item.valor_deferido_excedente) > 0) acc.glosas_com_excesso += 1
  acc.saldo_glosa_administrativo += n(item.saldo_glosa_administrativo)
  if (item.etapa === 'glosa_sem_recurso') acc.sem_recurso += 1
  if (item.recurso_aberto) acc.em_recurso += 1
  return acc
}, { total_glosado: 0, total_recursado: 0, total_deferido: 0, total_deferido_registrado: 0, total_deferido_excedente: 0, glosas_com_excesso: 0, saldo_glosa_administrativo: 0, sem_recurso: 0, em_recurso: 0 })
