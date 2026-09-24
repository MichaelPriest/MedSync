-- Lotes clinicos TISS: agrupamento atomico das guias antes do envio ao webservice.

alter table public.clinica_guias_tiss
  drop constraint if exists clinica_guias_tiss_status_check;

alter table public.clinica_guias_tiss
  add constraint clinica_guias_tiss_status_check
  check (status in ('rascunho','pendencia','pronta_envio','em_lote','enviada','protocolada','processada','cancelada'));

create table if not exists public.clinica_lotes_tiss (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  unidade_id uuid references public.unidades(id) on delete set null,
  convenio_id uuid not null references public.convenios(id) on delete restrict,
  numero_lote text not null,
  competencia varchar(7) not null,
  versao_tiss text not null,
  status text not null default 'pronto_envio'
    check (status in ('rascunho','pronto_envio','enviado','protocolado','processado','rejeitado','cancelado')),
  quantidade_guias integer not null default 0 check (quantidade_guias >= 0),
  valor_total numeric(14,2) not null default 0 check (valor_total >= 0),
  protocolo text,
  data_envio timestamptz,
  xml_enviado text,
  resposta_tiss jsonb not null default '{}'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint clinica_lotes_tiss_numero_unique unique (tenant_id, convenio_id, numero_lote)
);

create index if not exists clinica_lotes_tiss_fila_idx
  on public.clinica_lotes_tiss (tenant_id, unidade_id, convenio_id, status, created_at desc);

create table if not exists public.clinica_lote_guias (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  lote_id uuid not null references public.clinica_lotes_tiss(id) on delete cascade,
  guia_id uuid not null references public.clinica_guias_tiss(id) on delete restrict,
  valor_guia numeric(14,2) not null default 0,
  versao_tiss text not null,
  tipo_guia text not null,
  created_at timestamptz not null default now(),
  constraint clinica_lote_guias_unique unique (lote_id, guia_id)
);

create index if not exists clinica_lote_guias_guia_idx
  on public.clinica_lote_guias (tenant_id, guia_id);

alter table public.clinica_lotes_tiss enable row level security;
alter table public.clinica_lote_guias enable row level security;

drop policy if exists clinica_lotes_tiss_select_tenant on public.clinica_lotes_tiss;
create policy clinica_lotes_tiss_select_tenant on public.clinica_lotes_tiss
for select to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and coalesce(p.status, 'ativo') = 'ativo'
    and p.tenant_id = clinica_lotes_tiss.tenant_id
));

drop policy if exists clinica_lotes_tiss_insert_tenant on public.clinica_lotes_tiss;
create policy clinica_lotes_tiss_insert_tenant on public.clinica_lotes_tiss
for insert to authenticated
with check (exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and coalesce(p.status, 'ativo') = 'ativo'
    and p.tenant_id = clinica_lotes_tiss.tenant_id
));

drop policy if exists clinica_lotes_tiss_update_tenant on public.clinica_lotes_tiss;
create policy clinica_lotes_tiss_update_tenant on public.clinica_lotes_tiss
for update to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and coalesce(p.status, 'ativo') = 'ativo'
    and p.tenant_id = clinica_lotes_tiss.tenant_id
))
with check (exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and coalesce(p.status, 'ativo') = 'ativo'
    and p.tenant_id = clinica_lotes_tiss.tenant_id
));

drop policy if exists clinica_lote_guias_select_tenant on public.clinica_lote_guias;
create policy clinica_lote_guias_select_tenant on public.clinica_lote_guias
for select to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and coalesce(p.status, 'ativo') = 'ativo'
    and p.tenant_id = clinica_lote_guias.tenant_id
));

drop policy if exists clinica_lote_guias_insert_tenant on public.clinica_lote_guias;
create policy clinica_lote_guias_insert_tenant on public.clinica_lote_guias
for insert to authenticated
with check (exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and coalesce(p.status, 'ativo') = 'ativo'
    and p.tenant_id = clinica_lote_guias.tenant_id
));

revoke all on table public.clinica_lotes_tiss from anon;
revoke all on table public.clinica_lote_guias from anon;
revoke truncate, references, trigger on table public.clinica_lotes_tiss from authenticated;
revoke truncate, references, trigger on table public.clinica_lote_guias from authenticated;
grant select, insert, update on table public.clinica_lotes_tiss to authenticated;
grant select, insert on table public.clinica_lote_guias to authenticated;

