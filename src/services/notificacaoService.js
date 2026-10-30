import { supabase } from '../lib/supabase/client'

export const notificacaoService = {
  // Buscar notificações do usuário
  async getNotificacoes(userId, tenantId, limit = 50, offset = 0, filters = {}) {
    try {
      let query = supabase
        .from('notificacoes')
        .select('*')
        .eq('user_id', userId)
        .eq('tenant_id', tenantId)
        .order('data_criacao', { ascending: false })
        .range(offset, offset + limit - 1)
      
      // Aplicar filtros
      if (filters.tipo) {
        query = query.eq('tipo', filters.tipo)
      }
      if (filters.lida !== undefined) {
        query = query.eq('lida', filters.lida)
      }
      if (filters.prioridade) {
        query = query.eq('prioridade', filters.prioridade)
      }
      if (filters.dataInicio) {
        query = query.gte('data_criacao', filters.dataInicio)
      }
      if (filters.dataFim) {
        query = query.lte('data_criacao', filters.dataFim)
      }
      
      const { data, error } = await query
      
      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erro ao buscar notificações:', error)
      return []
    }
  },

  // Buscar apenas não lidas
  async getNotificacoesNaoLidas(userId, tenantId) {
    try {
      const { count, error } = await supabase
        .from('notificacoes')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('tenant_id', tenantId)
        .eq('lida', false)
      
      if (error) throw error
      return count || 0
    } catch (error) {
      console.error('Erro ao contar notificações:', error)
      return 0
    }
  },

  // Buscar notificações por tipo
  async getNotificacoesPorTipo(userId, tenantId, tipo) {
    try {
      const { data, error } = await supabase
        .from('notificacoes')
        .select('*')
        .eq('user_id', userId)
        .eq('tenant_id', tenantId)
        .eq('tipo', tipo)
        .eq('lida', false)
        .order('data_criacao', { ascending: false })
      
      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erro ao buscar notificações por tipo:', error)
      return []
    }
  },

  // Marcar como lida
  async marcarComoLida(notificacaoId) {
    try {
      const { error } = await supabase
        .from('notificacoes')
        .update({ 
          lida: true, 
          data_leitura: new Date().toISOString() 
        })
        .eq('id', notificacaoId)
      
      if (error) throw error
      return true
    } catch (error) {
      console.error('Erro ao marcar notificação como lida:', error)
      throw error
    }
  },

  // Marcar todas como lidas
  async marcarTodasComoLidas(userId, tenantId) {
    try {
      const { error } = await supabase
        .from('notificacoes')
        .update({ 
          lida: true, 
          data_leitura: new Date().toISOString() 
        })
        .eq('user_id', userId)
        .eq('tenant_id', tenantId)
        .eq('lida', false)
      
      if (error) throw error
      return true
    } catch (error) {
      console.error('Erro ao marcar todas notificações como lidas:', error)
      throw error
    }
  },

  // Marcar como lida por tipo
  async marcarPorTipoComoLidas(userId, tenantId, tipo) {
    try {
      const { error } = await supabase
        .from('notificacoes')
        .update({ 
          lida: true, 
          data_leitura: new Date().toISOString() 
        })
        .eq('user_id', userId)
        .eq('tenant_id', tenantId)
        .eq('tipo', tipo)
        .eq('lida', false)
      
      if (error) throw error
      return true
    } catch (error) {
      console.error('Erro ao marcar notificações por tipo como lidas:', error)
      throw error
    }
  },

  // Criar notificação
  async criarNotificacao(tenantId, userId, dados) {
    try {
      const notificacao = {
        tenant_id: tenantId,
        user_id: userId,
        titulo: dados.titulo,
        mensagem: dados.mensagem,
        tipo: dados.tipo || 'info', // info, success, warning, error
        prioridade: dados.prioridade || 'normal', // baixa, normal, alta, urgente
        lida: false,
        link: dados.link || null,
        metadata: dados.metadata || {},
        data_criacao: new Date().toISOString()
      }
      
      const { data, error } = await supabase
        .from('notificacoes')
        .insert(notificacao)
        .select()
      
      if (error) throw error
      
      // Emitir evento para atualização em tempo real
      const { data: realtimeData: _realtimeData, error: realtimeError: _realtimeError } = await supabase
        .from('notificacoes')
        .select('*')
        .eq('id', data[0].id)
        .single()
      
      return data[0]
    } catch (error) {
      console.error('Erro ao criar notificação:', error)
      throw error
    }
  },

  // Criar notificação para múltiplos usuários
  async criarNotificacaoMultipla(tenantId, userIds, dados) {
    try {
      const notificacoes = userIds.map(userId => ({
        tenant_id: tenantId,
        user_id: userId,
        titulo: dados.titulo,
        mensagem: dados.mensagem,
        tipo: dados.tipo || 'info',
        prioridade: dados.prioridade || 'normal',
        lida: false,
        link: dados.link || null,
        metadata: dados.metadata || {},
        data_criacao: new Date().toISOString()
      }))
      
      const { data, error } = await supabase
        .from('notificacoes')
        .insert(notificacoes)
        .select()
      
      if (error) throw error
      return data
    } catch (error) {
      console.error('Erro ao criar notificações múltiplas:', error)
      throw error
    }
  },

  // Criar notificação para todos os usuários de um tenant
  async criarNotificacaoParaTenant(tenantId, dados) {
    try {
      // Buscar todos os usuários do tenant
      const { data: usuarios, error: usuariosError } = await supabase
        .from('profiles')
        .select('id')
        .eq('tenant_id', tenantId)
      
      if (usuariosError) throw usuariosError
      
      const userIds = usuarios.map(u => u.id)
      return await this.criarNotificacaoMultipla(tenantId, userIds, dados)
    } catch (error) {
      console.error('Erro ao criar notificação para tenant:', error)
      throw error
    }
  },

  // Deletar notificação
  async deletarNotificacao(notificacaoId) {
    try {
      const { error } = await supabase
        .from('notificacoes')
        .delete()
        .eq('id', notificacaoId)
      
      if (error) throw error
      return true
    } catch (error) {
      console.error('Erro ao deletar notificação:', error)
      throw error
    }
  },

  // Deletar notificações antigas (mais de X dias)
  async deletarNotificacoesAntigas(tenantId, dias = 30) {
    try {
      const dataLimite = new Date()
      dataLimite.setDate(dataLimite.getDate() - dias)
      
      const { error } = await supabase
        .from('notificacoes')
        .delete()
        .eq('tenant_id', tenantId)
        .lt('data_criacao', dataLimite.toISOString())
        .eq('lida', true)
      
      if (error) throw error
      return true
    } catch (error) {
      console.error('Erro ao deletar notificações antigas:', error)
      throw error
    }
  },

  // Buscar estatísticas de notificações
  async getEstatisticas(userId, tenantId) {
    try {
      const hoje = new Date()
      const inicioSemana = new Date(hoje)
      inicioSemana.setDate(hoje.getDate() - hoje.getDay())
      const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1)
      
      const [total, naoLidas, semana, mes, porTipo] = await Promise.all([
        supabase.from('notificacoes').select('*', { count: 'exact', head: true }).eq('user_id', userId).eq('tenant_id', tenantId),
        supabase.from('notificacoes').select('*', { count: 'exact', head: true }).eq('user_id', userId).eq('tenant_id', tenantId).eq('lida', false),
        supabase.from('notificacoes').select('*', { count: 'exact', head: true }).eq('user_id', userId).eq('tenant_id', tenantId).gte('data_criacao', inicioSemana.toISOString()),
        supabase.from('notificacoes').select('*', { count: 'exact', head: true }).eq('user_id', userId).eq('tenant_id', tenantId).gte('data_criacao', inicioMes.toISOString()),
        supabase.from('notificacoes').select('tipo', { count: 'exact' }).eq('user_id', userId).eq('tenant_id', tenantId).not('lida', 'eq', true)
      ])
      
      // Contar por tipo
      const tipoCount = {}
      if (porTipo.data) {
        porTipo.data.forEach(n => {
          tipoCount[n.tipo] = (tipoCount[n.tipo] || 0) + 1
        })
      }
      
      return {
        total: total.count || 0,
        naoLidas: naoLidas.count || 0,
        semana: semana.count || 0,
        mes: mes.count || 0,
        porTipo: tipoCount
      }
    } catch (error) {
      console.error('Erro ao buscar estatísticas:', error)
      return { total: 0, naoLidas: 0, semana: 0, mes: 0, porTipo: {} }
    }
  },

  // Buscar notificações por período
  async getNotificacoesPorPeriodo(userId, tenantId, dataInicio, dataFim) {
    try {
      let query = supabase
        .from('notificacoes')
        .select('*')
        .eq('user_id', userId)
        .eq('tenant_id', tenantId)
        .order('data_criacao', { ascending: false })
      
      if (dataInicio) {
        query = query.gte('data_criacao', dataInicio)
      }
      if (dataFim) {
        query = query.lte('data_criacao', dataFim)
      }
      
      const { data, error } = await query
      
      if (error) throw error
      return data || []
    } catch (error) {
      console.error('Erro ao buscar notificações por período:', error)
      return []
    }
  },

  // Notificações pré-definidas para eventos do sistema
  async notificarConciliacaoFinalizada(tenantId, userId, conciliacaoId, numeroLote) {
    return await this.criarNotificacao(tenantId, userId, {
      titulo: 'Conciliação Finalizada',
      mensagem: `A conciliação ${numeroLote} foi finalizada com sucesso.`,
      tipo: 'success',
      prioridade: 'normal',
      link: `/conciliacao/detalhes/${conciliacaoId}`,
      metadata: { conciliacaoId, numeroLote }
    })
  },

  async notificarGlosaRegistrada(tenantId, userId, conciliacaoId, valor, numeroLote) {
    return await this.criarNotificacao(tenantId, userId, {
      titulo: 'Glosa Registrada',
      mensagem: `Foi registrada uma glosa de R$ ${valor.toFixed(2)} na conciliação ${numeroLote}.`,
      tipo: 'warning',
      prioridade: 'alta',
      link: `/conciliacao/glosas/${conciliacaoId}`,
      metadata: { conciliacaoId, valor, numeroLote }
    })
  },

  async notificarRecursoAprovado(tenantId, userId, conciliacaoId, valor, numeroLote) {
    return await this.criarNotificacao(tenantId, userId, {
      titulo: 'Recurso Aprovado',
      mensagem: `Recurso de R$ ${valor.toFixed(2)} foi aprovado para a conciliação ${numeroLote}.`,
      tipo: 'success',
      prioridade: 'alta',
      link: `/conciliacao/recursos/${conciliacaoId}`,
      metadata: { conciliacaoId, valor, numeroLote }
    })
  },

  async notificarPagamentoRecebido(tenantId, userId, conciliacaoId, valor, numeroLote) {
    return await this.criarNotificacao(tenantId, userId, {
      titulo: 'Pagamento Recebido',
      mensagem: `Pagamento de R$ ${valor.toFixed(2)} recebido para a conciliação ${numeroLote}.`,
      tipo: 'success',
      prioridade: 'normal',
      link: `/conciliacao/detalhes/${conciliacaoId}`,
      metadata: { conciliacaoId, valor, numeroLote }
    })
  },

  async notificarProtocoloRecebido(tenantId, userId, conciliacaoId, protocolo, numeroLote) {
    return await this.criarNotificacao(tenantId, userId, {
      titulo: 'Protocolo Recebido',
      mensagem: `Protocolo ${protocolo} recebido para a conciliação ${numeroLote}.`,
      tipo: 'info',
      prioridade: 'normal',
      link: `/conciliacao/detalhes/${conciliacaoId}`,
      metadata: { conciliacaoId, protocolo, numeroLote }
    })
  },

  async notificarVencimentoProximo(tenantId, userId, conciliacaoId, dias, numeroLote) {
    return await this.criarNotificacao(tenantId, userId, {
      titulo: 'Vencimento Próximo',
      mensagem: `A conciliação ${numeroLote} vence em ${dias} dias.`,
      tipo: 'warning',
      prioridade: 'alta',
      link: `/conciliacao/detalhes/${conciliacaoId}`,
      metadata: { conciliacaoId, dias, numeroLote }
    })
  },

  async notificarClinica(tenantId, userId, { titulo, mensagem, link = '/clinica', prioridade = 'normal', metadata = {} }) {
    return await this.criarNotificacao(tenantId, userId, {
      titulo,
      mensagem,
      tipo: 'clinica',
      prioridade,
      link,
      metadata: { produto: 'clinica', ...metadata }
    })
  },

  async notificarXMLProcessado(tenantId, userId, conciliacaoId, totalGuias, numeroLote) {
    return await this.criarNotificacao(tenantId, userId, {
      titulo: 'XML Processado',
      mensagem: `XML processado com sucesso. ${totalGuias} guias identificadas na conciliação ${numeroLote}.`,
      tipo: 'info',
      prioridade: 'normal',
      link: `/conciliacao/guias/${conciliacaoId}`,
      metadata: { conciliacaoId, totalGuias, numeroLote }
    })
  }
}

// Exportar tipos de notificação para uso em outros lugares
export const TIPOS_NOTIFICACAO = {
  INFO: 'info',
  SUCCESS: 'success',
  WARNING: 'warning',
  ERROR: 'error'
}

export const PRIORIDADES_NOTIFICACAO = {
  BAIXA: 'baixa',
  NORMAL: 'normal',
  ALTA: 'alta',
  URGENTE: 'urgente'
}