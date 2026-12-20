import { diaClinica } from './consultasClinica.js'
import { codigoUnidadeTiss60 } from '../../utils/clinicaDadosDespesa.js'

export const STATUS_AUDITAVEIS = ['rascunho', 'pendencia', 'pronta_envio']
export const STATUS_HISTORICO_AUDITORIA = ['enviada', 'enviada_lote']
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

// Não presume duplicidade por nome, data sem horário ou ausência de executante.
export function chaveDuplicidadeAuditoria(g,item) {
  if (!g || ![g.tenant_id,g.unidade_id,g.convenio_id,g.beneficiario_id].every(clean) ||
      ![item.codigo_tabela,item.codigo_procedimento,item.profissional_id,item.data_execucao].every(clean) ||
      !/T\d{2}:\d{2}/i.test(item.data_execucao) || !(numero(item.quantidade)>0)) return null
  const instante = Date.parse(item.data_execucao)
  if (!Number.isFinite(instante)) return null
  return JSON.stringify([g.tenant_id,g.unidade_id,g.convenio_id,g.beneficiario_id,
    clean(item.codigo_tabela),clean(item.codigo_procedimento),instante,item.profissional_id,
    clean(item.codigo_despesa),clean(item.tipo_lancamento),numero(item.quantidade)])
}

export function marcarDuplicidadesEntreGuias(registros, identidades) {
  const grupos = new Map()
  const porGuia = new Map()
  for (const { guia, itens } of registros) {
    const g = identidades.get(guia.id)
    if (!STATUS_AUDITAVEIS.includes(guia.status)) continue
    for (const item of itens) {
      const key = chaveDuplicidadeAuditoria(g,item)
      if (!key) continue
      if (!grupos.has(key)) grupos.set(key,new Set())
      grupos.get(key).add(guia.id)
    }
  }
  for (const grupo of grupos.values()) {
    if (grupo.size < 2) continue
    for (const id of grupo) porGuia.set(id,(porGuia.get(id)||0)+1)
  }
  return registros.map(r => {
    const qtd = porGuia.get(r.guia.id)
    if (!qtd) return r
    const alerta = critica('Duplicidade', qtd + ' combinação(ões) de lançamento coincidente(s) em outras guias abertas do mesmo beneficiário, horário e executante. Conferir origem.', 'procedimentos','revisao')
    return { ...r, alertas:[...r.alertas,alerta], situacao:r.situacao==='pendencia'?'pendencia':'revisao' }
  })
}

// As associações de CBO são cadastrais e atuais; não são uma lista exaustiva
// de procedimentos autorizados, nem necessariamente a configuração histórica.
export function conferirCboAuditoria(guia,itens,regras) {
  return itens.filter(i=>i.tipo_lancamento!=='outra_despesa' && ![18,19,20].includes(Number(i.codigo_tabela))).map(item=>{
    const candidatas = regras.filter(r=>r.ativo===true && r.tenant_id===guia.tenant_id &&
      r.convenio_id===guia.convenio_id && (!r.unidade_id||r.unidade_id===guia.unidade_id) &&
      clean(r.codigo_tabela)===clean(item.codigo_tabela) && clean(r.codigo_tuss)===clean(item.codigo_procedimento))
    const cbos = [...new Set(candidatas.map(r=>clean(r.cbo)).filter(Boolean))].sort()
    return { item, cbos, situacao: !cbos.length?'sem_referencia':!clean(item.cbo)?'sem_cbo':cbos.includes(clean(item.cbo))?'corresponde':'revisar' }
  })
}

// Exibe condições documentais textuais, sem convertê-las em bloqueios.
export function conferirRegrasDocumentaisAuditoria(guia,itens,contratos) {
  const dias = [...new Set(itens.filter(i=>i.data_execucao).map(i=>diaClinica(i.data_execucao)).filter(Boolean))].sort()
  return contratos.filter(c=>c.tenant_id===guia.tenant_id && c.convenio_id===guia.convenio_id &&
    (!c.unidade_id||c.unidade_id===guia.unidade_id) && c.status==='ativo' && c.vigencia_inicio)
    .map(c=>({ id:c.id,nome:c.nome, unidadeEspecifica:Boolean(c.unidade_id),
      dias:dias.filter(d=>d>=c.vigencia_inicio&&(!c.vigencia_fim||d<=c.vigencia_fim)),
      regras:(Array.isArray(c.metadata?.regras_contratuais)?c.metadata.regras_contratuais:[])
        .filter(r=>r && r.ativo!==false && clean(r.regra))
        .map(r=>({ codigo:r.codigo,titulo:r.titulo,regra:r.regra,clausula:r.clausula,pagina:r.pagina })) }))
    .filter(c=>c.dias.length)
}

