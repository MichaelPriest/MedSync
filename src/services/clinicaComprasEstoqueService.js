import { supabase } from '../lib/supabase/client'
import { normalizarUnidadeClinica } from '../utils/clinicaDadosDespesa'

function exigirTenant(tenantId) {
  if (!tenantId) throw new Error('Selecione uma organização para continuar.')
}

async function paginar(query) {
  const rows = []
  const ordered = query.order('id')
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await ordered.range(offset, offset + 499)
    if (error) throw error
    rows.push(...(data || []))
    if ((data || []).length < 500) return rows
  }
}

async function listar({ table, tenantId, unidadeId, select = '*', orderBy = 'created_at' }) {
  exigirTenant(tenantId)
  let query = supabase.from(table).select(select).eq('tenant_id', tenantId)
  if (unidadeId && ['clinica_estoque_saldos', 'clinica_estoque_movimentos', 'clinica_compras', 'clinica_estoque_ajustes'].includes(table)) query = query.eq('unidade_id', unidadeId)
  if (unidadeId && table === 'clinica_estoque_transferencias') query = query.or(`origem_unidade_id.eq.${unidadeId},destino_unidade_id.eq.${unidadeId}`)
  return paginar(query.order(orderBy, { ascending: false }))
}

export async function carregarComprasEstoqueClinica({ tenantId, unidadeId }) {
  exigirTenant(tenantId)
  const [fornecedores, produtos, saldos, movimentos, compras, transferencias, unidades, ajustes, alcadas, perfis, minimos] = await Promise.all([
    listar({ table: 'clinica_fornecedores', tenantId, select: 'id,razao_social,nome_fantasia,documento,email,telefone,ativo,created_at' }),
    listar({ table: 'clinica_estoque_produtos', tenantId, select: 'id,sku,nome,categoria,unidade_medida,estoque_minimo,custo_medio,controla_lote,controla_validade,ativo,created_at' }),
    listar({ table: 'clinica_estoque_saldos', tenantId, unidadeId, orderBy: 'updated_at', select: 'id,unidade_id,produto_id,lote,validade,quantidade,custo_unitario,updated_at,clinica_estoque_produtos(nome,sku,unidade_medida,estoque_minimo),unidades(nome)' }),
    listar({ table: 'clinica_estoque_movimentos', tenantId, unidadeId, select: 'id,unidade_id,produto_id,tipo,quantidade,custo_unitario,lote,validade,origem_tipo,origem_id,observacao,created_at,clinica_estoque_produtos(nome,sku),unidades(nome)' }),
    listar({ table: 'clinica_compras', tenantId, unidadeId, select: 'id,numero,tipo,status,solicitada_em,prevista_para,nota_fiscal,total,subtotal,frete,tributos,fornecedor_id,unidade_id,created_by,financeiro_titulo_id,created_at,clinica_fornecedores(razao_social),unidades(nome)', orderBy: 'solicitada_em' }),
    listar({ table: 'clinica_estoque_transferencias', tenantId, unidadeId, orderBy: 'solicitada_em', select: 'id,origem_unidade_id,destino_unidade_id,status,solicitada_em,enviada_em,recebida_em,observacao,created_at' }),
    listar({ table: 'unidades', tenantId, select: 'id,nome,tenant_id', orderBy: 'nome' }),
    listar({ table: 'clinica_estoque_ajustes', tenantId, unidadeId, select: 'id,unidade_id,produto_id,tipo,quantidade,lote,validade,custo_unitario,motivo,created_by,created_at,clinica_estoque_produtos(nome,sku),unidades(nome)' }),
    listar({ table: 'clinica_compras_alcadas', tenantId, select: 'id,unidade_id,perfil_role,usuario_id,limite_valor,pode_aprovar,ativo,updated_at,profiles(nome_completo,role),unidades(nome)', orderBy: 'updated_at' }),
    (async () => {
      return paginar(supabase.from('profiles')
        .select('id,nome_completo,email,role,cargo,status,unidade_id')
        .eq('tenant_id', tenantId).eq('status', 'ativo').order('nome_completo'))
    })(),
    listar({ table: 'clinica_estoque_minimos_unidade', tenantId, select: 'id,unidade_id,produto_id,estoque_minimo,ativo,updated_at,clinica_estoque_produtos(nome,sku),unidades(nome)', orderBy: 'updated_at' }),
  ])
  const itens = [], cotacoes = [], eventos = []
  for (let offset = 0; offset < compras.length; offset += 100) {
    const ids = compras.slice(offset, offset + 100).map(c => c.id)
    const [i,q,e] = await Promise.all([
      paginar(supabase.from('clinica_compra_itens').select('id,compra_id,produto_id,descricao,quantidade,quantidade_recebida,custo_unitario,total,lote,validade').eq('tenant_id', tenantId).in('compra_id', ids)),
      paginar(supabase.from('clinica_compra_cotacoes').select('id,compra_id,fornecedor_id,subtotal,frete,tributos,total,prazo_dias,condicao_pagamento,validade_proposta,registrada_em,clinica_fornecedores(razao_social)').eq('tenant_id', tenantId).in('compra_id', ids).order('total', { ascending: true })),
      paginar(supabase.from('clinica_compra_eventos').select('id,compra_id,evento,status_anterior,status_novo,detalhes,ator_id,ocorrido_em').eq('tenant_id', tenantId).in('compra_id', ids).order('ocorrido_em', { ascending: false }))
    ])
    itens.push(...i); cotacoes.push(...q); eventos.push(...e)
  }
  const agruparPorCompra = rows => {
    const map = new Map()
    rows.forEach(row => { if (!map.has(row.compra_id)) map.set(row.compra_id, []); map.get(row.compra_id).push(row) })
    return map
  }
  const itensMap = agruparPorCompra(itens), cotacoesMap = agruparPorCompra(cotacoes), eventosMap = agruparPorCompra(eventos)

  return {
    fornecedores, produtos, saldos, movimentos, compras: compras.map(c => ({
      ...c, itens: itensMap.get(c.id) || [],
      cotacoes: cotacoesMap.get(c.id) || [],
      eventos: eventosMap.get(c.id) || [],
    })), transferencias, unidades, ajustes, alcadas, perfis, minimos,
  }
}

