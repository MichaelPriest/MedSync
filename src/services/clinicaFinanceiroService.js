import { supabase } from '../lib/supabase/client'
import { carregarCicloFinanceiroClinica } from './clinicaCicloFinanceiroService'

const clean = (value) => {
  const text = String(value ?? '').trim()
  return text || null
}

const numberOrZero = (value) => {
  const number = Number(value || 0)
  return Number.isFinite(number) ? number : 0
}

export async function listarTitulosFinanceirosClinica({ tenantId, tipo = null, status = null } = {}) {
  if (!tenantId) return []
  let query = supabase
    .from('clinica_financeiro_titulos')
    .select('*,convenios(nome),clinica_pacientes(nome),clinica_profissionais(nome),unidades(nome)')
    .eq('tenant_id', tenantId)
    .order('vencimento_em', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: false })

  if (tipo) query = query.eq('tipo', tipo)
  if (status) query = query.eq('status', status)

  const { data, error } = await query
  if (error) throw error
  return data || []
}

export async function salvarTituloFinanceiroClinica({ tenantId, titulo }) {
  if (!tenantId) throw new Error('Organização não selecionada.')
  if (!['receber', 'pagar'].includes(titulo?.tipo)) throw new Error('Selecione se o título é a receber ou a pagar.')
  if (!clean(titulo?.natureza)) throw new Error('Selecione a natureza financeira.')
  if (!clean(titulo?.descricao)) throw new Error('Informe a descrição do título.')

  const valorOriginal = numberOrZero(titulo.valorOriginal)
  if (valorOriginal <= 0) throw new Error('Informe um valor original maior que zero.')

  const payload = {
    tenant_id: tenantId,
    unidade_id: titulo.unidadeId || null,
    tipo: titulo.tipo,
    natureza: titulo.natureza,
    origem: titulo.origem || 'manual',
    origem_id: titulo.origemId || null,
    atendimento_id: titulo.atendimentoId || null,
    guia_id: titulo.guiaId || null,
    convenio_id: titulo.convenioId || null,
    paciente_id: titulo.pacienteId || null,
    profissional_id: titulo.profissionalId || null,
    conciliacao_id: titulo.conciliacaoId || null,
    descricao: clean(titulo.descricao),
    numero_documento: clean(titulo.numeroDocumento),
    competencia: titulo.competencia || null,
    emitido_em: titulo.emitidoEm || new Date().toISOString().slice(0, 10),
    vencimento_em: titulo.vencimentoEm || null,
    valor_original: valorOriginal,
    valor_desconto: numberOrZero(titulo.valorDesconto),
    valor_acrescimo: numberOrZero(titulo.valorAcrescimo),
    valor_tributos: numberOrZero(titulo.valorTributos),
    tributos_detalhe: titulo.tributosDetalhe || {},
    status: titulo.status || 'aberto',
    metadata: titulo.metadata || {},
    updated_at: new Date().toISOString(),
  }

  let query
  if (titulo.id) {
    query = supabase
      .from('clinica_financeiro_titulos')
      .update(payload)
      .eq('tenant_id', tenantId)
      .eq('id', titulo.id)
  } else {
    query = supabase.from('clinica_financeiro_titulos').insert(payload)
  }

  const { data, error } = await query.select('*').single()
  if (error) throw error
  return data
}

export async function registrarMovimentoFinanceiroClinica({
  tenantId,
  tituloId,
  tipo = 'baixa',
  valor,
  realizadoEm = null,
  formaPagamento = null,
  conta = null,
  referencia = null,
  observacoes = null,
  metadata = {},
}) {
  if (!tenantId || !tituloId) throw new Error('Título financeiro inválido.')
  if (!['baixa', 'estorno', 'ajuste_positivo', 'ajuste_negativo'].includes(tipo)) {
    throw new Error('Tipo de movimento financeiro inválido.')
  }

  const amount = numberOrZero(valor)
  if (amount <= 0) throw new Error('Informe um valor maior que zero.')

  const { data, error } = await supabase
    .from('clinica_financeiro_movimentos')
    .insert({
      tenant_id: tenantId,
      titulo_id: tituloId,
      tipo,
      valor: amount,
      realizado_em: realizadoEm || new Date().toISOString(),
      forma_pagamento: clean(formaPagamento),
      conta: clean(conta),
      referencia: clean(referencia),
      observacoes: clean(observacoes),
      metadata,
    })
    .select('*')
    .single()

  if (error) throw error
  return data
}

export async function listarMovimentosFinanceirosClinica({ tenantId, tituloId }) {
  if (!tenantId || !tituloId) return []
  const { data, error } = await supabase
    .from('clinica_financeiro_movimentos')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('titulo_id', tituloId)
    .order('realizado_em', { ascending: false })
  if (error) throw error
  return data || []
}

export async function listarRepassesProfissionaisClinica({ tenantId }) {
  if (!tenantId) return []
  const { data, error } = await supabase
    .from('clinica_repasses_profissionais')
    .select('*,clinica_profissionais(nome),clinica_guias_tiss(numero_guia_prestador),clinica_atendimentos(codigo_atendimento)')
    .eq('tenant_id', tenantId)
    .order('competencia', { ascending: false })
    .order('created_at', { ascending: false })
  if (error) throw error
  return data || []
}

export async function carregarFinanceiroClinica({ tenantId }) {
  if (!tenantId) return {
    titulos: [],
    repasses: [],
    cicloConvenios: {
      guiasClinica: [],
      guiasConciliacao: [],
      conciliacoes: [],
      glosas: [],
      recursos: [],
    },
  }

  const [titulos, repasses, cicloConvenios] = await Promise.all([
    listarTitulosFinanceirosClinica({ tenantId }),
    listarRepassesProfissionaisClinica({ tenantId }),
    carregarCicloFinanceiroClinica({ tenantId }),
  ])

  return { titulos, repasses, cicloConvenios }
}
