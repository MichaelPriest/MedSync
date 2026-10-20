-- Nível mínimo de estoque configurável por unidade, com fallback ao catálogo global.
begin;

create table if not exists public.clinica_estoque_minimos_unidade (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  unidade_id uuid not null references public.unidades(id) on delete cascade,
  produto_id uuid not null references public.clinica_estoque_produtos(id) on delete cascade,
  estoque_minimo numeric(14,3) not null check (estoque_minimo >= 0),
  ativo boolean not null default true,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  updated_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint clinica_estoque_minimos_unidade_produto_unico unique (tenant_id, unidade_id, produto_id)
);
create index if not exists clinica_estoque_minimos_unidade_idx
  on public.clinica_estoque_minimos_unidade(tenant_id, unidade_id);
create index if not exists clinica_estoque_minimos_produto_idx
  on public.clinica_estoque_minimos_unidade(tenant_id, produto_id);
create index if not exists clinica_estoque_minimos_created_by_idx
  on public.clinica_estoque_minimos_unidade(created_by);
create index if not exists clinica_estoque_minimos_updated_by_idx
  on public.clinica_estoque_minimos_unidade(updated_by);

alter table public.clinica_estoque_minimos_unidade enable row level security;
drop policy if exists clinica_estoque_minimos_unidade_select_tenant on public.clinica_estoque_minimos_unidade;
create policy clinica_estoque_minimos_unidade_select_tenant
on public.clinica_estoque_minimos_unidade for select to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id = (select auth.uid())
    and coalesce(p.status,'ativo') = 'ativo'
    and p.tenant_id = clinica_estoque_minimos_unidade.tenant_id
));
revoke all on public.clinica_estoque_minimos_unidade from anon, authenticated;
grant select on public.clinica_estoque_minimos_unidade to authenticated;

drop trigger if exists trg_auditoria_clinica_estoque_minimos_unidade on public.clinica_estoque_minimos_unidade;
create trigger trg_auditoria_clinica_estoque_minimos_unidade
after insert or update or delete on public.clinica_estoque_minimos_unidade
for each row execute function private.clinica_financeiro_registrar_auditoria();

create or replace function public.clinica_estoque_definir_minimo_unidade(
  p_tenant_id uuid,
  p_unidade_id uuid,
  p_produto_id uuid,
  p_estoque_minimo numeric,
  p_ativo boolean default true
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
begin
  if v_uid is null then raise exception 'Autenticação obrigatória.' using errcode = '42501'; end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = v_uid and p.tenant_id = p_tenant_id and p.role = 'admin_grupo' and coalesce(p.status,'ativo') = 'ativo'
  ) then
    raise exception 'Somente administrador do grupo pode configurar mínimos por unidade.' using errcode = '42501';
  end if;
  if p_estoque_minimo is null or p_estoque_minimo < 0 then
    raise exception 'O estoque mínimo deve ser maior ou igual a zero.' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.unidades u where u.id = p_unidade_id and u.tenant_id = p_tenant_id
  ) then
    raise exception 'Unidade inválida para a organização.' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.clinica_estoque_produtos p where p.id = p_produto_id and p.tenant_id = p_tenant_id and p.ativo
  ) then
    raise exception 'Produto inválido, inativo ou de outra organização.' using errcode = '23514';
  end if;

  insert into public.clinica_estoque_minimos_unidade(
    tenant_id, unidade_id, produto_id, estoque_minimo, ativo, created_by, updated_by, updated_at
  ) values (
    p_tenant_id, p_unidade_id, p_produto_id, p_estoque_minimo, coalesce(p_ativo,true), v_uid, v_uid, now()
  )
  on conflict (tenant_id, unidade_id, produto_id) do update
    set estoque_minimo = excluded.estoque_minimo,
        ativo = excluded.ativo,
        updated_by = v_uid,
        updated_at = now()
  returning id into v_id;
  return v_id;
end $$;

revoke all on function public.clinica_estoque_definir_minimo_unidade(uuid,uuid,uuid,numeric,boolean) from public, anon;
grant execute on function public.clinica_estoque_definir_minimo_unidade(uuid,uuid,uuid,numeric,boolean) to authenticated;

comment on table public.clinica_estoque_minimos_unidade is 'Níveis mínimos de estoque por produto e unidade, com fallback ao catálogo global.';
comment on function public.clinica_estoque_definir_minimo_unidade(uuid,uuid,uuid,numeric,boolean)
is 'Configura o estoque mínimo por unidade; somente admin_grupo pode alterar a política.';

commit;
