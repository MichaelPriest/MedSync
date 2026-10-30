import { supabase } from '../lib/supabase/client'

export const dashboardService = {
  // Buscar TODAS as estatísticas do dashboard
  async getStats(tenantId, unidadeId = null) {
    let query = supabase
      .from('conciliacoes')
      .select(`
        id,
        valor_cobrado,
        valor_pago,
        valor_glosa,
        valor_recurso,
        status,
        numero_lote
      `)
      .eq('tenant_id', tenantId)
    
    if (unidadeId) {
      query = query.eq('unidade_id', unidadeId)
    }
    
    const { data, error } = await query
    
    if (error) {
      console.error('Erro ao buscar stats:', error)
      return null
    }
    
    // Calcular totais
    const stats = {
      total_cobrado: 0,
      total_conciliado: 0,
      total_glosas: 0,
      total_recursos: 0,
      qtd_conciliacoes: data.length,
      qtd_conciliacoes_pendentes: 0,
      qtd_conciliacoes_concluidas: 0,
      qtd_conciliacoes_processadas: 0,
      qtd_sem_protocolo: 0,
      taxa_glosa: 0
    }
    
    data.forEach(item => {
      stats.total_cobrado += parseFloat(item.valor_cobrado || 0)
      stats.total_conciliado += parseFloat(item.valor_pago || 0)
      stats.total_glosas += parseFloat(item.valor_glosa || 0)
      stats.total_recursos += parseFloat(item.valor_recurso || 0)
      
      if (item.status === 'pendente') stats.qtd_conciliacoes_pendentes++
      if (item.status === 'conciliada') stats.qtd_conciliacoes_concluidas++
      if (item.status === 'processada') stats.qtd_conciliacoes_processadas++
      if (!item.numero_lote) stats.qtd_sem_protocolo++
    })
    
    stats.taxa_glosa = stats.total_cobrado > 0 
      ? (stats.total_glosas / stats.total_cobrado) * 100 
      : 0
    
    return stats
  },

  // Buscar quick stats
  async getQuickStats(tenantId, unidadeId = null) {
    // Glosas pendentes
    let glosasQuery = supabase
      .from('glosas')
      .select('id', { count: 'exact', head: true })
      .eq('tenant_id', tenantId)
      .eq('status', 'pendente')
    
    if (unidadeId) {
      glosasQuery = glosasQuery.eq('unidade_id', unidadeId)
    }
    
    const { count: glosasAbertas, error: glosasError: _glosasError } = await glosasQuery
    
    // Pagamentos pendentes (conciliações não conciliadas)
    let pagamentosQuery = supabase
      .from('conciliacoes')
      .select('id', { count: 'exact', head: true })
      .eq('tenant_id', tenantId)
      .in('status', ['pendente', 'processada'])
    
    if (unidadeId) {
      pagamentosQuery = pagamentosQuery.eq('unidade_id', unidadeId)
    }
    
    const { count: pagamentosPendentes, error: pagamentosError: _pagamentosError } = await pagamentosQuery
    
    // Recursos em aberto
    let recursosQuery = supabase
      .from('recursos')
      .select('id', { count: 'exact', head: true })
      .eq('tenant_id', tenantId)
      .in('status', ['aberto', 'em_analise'])
    
    if (unidadeId) {
      recursosQuery = recursosQuery.eq('unidade_id', unidadeId)
    }
    
    const { count: recursosAbertos, error: recursosError: _recursosError } = await recursosQuery
    
    // Sem protocolo (conciliações sem numero_lote)
    let semProtocoloQuery = supabase
      .from('conciliacoes')
      .select('id', { count: 'exact', head: true })
      .eq('tenant_id', tenantId)
      .is('numero_lote', null)
    
    if (unidadeId) {
      semProtocoloQuery = semProtocoloQuery.eq('unidade_id', unidadeId)
    }
    
    const { count: semProtocolo, error: protocoloError: _protocoloError } = await semProtocoloQuery
    
    return {
      glosas_abertas: glosasAbertas || 0,
      pagamentos_pendentes: pagamentosPendentes || 0,
      recursos_abertos: recursosAbertos || 0,
      notas_fiscais: 0, // Placeholder para futuro
      sem_protocolo: semProtocolo || 0
    }
  },

  // Buscar conciliações recentes
  async getConciliacoesRecentes(tenantId, unidadeId = null, limit = 5) {
    let query = supabase
      .from('conciliacoes')
      .select(`
        id,
        numero_lote,
        data_competencia,
        valor_cobrado,
        valor_pago,
        valor_glosa,
        status,
        created_at,
        unidades (id, nome),
        convenios (id, nome)
      `)
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false })
      .limit(limit)
    
    if (unidadeId) {
      query = query.eq('unidade_id', unidadeId)
    }
    
    const { data, error } = await query
    if (error) {
      console.error('Erro ao buscar conciliações:', error)
      return []
    }
    return data || []
  },

  // Buscar TODAS as conciliações (para modais)
  async getAllConciliacoes(tenantId, unidadeId = null, status = null) {
    let query = supabase
      .from('conciliacoes')
      .select(`
        id,
        numero_lote,
        data_competencia,
        valor_cobrado,
        valor_pago,
        valor_glosa,
        status,
        created_at,
        unidades (id, nome),
        convenios (id, nome)
      `)
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false })
    
    if (unidadeId) {
      query = query.eq('unidade_id', unidadeId)
    }
    
    if (status) {
      if (Array.isArray(status)) {
        query = query.in('status', status)
      } else {
        query = query.eq('status', status)
      }
    }
    
    const { data, error } = await query
    if (error) {
      console.error('Erro ao buscar conciliações:', error)
      return []
    }
    return data || []
  },

  // Buscar conciliações sem protocolo
  async getConciliacoesSemProtocolo(tenantId, unidadeId = null) {
    let query = supabase
      .from('conciliacoes')
      .select(`
        id,
        numero_lote,
        data_competencia,
        valor_cobrado,
        unidades (id, nome),
        convenios (id, nome)
      `)
      .eq('tenant_id', tenantId)
      .is('numero_lote', null)
      .order('created_at', { ascending: false })
    
    if (unidadeId) {
      query = query.eq('unidade_id', unidadeId)
    }
    
    const { data, error } = await query
    if (error) {
      console.error('Erro ao buscar conciliações sem protocolo:', error)
      return []
    }
    return data || []
  },

  // Buscar glosas recentes
  async getGlosasRecentes(tenantId, unidadeId = null, limit = 5) {
    let query = supabase
      .from('glosas')
      .select(`
        id,
        codigo_glosa,
        descricao,
        motivo,
        valor,
        status,
        possui_recurso,
        data_identificacao,
        unidades (id, nome),
        convenios (id, nome)
      `)
      .eq('tenant_id', tenantId)
      .order('data_identificacao', { ascending: false })
      .limit(limit)
    
    if (unidadeId) {
      query = query.eq('unidade_id', unidadeId)
    }
    
    const { data, error } = await query
    if (error) {
      console.error('Erro ao buscar glosas:', error)
      return []
    }
    return data || []
  },

  // Buscar TODAS as glosas (para modais)
  async getAllGlosas(tenantId, unidadeId = null, status = null) {
    let query = supabase
      .from('glosas')
      .select(`
        id,
        codigo_glosa,
        descricao,
        motivo,
        valor,
        status,
        possui_recurso,
        recurso_id,
        data_identificacao,
        unidades (id, nome),
        convenios (id, nome)
      `)
      .eq('tenant_id', tenantId)
      .order('data_identificacao', { ascending: false })
    
    if (unidadeId) {
      query = query.eq('unidade_id', unidadeId)
    }
    
    if (status) {
      query = query.eq('status', status)
    }
    
    const { data, error } = await query
    if (error) {
      console.error('Erro ao buscar glosas:', error)
      return []
    }
    return data || []
  },

  // Buscar recursos
  async getRecursos(tenantId, unidadeId = null, status = null) {
    let query = supabase
      .from('recursos')
      .select(`
        id,
        numero_protocolo,
        data_abertura,
        valor_solicitado,
        valor_deferido,
        status,
        justificativa,
        glosas (
          id,
          codigo_glosa,
          descricao,
          valor
        ),
        unidades (id, nome)
      `)
      .eq('tenant_id', tenantId)
      .order('data_abertura', { ascending: false })
    
    if (unidadeId) {
      query = query.eq('unidade_id', unidadeId)
    }
    
    if (status) {
      if (Array.isArray(status)) {
        query = query.in('status', status)
      } else {
        query = query.eq('status', status)
      }
    }
    
    const { data, error } = await query
    if (error) {
      console.error('Erro ao buscar recursos:', error)
      return []
    }
    return data || []
  },

  // Buscar faturamento por convênio
  async getFaturamentoPorConvenio(tenantId, unidadeId = null) {
    let query = supabase
      .from('conciliacoes')
      .select(`
        convenio_id,
        convenios (nome),
        valor_cobrado
      `)
      .eq('tenant_id', tenantId)
    
    if (unidadeId) {
      query = query.eq('unidade_id', unidadeId)
    }
    
    const { data, error } = await query
    if (error) {
      console.error('Erro ao buscar faturamento por convênio:', error)
      return []
    }
    
    // Agrupar por convênio
    const agrupado = {}
    data.forEach(item => {
      const nome = item.convenios?.nome || 'Não informado'
      if (!agrupado[nome]) {
        agrupado[nome] = { nome, valor: 0, color: `bg-${['blue', 'green', 'purple', 'yellow', 'red'][Object.keys(agrupado).length % 5]}-600` }
      }
      agrupado[nome].valor += parseFloat(item.valor_cobrado || 0)
    })
    
    return Object.values(agrupado).sort((a, b) => b.valor - a.valor)
  },

  // Buscar faturamento por unidade
  async getFaturamentoPorUnidade(tenantId) {
    const { data, error } = await supabase
      .from('conciliacoes')
      .select(`
        unidade_id,
        unidades (nome),
        valor_cobrado
      `)
      .eq('tenant_id', tenantId)
    
    if (error) {
      console.error('Erro ao buscar faturamento por unidade:', error)
      return []
    }
    
    // Agrupar por unidade
    const agrupado = {}
    data.forEach(item => {
      const nome = item.unidades?.nome || 'Não informada'
      if (!agrupado[nome]) {
        agrupado[nome] = { nome, valor: 0, color: `bg-${['blue', 'green', 'purple', 'yellow', 'red'][Object.keys(agrupado).length % 5]}-600` }
      }
      agrupado[nome].valor += parseFloat(item.valor_cobrado || 0)
    })
    
    return Object.values(agrupado).sort((a, b) => b.valor - a.valor)
  },

  // Buscar evolução mensal
  async getEvolucaoMensal(tenantId, unidadeId = null, meses = 6) {
    const dataFim = new Date()
    const dataInicio = new Date()
    dataInicio.setMonth(dataInicio.getMonth() - meses)
    
    let query = supabase
      .from('conciliacoes')
      .select(`
        data_competencia,
        valor_cobrado
      `)
      .eq('tenant_id', tenantId)
      .gte('data_competencia', dataInicio.toISOString().split('T')[0])
      .lte('data_competencia', dataFim.toISOString().split('T')[0])
      .order('data_competencia', { ascending: true })
    
    if (unidadeId) {
      query = query.eq('unidade_id', unidadeId)
    }
    
    const { data, error } = await query
    if (error) {
      console.error('Erro ao buscar evolução mensal:', error)
      return []
    }
    
    // Agrupar por mês
    const mesesMap = {}
    const nomesMeses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
    
    data.forEach(item => {
      if (item.data_competencia) {
        const date = new Date(item.data_competencia)
        const chave = `${date.getFullYear()}-${date.getMonth()}`
        if (!mesesMap[chave]) {
          mesesMap[chave] = {
            mes: nomesMeses[date.getMonth()],
            valor: 0,
            data: date
          }
        }
        mesesMap[chave].valor += parseFloat(item.valor_cobrado || 0)
      }
    })
    
    return Object.values(mesesMap)
      .sort((a, b) => a.data - b.data)
      .map(({ mes, valor }) => ({ mes, valor }))
  }
}