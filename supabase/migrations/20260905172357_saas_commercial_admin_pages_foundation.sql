create table if not exists public.saas_leads (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  email text not null,
  telefone text,
  empresa text,
  cargo text,
  tamanho_operacao text,
  mensagem text,
  origem text not null default 'manual',
  status text not null default 'novo',
  plano_interesse text,
  assigned_to uuid references public.profiles(id) on delete set null,
  utm jsonb not null default '{}'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint saas_leads_status_check check (status in ('novo','contatado','qualificado','proposta','convertido','perdido'))
);

create index if not exists idx_saas_leads_status_created_at on public.saas_leads(status, created_at desc);
create index if not exists idx_saas_leads_email on public.saas_leads(lower(email));

alter table public.saas_leads enable row level security;
revoke all on table public.saas_leads from public, anon, authenticated;
grant select, insert, update, delete on table public.saas_leads to authenticated;

drop policy if exists saas_leads_select_platform on public.saas_leads;
drop policy if exists saas_leads_insert_platform on public.saas_leads;
drop policy if exists saas_leads_update_platform on public.saas_leads;
drop policy if exists saas_leads_delete_platform on public.saas_leads;

create policy saas_leads_select_platform on public.saas_leads for select to authenticated using ((select private.is_platform_admin()));
create policy saas_leads_insert_platform on public.saas_leads for insert to authenticated with check ((select private.is_platform_admin()));
create policy saas_leads_update_platform on public.saas_leads for update to authenticated using ((select private.is_platform_admin())) with check ((select private.is_platform_admin()));
create policy saas_leads_delete_platform on public.saas_leads for delete to authenticated using ((select private.is_platform_admin()));

create or replace function public.platform_admin_list()
returns table (
  user_id uuid,
  nome_completo text,
  email text,
  tenant_id uuid,
  tenant_nome text,
  active boolean,
  created_at timestamptz,
  created_by uuid,
  notes text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_admin() then
    raise exception 'Acesso restrito a administradores da plataforma.' using errcode = '42501';
  end if;

  return query
  select pa.user_id,
         p.nome_completo::text,
         p.email::text,
         p.tenant_id,
         t.nome::text,
         pa.active,
         pa.created_at,
         pa.created_by,
         pa.notes
  from private.platform_admins pa
  left join public.profiles p on p.id = pa.user_id
  left join public.tenants t on t.id = p.tenant_id
  order by pa.active desc, pa.created_at asc;
end;
$$;

revoke all on function public.platform_admin_list() from public, anon;
grant execute on function public.platform_admin_list() to authenticated;

create or replace function public.platform_admin_set(
  p_user_id uuid,
  p_active boolean default true,
  p_notes text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_admin() then
    raise exception 'Acesso restrito a administradores da plataforma.' using errcode = '42501';
  end if;

  if p_user_id is null then
    raise exception 'Usuário é obrigatório.' using errcode = '22004';
  end if;

  if p_user_id = (select auth.uid()) and p_active = false then
    raise exception 'Não é permitido desativar o próprio acesso de administrador da plataforma.' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = p_user_id and coalesce(p.status, 'ativo') = 'ativo'
  ) then
    raise exception 'O usuário informado não possui perfil ativo.' using errcode = '22023';
  end if;

  insert into private.platform_admins(user_id, active, created_by, notes)
  values (p_user_id, p_active, (select auth.uid()), nullif(trim(p_notes), ''))
  on conflict (user_id) do update set
    active = excluded.active,
    notes = coalesce(excluded.notes, private.platform_admins.notes);
end;
$$;

revoke all on function public.platform_admin_set(uuid, boolean, text) from public, anon;
grant execute on function public.platform_admin_set(uuid, boolean, text) to authenticated;

create or replace function public.platform_billing_events(
  p_limit integer default 100,
  p_status text default null
)
returns table (
  id uuid,
  provider text,
  external_event_id text,
  event_type text,
  status text,
  attempts integer,
  processed_at timestamptz,
  last_error text,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_admin() then
    raise exception 'Acesso restrito a administradores da plataforma.' using errcode = '42501';
  end if;

  return query
  select e.id, e.provider, e.external_event_id, e.event_type, e.status,
         e.attempts, e.processed_at, e.last_error, e.created_at, e.updated_at
  from public.billing_webhook_events e
  where p_status is null or e.status = p_status
  order by e.created_at desc
  limit greatest(1, least(coalesce(p_limit, 100), 500));
end;
$$;

revoke all on function public.platform_billing_events(integer, text) from public, anon;
grant execute on function public.platform_billing_events(integer, text) to authenticated;
