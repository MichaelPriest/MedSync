update public.convenios_integracao ci
set url_lote_guias = 'https://v12topsaude.segurosunimed.com.br/ws/tiss/v4/03/00/tissLoteGuias_PortType.asmx',
    url_status_protocolo = 'https://v12topsaude.segurosunimed.com.br/ws/tiss/v4/03/00/tissSolicitacaoStatusProtocolo_PortType.asmx',
    url_status_autorizacao = 'https://v12topsaude.segurosunimed.com.br/ws/tiss/v4/03/00/tissSolicitacaoStatusAutorizacao_PortType.asmx',
    url_verifica_elegibilidade = 'https://v12topsaude.segurosunimed.com.br/ws/tiss/v4/03/00/tissVerificaElegibilidade_PortType.asmx',
    url_recurso_glosa = 'https://v12topsaude.segurosunimed.com.br/ws/tiss/v4/03/00/tissRecursoGlosa_PortType.asmx',
    url_solicitacao_demonstrativo = 'https://v12topsaude.segurosunimed.com.br/ws/tiss/v4/03/00/tissSolicitacaoDemonstrativoRetorno_PortType.asmx',
    url_cancelamento = 'https://v12topsaude.segurosunimed.com.br/ws/tiss/v4/03/00/tissCancelaGuia_PortType.asmx',
    url_documentos = 'https://v12topsaude.segurosunimed.com.br/ws/tiss/v4/03/00/tissEnvioDocumentos_PortType.asmx',
    url_solicitacao_procedimento = 'https://v12topsaude.segurosunimed.com.br/ws/tiss/v4/03/00/tissSolicitacaoProcedimento_PortType.asmx',
    url_comunicacao_beneficiario = 'https://v12topsaude.segurosunimed.com.br/ws/tiss/v4/03/00/tissComunicacaoBeneficiario_PortType.asmx',
    url_lote_anexo = 'https://v12topsaude.segurosunimed.com.br/ws/tiss/v4/03/00/tissLoteAnexo_PortType.asmx',
    updated_at = now()
from public.convenios c
where c.id = ci.convenio_id
  and c.registro_ans = '000701';
