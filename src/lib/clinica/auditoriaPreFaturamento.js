import { rotuloPrazoInterno } from './auditoriaPrazoInterno.js'
import { rotuloTratamentoAuditoria } from './auditoriaTratamento.js'
import { diaClinica } from './consultasClinica.js'
import { codigoUnidadeTiss60 } from '../../utils/clinicaDadosDespesa.js'

export const STATUS_AUDITAVEIS = ['rascunho', 'pendencia', 'pronta_envio']
export const STATUS_HISTORICO_AUDITORIA = ['enviada', 'enviada_lote']
const clean = v => String(v ?? '').trim()
const numero = v => clean(v) === '' ? NaN : Number(v)
const centavos = v => Math.round(numero(v) * 100)
const diaExecucaoAuditoria = v => /^\d{4}-\d{2}-\d{2}$/.test(clean(v)) && Number.isFinite(Date.parse(v)) ? clean(v) : diaClinica(v)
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

// Datas sem horário representam o dia civil de execução, não meia-noite UTC.
export function dataHoraPrecoAuditoria(value) {
  const raw=clean(value)
  if(!raw)return null
  if(/^\d{4}-\d{2}-\d{2}$/.test(raw)){
    const date=new Date(raw+'T12:00:00-03:00')
    return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===raw?date.toISOString():null
  }
  const date=new Date(raw)
  return Number.isFinite(date.getTime())?date.toISOString():null
}

// Comparação indicativa do preço atual aplicável à data histórica, jamais regrava a cobrança.
export function compararPrecoAuditoria(item, calculo) {
  const fator = numero(item.reducao_acrescimo ?? 1)
  const base = numero(calculo?.valor_total)
  const cobrado = centavos(item.valor_total)
  if (!Number.isFinite(base) || base < 0 || !(fator > 0) || !Number.isFinite(cobrado) || cobrado < 0) return { situacao: 'inconclusivo' }
  const esperado = Math.round(base * fator * 100)
  return { situacao: esperado === cobrado ? 'igual' : 'divergente', esperado: esperado / 100, cobrado: cobrado / 100, tabela: calculo?.tabela?.nome || null }
}

