// services/integracaoService.js
import { supabase } from '../lib/supabase/client'

export const integracaoService = {
  // Enviar lote de guias
  async enviarLoteGuias(conciliacaoId, convenioId, xmlContent) {
    const { data, error } = await supabase.functions.invoke('integracao-convenio', {
      body: {
        acao: 'enviar_lote',
        conciliacao_id: conciliacaoId,
        convenio_id: convenioId,
        xml_content: xmlContent
      }
    });
    
    if (error) throw error;
    return data;
  },
  
  // Consultar status do protocolo
  async consultarStatusProtocolo(convenioId, numeroProtocolo) {
    const { data, error } = await supabase.functions.invoke('integracao-convenio', {
      body: {
        acao: 'consultar_status_protocolo',
        convenio_id: convenioId,
        numero_protocolo: numeroProtocolo
      }
    });
    
    if (error) throw error;
    return data;
  },
  
  // Verificar elegibilidade
  async verificarElegibilidade(convenioId, numeroCarteira) {
    const { data, error } = await supabase.functions.invoke('integracao-convenio', {
      body: {
        acao: 'verificar_elegibilidade',
        convenio_id: convenioId,
        numero_carteira: numeroCarteira
      }
    });
    
    if (error) throw error;
    return data;
  },
  
  // Enviar recurso de glosa
  async enviarRecursoGlosa(conciliacaoId, convenioId, xmlContent) {
    const { data, error } = await supabase.functions.invoke('integracao-convenio', {
      body: {
        acao: 'enviar_recurso_glosa',
        conciliacao_id: conciliacaoId,
        convenio_id: convenioId,
        xml_content: xmlContent
      }
    });
    
    if (error) throw error;
    return data;
  }
};