create or replace function public.criar_lote_clinica_tiss(p_guia_ids uuid[])
returns public.clinica_lotes_tiss
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_tenant_id uuid;
  v_primeira public.clinica_guias_tiss%rowtype;
  v_lote public.clinica_lotes_tiss%rowtype;
  v_total integer;
  v_validas integer;
  v_numero_lote text;
begin
  select p.tenant_id into v_tenant_id
  from public.profiles p
  where p.id = auth.uid()
    and coalesce(p.status, 'ativo') = 'ativo';

  if v_tenant_id is null then
    raise exception 'Perfil ativo sem organização vinculada.' using errcode = '42501';
  end if;

  select count(distinct guia_id) into v_total
  from unnest(coalesce(p_guia_ids, array[]::uuid[])) as u(guia_id);

  if v_total = 0 then
    raise exception 'Selecione ao menos uma guia para formar o lote.' using errcode = '22023';
  end if;

  select g.* into v_primeira
  from public.clinica_guias_tiss g
  where g.tenant_id = v_tenant_id
    and g.id = any(p_guia_ids)
  order by g.created_at
  limit 1;

  if not found then
    raise exception 'Nenhuma guia válida encontrada.' using errcode = '22023';
  end if;

  select count(*) into v_validas
  from public.clinica_guias_tiss g
  where g.tenant_id = v_tenant_id
    and g.id = any(p_guia_ids)
    and g.status = 'pronta_envio'
    and g.convenio_id = v_primeira.convenio_id
    and g.unidade_id is not distinct from v_primeira.unidade_id
    and g.versao_tiss = v_primeira.versao_tiss;

  if v_validas <> v_total then
    raise exception 'O lote só pode conter guias prontas da mesma operadora, unidade e versão TISS.' using errcode = '22023';
  end if;

  if exists (
    select 1
    from public.clinica_lote_guias lg
    join public.clinica_lotes_tiss l on l.id = lg.lote_id
    where lg.tenant_id = v_tenant_id
      and lg.guia_id = any(p_guia_ids)
      and l.status not in ('cancelado','rejeitado')
  ) then
    raise exception 'Uma ou mais guias já pertencem a outro lote ativo.' using errcode = '23505';
  end if;

  v_numero_lote := lpad(
    ((floor(extract(epoch from clock_timestamp()) * 1000)::bigint % 1000000000000))::text,
    12,
    '0'
  );

  insert into public.clinica_lotes_tiss (
    tenant_id, unidade_id, convenio_id, numero_lote, competencia, versao_tiss,
    status, quantidade_guias, valor_total
  )
  select
    v_tenant_id,
    v_primeira.unidade_id,
    v_primeira.convenio_id,
    v_numero_lote,
    to_char(current_date, 'YYYY-MM'),
    v_primeira.versao_tiss,
    'pronto_envio',
    count(*),
    coalesce(sum(g.valor_total), 0)
  from public.clinica_guias_tiss g
  where g.tenant_id = v_tenant_id and g.id = any(p_guia_ids)
  returning * into v_lote;

  insert into public.clinica_lote_guias (
    tenant_id, lote_id, guia_id, valor_guia, versao_tiss, tipo_guia
  )
  select
    v_tenant_id, v_lote.id, g.id, g.valor_total, g.versao_tiss, g.tipo_guia
  from public.clinica_guias_tiss g
  where g.tenant_id = v_tenant_id and g.id = any(p_guia_ids);

  update public.clinica_guias_tiss
     set status = 'em_lote',
         numero_lote = v_lote.numero_lote,
         updated_at = now()
   where tenant_id = v_tenant_id
     and id = any(p_guia_ids);

  return v_lote;
end;
$$;

revoke all on function public.criar_lote_clinica_tiss(uuid[]) from public, anon;
grant execute on function public.criar_lote_clinica_tiss(uuid[]) to authenticated;

comment on table public.clinica_lotes_tiss is
  'Lote de faturamento originado na clinica, anterior ao protocolo/retorno financeiro. Nao depende de conciliacao preexistente.';
