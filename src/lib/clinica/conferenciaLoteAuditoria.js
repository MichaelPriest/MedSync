// Conferência consultiva: não altera o estado de uma guia nem substitui a RPC.
import { resumirAuditoria } from './auditoriaPreFaturamento.js'

const camposComposicao = g => [g.id, g.convenio_id, g.unidade_id, g.tipo_guia, g.versao_tiss, g.numero_guia_prestador, Number(g.valor_total)]
const ordenar = rows => [...rows].sort((a,b)=>String(a.id).localeCompare(String(b.id)))
export const chaveComposicaoConferencia = guias => JSON.stringify(ordenar(guias).map(camposComposicao))

export function validarSelecaoConferencia({ tenantId, unidadeId, convenioId, loteId, guiaIds, registros, vinculosAtivos }) {
  const ids = new Set(guiaIds)
  if (!tenantId || !convenioId || !ids.size || ids.size !== guiaIds.length || registros.length !== ids.size ||
      new Set(registros.map(r=>r.guia.id)).size !== ids.size) {
    throw new Error('Seleção incompleta ou desatualizada. Atualize a lista de guias.')
  }
  for (const { guia } of registros) {
    const vinculos = vinculosAtivos.filter(v=>v.guia_id===guia.id)
    const proprio = Boolean(loteId && vinculos.some(v=>v.lote_id===loteId))
    if (!ids.has(guia.id) || guia.tenant_id!==tenantId || (unidadeId && guia.unidade_id!==unidadeId) ||
        guia.convenio_id!==convenioId || vinculos.some(v=>v.lote_id!==loteId) ||
        !(guia.status==='pronta_envio' || (guia.status==='em_lote' && proprio))) {
      throw new Error('Uma ou mais guias não estão mais disponíveis para esta composição. Atualize a lista.')
    }
  }
}

export function montarConferenciaLote(registros) {
  const ordenados = [...registros].sort((a,b)=>String(a.guia.id).localeCompare(String(b.guia.id)))
  const guias = ordenados.map(r=>r.guia)
  // Apenas campos usados na conferência e planejamento; não persiste a assinatura.
  const assinatura = JSON.stringify(ordenados.map(({guia,itens,alertas,situacao})=>[
    camposComposicao(guia), guia.status, guia.updated_at, guia.paciente_id, guia.cbo, guia.tiss_tipo_atendimento,
    guia.tiss_indicador_acidente, guia.tiss_regime_atendimento, guia.tiss_tipo_consulta,
    ordenar(itens).map(i=>[i.id,i.sequencia,i.tipo_lancamento,i.codigo_tabela,i.codigo_procedimento,i.codigo_despesa,
      i.quantidade,i.unidade_medida,i.data_execucao,i.profissional_id,i.cbo,i.valor_total,i.reducao_acrescimo,i.metadata?.autorizacao_status]),
    situacao, alertas.map(a=>[a.categoria,a.mensagem,a.nivel]).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))),
  ]))
  return { guias, registros:ordenados, assinatura, resumo:resumirAuditoria(ordenados) }
}

export function exigeNovaConferencia(anterior, atual) {
  return !anterior || anterior.assinatura !== atual.assinatura
}
