-- Opt-in clinical authorization polling; existing integrations remain disabled.
alter table public.clinica_tiss_autorizacao_endpoints
 add column monitoramento_endpoint text check(monitoramento_endpoint is null or (length(monitoramento_endpoint)<=1000 and monitoramento_endpoint like 'https://%')),
 add column monitoramento_intervalo_minutos integer not null default 60 check(monitoramento_intervalo_minutos between 15 and 1440);

alter table public.clinica_tiss_autorizacao_envios
 add column monitoramento_proxima_consulta timestamptz not null default now(),
 add column monitoramento_ultima_tentativa timestamptz,
 add column monitoramento_estado text check(monitoramento_estado in ('consultando','sucesso','erro')),
 add column monitoramento_falhas integer not null default 0 check(monitoramento_falhas between 0 and 16);
create index clinica_tiss_autorizacao_monitoramento_idx
 on public.clinica_tiss_autorizacao_envios(tenant_id,convenio_id,unidade_id,ambiente,versao_tiss,monitoramento_proxima_consulta)
 where estado='solicitada';
-- The existing tables already have RLS and exclusive service_role grants.
-- No cron job is created; the existing authenticated TISS worker invokes the opt-in stage.

-- Fetch only due rows in enabled scopes; avoids N+1 scans across operators.
create function public.clinica_listar_monitoramento_previa_tiss()
returns setof public.clinica_tiss_autorizacao_envios
language sql stable security invoker set search_path=''
as $$
 select e.* from public.clinica_tiss_autorizacao_envios e
 join public.clinica_tiss_autorizacao_endpoints c
 on (c.tenant_id,c.convenio_id,c.unidade_id,c.ambiente,c.versao_tiss)=(e.tenant_id,e.convenio_id,e.unidade_id,e.ambiente,e.versao_tiss)
 where current_user='service_role' and e.estado='solicitada' and e.monitoramento_proxima_consulta<=now()
 and c.habilitado and c.monitoramento_endpoint is not null
 order by e.monitoramento_proxima_consulta,e.id limit 3
$$;
revoke all on function public.clinica_listar_monitoramento_previa_tiss() from public,anon,authenticated;
grant execute on function public.clinica_listar_monitoramento_previa_tiss() to service_role;
