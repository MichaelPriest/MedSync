begin;

-- Mediservice (ANS 333689): preset Orizon/Fature TISS 4.03.00 em produção.
-- Credenciais são exclusivas da operadora e devem ser fornecidas pelo prestador.
-- Mantém envio e sincronização desligados até autenticação real validada.
update public.convenios_integracao ci
set integration_provider = 'ORIZON',
    integration_environment = 'PRODUCTION',
    versao_padrao = '4.03.00',
    auth_type = 'BASIC',
    basic_auth_mode = 'TISS_HEADER',
    url_base = 'https://wsp.orizonbrasil.com.br:6281/',
    url_lote_guias = 'https://wsp.orizonbrasil.com.br:6281/fature/tiss/v40300/tissLoteGuias',
    url_status_protocolo = 'https://wsp.orizonbrasil.com.br:6281/fature/tiss/v40300/tissSolicitacaoStatusProtocolo',
    url_solicitacao_demonstrativo = 'https://wsp.orizonbrasil.com.br:6281/tiss/v40300/tissSolicitaDemonstrativo',
    url_recurso_glosa = 'https://wsp.orizonbrasil.com.br:6281/tiss/v40300/tissEnviaRecursoGlosa',
    url_status_recurso_glosa = 'https://wsp.orizonbrasil.com.br:6281/tiss/v40300/tissSolicitaStatusRecurso',
    url_cancelamento = 'https://wsp.orizonbrasil.com.br:6281/tiss/v40300/tissCancelaGuia',
    url_comprovante = 'https://wsp.orizonbrasil.com.br:6290/gerapdf/wsGerarProtocolo',
    url_documentos = 'https://tiss-documentos.orizon.com.br/EnvioDocumentosV40300.asmx',
    ativo = false,
    sincronizacao_automatica = false,
    ultima_sincronizacao_em = null,
    ultima_sincronizacao_status = null,
    ultima_sincronizacao_detalhes = jsonb_build_object(
      'configuracao',
      'Orizon/Fature TISS 4.03.00 Produção configurado; aguardando credenciais exclusivas da Mediservice e teste de autenticação.'
    ),
    updated_at = now()
from public.convenios c
where ci.convenio_id = c.id
  and c.registro_ans = '333689';

commit;