// O índice contém apenas chaves completas das guias abertas em análise.
export function indexarDuplicidadesAuditoria(registros, identidades) {
  const indice = new Map()
  for (const {guia,itens} of registros) {
    if (!STATUS_AUDITAVEIS.includes(guia.status)) continue
    for (const item of itens) {
      const chave = chaveDuplicidadeAuditoria(identidades.get(guia.id),item)
      if (!chave) continue
      if (!indice.has(chave)) indice.set(chave,new Set())
      indice.get(chave).add(guia.id)
    }
  }
  return indice
}

// Retorna somente guias abertas, com referências de evidência, não os itens históricos.
export function acumularDuplicidadesHistoricas(indice, cabecalhos, itens, coincidencias) {
  for (const item of itens) {
    const g = cabecalhos.get(item.guia_id)
    if (!g || !STATUS_HISTORICO_AUDITORIA.includes(g.status)) continue
    const chave = chaveDuplicidadeAuditoria(g,item)
    if (!chave) continue
    for (const id of indice.get(chave)||[]) {
      if (id===g.id) continue
      if (!coincidencias.has(id)) coincidencias.set(id,new Map())
      const evidencias = coincidencias.get(id)
      if (!evidencias.has(g.id)) evidencias.set(g.id,{id:g.id,numero:g.numero_guia_prestador,status:g.status,lote:g.numero_lote,protocolo:g.protocolo})
    }
  }
}
export function aplicarDuplicidadesHistoricas(registros, coincidencias) {
  return registros.map(r=>{
    const evidencias = [...(coincidencias.get(r.guia.id)?.values()||[])]
    if (!evidencias.length) return r
    const alerta = critica('Histórico de cobrança', evidencias.length+' guia(s) com lançamento coincidente em situação enviada/enviada em lote. Conferir antes de faturar novamente.', 'procedimentos','revisao')
    return {...r,alertas:[...r.alertas,alerta],situacao:r.situacao==='pendencia'?'pendencia':'revisao',
      historicoDuplicidades:{total:evidencias.length,guias:evidencias.slice(0,20)}}
  })
}

// Mês assistencial não é competência fiscal do lote. Cada guia pertence a um
// único agrupamento, inclusive quando reúne execuções em meses distintos.
export function periodoExecucaoAuditoria(itens) {
  const meses = [...new Set(itens.filter(i=>i.data_execucao).map(i=>{
    const data=clean(i.data_execucao)
    return (/^\d{4}-\d{2}-\d{2}$/.test(data) && Number.isFinite(Date.parse(data))?data:diaClinica(data)).slice(0,7)
  }).filter(Boolean))].sort()
  return meses.length?meses.join(' / '):'Sem data'
}
export function consolidarAuditoria(registros) {
  const porGrupo=new Map()
  for(const r of registros){
    const g=r.guia
    const periodo=periodoExecucaoAuditoria(r.itens)
    const lote=clean(g.numero_lote)||'Sem lote'
    const chave=JSON.stringify([g.tenant_id,g.unidade_id,g.convenio_id,lote,periodo])
    if(!porGrupo.has(chave))porGrupo.set(chave,{id:chave,unidade:g.unidade_nome||g.unidade_id||'Sem unidade',convenio:g.convenio_nome||'Sem convênio',lote,periodo,guias:[]})
    porGrupo.get(chave).guias.push(r)
  }
  return [...porGrupo.values()].map(({guias,...g})=>({...g,...resumirAuditoria(guias),
    valorTotal:guias.reduce((sum,r)=>sum+(Number.isFinite(centavos(r.guia.valor_total))?centavos(r.guia.valor_total):0),0)/100,
    duplicidadesHistoricas:guias.filter(r=>r.historicoDuplicidades?.total).length}))
}

export function resumirPrecosAuditoria(resultados) {
  const resumo={comparados:0,inconclusivos:0,abaixo:0,acima:0}
  for(const r of resultados){
    const esperado=centavos(r.esperado),cobrado=centavos(r.cobrado)
    if(!['igual','divergente'].includes(r.situacao)||!Number.isFinite(esperado)||esperado<0||!Number.isFinite(cobrado)||cobrado<0){resumo.inconclusivos++;continue}
    resumo.comparados++
    resumo.abaixo+=Math.max(0,esperado-cobrado)
    resumo.acima+=Math.max(0,cobrado-esperado)
  }
  return {...resumo,abaixo:resumo.abaixo/100,acima:resumo.acima/100}
}