// Validade é comparada à execução, nunca ao dia em que a auditoria é aberta.
export function avaliarAutorizacaoAuditoria(auth, itens, {verificarSenha=true}={}) {
  if (!auth) return []
  const avisos = []
  if (['negada','cancelada','solicitada'].includes(auth.status)) avisos.push('Situação da autorização exige conferência: ' + auth.status + '.')
  if (auth.atendimentoDivergente) avisos.push('Autorização vinculada a outro atendimento; conferir se é compartilhada ou consolidada.')
  if (verificarSenha && !auth.temSenha) avisos.push('Senha não registrada; conferir exigência da operadora.')
  const dias = [...new Set(itens.filter(i=>i.data_execucao).map(i=>diaExecucaoAuditoria(i.data_execucao)).filter(Boolean))]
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

export function marcarDuplicidadesEntreGuias(registros, identidades, statusAceitos = STATUS_AUDITAVEIS) {
  const grupos = new Map()
  const porGuia = new Map()
  for (const { guia, itens } of registros) {
    const g = identidades.get(guia.id)
    if (!statusAceitos.includes(guia.status)) continue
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
  const dias = [...new Set(itens.filter(i=>i.data_execucao).map(i=>diaExecucaoAuditoria(i.data_execucao)).filter(Boolean))].sort()
  return contratos.filter(c=>c.tenant_id===guia.tenant_id && c.convenio_id===guia.convenio_id &&
    (!c.unidade_id||c.unidade_id===guia.unidade_id) && c.status==='ativo' && c.vigencia_inicio)
    .map(c=>({ id:c.id,nome:c.nome, unidadeEspecifica:Boolean(c.unidade_id),
      dias:dias.filter(d=>d>=c.vigencia_inicio&&(!c.vigencia_fim||d<=c.vigencia_fim)),
      regras:(Array.isArray(c.metadata?.regras_contratuais)?c.metadata.regras_contratuais:[])
        .filter(r=>r && r.ativo!==false && clean(r.regra))
        .map(r=>({ codigo:r.codigo,titulo:r.titulo,regra:r.regra,clausula:r.clausula,pagina:r.pagina, ...(r.auditoria_anexo!=null?{auditoria_anexo:r.auditoria_anexo}:{}) })) }))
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

// Reutiliza os vínculos gravados pelo motor de baixa, sem presumir consumo
// a partir de um código igual ou somar novamente a quantidade já utilizada.
export function conferirItensAutorizacaoAuditoria(auth,itens) {
  if (!auth) return {linhas:[],consumos:[]}
  const autorizados=auth.itens||[]
  const porId=new Map(autorizados.map(a=>[a.id,a]))
  const consumo=new Map()
  const linhas=itens.filter(i=>i.tipo_lancamento!=='outra_despesa'&&![18,19,20].includes(Number(i.codigo_tabela))).map(item=>{
    const meta=item.metadata||{}
    const referencia=clean(meta.autorizacao_item_id)
    const candidatos=autorizados.filter(a=>clean(a.codigo_tabela)===clean(item.codigo_tabela)&&clean(a.codigo_procedimento)===clean(item.codigo_procedimento))
    const legado=autorizados.filter(a=>a.guia_item_id===item.id)
    const a=referencia?porId.get(referencia):legado.length===1?legado[0]:null
    const avisos=[]
    let vinculo=referencia?'explícito':a?'legado':'não confirmado'
    if(meta.autorizacao_id&&meta.autorizacao_id!==auth.id) {
      avisos.push('Item referencia outra autorização; conferir origem ou consolidação.')
      vinculo='outra autorização'
      return {item,vinculo,avisos,candidatos:0}
    }
    if(!a){
      if(referencia) avisos.push('Item de autorização referenciado não localizado na autorização vinculada.')
      else if(legado.length>1) avisos.push('Mais de um vínculo legado; conferir origem.')
      else if(candidatos.length>1) avisos.push('Mais de uma referência por código; vínculo não comprovado.')
      else if(candidatos.length===1) avisos.push('Código encontrado, mas vínculo e consumo não comprovados.')
      else avisos.push('Nenhuma referência por código na autorização vinculada; conferir exigência.')
      return {item,vinculo,avisos,candidatos:candidatos.length}
    }
    if(!candidatos.includes(a)) avisos.push('Tabela ou procedimento diverge do item de autorização vinculado.')
    if(!['autorizado','parcial'].includes(a.status)) avisos.push('Status do item de autorização exige conferência: '+(a.status||'não informado')+'.')
    const dia=item.data_execucao?diaExecucaoAuditoria(item.data_execucao):''
    if(dia&&a.validade_ate&&dia>a.validade_ate) avisos.push('Execução posterior à validade do item de autorização.')
    const qtd=numero(item.quantidade)
    if(Number.isFinite(qtd)&&qtd>0&&meta.autorizacao_status==='autorizado'&&candidatos.includes(a)&&referencia) {
      if(!consumo.has(a.id))consumo.set(a.id,{id:a.id,codigo:a.codigo_procedimento,tabela:a.codigo_tabela,quantidadeGuia:0,autorizada:numero(a.quantidade_autorizada),utilizada:numero(a.quantidade_utilizada)})
      consumo.get(a.id).quantidadeGuia+=qtd
    }
    return {item,vinculo,avisos,candidatos:candidatos.length,autorizacaoItem:a}
  })
  const consumos=[...consumo.values()].map(c=>{
    const avisos=[]
    if(!Number.isFinite(c.autorizada)||!Number.isFinite(c.utilizada)||c.autorizada<0||c.utilizada<0) avisos.push('Quantidade autorizada ou utilizada indisponível.')
    else {
      const maior=(x,y)=>x-y>1e-8
      if(maior(c.utilizada,c.autorizada)) avisos.push('Utilização registrada supera o autorizado.')
      if(maior(c.quantidadeGuia,c.utilizada)) avisos.push('Quantidade explicitamente vinculada e marcada como autorizada na guia supera a utilização registrada.')
      if(maior(c.quantidadeGuia,c.autorizada)) avisos.push('Quantidade desta guia supera o autorizado.')
    }
    return {...c,avisos}
  })
  return {linhas,consumos}
}

// Quantidades e valores por categoria são por guia única dentro de cada
// categoria; uma guia pode pertencer a várias categorias.
export function resumirCategoriasAuditoria(registros) {
  const mapa=new Map()
  for(const r of registros){
    for(const categoria of new Set(r.alertas.map(a=>a.categoria))){
      if(!mapa.has(categoria))mapa.set(categoria,{categoria,guias:0,valor:0})
      const g=mapa.get(categoria)
      g.guias++
      if(Number.isFinite(centavos(r.guia.valor_total)))g.valor+=centavos(r.guia.valor_total)
    }
  }
  return [...mapa.values()].sort((a,b)=>b.guias-a.guias||a.categoria.localeCompare(b.categoria)).map(r=>({...r,valor:r.valor/100}))
}

const rotuloAuditoria={pendencia:'Pendências',revisao:'Revisão sugerida',sem_alerta:'Sem alerta inicial'}

// Exportação minimizada: não inclui paciente, carteirinha, senha, anexos,
// metadados brutos ou referências de autorização.
export function montarExportacaoAuditoria(registros,{incluirHistorico=false,geradoEm=''}={}) {
  const guias=[['Guia prestador','Unidade','Convênio','Lote','Período execução','Situação','Valor guia (R$)','Críticas iniciais','Guias anteriores coincidentes','Prioridade de revisão','Tratamento','Responsável','Data-alvo interna','Prazo interno']]
  const alertas=[['Guia prestador','Convênio','Categoria','Nível','Crítica']]
  for(const r of registros){
    const g=r.guia
    guias.push([clean(g.numero_guia_prestador),clean(g.unidade_nome||g.unidade_id),clean(g.convenio_nome),clean(g.numero_lote),periodoExecucaoAuditoria(r.itens),rotuloAuditoria[r.situacao]||r.situacao,Number.isFinite(centavos(g.valor_total))?centavos(g.valor_total)/100:null,r.alertas.length,incluirHistorico?(r.historicoDuplicidades?.total||0):'Não consultado',rotuloPrioridadeAuditoria(prioridadeAuditoria(r)),rotuloTratamentoAuditoria(r),r.tratamentoConsultado?clean(r.tratamento?.responsavel_nome):'',r.tratamentoConsultado?clean(r.tratamento?.prazo_ate):'',rotuloPrazoInterno(r)])
    for(const a of r.alertas) alertas.push([clean(g.numero_guia_prestador),clean(g.convenio_nome),clean(a.categoria),a.nivel==='pendencia'?'Pendência':'Revisão',clean(a.mensagem)])
  }
  const consolidado=[['Unidade','Convênio','Lote','Período execução','Guias','Pendências','Revisão','Sem alerta inicial','Valor total (R$)','Valor com pendências (R$)','Guias com coincidência histórica'],
    ...consolidarAuditoria(registros).map(g=>[g.unidade,g.convenio,g.lote,g.periodo,g.total,g.pendencia,g.revisao,g.sem_alerta,g.valorTotal,g.valorPendencias,incluirHistorico?g.duplicidadesHistoricas:'Não consultado'])]
  const categorias=[['Categoria','Guias','Valor das guias (R$)'],...resumirCategoriasAuditoria(registros).map(r=>[r.categoria,r.guias,r.valor])]
  const notas=[['Informação','Descrição'],['Gerado em',geradoEm],['Escopo','Somente guias abertas nos filtros selecionados; críticas iniciais, sem evidências detalhadas sob demanda.'],['Histórico',incluirHistorico?'Consulta histórica ativada':'Não consultado'],['Período','Mês de execução, não competência fiscal.'],['Valores','Valores das guias; não são previsão de glosa. Categorias podem se sobrepor.'],['Prioridade','Ordem operacional de revisão, não probabilidade de glosa.'],['Privacidade','Não contém nomes de pacientes, carteirinhas, senhas ou conteúdo de anexos. Trate números de guias como informação restrita.']]
  return {Guias:guias,Críticas:alertas,Consolidado:consolidado,Categorias:categorias,Notas:notas}
}

// Dependência passada pelo chamador para manter os cálculos puros e permitir
// importação tardia de SheetJS no navegador.
export function montarWorkbookAuditoria(XLSX,abas) {
  const livro=XLSX.utils.book_new()
  for(const [nome,linhas] of Object.entries(abas)){
    const folha=XLSX.utils.aoa_to_sheet(linhas)
    folha['!cols']=linhas[0].map(c=>({wch:Math.max(18,Math.min(38,String(c).length+3))}))
    if(folha['!ref']) folha['!autofilter']={ref:folha['!ref']}
    XLSX.utils.book_append_sheet(livro,folha,nome)
  }
  return livro
}

// Prioridade de trabalho, não escore preditivo de glosa. Pendências existentes
// e coincidências de cobrança anterior são examinadas primeiro.
export function prioridadeAuditoria(registro) {
  if(registro.alertas.some(a=>a.nivel==='pendencia'||a.categoria==='Histórico de cobrança'))return 'alta'
  if(registro.alertas.length)return 'revisao'
  return 'sem_alerta'
}
export const rotuloPrioridadeAuditoria = nivel => ({alta:'Prioritária',revisao:'Revisão',sem_alerta:'Sem alerta inicial'}[nivel]||'—')
export function ordenarPrioridadeAuditoria(registros) {
  const ordem={alta:0,revisao:1,sem_alerta:2}
  return [...registros].sort((a,b)=>ordem[prioridadeAuditoria(a)]-ordem[prioridadeAuditoria(b)])
}
