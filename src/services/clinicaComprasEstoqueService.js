import { supabase } from '../lib/supabase/client'

function exigirTenant(tenantId) {
  if (!tenantId) throw new Error('Selecione uma organização para continuar.')
}

async function listar({ table, tenantId, unidadeId, select = '*', limit = 500, orderBy = 'created_at' }) {
  exigirTenant(tenantId)
  let query = supabase.from(table).select(select).eq('tenant_id', tenantId)
  if (unidadeId && ['clinica_estoque_saldos', 'clinica_estoque_movimentos', 'clinica_compras'].includes(table)) {
    query = query.eq('unidade_id', unidadeId)
  }
  const { data, error } = await query.order(orderBy, { ascending: false }).limit(limit)
  if (error) throw error
  return data || []
}

export async function carregarComprasEstoqueClinica({ tenantId, unidadeId }) {
  exigirTenant(tenantId)
  const [fornecedores, produtos, saldos, movimentos, compras, transferencias] = await Promise.all([
    listar({ table: 'clinica_fornecedores', tenantId, select: 'id,razao_social,nome_fantasia,documento,email,telefone,ativo,created_at' }),
    listar({ table: 'clinica_estoque_produtos', tenantId, select: 'id,sku,nome,categoria,unidade_medida,estoque_minimo,custo_medio,ativo,created_at' }),
    listar({ table: 'clinica_estoque_saldos', tenantId, unidadeId, orderBy: 'updated_at', select: 'id,unidade_id,produto_id,lote,validade,quantidade,custo_unitario,updated_at,clinica_estoque_produtos(nome,sku,unidade_medida),unidades(nome)' }),
    listar({ table: 'clinica_estoque_movimentos', tenantId, unidadeId, select: 'id,unidade_id,produto_id,tipo,quantidade,custo_unitario,lote,validade,origem_tipo,origem_id,observacao,created_at,clinica_estoque_produtos(nome,sku),unidades(nome)' }),
    listar({ table: 'clinica_compras', tenantId, unidadeId, select: 'id,numero,tipo,status,solicitada_em,prevista_para,nota_fiscal,total,fornecedor_id,unidade_id,created_at,clinica_fornecedores(razao_social),unidades(nome)' }),
    listar({ table: 'clinica_estoque_transferencias', tenantId, orderBy: 'solicitada_em', select: 'id,origem_unidade_id,destino_unidade_id,status,solicitada_em,enviada_em,recebida_em,observacao,created_at' }),
  ])
  return { fornecedores, produtos, saldos, movimentos, compras, transferencias }
}

export async function criarFornecedorClinica({ tenantId, razaoSocial, nomeFantasia, documento, email, telefone, contato }) {
  exigirTenant(tenantId)
  const payload = {
    tenant_id: tenantId,
    razao_social: razaoSocial.trim(),
    nome_fantasia: nomeFantasia.trim() || null,
    documento: documento.trim() || null,
    email: email.trim() || null,
    telefone: telefone.trim() || null,
    contato: contato.trim() || null,
  }
  if (!payload.razao_social) throw new Error('Informe a razão social/nome do fornecedor.')
  const { data, error } = await supabase.from('clinica_fornecedores').insert(payload).select('id,razao_social').single()
  if (error) throw error
  return data
}

export async function criarProdutoEstoqueClinica({ tenantId, sku, nome, categoria, unidadeMedida, estoqueMinimo, controlaLote, controlaValidade }) {
  exigirTenant(tenantId)
  const payload = {
    tenant_id: tenantId,
    sku: sku.trim(),
    nome: nome.trim(),
    categoria: categoria.trim() || 'geral',
    unidade_medida: unidadeMedida.trim() || 'un',
    estoque_minimo: Number(estoqueMinimo || 0),
    controla_lote: Boolean(controlaLote),
    controla_validade: Boolean(controlaValidade),
  }
  if (!payload.sku || !payload.nome) throw new Error('Informe o SKU/código e o nome do produto.')
  if (!Number.isFinite(payload.estoque_minimo) || payload.estoque_minimo < 0) throw new Error('O estoque mínimo precisa ser zero ou maior.')
  const { data, error } = await supabase.from('clinica_estoque_produtos').insert(payload).select('id,sku,nome').single()
  if (error) throw error
  return data
}
