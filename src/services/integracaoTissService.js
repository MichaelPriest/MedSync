import { supabase } from '../lib/supabase/client'

class IntegracaoTissService {
  constructor() {
    this.configCache = new Map()
  }

  async getConfig(convenioId) {
    if (this.configCache.has(convenioId)) {
      return this.configCache.get(convenioId)
    }

    const { data, error } = await supabase
      .from('convenios_integracao')
      .select('*')
      .eq('convenio_id', convenioId)
      .single()

    if (error) throw new Error(`Configuração não encontrada: ${error.message}`)
    
    this.configCache.set(convenioId, data)
    return data
  }

  getUrl(config, tipo) {
    const urls = {
      'lote_guias': config.url_lote_guias || '/tissLoteGuias.asmx',
      'status_protocolo': config.url_status_protocolo || '/tissSolicitacaoStatusProtocolo.asmx',
      'status_autorizacao': config.url_status_autorizacao || '/tissSolicitacaoStatusAutorizacao.asmx',
      'elegibilidade': config.url_verifica_elegibilidade || '/tissVerificaElegibilidade.asmx',
      'recurso_glosa': config.url_recurso_glosa || '/tissRecursoGlosa.asmx'
    }
    
    const path = urls[tipo]
    return `${config.url_base.replace(/\/$/, '')}${path}`
  }

  async enviarLoteGuias(conciliacaoId, convenioId, xmlContent) {
    const config = await this.getConfig(convenioId)
    const url = this.getUrl(config, 'lote_guias')
    
    const { data, error } = await supabase.functions.invoke('integracao-convenio', {
      body: {
        acao: 'enviar_lote',
        conciliacao_id: conciliacaoId,
        convenio_id: convenioId,
        url: url,
        auth_type: config.auth_type,
        login: config.login,
        senha: config.senha,
        api_key: config.api_key,
        xml_content: xmlContent,
        versao: config.versao_padrao,
        cnpj_prestador: config.cnpj_prestador,
        registro_ans: config.registro_ans_prestador
      }
    })
    
    if (error) throw error
    return data
  }

  async consultarStatusProtocolo(convenioId, numeroProtocolo) {
    const config = await this.getConfig(convenioId)
    const url = this.getUrl(config, 'status_protocolo')
    
    const { data, error } = await supabase.functions.invoke('integracao-convenio', {
      body: {
        acao: 'consultar_status_protocolo',
        convenio_id: convenioId,
        url: url,
        auth_type: config.auth_type,
        login: config.login,
        senha: config.senha,
        numero_protocolo: numeroProtocolo,
        versao: config.versao_padrao,
        cnpj_prestador: config.cnpj_prestador,
        registro_ans: config.registro_ans_prestador
      }
    })
    
    if (error) throw error
    return data
  }

  async verificarElegibilidade(convenioId, numeroCarteira) {
    const config = await this.getConfig(convenioId)
    const url = this.getUrl(config, 'elegibilidade')
    
    const { data, error } = await supabase.functions.invoke('integracao-convenio', {
      body: {
        acao: 'verificar_elegibilidade',
        convenio_id: convenioId,
        url: url,
        auth_type: config.auth_type,
        login: config.login,
        senha: config.senha,
        numero_carteira: numeroCarteira,
        versao: config.versao_padrao,
        cnpj_prestador: config.cnpj_prestador,
        registro_ans: config.registro_ans_prestador
      }
    })
    
    if (error) throw error
    return data
  }
}

export const integracaoTissService = new IntegracaoTissService()