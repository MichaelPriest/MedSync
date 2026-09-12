import { supabase } from '../lib/supabase/client'

const invoke = async (body) => {
  const { data, error } = await supabase.functions.invoke('integracao-tiss', { body })
  if (error) throw error
  if (data?.success === false) throw new Error(data.error || 'Falha na integração TISS.')
  return data?.data ?? data
}

const invokeLotDiscovery = async (body) => {
  const { data, error } = await supabase.functions.invoke('tiss-lot-discovery', { body })
  if (error) throw error
  if (data?.success === false) throw new Error(data.error || 'Falha no diagnóstico de descoberta de lotes.')
  return data?.data ?? data
}

class IntegracaoTissService {
  async obterConfiguracao(convenioId) { return invoke({ acao: 'obter_configuracao', convenio_id: convenioId }) }
  async obterParametros(convenioId) { return invoke({ acao: 'obter_parametros_tiss', convenio_id: convenioId }) }
  async salvarConfiguracao(convenioId, config) { return invoke({ acao: 'salvar_configuracao', convenio_id: convenioId, config }) }
  async testarConexao(convenioId) { return invoke({ acao: 'testar_conexao', convenio_id: convenioId }) }

  async listarOperadorasDescobertaLotes() {
    return invokeLotDiscovery({ acao: 'listar_operadoras' })
  }

  async diagnosticarDescobertaLotes(convenioId, competencia, codigoPrestadorOperadora = '') {
    return invokeLotDiscovery({
      acao: 'diagnosticar',
      convenio_id: convenioId,
      competencia,
      codigo_prestador_operadora: codigoPrestadorOperadora || undefined,
    })
  }

  async enviarLoteGuias(conciliacaoId, convenioId, xmlContent) {
    return invoke({ acao: 'enviar_lote', conciliacao_id: conciliacaoId, convenio_id: convenioId, xml_content: xmlContent })
  }

  async consultarStatusProtocolo(convenioId, numeroProtocolo) {
    return invoke({ acao: 'consultar_status_protocolo', convenio_id: convenioId, numero_protocolo: numeroProtocolo })
  }

  async consultarStatusAutorizacao(convenioId, numeroGuiaPrestador, extras = {}) {
    return invoke({ acao: 'consultar_status_autorizacao', convenio_id: convenioId, numero_guia_prestador: numeroGuiaPrestador, ...extras })
  }

  async verificarElegibilidade(convenioId, numeroCarteira, extras = {}) {
    return invoke({ acao: 'verificar_elegibilidade', convenio_id: convenioId, numero_carteira: numeroCarteira, ...extras })
  }

  async enviarRecursoGlosa(conciliacaoId, convenioId, recursosOuXml) {
    const payload = Array.isArray(recursosOuXml)
      ? { recurso_ids: recursosOuXml }
      : { xml_content: recursosOuXml }
    return invoke({ acao: 'enviar_recurso_glosa', conciliacao_id: conciliacaoId, convenio_id: convenioId, ...payload })
  }

  async consultarStatusRecurso(convenioId, numeroProtocolo, conciliacaoId = null) {
    return invoke({ acao: 'consultar_status_recurso', convenio_id: convenioId, numero_protocolo: numeroProtocolo, conciliacao_id: conciliacaoId || undefined })
  }

  async solicitarDemonstrativoAnaliseConta(convenioId, protocolos, conciliacaoId = null, { modoTeste = false } = {}) {
    const lista = Array.isArray(protocolos) ? protocolos : [protocolos]
    return invoke({
      acao: 'solicitar_demonstrativo_retorno',
      tipo: 'ANALISE_CONTA',
      convenio_id: convenioId,
      conciliacao_id: conciliacaoId || undefined,
      protocolos: lista.filter(Boolean),
      modo_teste: Boolean(modoTeste),
    })
  }

  async solicitarDemonstrativoPagamento(convenioId, { tipoDemonstrativo, dataPagamento, competencia, conciliacaoId = null, modoTeste = false } = {}) {
    return invoke({
      acao: 'solicitar_demonstrativo_retorno',
      tipo: 'PAGAMENTO',
      convenio_id: convenioId,
      conciliacao_id: conciliacaoId || undefined,
      tipo_demonstrativo: tipoDemonstrativo || '1',
      data_pagamento: dataPagamento || undefined,
      competencia: competencia || undefined,
      modo_teste: Boolean(modoTeste),
    })
  }

  async solicitarDemonstrativoPagamentoOdontologico(convenioId, { dataPagamento, competencia, conciliacaoId = null, modoTeste = false } = {}) {
    return invoke({
      acao: 'solicitar_demonstrativo_retorno',
      tipo: 'PAGAMENTO_ODONTOLOGICO',
      convenio_id: convenioId,
      conciliacao_id: conciliacaoId || undefined,
      tipo_demonstrativo: '3',
      data_pagamento: dataPagamento || undefined,
      competencia: competencia || undefined,
      modo_teste: Boolean(modoTeste),
    })
  }

  async reprocessarMensagem(convenioId, mensagemId) { return invoke({ acao: 'reprocessar_mensagem_tiss', convenio_id: convenioId, mensagem_id: mensagemId }) }
  async ignorarMensagem(convenioId, mensagemId) { return invoke({ acao: 'ignorar_mensagem_tiss', convenio_id: convenioId, mensagem_id: mensagemId }) }
}

export const integracaoTissService = new IntegracaoTissService()