export async function criarFornecedorClinica({ tenantId, razaoSocial, nomeFantasia, documento, email, telefone, contato }) {
  exigirTenant(tenantId)
  const payload = { tenant_id: tenantId, razao_social: razaoSocial.trim(), nome_fantasia: nomeFantasia.trim() || null, documento: documento.trim() || null, email: email.trim() || null, telefone: telefone.trim() || null, contato: contato.trim() || null }
  if (!payload.razao_social) throw new Error('Informe a razão social/nome do fornecedor.')
  const { data, error } = await supabase.from('clinica_fornecedores').insert(payload).select('id,razao_social').single()
  if (error) throw error
  return data
}

export async function criarProdutoEstoqueClinica({ tenantId, sku, nome, categoria, unidadeMedida, estoqueMinimo, controlaLote, controlaValidade }) {
  exigirTenant(tenantId)
  const payload = { tenant_id: tenantId, sku: sku.trim(), nome: nome.trim(), categoria: categoria.trim() || 'geral', unidade_medida: normalizarUnidadeClinica(unidadeMedida) || '036', estoque_minimo: Number(estoqueMinimo || 0), controla_lote: Boolean(controlaLote), controla_validade: Boolean(controlaValidade) }
  if (!payload.sku || !payload.nome) throw new Error('Informe o SKU/código e o nome do produto.')
  if (!Number.isFinite(payload.estoque_minimo) || payload.estoque_minimo < 0) throw new Error('O estoque mínimo precisa ser zero ou maior.')
  const { data, error } = await supabase.from('clinica_estoque_produtos').insert(payload).select('id,sku,nome').single()
  if (error) throw error
  return data
}

export async function criarSolicitacaoCompraClinica({ tenantId, unidadeId, itens, justificativa, centroCusto, previstaPara }) {
  exigirTenant(tenantId)
  if (!unidadeId) throw new Error('Selecione a unidade que solicitou a compra.')
  if (!itens?.length || itens.some(i => !i.produtoId || !Number.isFinite(Number(i.quantidade)) || Number(i.quantidade) <= 0 || !Number.isFinite(Number(i.custoUnitario || 0)) || Number(i.custoUnitario || 0) < 0)) throw new Error('Confira produto, quantidade e custo de todos os itens.')
  const payload = itens.map(i => ({ produto_id: i.produtoId, quantidade: Number(i.quantidade), custo_unitario: Number(i.custoUnitario || 0) }))
  if (!payload.length) throw new Error('Adicione pelo menos um produto com quantidade válida.')
  const { data, error } = await supabase.rpc('clinica_compras_criar_solicitacao', {
    p_tenant_id: tenantId, p_unidade_id: unidadeId, p_itens: payload,
    p_justificativa: justificativa || '', p_centro_custo: centroCusto || null, p_prevista_para: previstaPara || null,
  })
  if (error) throw error
  return data
}

