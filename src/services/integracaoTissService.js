import { supabase } from '../lib/supabase/client'

const invoke = async (body) => {
  const { data, error } = await supabase.functions.invoke('integracao-tiss', { body })

  if (error) {
    let message = error.message || 'Falha na integração TISS.'
    const response = error?.context
    if (response && typeof response.json === 'function') {
      try {
        const payload = await response.json()
        message = payload?.error || payload?.message || message
      } catch {
        // Mantém a mensagem original quando a resposta não é JSON.
      }
    }
    throw new Error(message)
  }

  if (data?.success === false) throw new Error(data.error || 'Falha na integração TISS.')
  return data?.data ?? data
}

const comUnidade = (unidadeId) => unidadeId ? { unidade_id: unidadeId } : {}

class IntegracaoTissService {
  async obterCapacidades(convenioId, unidadeId = null) {
    return invoke({ acao: 'capacidades', convenio_id: convenioId, ...comUnidade(unidadeId) })
  }

  async validarXmlWebserviceClinica(convenioId, { versao, servico, xml, direcao = 'envio' }) {
    return invoke({ acao: 'validar_xml_webservice_clinica', convenio_id: convenioId, versao_tiss: versao, servico, xml_content: xml, direcao })
  }

  async simularWebserviceClinica({ versao, servico }) {
    return invoke({ acao: 'simular_webservice_clinica', versao_tiss: versao, servico })
  }

  async prepararDocumentoClinica({ guia, anexoId, naturezaGuia, tipoDocumento, codigoPrestador = '' }) {
    return invoke({ acao: 'preparar_documento_clinica', convenio_id: guia.convenio_id, unidade_id: guia.unidade_id || undefined, clinica_guia_id: guia.id, anexo_id: anexoId, natureza_guia: naturezaGuia, tipo_documento: tipoDocumento, codigo_prestador_operadora: codigoPrestador || undefined })
  }

  async prepararCancelamentoClinica({ guia, naturezaGuia, codigoPrestador = '' }) {
    return invoke({ acao: 'preparar_cancelamento_clinica', convenio_id: guia.convenio_id, unidade_id: guia.unidade_id || undefined, clinica_guia_id: guia.id, natureza_guia: naturezaGuia, codigo_prestador_operadora: codigoPrestador || undefined })
  }

  async solicitacaoPreviaTiss(acao,previa,extras={}) {
    return invoke({acao,previa_id:previa.id,convenio_id:previa.convenio_id,unidade_id:previa.unidade_id,...extras})
  }
  async listarOperacoesClinica(guia) {
    return invoke({acao:'listar_operacoes_clinica',convenio_id:guia.convenio_id,clinica_guia_id:guia.id,unidade_id:guia.unidade_id})
  }
  async recuperarOperacaoClinica(guia,operacao,xml) {
    return invoke({acao:'recuperar_operacao_clinica',convenio_id:guia.convenio_id,clinica_guia_id:guia.id,unidade_id:guia.unidade_id,operacao_id:operacao.id,ambiente:operacao.ambiente,confirmar_recuperacao:true,xml_content:xml})
  }
  async obterServicosClinica(guia) {
    return invoke({acao:'obter_servicos_clinica',convenio_id:guia.convenio_id,clinica_guia_id:guia.id,unidade_id:guia.unidade_id})
  }
  async configurarServicoClinica(guia, servico, ambiente, habilitado) {
    return invoke({acao:'configurar_servico_clinica',convenio_id:guia.convenio_id,clinica_guia_id:guia.id,unidade_id:guia.unidade_id,servico,ambiente,habilitado})
  }
  async enviarServicoClinica({guia,anexoId,naturezaGuia,tipoDocumento,codigoPrestador,confirmacao}) {
    return invoke({acao:anexoId?'enviar_documento_clinica':'enviar_cancelamento_clinica',convenio_id:guia.convenio_id,clinica_guia_id:guia.id,unidade_id:guia.unidade_id,anexo_id:anexoId||undefined,natureza_guia:naturezaGuia,tipo_documento:tipoDocumento||undefined,codigo_prestador_operadora:codigoPrestador||undefined,confirmacao,confirmar_envio:true})
  }

