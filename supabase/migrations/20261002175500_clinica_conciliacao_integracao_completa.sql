-- Completa a ponte Clínica <-> Conciliação sem contabilizar pré-envios.

create or replace function private.clinica_vincular_lote_financeiro_conciliacao(
  p_conciliacao_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_conc public.conciliacoes%rowtype;
  v_lote_id uuid;
begin
  select c.* into v_conc
  from public.conciliacoes c
  where c.id = p_conciliacao_id;

  if not found or coalesce(v_conc.metadata->>'origem', '') <> 'medsync_clinica' then
    return;
  end if;

  begin
    v_lote_id := nullif(v_conc.metadata->>'clinica_lote_id', '')::uuid;
  exception when others then
    v_lote_id := null;
  end;

  if v_lote_id is null then return; end if;

  update public.clinica_lotes_tiss l
  set metadata = coalesce(l.metadata, '{}'::jsonb)
      || jsonb_build_object('conciliacao_id', v_conc.id, 'conciliacao_integrada', true),
      updated_at = now()
  where l.id = v_lote_id
    and l.tenant_id = v_conc.tenant_id
    and (
      (coalesce(l.metadata, '{}'::jsonb)->>'conciliacao_id') is distinct from v_conc.id::text
      or coalesce((coalesce(l.metadata, '{}'::jsonb)->>'conciliacao_integrada')::boolean, false) = false
    );

  update public.clinica_financeiro_titulos t
  set conciliacao_id = v_conc.id,
      metadata = coalesce(t.metadata, '{}'::jsonb)
        || jsonb_build_object('conciliacao_id', v_conc.id, 'origem_conciliacao', 'medsync_clinica'),
      updated_at = now()
  where t.tenant_id = v_conc.tenant_id
    and t.origem = 'lote_tiss'
    and t.origem_id = v_lote_id
    and t.status <> 'cancelado'
    and t.conciliacao_id is distinct from v_conc.id;
end
$$;

revoke all on function private.clinica_vincular_lote_financeiro_conciliacao(uuid)
from public, anon, authenticated;

create or replace function private.trg_clinica_vincular_conciliacao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if pg_trigger_depth() > 1 then return new; end if;
  perform private.clinica_vincular_lote_financeiro_conciliacao(new.id);
  return new;
end
$$;

revoke all on function private.trg_clinica_vincular_conciliacao()
from public, anon, authenticated;

drop trigger if exists trg_clinica_vincular_conciliacao on public.conciliacoes;
create trigger trg_clinica_vincular_conciliacao
after insert or update of metadata, numero_lote, status, protocolo
on public.conciliacoes
for each row execute function private.trg_clinica_vincular_conciliacao();

create or replace function private.trg_clinica_financeiro_resolver_conciliacao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_conciliacao_id uuid;
begin
  if new.origem <> 'lote_tiss' or new.origem_id is null or new.conciliacao_id is not null then
    return new;
  end if;

  select c.id into v_conciliacao_id
  from public.conciliacoes c
  where c.tenant_id = new.tenant_id
    and c.metadata->>'origem' = 'medsync_clinica'
    and c.metadata->>'clinica_lote_id' = new.origem_id::text
  order by c.created_at desc
  limit 1;

  if v_conciliacao_id is not null then
    new.conciliacao_id := v_conciliacao_id;
    new.metadata := coalesce(new.metadata, '{}'::jsonb)
      || jsonb_build_object('conciliacao_id', v_conciliacao_id, 'origem_conciliacao', 'medsync_clinica');
  end if;

  return new;
end
$$;

revoke all on function private.trg_clinica_financeiro_resolver_conciliacao()
from public, anon, authenticated;

drop trigger if exists trg_clinica_financeiro_resolver_conciliacao
on public.clinica_financeiro_titulos;

create trigger trg_clinica_financeiro_resolver_conciliacao
before insert or update of origem, origem_id, conciliacao_id
on public.clinica_financeiro_titulos
for each row execute function private.trg_clinica_financeiro_resolver_conciliacao();

do $$
declare r record;
begin
  for r in
    select c.id
    from public.conciliacoes c
    where c.metadata->>'origem' = 'medsync_clinica'
      and nullif(c.metadata->>'clinica_lote_id', '') is not null
  loop
    perform private.clinica_vincular_lote_financeiro_conciliacao(r.id);
  end loop;
end
$$;
