-- Alinha a autenticação Orizon/Fature aos manuais oficiais TISS 4.02/4.03.
-- O modo padrão é Login + Chave de Transmissão no cabeçalho TISS; certificado
-- digital é uma alternativa quando previamente homologada com a Orizon.
-- Não ativa sincronização automática e não altera qualquer dado financeiro.

create or replace function private.normalize_orizon_authentication_mode()
returns trigger
language plpgsql
set search_path = pg_catalog, public, private
as $$
begin
  if upper(coalesce(new.integration_provider, '')) = 'ORIZON' then
    new.auth_type := case
      when upper(coalesce(new.auth_type, 'BASIC')) = 'CERTIFICATE' then 'CERTIFICATE'
      else 'BASIC'
    end;
    new.basic_auth_mode := 'TISS_HEADER';
  end if;
  return new;
end;
$$;

revoke all on function private.normalize_orizon_authentication_mode()
  from public, anon, authenticated;

-- Corrige somente o diagnóstico criado pela migração anterior que tratava o
-- certificado como obrigatório. Mantém a coleta automática desligada até que
-- o administrador execute um teste de leitura e reative conscientemente.
update public.convenios_integracao ci
set
  ultima_sincronizacao_status = case
    when upper(coalesce(ci.auth_type, 'BASIC')) = 'CERTIFICATE'
      and nullif(btrim(coalesce(ci.certificado_base64, '')), '') is not null
      then 'aguardando_teste'
    when upper(coalesce(ci.auth_type, 'BASIC')) = 'BASIC'
      and nullif(btrim(coalesce(ci.login, '')), '') is not null
      and nullif(btrim(coalesce(ci.senha, '')), '') is not null
      then 'aguardando_teste'
    else 'aguardando_configuracao'
  end,
  ultima_sincronizacao_detalhes = jsonb_build_object(
    'configuracao',
    case
      when upper(coalesce(ci.auth_type, 'BASIC')) = 'CERTIFICATE'
        and nullif(btrim(coalesce(ci.certificado_base64, '')), '') is not null
        then 'Certificado Digital configurado. Execute um teste de status somente leitura antes de reativar a sincronização automática.'
      when upper(coalesce(ci.auth_type, 'BASIC')) = 'BASIC'
        and nullif(btrim(coalesce(ci.login, '')), '') is not null
        and nullif(btrim(coalesce(ci.senha, '')), '') is not null
        then 'Login e Chave de Transmissão configurados. Execute um teste de status somente leitura antes de reativar a sincronização automática.'
      else 'Complete a credencial correspondente ao modo de autenticação Orizon selecionado.'
    end
  ),
  updated_at = now()
where upper(coalesce(ci.integration_provider, '')) = 'ORIZON'
  and ci.ultima_sincronizacao_status = 'aguardando_configuracao'
  and coalesce(ci.ultima_sincronizacao_detalhes->>'configuracao', '') ilike '%Certificado digital cliente Orizon não configurado%';