  async obterConfiguracao(convenioId, unidadeId = null) {
    return invoke({ acao: 'obter_configuracao', convenio_id: convenioId, ...comUnidade(unidadeId) })
  }

  async obterParametros(convenioId, unidadeId = null) {
    return invoke({ acao: 'obter_parametros_tiss', convenio_id: convenioId, ...comUnidade(unidadeId) })
  }

  async pausarAutomacao(convenioId, unidadeId = null) {
    return invoke({ acao: 'pausar_automacao_tiss', convenio_id: convenioId, ...comUnidade(unidadeId), confirmar_pausa: true })
  }

  async salvarConfiguracao(convenioId, config, unidadeId = null) {
    return invoke({ acao: 'salvar_configuracao', convenio_id: convenioId, ...comUnidade(unidadeId), config })
  }

  async usarConfiguracaoPadrao(convenioId, unidadeId) {
    return invoke({ acao: 'remover_configuracao_unidade', convenio_id: convenioId, unidade_id: unidadeId })
  }

  async testarConexao(convenioId, unidadeId = null) {
    return invoke({ acao: 'testar_conexao', convenio_id: convenioId, ...comUnidade(unidadeId) })
  }

  async enviarLoteGuias(conciliacaoId, convenioId, xmlContent) {
    return invoke({ acao: 'enviar_lote', conciliacao_id: conciliacaoId, convenio_id: convenioId, xml_content: xmlContent })
  }

  async gerarXmlLoteClinica(loteId, convenioId) {
    return invoke({
      acao: 'gerar_xml_lote_clinica',
      contexto: 'clinica',
      clinica_lote_id: loteId,
      convenio_id: convenioId,
    })
  }

  async registrarXmlLoteClinica(loteId, convenioId, xmlContent) {
    return invoke({
      acao: 'registrar_xml_lote_clinica',
      contexto: 'clinica',
      clinica_lote_id: loteId,
      convenio_id: convenioId,
      xml_content: xmlContent,
    })
  }

  async enviarLoteClinica(loteId, convenioId, xmlContent = null) {
    return invoke({
      acao: 'enviar_lote_clinica',
      contexto: 'clinica',
      clinica_lote_id: loteId,
      convenio_id: convenioId,
      ...(xmlContent ? { xml_content: xmlContent } : {}),
    })
  }

  async recuperarTransmissaoClinica(loteId, convenioId, xmlContent, unidadeId = null) {
    return invoke({ acao:'recuperar_transmissao_clinica', contexto:'clinica', clinica_lote_id:loteId, convenio_id:convenioId, ...comUnidade(unidadeId), xml_content:xmlContent })
  }

  async importarRetornoPortalClinica(loteId, convenioId, xmlContent) {
    return invoke({
      acao: 'importar_retorno_portal_clinica',
      contexto: 'clinica',
      clinica_lote_id: loteId,
      convenio_id: convenioId,
      xml_content: xmlContent,
    })
  }

  async consultarStatusProtocolo(convenioId, numeroProtocolo, unidadeId = null, extras = {}) {
    return invoke({
      acao: 'consultar_status_protocolo',
      convenio_id: convenioId,
      numero_protocolo: numeroProtocolo,
      ...comUnidade(unidadeId),
      ...extras,
    })
  }

  async diagnosticarMonitoramentoLoteClinica(lote) {
    return invoke({ acao: 'diagnosticar_monitoramento_lote_clinica', convenio_id: lote.convenio_id, unidade_id: lote.unidade_id, clinica_lote_id: lote.id })
  }

  async consultarStatusProtocoloClinica(loteId, convenioId, numeroProtocolo, unidadeId = null) {
    return this.consultarStatusProtocolo(convenioId, numeroProtocolo, unidadeId, {
      contexto: 'clinica',
      clinica_lote_id: loteId,
    })
  }

  async consultarStatusAutorizacao(convenioId, numeroGuiaPrestador, extras = {}) {
    return invoke({ acao: 'consultar_status_autorizacao', convenio_id: convenioId, numero_guia_prestador: numeroGuiaPrestador, ...extras })
  }

  async verificarElegibilidade(convenioId, numeroCarteira, extras = {}) {
    return invoke({ acao: 'verificar_elegibilidade', convenio_id: convenioId, numero_carteira: numeroCarteira, ...extras })
  }

