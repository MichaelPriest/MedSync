-- Mantém os endpoints oficiais Orizon/Fature coerentes com ambiente + versão.
-- Corrige cadastros que foram promovidos para PRODUCTION mantendo URLs de HOMOLOG.
-- Não altera credenciais nem dados financeiros.

with target as (
  select
    ci.id,
    upper(coalesce(ci.integration_environment, 'HOMOLOG')) as ambiente,
    coalesce(ci.versao_padrao, '4.03.00') as versao,
    case coalesce(ci.versao_padrao, '4.03.00')
      when '4.02.00' then '40200'
      else '40300'
    end as token,
    case when upper(coalesce(ci.integration_environment, 'HOMOLOG')) = 'PRODUCTION'
      then 'wsp.orizonbrasil.com.br'
      else 'wsp.hom.orizonbrasil.com.br'
    end as host
  from public.convenios_integracao ci
  where upper(coalesce(ci.integration_provider, '')) = 'ORIZON'
    and coalesce(ci.versao_padrao, '4.03.00') in ('4.02.00', '4.03.00')
)
update public.convenios_integracao ci
set
  url_base = case
    when ci.url_base is null
      or lower(ci.url_base) like '%orizonbrasil.com.br%'
      or lower(ci.url_base) like '%orizon.com.br%'
      then format('https://%s:6281/', t.host)
    else ci.url_base
  end,
  url_lote_guias = case
    when ci.url_lote_guias is null
      or lower(ci.url_lote_guias) like '%orizonbrasil.com.br%'
      or lower(ci.url_lote_guias) like '%orizon.com.br%'
      then format('https://%s:6281/fature/tiss/v%s/tissLoteGuias', t.host, t.token)
    else ci.url_lote_guias
  end,
  url_status_protocolo = case
    when ci.url_status_protocolo is null
      or lower(ci.url_status_protocolo) like '%orizonbrasil.com.br%'
      or lower(ci.url_status_protocolo) like '%orizon.com.br%'
      then format('https://%s:6281/fature/tiss/v%s/tissSolicitacaoStatusProtocolo', t.host, t.token)
    else ci.url_status_protocolo
  end,
  url_cancelamento = case
    when ci.url_cancelamento is null
      or lower(ci.url_cancelamento) like '%orizonbrasil.com.br%'
      or lower(ci.url_cancelamento) like '%orizon.com.br%'
      then format('https://%s:6281/tiss/v%s/tissCancelaGuia', t.host, t.token)
    else ci.url_cancelamento
  end,
  url_comprovante = case
    when ci.url_comprovante is null
      or lower(ci.url_comprovante) like '%orizonbrasil.com.br%'
      or lower(ci.url_comprovante) like '%orizon.com.br%'
      then case when t.ambiente = 'PRODUCTION'
        then 'https://wsp.orizonbrasil.com.br:6290/gerapdf/wsGerarProtocolo'
        else 'https://wsp.hom.orizonbrasil.com.br:6280/wsGeraPDF/wsGerarProtocolo'
      end
    else ci.url_comprovante
  end,
  url_solicitacao_demonstrativo = case
    when ci.url_solicitacao_demonstrativo is null
      or lower(ci.url_solicitacao_demonstrativo) like '%orizonbrasil.com.br%'
      or lower(ci.url_solicitacao_demonstrativo) like '%orizon.com.br%'
      then case when t.ambiente = 'PRODUCTION'
        then format('https://%s:6281/tiss/v%s/tissSolicitaDemonstrativo', t.host, t.token)
        else format('https://%s:6281/fature/tiss/v%s/tissSolicitaDemonstrativo', t.host, t.token)
      end
    else ci.url_solicitacao_demonstrativo
  end,
  url_recurso_glosa = case
    when ci.url_recurso_glosa is null
      or lower(ci.url_recurso_glosa) like '%orizonbrasil.com.br%'
      or lower(ci.url_recurso_glosa) like '%orizon.com.br%'
      then format('https://%s:6281/tiss/v%s/tissEnviaRecursoGlosa', t.host, t.token)
    else ci.url_recurso_glosa
  end,
  url_status_recurso_glosa = case
    when ci.url_status_recurso_glosa is null
      or lower(ci.url_status_recurso_glosa) like '%orizonbrasil.com.br%'
      or lower(ci.url_status_recurso_glosa) like '%orizon.com.br%'
      then format('https://%s:6281/tiss/v%s/tissSolicitaStatusRecurso', t.host, t.token)
    else ci.url_status_recurso_glosa
  end,
  url_documentos = case
    when ci.url_documentos is null
      or lower(ci.url_documentos) like '%orizonbrasil.com.br%'
      or lower(ci.url_documentos) like '%orizon.com.br%'
      then case when t.ambiente = 'PRODUCTION'
        then format('https://tiss-documentos.orizon.com.br/EnvioDocumentosV%s.asmx', t.token)
        else format('https://tiss-hml-documentos.orizon.com.br/EnvioDocumentosV%s.asmx', t.token)
      end
    else ci.url_documentos
  end,
  -- Na Orizon o login/chave permanecem no cabeçalho TISS e o certificado é
  -- adicional, usado na autenticação cliente TLS. Não são alternativas.
  auth_type = 'BASIC',
  basic_auth_mode = 'TISS_HEADER',
  updated_at = now()
from target t
where ci.id = t.id;

-- Impede futuras edições da tela de transformar o certificado cliente em um
-- modo de autenticação excludente. O PFX/P12/PEM permanece em certificado_base64,
-- enquanto auth_type BASIC mantém loginSenhaPrestador no cabeçalho TISS.
create or replace function private.normalize_orizon_authentication_mode()
returns trigger
language plpgsql
set search_path = pg_catalog, public, private
as $$
begin
  if upper(coalesce(new.integration_provider, '')) = 'ORIZON' then
    new.auth_type := 'BASIC';
    new.basic_auth_mode := 'TISS_HEADER';
  end if;
  return new;
end;
$$;

revoke all on function private.normalize_orizon_authentication_mode()
  from public, anon, authenticated;

drop trigger if exists trg_normalize_orizon_authentication_mode on public.convenios_integracao;
create trigger trg_normalize_orizon_authentication_mode
before insert or update of integration_provider, auth_type, basic_auth_mode, certificado_base64
on public.convenios_integracao
for each row execute function private.normalize_orizon_authentication_mode();

-- O manual Orizon exige certificado cliente mTLS previamente cadastrado.
-- Enquanto o certificado não existir, suspendemos somente a coleta automática
-- para evitar tentativas repetidas que terminam em reset de conexão.
update public.convenios_integracao ci
set
  sincronizacao_automatica = false,
  ultima_sincronizacao_status = 'aguardando_configuracao',
  ultima_sincronizacao_detalhes = jsonb_build_object(
    'configuracao',
    'Certificado digital cliente Orizon não configurado. Cadastre o PFX/P12/PEM e confirme o número de série com a Orizon antes de reativar a sincronização automática.'
  ),
  updated_at = now()
where upper(coalesce(ci.integration_provider, '')) = 'ORIZON'
  and ci.sincronizacao_automatica = true
  and nullif(btrim(coalesce(ci.certificado_base64, '')), '') is null;
