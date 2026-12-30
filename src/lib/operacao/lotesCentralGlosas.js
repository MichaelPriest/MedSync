const camposValor = ['valor_glosa', 'valor_solicitado', 'valor_deferido', 'valor_indeferido', 'saldo_glosa_administrativo']
const centavos = value => Math.round(Number(value || 0) * 100)

export function agruparCentralGlosasPorLote(itens = []) {
  const grupos = new Map()
  for (const item of itens) {
    // A PK da conciliação identifica o lote sem misturar protocolos, unidades ou operadoras.
    const id = item?.conciliacao?.id
    const glosaId = item?.glosa?.id
    if (!id || !glosaId) continue
    if (!grupos.has(id)) grupos.set(id, { id, conciliacao: item.conciliacao, itens: [], glosas: new Set(), recursos: new Set(), etapas: new Set(), valores: Object.fromEntries(camposValor.map(c => [c, 0])) })
    const lote = grupos.get(id)
    if (lote.glosas.has(glosaId)) continue
    lote.glosas.add(glosaId)
    lote.itens.push(item)
    lote.etapas.add(item.etapa)
    for (const recurso of item.recursos || []) if (recurso.id) lote.recursos.add(recurso.id)
    for (const campo of camposValor) lote.valores[campo] += centavos(item[campo])
  }
  return [...grupos.values()].map(lote => ({
    id: lote.id, conciliacao: lote.conciliacao, itens: lote.itens,
    valor_glosa_aceito: lote.conciliacao.valor_glosa_aceito ?? null,
    protocolos_recurso: [...new Set(lote.itens.flatMap(i => (i.recursos || []).map(r => String(r.numero_protocolo ?? '').trim())).filter(Boolean))],
    quantidade_glosas: lote.glosas.size, quantidade_recursos: lote.recursos.size,
    etapas: [...lote.etapas], etapa: lote.etapas.size === 1 ? [...lote.etapas][0] : 'misto',
    sem_recurso: lote.itens.filter(i => i.etapa === 'glosa_sem_recurso').length,
    recurso_aberto: lote.itens.some(i => i.recurso_aberto),
    ...Object.fromEntries(camposValor.map(c => [c, lote.valores[c] / 100])),
  }))
}

export function filtrarLotesCentralGlosas(lotes, { busca = '', filtro = 'todos', competencia = '', convenio = '' } = {}) {
  const termo = busca.trim().toLocaleLowerCase('pt-BR')
  return lotes.filter(lote => {
    const c = lote.conciliacao
    if (filtro !== 'todos' && (filtro === 'misto' ? lote.etapa !== 'misto' : !lote.etapas.includes(filtro))) return false
    if (competencia && String(c.data_competencia || '').slice(0,7) !== competencia) return false
    if (convenio && c.convenios?.nome !== convenio) return false
    if (!termo) return true
    const campos = [c.numero_lote,c.protocolo,c.convenios?.nome,c.unidades?.nome,...lote.protocolos_recurso]
    return campos.some(v => String(v || '').toLocaleLowerCase('pt-BR').includes(termo)) ||
      lote.itens.some(({glosa}) => [glosa.codigo_glosa,glosa.descricao,glosa.numero_guia,glosa.numero_guia_prestador,glosa.numero_guia_operadora].some(v => String(v || '').toLocaleLowerCase('pt-BR').includes(termo)))
  })
}

export function totaisCentralPorLote(lotes = []) {
  const totais = Object.fromEntries(camposValor.map(c=>[c,0]))
  let em_recurso = 0, sem_recurso = 0
  for (const lote of lotes) {
    for (const campo of camposValor) totais[campo] += centavos(lote[campo])
    if (lote.recurso_aberto) em_recurso++
    if (lote.sem_recurso) sem_recurso++
  }
  return {
    total_glosado: totais.valor_glosa / 100, total_recursado: totais.valor_solicitado / 100,
    total_deferido: totais.valor_deferido / 100, total_indeferido: totais.valor_indeferido / 100,
    saldo_glosa_administrativo: totais.saldo_glosa_administrativo / 100,
    em_recurso, sem_recurso, quantidade_lotes: lotes.length,
  }
}