  async baixarXmlRecursoGlosa(conciliacaoId, convenioId, recursoIds) {
    const result = await invoke({ acao: 'gerar_xml_recurso_glosa', conciliacao_id: conciliacaoId, convenio_id: convenioId, recurso_ids: recursoIds })
    if (!result?.xml || result.validacao_xsd?.validated !== true || result.transmitido !== false) {
      throw new Error('XML de recurso sem validação XSD oficial confirmada.')
    }
    const bytes = Uint8Array.from(Array.from(result.xml).map(char => {
      const code = char.codePointAt(0)
      if (code > 255) throw new Error('XML contém caractere incompatível com ISO-8859-1.')
      return code
    }))
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/xml;charset=iso-8859-1' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'Recurso_' + String(result.numero_protocolo_glosa).replace(/[^a-zA-Z0-9_-]/g, '_') + '_' + result.numero_lote_recurso + '.xml'
    document.body.appendChild(link)
    link.click()
    setTimeout(() => { link.remove(); URL.revokeObjectURL(url) }, 200)
    return result
  }

  async enviarRecursoGlosa(conciliacaoId, convenioId, recursosOuXml) {
    const payload = Array.isArray(recursosOuXml)
      ? { recurso_ids: recursosOuXml }
      : { xml_content: recursosOuXml }
    return invoke({ acao: 'enviar_recurso_glosa', conciliacao_id: conciliacaoId, convenio_id: convenioId, ...payload })
  }

  async consultarStatusRecurso(convenioId, numeroProtocolo, conciliacaoId = null, unidadeId = null) {
    return invoke({
      acao: 'consultar_status_recurso',
      convenio_id: convenioId,
      numero_protocolo: numeroProtocolo,
      conciliacao_id: conciliacaoId || undefined,
      ...comUnidade(unidadeId),
    })
  }

  async solicitarDemonstrativoAnaliseConta(convenioId, protocolos, conciliacaoId = null, { modoTeste = false, unidadeId = null } = {}) {
    const lista = Array.isArray(protocolos) ? protocolos : [protocolos]
    return invoke({
      acao: 'solicitar_demonstrativo_retorno',
      tipo: 'ANALISE_CONTA',
      convenio_id: convenioId,
      conciliacao_id: conciliacaoId || undefined,
      protocolos: lista.filter(Boolean),
      modo_teste: Boolean(modoTeste),
      ...comUnidade(unidadeId),
    })
  }

  async solicitarDemonstrativoPagamento(convenioId, { tipoDemonstrativo, dataPagamento, competencia, conciliacaoId = null, modoTeste = false, unidadeId = null } = {}) {
    return invoke({
      acao: 'solicitar_demonstrativo_retorno',
      tipo: 'PAGAMENTO',
      convenio_id: convenioId,
      conciliacao_id: conciliacaoId || undefined,
      tipo_demonstrativo: tipoDemonstrativo || '1',
      data_pagamento: dataPagamento || undefined,
      competencia: competencia || undefined,
      modo_teste: Boolean(modoTeste),
      ...comUnidade(unidadeId),
    })
  }

  async solicitarDemonstrativoPagamentoOdontologico(convenioId, { dataPagamento, competencia, conciliacaoId = null, modoTeste = false, unidadeId = null } = {}) {
    return invoke({
      acao: 'solicitar_demonstrativo_retorno',
      tipo: 'PAGAMENTO_ODONTOLOGICO',
      convenio_id: convenioId,
      conciliacao_id: conciliacaoId || undefined,
      tipo_demonstrativo: '3',
      data_pagamento: dataPagamento || undefined,
      competencia: competencia || undefined,
      modo_teste: Boolean(modoTeste),
      ...comUnidade(unidadeId),
    })
  }

  async reprocessarMensagem(convenioId, mensagemId) { return invoke({ acao: 'reprocessar_mensagem_tiss', convenio_id: convenioId, mensagem_id: mensagemId }) }
  async ignorarMensagem(convenioId, mensagemId) { return invoke({ acao: 'ignorar_mensagem_tiss', convenio_id: convenioId, mensagem_id: mensagemId }) }
}

export const integracaoTissService = new IntegracaoTissService()