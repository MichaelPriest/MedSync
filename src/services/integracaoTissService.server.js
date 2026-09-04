import { supabase } from '../lib/supabase/client'

const invoke = async (body) => {
  const { data, error } = await supabase.functions.invoke('integracao-convenio', { body })
  if (error) throw error
  if (!data?.success) throw new Error(data?.error || 'Falha na integração TISS.')
  return data.data
}

// Nova implementação segura: URLs e credenciais das operadoras permanecem no servidor.
// Este arquivo é temporário durante o pacote de preview e substituirá integracaoTissService.js
// no mesmo commit de consolidação.
class IntegracaoTissServiceServer {
  async enviarLoteGuias(conciliacaoId, convenioId, xmlContent) {
    return invoke({ acao: 'enviar_lote', conciliacao_id: conciliacaoId, convenio_id: convenioId, xml_content: xmlContent })
  }

  async consultarStatusProtocolo(convenioId, numeroProtocolo) {
    return invoke({ acao: 'consultar_status_protocolo', convenio_id: convenioId, numero_protocolo: numeroProtocolo })
  }

  async consultarStatusAutorizacao(convenioId, numeroGuiaPrestador, registroAns) {
    return invoke({ acao: 'consultar_status_autorizacao', convenio_id: convenioId, numero_guia_prestador: numeroGuiaPrestador, registro_ans: registroAns })
  }

  async verificarElegibilidade(convenioId, numeroCarteira) {
    return invoke({ acao: 'verificar_elegibilidade', convenio_id: convenioId, numero_carteira: numeroCarteira })
  }

  async enviarRecursoGlosa(conciliacaoId, convenioId, xmlContent) {
    return invoke({ acao: 'enviar_recurso_glosa', conciliacao_id: conciliacaoId, convenio_id: convenioId, xml_content: xmlContent })
  }

  async consultarStatusRecurso(convenioId, numeroProtocolo) {
    return invoke({ acao: 'consultar_status_recurso', convenio_id: convenioId, numero_protocolo: numeroProtocolo })
  }
}

export const integracaoTissServiceServer = new IntegracaoTissServiceServer()
