create table if not exists public.bank_match_audit (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  movimento_id uuid not null references public.bank_movements(id) on delete cascade,
  conciliacao_id uuid references public.conciliacoes(id) on delete restrict,
  decisao text not null check (decisao in ('sugerido','revisao_manual','confirmado_vinculo','rejeitado')),
  score numeric(6,2),
  motivos jsonb not null default '[]'::jsonb,
  observacao text,
  actor_id uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists bank_match_audit_tenant_created_idx
  on public.bank_match_audit(tenant_id, created_at desc);
create index if not exists bank_match_audit_movimento_idx
  on public.bank_match_audit(movimento_id, created_at desc);

alter table public.bank_match_audit enable row level security;

create policy "bank_match_audit_select_tenant" on public.bank_match_audit
for select to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id = auth.uid()
    and coalesce(p.status, 'ativo') = 'ativo'
    and p.tenant_id = bank_match_audit.tenant_id
));

create policy "bank_match_audit_insert_tenant" on public.bank_match_audit
for insert to authenticated
with check (exists (
  select 1 from public.profiles p
  where p.id = auth.uid()
    and coalesce(p.status, 'ativo') = 'ativo'
    and p.tenant_id = bank_match_audit.tenant_id
));

create or replace function public.register_bank_match_decision(
  p_tenant_id uuid,
  p_movimento_id uuid,
  p_conciliacao_id uuid,
  p_status text,
  p_score numeric default null,
  p_motivos jsonb default '[]'::jsonb,
  p_observacao text default null
)
returns public.bank_match_decisions
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_decision public.bank_match_decisions;
  v_actor uuid := auth.uid();
begin
  if p_status not in ('sugerido','revisao_manual','confirmado_vinculo','rejeitado') then
    raise exception 'Status de decisão bancária inválido';
  end if;

  if not exists (
    select 1
    from public.bank_movements bm
    where bm.id = p_movimento_id
      and bm.tenant_id = p_tenant_id
  ) then
    raise exception 'Movimento bancário não encontrado no tenant';
  end if;

  if p_conciliacao_id is not null and not exists (
    select 1
    from public.conciliacoes c
    where c.id = p_conciliacao_id
      and c.tenant_id = p_tenant_id
  ) then
    raise exception 'Conciliação não encontrada no tenant';
  end if;

  insert into public.bank_match_decisions (
    tenant_id, movimento_id, conciliacao_id, status, score, motivos, observacao,
    decidido_por, decidido_em, updated_at
  ) values (
    p_tenant_id,
    p_movimento_id,
    case when p_status = 'rejeitado' then null else p_conciliacao_id end,
    p_status,
    p_score,
    coalesce(p_motivos, '[]'::jsonb),
    p_observacao,
    v_actor,
    case when p_status in ('confirmado_vinculo','rejeitado') then now() else null end,
    now()
  )
  on conflict (movimento_id) do update set
    conciliacao_id = excluded.conciliacao_id,
    status = excluded.status,
    score = excluded.score,
    motivos = excluded.motivos,
    observacao = excluded.observacao,
    decidido_por = excluded.decidido_por,
    decidido_em = excluded.decidido_em,
    updated_at = now()
  returning * into v_decision;

  insert into public.bank_match_audit (
    tenant_id, movimento_id, conciliacao_id, decisao, score, motivos, observacao, actor_id
  ) values (
    p_tenant_id,
    p_movimento_id,
    case when p_status = 'rejeitado' then null else p_conciliacao_id end,
    p_status,
    p_score,
    coalesce(p_motivos, '[]'::jsonb),
    p_observacao,
    v_actor
  );

  return v_decision;
end;
$$;

grant execute on function public.register_bank_match_decision(uuid,uuid,uuid,text,numeric,jsonb,text) to authenticated;

comment on table public.bank_match_audit is 'Trilha append-only das decisões de vínculo bancário; não representa confirmação de pagamento.';
comment on function public.register_bank_match_decision is 'Registra vínculo e auditoria atomicamente sem alterar campos financeiros da conciliação.';
