create or replace function private.enforce_orizon_v402_homolog_wsdl_endpoints()
returns trigger
language plpgsql
as $$
begin
  if upper(coalesce(new.integration_provider, '')) = 'ORIZON'
     and upper(coalesce(new.integration_environment, '')) = 'HOMOLOG'
     and coalesce(new.versao_padrao, '') = '4.02.00' then
    new.url_recurso_glosa := 'https://wsp-hom.orizonbrasil.com.br:6281/tiss/v40200/tissEnviaRecursoGlosa';
    new.url_status_recurso_glosa := 'https://wsp-hom.orizonbrasil.com.br:6281/tiss/v40200/tissSolicitaStatusRecurso';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_orizon_v402_homolog_wsdl_endpoints on public.convenios_integracao;
create trigger trg_enforce_orizon_v402_homolog_wsdl_endpoints
before insert or update on public.convenios_integracao
for each row execute function private.enforce_orizon_v402_homolog_wsdl_endpoints();
