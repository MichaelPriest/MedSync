-- MedSync Clinica — modo de envio TISS por convenio e trilha de portal/XML.

alter table public.clinica_convenio_configuracoes
  add column if not exists tiss_modo_envio text not null default 'webservice',
  add column if not exists tiss_importar_retorno_xml boolean not null default true,
  add column if not exists tiss_exigir_validacao_xml boolean not null default true;

alter table public.clinica_convenio_configuracoes
  drop constraint if exists clinica_convenio_configuracoes_tiss_modo_envio_check;

alter table public.clinica_convenio_configuracoes
  add constraint clinica_convenio_configuracoes_tiss_modo_envio_check
  check (tiss_modo_envio in ('webservice','portal_xml'));

alter table public.clinica_lotes_tiss
  add column if not exists modo_envio text,
  add column if not exists xml_gerado_em timestamptz,
  add column if not exists portal_enviado_em timestamptz,
  add column if not exists portal_protocolo_registrado_em timestamptz;

alter table public.clinica_lotes_tiss
  drop constraint if exists clinica_lotes_tiss_modo_envio_check;

alter table public.clinica_lotes_tiss
  add constraint clinica_lotes_tiss_modo_envio_check
  check (modo_envio is null or modo_envio in ('webservice','portal_xml'));

create or replace function public.clinica_registrar_envio_portal_tiss(
  p_tenant_id uuid,
  p_lote_id uuid,
  p_protocolo text,
  p_data_envio timestamptz default now()
)
returns public.clinica_lotes_tiss
language plpgsql
security invoker
set search_path = public, pg_catalog
as $fn$
declare
  v_lote public.clinica_lotes_tiss%rowtype;
begin
  select *
    into v_lote
    from public.clinica_lotes_tiss l
   where l.id = p_lote_id
     and l.tenant_id = p_tenant_id
   for update;

  if not found then
    raise exception 'LOTE_CLINICO_NAO_ENCONTRADO' using errcode='P0002';
  end if;

  if coalesce(nullif(btrim(p_protocolo), ''), '') = '' then
    raise exception 'PROTOCOLO_OBRIGATORIO' using errcode='22023';
  end if;

  update public.clinica_lotes_tiss
     set modo_envio = 'portal_xml',
         protocolo = btrim(p_protocolo),
         data_envio = coalesce(p_data_envio, now()),
         portal_enviado_em = coalesce(p_data_envio, now()),
         portal_protocolo_registrado_em = now(),
         status = 'protocolado',
         updated_at = now()
   where id = p_lote_id
     and tenant_id = p_tenant_id
  returning * into v_lote;

  update public.clinica_guias_tiss g
     set protocolo = v_lote.protocolo,
         status = 'protocolada',
         updated_at = now()
   where g.tenant_id = p_tenant_id
     and exists (
       select 1
       from public.clinica_lote_guias lg
       where lg.tenant_id = p_tenant_id
         and lg.lote_id = p_lote_id
         and lg.guia_id = g.id
     );

  return v_lote;
end
$fn$;

revoke all on function public.clinica_registrar_envio_portal_tiss(uuid, uuid, text, timestamptz)
  from public, anon;
grant execute on function public.clinica_registrar_envio_portal_tiss(uuid, uuid, text, timestamptz)
  to authenticated;

comment on column public.clinica_convenio_configuracoes.tiss_modo_envio is
  'Canal de transmissao TISS do convenio: WebService automatico ou Portal/XML.';
comment on function public.clinica_registrar_envio_portal_tiss(uuid, uuid, text, timestamptz) is
  'Registra protocolo de lote enviado manualmente pelo portal da operadora e propaga o protocolo para as guias clinicas.';
