-- Porto Seguro Saúde / Fundação Saúde Itaú / PortoMed
-- Fonte operacional: documento "Endereços dos WebServices" fornecido pelo usuário.
-- Versão informada pela operadora: TISS 4.01.00.
--
-- Os endereços publicados pela operadora usam `?op=...` para a página da
-- operação ASMX. Para POST SOAP persistimos o endpoint do serviço `.asmx`,
-- sem o parâmetro de documentação da operação.
--
-- Segurança de rollout:
-- - não grava credenciais;
-- - não presume mecanismo de autenticação além do que foi documentado;
-- - mantém sincronização automática desligada;
-- - cria a configuração inativa quando ainda não existia, exigindo homologação
--   de identidade/credencial antes da ativação.

with porto_convenios as (
  select
    c.id as convenio_id,
    regexp_replace(coalesce(c.registro_ans, c.codigo_ans, ''), '\D', '', 'g') as registro_ans
  from public.convenios c
  where regexp_replace(coalesce(c.registro_ans, c.codigo_ans, ''), '\D', '', 'g') in (
    '000582', -- Porto Seguro Saúde
    '312126', -- Fundação Saúde Itaú / Porto Seguros Itaú Saúde
    '417491'  -- PortoMed
  )
), preset as (
  select
    convenio_id,
    'https://www.saudeportomed.com.br/tiss3/services/4.01.00/'::text as url_base,
    'https://www.saudeportomed.com.br/tiss3/services/4.01.00/tissLoteGuias.asmx'::text as url_lote_guias,
    'https://www.saudeportomed.com.br/tiss3/services/4.01.00/TissSolicitacaoStatusProtocolo.asmx'::text as url_status_protocolo,
    'https://www.saudeportomed.com.br/tiss3/services/4.01.00/TissSolicitacaoStatusAutorizacao.asmx'::text as url_status_autorizacao,
    'https://www.saudeportomed.com.br/tiss3/services/4.01.00/TissVerificaElegibilidade.asmx'::text as url_verifica_elegibilidade,
    'https://www.saudeportomed.com.br/tiss3/services/4.01.00/TissRecursoGlosa.asmx'::text as url_recurso_glosa,
    'https://www.saudeportomed.com.br/tiss3/services/4.01.00/TissSolicitacaoDemonstrativoRetorno.asmx'::text as url_solicitacao_demonstrativo,
    'https://www.saudeportomed.com.br/tiss3/services/4.01.00/TissSolicitacaoStatusRecursoGlosa.asmx'::text as url_status_recurso_glosa,
    'https://www.saudeportomed.com.br/tiss3/services/4.01.00/TissCancelaGuia.asmx'::text as url_cancelamento,
    'https://www.saudeportomed.com.br/tiss3/services/4.01.00/TissSolicitacaoProcedimento.asmx'::text as url_solicitacao_procedimento,
    'https://www.saudeportomed.com.br/tiss3/services/4.01.00/TissLoteAnexo.asmx'::text as url_lote_anexo
  from porto_convenios
)
insert into public.convenios_integracao (
  convenio_id,
  url_base,
  url_lote_guias,
  url_status_protocolo,
  url_status_autorizacao,
  url_verifica_elegibilidade,
  url_recurso_glosa,
  url_solicitacao_demonstrativo,
  url_status_recurso_glosa,
  url_cancelamento,
  url_solicitacao_procedimento,
  url_lote_anexo,
  integration_provider,
  integration_environment,
  versao_padrao,
  versoes_aceitas,
  auth_type,
  basic_auth_mode,
  ativo,
  sincronizacao_automatica,
  tipos_demonstrativos,
  timeout_segundos,
  updated_at
)
select
  convenio_id,
  url_base,
  url_lote_guias,
  url_status_protocolo,
  url_status_autorizacao,
  url_verifica_elegibilidade,
  url_recurso_glosa,
  url_solicitacao_demonstrativo,
  url_status_recurso_glosa,
  url_cancelamento,
  url_solicitacao_procedimento,
  url_lote_anexo,
  'DIRECT',
  'PRODUCTION',
  '4.01.00',
  array['4.01.00']::text[],
  'NONE',
  'TISS_HEADER',
  false,
  false,
  array['ANALISE_CONTA', 'PAGAMENTO', 'RETORNO_RECURSO_GLOSA']::text[],
  60,
  now()
from preset
on conflict (convenio_id) do update set
  url_base = excluded.url_base,
  url_lote_guias = excluded.url_lote_guias,
  url_status_protocolo = excluded.url_status_protocolo,
  url_status_autorizacao = excluded.url_status_autorizacao,
  url_verifica_elegibilidade = excluded.url_verifica_elegibilidade,
  url_recurso_glosa = excluded.url_recurso_glosa,
  url_solicitacao_demonstrativo = excluded.url_solicitacao_demonstrativo,
  url_status_recurso_glosa = excluded.url_status_recurso_glosa,
  url_cancelamento = excluded.url_cancelamento,
  url_solicitacao_procedimento = excluded.url_solicitacao_procedimento,
  url_lote_anexo = excluded.url_lote_anexo,
  integration_provider = 'DIRECT',
  integration_environment = 'PRODUCTION',
  versao_padrao = '4.01.00',
  versoes_aceitas = array['4.01.00']::text[],
  sincronizacao_automatica = false,
  updated_at = now();