export async function transicionarCompraClinica({ compraId, novoStatus, fornecedorId = null, detalhes = {} }) {
  const { data, error } = await supabase.rpc('clinica_compras_transicionar', {
    p_compra_id: compraId, p_novo_status: novoStatus, p_fornecedor_id: fornecedorId, p_detalhes: detalhes,
  })
  if (error) {
    const message = String(error.message || '')
    if (message.includes('ALCADA_APROVACAO_INSUFICIENTE')) throw new Error('A compra excede seu limite de aprovação ou sua alçada está desativada.')
    if (message.includes('ALCADA_APROVACAO_NAO_CONFIGURADA')) throw new Error('Você não possui alçada de aprovação configurada para esta compra. Solicite ao administrador do grupo.')
    if (message.includes('Quem solicitou a compra não pode aprovar')) throw new Error('Você não pode aprovar uma compra que solicitou.')
    throw error
  }
  return data
}

export async function registrarCotacaoCompraClinica({ compraId, fornecedorId, subtotal, frete, tributos, prazoDias, condicaoPagamento, validadeProposta, observacoes }) {
  const { data, error } = await supabase.rpc('clinica_compras_registrar_cotacao', {
    p_compra_id: compraId, p_fornecedor_id: fornecedorId, p_subtotal: Number(subtotal || 0),
    p_frete: Number(frete || 0), p_tributos: Number(tributos || 0), p_prazo_dias: prazoDias === '' ? null : Number(prazoDias),
    p_condicao_pagamento: condicaoPagamento || null, p_validade_proposta: validadeProposta || null,
    p_proposta: {}, p_observacoes: observacoes || null,
  })
  if (error) throw error
  return data
}

export async function receberCompraClinica({ compraId, itens, notaFiscal, chaveNfe }) {
  if (!compraId || !itens?.length || itens.some(i => !i.itemId || !Number.isFinite(Number(i.quantidade)) || Number(i.quantidade) < 0)) throw new Error('Confira os itens e quantidades do recebimento.')
  if (new Set(itens.map(i => i.itemId)).size !== itens.length) throw new Error('O recebimento contém itens duplicados.')
  const payload = itens.filter(i => Number(i.quantidade) > 0).map(i => ({
    item_id: i.itemId, quantidade: Number(i.quantidade), lote: i.lote || null, validade: i.validade || null,
  }))
  if (!payload.length) throw new Error('Informe pelo menos uma quantidade recebida.')
  const { data, error } = await supabase.rpc('clinica_compras_receber', {
    p_compra_id: compraId, p_itens: payload, p_nota_fiscal: notaFiscal || null,
    p_chave_nfe: chaveNfe || null, p_documento_ref: notaFiscal || null,
  })
  if (error) throw error
  return data
}


export async function criarTransferenciaEstoqueClinica({ tenantId, origemUnidadeId, destinoUnidadeId, itens, observacao }) {
  exigirTenant(tenantId)
  if (!itens?.length || itens.some(item => !item.produtoId || !Number.isFinite(Number(item.quantidade)) || Number(item.quantidade) <= 0)) throw new Error('Confira todos os produtos e quantidades da transferência.')
  const payload = itens.map(item => ({
    produto_id: item.produtoId,
    quantidade: Number(item.quantidade),
    lote: item.lote || null,
    validade: item.validade || null,
  }))
  if (!origemUnidadeId || !destinoUnidadeId || origemUnidadeId === destinoUnidadeId) {
    throw new Error('Selecione unidades de origem e destino diferentes.')
  }
  if (!payload.length) throw new Error('Informe ao menos um produto e uma quantidade positiva.')
  const { data, error } = await supabase.rpc('clinica_estoque_criar_transferencia', {
    p_tenant_id: tenantId,
    p_origem_unidade_id: origemUnidadeId,
    p_destino_unidade_id: destinoUnidadeId,
    p_itens: payload,
    p_observacao: observacao || null,
  })
  if (error) throw error
  return data
}

