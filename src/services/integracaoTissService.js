import { supabase } from '../lib/supabase/client'

const invoke = async (body) => {
  const { data, error } = await supabase.functions.invoke('integracao-convenio', { body })
  if (error) throw error
  if (data?.success === false) throw new Error(data.error || 'Falha na integração TISS.')
  return data?.data ?? data
}

class IntegracaoTissService {
  async obterConfiguracao(convenioId) {
    return invoke({ acao: 'obter_configuracao', convenio_id: convenioId })
  }

  async salvarConfiguracao(convenioId, config) {
    return invoke({ acao: 'salvar_configuracao', convenio_id: convenioId, config })
  }

  async testarConexao(convenioId) {
    return invoke({ acao: 'testar_conexao', convenio_id: convenioId })
  }

  // Credenciais e endpoints são resolvidos exclusivamente no servidor.
  async enviarLoteGuias(conciliacaoId, convenioId, xmlContent) {
    return invoke({
      acao: 'enviar_lote',
      conciliacao_id: conciliacaoId,
      convenio_id: convenioId,
      xml_content: xmlContent,
    })
  }

  async consultarStatusProtocolo(convenioId, numeroProtocolo) {
    return invoke({
      acao: 'consultar_status_protocolo',
      convenio_id: convenioId,
      numero_protocolo: numeroProtocolo,
    })
  }

  async consultarStatusAutorizacao(convenioId, numeroGuiaPrestador, registroAns) {
    return invoke({
      acao: 'consultar_status_autorizacao',
      convenio_id: convenioId,
      numero_guia_prestador: numeroGuiaPrestador,
      registro_ans: registroAns,
    })
  }

  async verificarElegibilidade(convenioId, numeroCarteira) {
    return invoke({
      acao: 'verificar_elegibilidade',
      convenio_id: convenioId,
      numero_carteira: numeroCarteira,
    })
  }

  async enviarRecursoGlosa(conciliacaoId, convenioId, xmlContent) {
    return invoke({
      acao: 'enviar_recurso_glosa',
      conciliacao_id: conciliacaoId,
      convenio_id: convenioId,
      xml_content: xmlContent,
    })
  }

  async consultarStatusRecurso(convenioId, numeroProtocolo) {
    return invoke({
      acao: 'consultar_status_recurso',
      convenio_id: convenioId,
      numero_protocolo: numeroProtocolo,
    })
  }
}

export const integracaoTissService = new IntegracaoTissService()
