import { diaClinica } from './consultasClinica.js'
import { codigoUnidadeTiss60 } from '../../utils/clinicaDadosDespesa.js'

export const STATUS_AUDITAVEIS = ['rascunho', 'pendencia', 'pronta_envio']
const clean = v => String(v ?? '').trim()
const numero = v => clean(v) === '' ? NaN : Number(v)
const centavos = v => Math.round(numero(v) * 100)
const critica = (categoria, mensagem, aba = 'procedimentos', nivel = 'pendencia') => ({ categoria, mensagem, aba, nivel })

export function avaliarItensAuditoria(guia, itens) {
  const alertas = []
  const identidades = new Set()
  for (const item of itens) {
    const codigo = clean(item.codigo_procedimento) || 'sem código'
    const label = 'Item ' + (item.sequencia ?? codigo) + ' (' + codigo + '): '
    const outra = item.tipo_lancamento === 'outra_despesa' || [18, 19, 20].includes(Number(item.codigo_tabela))
    if (!clean(item.codigo_procedimento) || !clean(item.codigo_tabela)) alertas.push(critica('TISS', label + 'Código/tabela não informados.'))
    if (!(numero(item.quantidade) > 0)) alertas.push(critica('Financeiro', label + 'Quantidade inválida.'))
    if (!clean(item.data_execucao) || !Number.isFinite(Date.parse(item.data_execucao))) alertas.push(critica('Execução', label + 'Data de execução não informada ou inválida.'))
    if (['pendente', 'negado', 'cancelado'].includes(item.metadata?.autorizacao_status)) alertas.push(critica('Autorização', label + 'Autorização de procedimento pendente.'))
    if (outra) {
      if (guia.tipo_guia !== 'SP_SADT') alertas.push(critica('MAT/MED', label + 'Outras despesas exigem guia SP/SADT.'))
      if (!clean(item.codigo_despesa)) alertas.push(critica('MAT/MED', label + 'Categoria de despesa não informada.'))
      if (!codigoUnidadeTiss60(item.unidade_medida)) alertas.push(critica('MAT/MED', label + 'Unidade sem correspondência inequívoca na TUSS 60.'))
      else if (clean(item.unidade_medida) !== codigoUnidadeTiss60(item.unidade_medida)) alertas.push(critica('MAT/MED', label + 'Unidade legada; conferir código TUSS 60.', 'procedimentos', 'revisao'))
    }
    const total = numero(item.valor_total)
    if (!Number.isFinite(total) || total < 0) alertas.push(critica('Financeiro', label + 'Valor total inválido.'))
    if (total === 0) alertas.push(critica('Contrato', label + 'Valor zerado; conferir regra contratual.', 'procedimentos', 'revisao'))
    // Coincidência não prova duplicidade: sessões/despesas idênticas podem ser legítimas.
    if (clean(item.data_execucao) && clean(item.codigo_procedimento)) {
      const key = JSON.stringify([item.codigo_tabela, codigo, item.data_execucao, item.profissional_id, item.codigo_despesa, item.quantidade, item.valor_total])
      if (identidades.has(key)) alertas.push(critica('Execução', label + 'Possível duplicidade dentro da guia; conferir origem.', 'procedimentos', 'revisao'))
      identidades.add(key)
    }
  }
  const soma = itens.reduce((sum, item) => sum + centavos(item.valor_total), 0)
  if (Number.isFinite(soma) && Number.isFinite(centavos(guia.valor_total)) && soma !== centavos(guia.valor_total)) {
    alertas.push(critica('Financeiro', 'Total da guia diverge da soma dos lançamentos. Conferir valores.'))
  }
  return alertas
}

export function montarAuditoriaGuia(guia, itens, avaliarPendenciasGuia) {
  // A conferência principal é a mesma usada pela liberação existente.
  const alertas = avaliarPendenciasGuia({ ...guia, tem_itens: itens.length > 0 }).map(mensagem =>
    critica(/Carteirinha|Profissional|CBO/.test(mensagem) ? 'Cadastro' : 'TISS', mensagem, mensagem === 'Procedimento/TUSS' ? 'procedimentos' : 'cabecalho'))
  alertas.push(...avaliarItensAuditoria(guia, itens))
  return { guia, itens, alertas, situacao: alertas.some(a => a.nivel === 'pendencia') ? 'pendencia' : alertas.length ? 'revisao' : 'sem_alerta' }
}

export function resumirAuditoria(registros) {
  const resumo = { total: registros.length, pendencia: 0, revisao: 0, sem_alerta: 0, valorPendencias: 0 }
  for (const r of registros) {
    resumo[r.situacao]++
    if (r.situacao === 'pendencia' && Number.isFinite(centavos(r.guia.valor_total))) resumo.valorPendencias += centavos(r.guia.valor_total)
  }
  resumo.valorPendencias /= 100
  return resumo
}

// Comparação indicativa do preço atual aplicável à data histórica, jamais regrava a cobrança.
export function compararPrecoAuditoria(item, calculo) {
  const fator = numero(item.reducao_acrescimo ?? 1)
  const base = numero(calculo?.valor_total)
  const cobrado = centavos(item.valor_total)
  if (!Number.isFinite(base) || base < 0 || !(fator > 0) || !Number.isFinite(cobrado)) return { situacao: 'inconclusivo' }
  const esperado = Math.round(base * fator * 100)
  return { situacao: esperado === cobrado ? 'igual' : 'divergente', esperado: esperado / 100, cobrado: cobrado / 100, tabela: calculo?.tabela?.nome || null }
}

// Validade é comparada à execução, nunca ao dia em que a auditoria é aberta.
export function avaliarAutorizacaoAuditoria(auth, itens) {
  if (!auth) return []
  const avisos = []
  if (['negada','cancelada','solicitada'].includes(auth.status)) avisos.push('Situação da autorização exige conferência: ' + auth.status + '.')
  if (!auth.temSenha) avisos.push('Senha não registrada; conferir exigência da operadora.')
  const dias = [...new Set(itens.filter(i=>i.data_execucao).map(i=>diaClinica(i.data_execucao)).filter(Boolean))]
  if (dias.some(d => (auth.cobertura_inicio && d < auth.cobertura_inicio) || (auth.cobertura_fim && d > auth.cobertura_fim))) avisos.push('Há execução fora do período de cobertura informado.')
  if (auth.validade_senha && dias.some(d=>d>auth.validade_senha)) avisos.push('Há execução posterior à validade da senha informada; conferir regra contratual.')
  if (auth.itens?.some(i=>Number(i.quantidade_utilizada)>Number(i.quantidade_autorizada))) avisos.push('Há item da autorização com utilização superior à quantidade autorizada; conferir histórico.')
  return avisos
}
