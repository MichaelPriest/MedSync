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
