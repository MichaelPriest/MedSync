import { supabase } from '../lib/supabase/client'

const totalCreditos = (movimentos = []) => movimentos.reduce((sum, item) => sum + Number(item?.valor || 0), 0)

export async function criarImportacaoBancaria({ tenantId, arquivoNome, formato, hashArquivo = null, movimentos = [] }) {
  const { data: auth } = await supabase.auth.getUser()
  const userId = auth?.user?.id || null

  const { data: importacao, error: importError } = await supabase
    .from('bank_imports')
    .insert({
      tenant_id: tenantId,
      arquivo_nome: arquivoNome,
      formato,
      hash_arquivo: hashArquivo,
      total_movimentos: movimentos.length,
      total_creditos: totalCreditos(movimentos),
      created_by: userId,
      metadata: { origem: 'conciliacao_bancaria_v2' }
    })
    .select('id,tenant_id,status,created_at')
    .single()

  if (importError) throw importError

  const rows = movimentos.map((item, index) => ({
    tenant_id: tenantId,
    import_id: importacao.id,
    external_id: item.id || `${formato}-${index + 1}`,
    data_movimento: item.data,
    valor: Number(item.valor || 0),
    descricao: item.descricao || null,
    documento: item.documento || null,
    raw_payload: item.raw_payload || {}
  }))

  let movimentosPersistidos = []
  if (rows.length) {
    const { data, error: movementError } = await supabase
      .from('bank_movements')
      .insert(rows)
      .select('id,import_id,external_id,data_movimento,valor,descricao,documento')
    if (movementError) throw movementError
    movimentosPersistidos = data || []
  }

  return { importacao, movimentos: movimentosPersistidos }
}

export async function listarImportacoesBancarias(tenantId) {
  const { data, error } = await supabase
    .from('bank_imports')
    .select('id,arquivo_nome,formato,total_movimentos,total_creditos,status,created_at,updated_at')
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return data || []
}

export async function listarMovimentosBancarios({ tenantId, importId }) {
  let query = supabase
    .from('bank_movements')
    .select('id,import_id,data_movimento,valor,descricao,documento,external_id,bank_match_decisions(id,conciliacao_id,status,score,motivos,observacao,decidido_em)')
    .eq('tenant_id', tenantId)
    .order('data_movimento', { ascending: false })

  if (importId) query = query.eq('import_id', importId)
  const { data, error } = await query
  if (error) throw error
  return data || []
}

export async function listarAuditoriaVinculos({ tenantId, movimentoId = null }) {
  let query = supabase
    .from('bank_match_audit')
    .select('id,movimento_id,conciliacao_id,decisao,score,motivos,observacao,actor_id,created_at')
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false })

  if (movimentoId) query = query.eq('movimento_id', movimentoId)
  const { data, error } = await query
  if (error) throw error
  return data || []
}

export async function registrarDecisaoVinculo({ tenantId, movimentoId, conciliacaoId = null, status, score = null, motivos = [], observacao = null }) {
  if (!['sugerido', 'revisao_manual', 'confirmado_vinculo', 'rejeitado'].includes(status)) {
    throw new Error('Status de decisão bancária inválido.')
  }

  const { data, error } = await supabase.rpc('register_bank_match_decision', {
    p_tenant_id: tenantId,
    p_movimento_id: movimentoId,
    p_conciliacao_id: status === 'rejeitado' ? null : conciliacaoId,
    p_status: status,
    p_score: score,
    p_motivos: motivos,
    p_observacao: observacao
  })

  if (error) throw error
  return data
}

// Importante: este serviço registra apenas a evidência/vínculo bancário.
// Ele não escreve em conciliacoes.valor_pago, data_pagamento_realizada ou historico_pagamentos.
