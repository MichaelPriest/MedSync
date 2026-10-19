import { supabase } from '../lib/supabase/client'

const invoke = async (body) => {
  const { data, error } = await supabase.functions.invoke('integracao-tiss', { body })
  if (error) throw error
  if (!data?.success) throw new Error(data?.error || 'Falha na integração TISS.')
  return data.data
}

class IntegracaoTissServiceServer {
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
}

export const integracaoTissServiceServer = new IntegracaoTissServiceServer()
