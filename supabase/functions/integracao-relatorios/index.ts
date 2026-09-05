import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { assertAllowedOrigin, corsHeadersForRequest, errorResponse, HttpError, jsonResponse, requireActiveProfile } from '../_shared/auth.ts'

type TipoRelatorio = 'pagamentos' | 'guias_aberto' | 'guias_pagas'
type RequestPayload = { tipo: TipoRelatorio; unidade_id?: string; convenio_id?: string; data_inicio?: string; data_fim?: string }
const numero = (valor: unknown) => Number(valor || 0)
const valorAberto = (valor: number, pago: number, glosa = 0, recurso = 0) => Math.max(0, valor - pago - glosa - recurso)
const dataPagamentoGuia = (guia: any, conciliacao: any) => guia.data_pagamento_realizada || guia.data_pagamento || conciliacao.data_pagamento_realizada || null
const notaFiscal = (conciliacao: any) => conciliacao?.metadata?.nota_fiscal?.numero || conciliacao?.metadata?.nota_fiscal || conciliacao?.nota_fiscal || null

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    try {
      assertAllowedOrigin(req)
      return new Response('ok', { headers: corsHeadersForRequest(req) })
    } catch (error) {
      return errorResponse(error, req)
    }
  }
  if (req.method !== 'POST') return jsonResponse({ success: false, error: 'Método não permitido.' }, 405, req)
  const admin = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', { auth: { autoRefreshToken: false, persistSession: false } })
  try {
    const { profile } = await requireActiveProfile(req, admin)
    const payload: RequestPayload = await req.json()
    if (!['pagamentos', 'guias_aberto', 'guias_pagas'].includes(payload.tipo)) throw new HttpError(400, 'Tipo de relatório inválido.')
    const tenantId = profile.tenant_id
    if (payload.unidade_id) {
      const { data: unidade, error } = await admin.from('unidades').select('id').eq('id', payload.unidade_id).eq('tenant_id', tenantId).maybeSingle()
      if (error) throw error
      if (!unidade) throw new HttpError(403, 'Unidade fora da organização atual.')
    }
    if (payload.convenio_id) {
      const { data: convenio, error } = await admin.from('convenios').select('id').eq('id', payload.convenio_id).eq('tenant_id', tenantId).maybeSingle()
      if (error) throw error
      if (!convenio) throw new HttpError(403, 'Convênio fora da organização atual.')
    }
    let query = admin.from('conciliacoes').select('*, unidades(id, nome), convenios(id, nome)').eq('tenant_id', tenantId)
    if (payload.unidade_id) query = query.eq('unidade_id', payload.unidade_id)
    if (payload.convenio_id) query = query.eq('convenio_id', payload.convenio_id)
    if (payload.data_inicio) query = query.gte('data_competencia', payload.data_inicio)
    if (payload.data_fim) query = query.lte('data_competencia', payload.data_fim)
    const { data: conciliacoes, error: conciliacoesError } = await query
    if (conciliacoesError) throw conciliacoesError
    const conciliacaoIds = (conciliacoes || []).map((c: any) => c.id)
    const { data: guias, error: guiasError } = conciliacaoIds.length ? await admin.from('guias_tiss').select('*').eq('tenant_id', tenantId).in('conciliacao_id', conciliacaoIds) : { data: [], error: null }
    if (guiasError) throw guiasError
    const conciliacoesMap = new Map((conciliacoes || []).map((item: any) => [item.id, item]))
    const guiasPorConciliacao = (guias || []).reduce((acc: Record<string, any[]>, guia: any) => { if (!acc[guia.conciliacao_id]) acc[guia.conciliacao_id] = []; acc[guia.conciliacao_id].push(guia); return acc }, {})
    const guiasDetalhadas = (guias || []).map((guia: any) => {
      const conciliacao: any = conciliacoesMap.get(guia.conciliacao_id) || {}
      const valor = numero(guia.valor_informado_guia || guia.valor_cobrado)
      const valorPago = numero(guia.valor_pago_guia)
      const valorGlosado = numero(guia.valor_glosa_guia)
      const valorGlosaAceito = numero(guia.valor_glosa_aceito)
      const valorRecursado = numero(guia.valor_recurso_deferido)
      return { unidade: conciliacao.unidades?.nome || null, convenio: conciliacao.convenios?.nome || null, conciliacao_id: conciliacao.id, lote: conciliacao.numero_lote || null, numero_guia: guia.numero_guia_prestador || guia.numero_guia_operadora || null, beneficiario: guia.nome_beneficiario || null, data_pagamento: dataPagamentoGuia(guia, conciliacao), valor, valor_pago: valorPago, valor_aberto: valorAberto(valor, valorPago, valorGlosado, valorRecursado), valor_glosado: valorGlosado, valor_glosa_aceito: valorGlosaAceito, valor_recursado: valorRecursado, status: guia.status_conciliacao || (valorPago > 0 ? 'paga' : 'pendente') }
    })
    const pagamentos = (conciliacoes || []).map((conciliacao: any) => {
      const guiasLote = guiasPorConciliacao[conciliacao.id] || []
      const valor = numero(conciliacao.valor_cobrado)
      const valorPago = numero(conciliacao.valor_pago) || guiasLote.reduce((sum: number, guia: any) => sum + numero(guia.valor_pago_guia), 0)
      const valorGlosado = numero(conciliacao.valor_glosa) || guiasLote.reduce((sum: number, guia: any) => sum + numero(guia.valor_glosa_guia), 0)
      const valorGlosaAceito = numero(conciliacao.valor_glosa_aceito) || guiasLote.reduce((sum: number, guia: any) => sum + numero(guia.valor_glosa_aceito), 0)
      const valorRecursado = numero(conciliacao.valor_recurso_deferido || conciliacao.valor_recurso)
      return { unidade: conciliacao.unidades?.nome || null, convenio: conciliacao.convenios?.nome || null, conciliacao_id: conciliacao.id, lote: conciliacao.numero_lote || null, nota_fiscal: notaFiscal(conciliacao), qtd_guias: guiasLote.length || conciliacao.qtd_guias || 0, valor, valor_pago: valorPago, valor_glosado: valorGlosado, valor_glosa_aceito: valorGlosaAceito, valor_recursado: valorRecursado, valor_aberto: valorAberto(valor, valorPago, valorGlosado, valorRecursado), previsao_pagamento: conciliacao.data_pagamento || null, pagamentos_reais: [...new Set(guiasLote.map((guia: any) => dataPagamentoGuia(guia, conciliacao)).filter(Boolean))] }
    })
    const data = payload.tipo === 'pagamentos' ? pagamentos : payload.tipo === 'guias_aberto' ? guiasDetalhadas.filter((guia: any) => guia.valor_aberto > 0) : guiasDetalhadas.filter((guia: any) => guia.valor_pago > 0 || ['conciliada', 'paga'].includes(guia.status))
    return jsonResponse({ success: true, tipo: payload.tipo, count: data.length, data }, 200, req)
  } catch (error) { return errorResponse(error, req) }
})
