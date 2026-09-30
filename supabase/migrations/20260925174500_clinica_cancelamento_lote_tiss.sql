-- MedSync Clínica — cancelamento auditável de lote TISS ainda não transmitido.

alter table public.clinica_lotes_tiss
  add column if not exists cancelado_em timestamptz,
  add column if not exists cancelado_por uuid references auth.users(id),
  add column if not exists motivo_cancelamento text;

create or replace function public.cancelar_lote_clinica_tiss(
  p_lote_id uuid,
  p_motivo text default null
)
returns public.clinica_lotes_tiss
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
declare
  v_tenant_id uuid;
  v_lote public.clinica_lotes_tiss%rowtype;
begin
  select p.tenant_id
    into v_tenant_id
  from public.profiles p
  where p.id = (select auth.uid())
    and coalesce(p.status, 'ativo') = 'ativo';

  if v_tenant_id is null then
    raise exception 'Perfil ativo sem organização vinculada.' using errcode = '42501';
  end if;

  select *
    into v_lote
  from public.clinica_lotes_tiss
  where id = p_lote_id
    and tenant_id = v_tenant_id
  for update;

  if not found then
    raise exception 'Lote TISS não encontrado.' using errcode = 'P0002';
  end if;

  if v_lote.status = 'cancelado' then
    return v_lote;
  end if;

  if v_lote.status not in ('rascunho', 'pronto_envio') then
    raise exception 'Somente lotes ainda não transmitidos podem ser cancelados diretamente. Para lote enviado/protocolado, use o fluxo de cancelamento junto à operadora.'
      using errcode = '22023';
  end if;

  update public.clinica_guias_tiss g
     set status = 'pronta_envio',
         numero_lote = null,
         updated_at = now()
   where g.tenant_id = v_tenant_id
     and exists (
       select 1
       from public.clinica_lote_guias lg
       where lg.tenant_id = v_tenant_id
         and lg.lote_id = v_lote.id
         and lg.guia_id = g.id
     )
     and g.status = 'em_lote';

  update public.clinica_lotes_tiss
     set status = 'cancelado',
         cancelado_em = now(),
         cancelado_por = (select auth.uid()),
         motivo_cancelamento = nullif(btrim(coalesce(p_motivo, '')), ''),
         updated_at = now()
   where id = v_lote.id
     and tenant_id = v_tenant_id
  returning * into v_lote;

  return v_lote;
end;
$$;

revoke all on function public.cancelar_lote_clinica_tiss(uuid, text) from public, anon;
grant execute on function public.cancelar_lote_clinica_tiss(uuid, text) to authenticated;

comment on function public.cancelar_lote_clinica_tiss(uuid, text) is
  'Cancela lote TISS ainda não transmitido, preserva o lote/vínculos para auditoria e devolve as guias para pronta_envio.';