export async function enviarTransferenciaEstoqueClinica(transferenciaId) {
  if (!transferenciaId) throw new Error('Selecione uma transferência.')
  const { data, error } = await supabase.rpc('clinica_estoque_enviar_transferencia', {
    p_transferencia_id: transferenciaId,
  })
  if (error) throw error
  return data
}

export async function receberTransferenciaEstoqueClinica(transferenciaId) {
  if (!transferenciaId) throw new Error('Selecione uma transferência.')
  const { data, error } = await supabase.rpc('clinica_estoque_receber_transferencia', {
    p_transferencia_id: transferenciaId,
  })
  if (error) throw error
  return data
}


export async function ajustarEstoqueClinica({ tenantId, unidadeId, produtoId, tipo, quantidade, lote, validade, custoUnitario, motivo }) {
  exigirTenant(tenantId)
  if (!unidadeId || !produtoId) throw new Error('Selecione a unidade e o produto do ajuste.')
  if (!['ajuste_entrada', 'ajuste_saida'].includes(tipo)) throw new Error('Tipo de ajuste inválido.')
  if (!Number.isFinite(Number(quantidade)) || !(Number(quantidade) > 0)) throw new Error('Informe uma quantidade positiva.')
  if (!String(motivo || '').trim()) throw new Error('Informe o motivo do ajuste.')
  const { data, error } = await supabase.rpc('clinica_estoque_ajustar_saldo', {
    p_tenant_id: tenantId,
    p_unidade_id: unidadeId,
    p_produto_id: produtoId,
    p_tipo: tipo,
    p_quantidade: Number(quantidade),
    p_lote: lote || null,
    p_validade: validade || null,
    p_custo_unitario: custoUnitario === '' || custoUnitario == null ? null : Number(custoUnitario),
    p_motivo: String(motivo).trim(),
  })
  if (error) {
    const message = String(error.message || '')
    if (message.includes('ESTOQUE_INSUFICIENTE')) throw new Error('Saldo insuficiente para realizar o ajuste de saída.')
    if (message.includes('Informe o lote para este produto')) throw new Error('Este produto exige lote; informe-o para continuar.')
    if (message.includes('Informe a validade para este produto')) throw new Error('Este produto exige validade; informe-a para continuar.')
    throw error
  }
  return data
}


export async function definirAlcadaCompraClinica({ tenantId, unidadeId, perfilRole, usuarioId, limiteValor, podeAprovar, ativo = true }) {
  exigirTenant(tenantId)
  if (!perfilRole && !usuarioId) throw new Error('Selecione um perfil ou usuário para configurar a alçada.')
  if (perfilRole && usuarioId) throw new Error('Escolha somente um alvo: perfil ou usuário.')
  if (!Number.isFinite(Number(limiteValor)) || !(Number(limiteValor) >= 0)) throw new Error('Informe um limite de aprovação válido.')
  const { data, error } = await supabase.rpc('clinica_compras_definir_alcada', {
    p_tenant_id: tenantId,
    p_unidade_id: unidadeId || null,
    p_perfil_role: perfilRole || null,
    p_usuario_id: usuarioId || null,
    p_limite_valor: Number(limiteValor),
    p_pode_aprovar: Boolean(podeAprovar),
    p_ativo: Boolean(ativo),
  })
  if (error) throw error
  return data
}


export async function definirMinimoEstoqueUnidadeClinica({ tenantId, unidadeId, produtoId, estoqueMinimo, ativo = true }) {
  exigirTenant(tenantId)
  if (!unidadeId || !produtoId) throw new Error('Selecione a unidade e o produto.')
  if (!Number.isFinite(Number(estoqueMinimo)) || !(Number(estoqueMinimo) >= 0)) throw new Error('Informe um estoque mínimo maior ou igual a zero.')
  const { data, error } = await supabase.rpc('clinica_estoque_definir_minimo_unidade', {
    p_tenant_id: tenantId,
    p_unidade_id: unidadeId,
    p_produto_id: produtoId,
    p_estoque_minimo: Number(estoqueMinimo),
    p_ativo: Boolean(ativo),
  })
  if (error) throw error
  return data
}

