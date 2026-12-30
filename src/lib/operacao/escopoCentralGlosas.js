// A autorização vem da RPC existente, não do seletor de unidade.
export async function unidadesAutorizadasCentral({ unidadeId, unidades, consultar }) {
  const candidatas = [...new Set((unidades || []).map(u => typeof u === 'string' ? u : u?.id).filter(Boolean))]
  if (unidadeId && !candidatas.includes(unidadeId)) throw new Error('Unidade fora da organização.')
  const verificar = unidadeId ? [unidadeId] : candidatas
  const autorizadas = (await Promise.all(verificar.map(async id => (await consultar(id)) === true ? id : null))).filter(Boolean)
  if (unidadeId && !autorizadas.includes(unidadeId)) throw new Error('Acesso à unidade não autorizado.')
  return autorizadas
}

export function restringirCentralGlosas(dados, tenantId, unidades) {
  const ids = new Set(unidades)
  const permitido = row => row?.tenant_id === tenantId && ids.has(row.unidade_id)
  const conciliacoes = dados.conciliacoes.filter(permitido)
  const porConciliacao = new Map(conciliacoes.map(c => [c.id,c]))
  const glosas = dados.glosas.filter(g => permitido(g) && porConciliacao.get(g.conciliacao_id)?.unidade_id === g.unidade_id)
  const porGlosa = new Map(glosas.map(g => [g.id,g]))
  const recursos = dados.recursos.filter(r => {
    const g = porGlosa.get(r.glosa_id)
    return permitido(r) && g && g.unidade_id === r.unidade_id && (!r.conciliacao_id || g.conciliacao_id === r.conciliacao_id)
  })
  return { glosas, recursos, conciliacoes }
}

export const origemClinica = item => Boolean(item?.conciliacao?.clinica_lote_id)

export function filtrarOrigemCentral(itens, origem) {
  if (origem === 'clinica') return itens.filter(origemClinica)
  if (origem === 'demais') return itens.filter(item => !origemClinica(item))
  return itens
}
