-- Fila clínica integrada: recepção, triagem, atendimento médico e painel de chamada.
begin;

create table if not exists public.clinica_fila_chamadas (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  unidade_id uuid references public.unidades(id) on delete set null,
  paciente_id uuid not null references public.clinica_pacientes(id) on delete restrict,
  agenda_id uuid references public.clinica_agenda(id) on delete set null,
  atendimento_id uuid references public.clinica_atendimentos(id) on delete set null,
  numero_chamada bigint generated always as identity unique,
  etapa text not null default 'triagem'
    check (etapa in ('triagem','medico')),
  status text not null default 'aguardando_triagem'
    check (status in ('aguardando_triagem','chamado_triagem','em_triagem','aguardando_medico','chamado_medico','em_atendimento','concluido','cancelado')),
  prioridade text not null default 'normal'
    check (prioridade in ('normal','preferencial','urgente')),
  sala_nome text,
  observacao_operacional text,
  chamado_em timestamptz,
  chamado_por uuid references auth.users(id) on delete set null,
  iniciado_em timestamptz,
  iniciado_por uuid references auth.users(id) on delete set null,
  concluido_em timestamptz,
  concluido_por uuid references auth.users(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists clinica_fila_chamadas_tenant_status_idx
  on public.clinica_fila_chamadas (tenant_id, unidade_id, status, created_at);
create index if not exists clinica_fila_chamadas_etapa_status_idx
  on public.clinica_fila_chamadas (tenant_id, etapa, status, created_at);
create index if not exists clinica_fila_chamadas_paciente_idx
  on public.clinica_fila_chamadas (tenant_id, paciente_id, created_at desc);

-- Impede que a mesma pessoa seja inserida duas vezes na fila ativa da mesma unidade.
create unique index if not exists clinica_fila_chamadas_ativa_paciente_uidx
  on public.clinica_fila_chamadas (tenant_id, coalesce(unidade_id, '00000000-0000-0000-0000-000000000000'::uuid), paciente_id)
  where status not in ('concluido','cancelado');

alter table public.clinica_fila_chamadas enable row level security;
drop policy if exists clinica_fila_chamadas_select_tenant on public.clinica_fila_chamadas;
drop policy if exists clinica_fila_chamadas_insert_tenant on public.clinica_fila_chamadas;
drop policy if exists clinica_fila_chamadas_update_tenant on public.clinica_fila_chamadas;
drop policy if exists clinica_fila_chamadas_delete_tenant on public.clinica_fila_chamadas;

create policy clinica_fila_chamadas_select_tenant on public.clinica_fila_chamadas
for select to authenticated using (exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and coalesce(p.status, 'ativo') = 'ativo'
    and p.tenant_id = clinica_fila_chamadas.tenant_id
));
create policy clinica_fila_chamadas_insert_tenant on public.clinica_fila_chamadas
for insert to authenticated with check (exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and coalesce(p.status, 'ativo') = 'ativo'
    and p.tenant_id = clinica_fila_chamadas.tenant_id
));
create policy clinica_fila_chamadas_update_tenant on public.clinica_fila_chamadas
for update to authenticated using (exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and coalesce(p.status, 'ativo') = 'ativo'
    and p.tenant_id = clinica_fila_chamadas.tenant_id
)) with check (exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and coalesce(p.status, 'ativo') = 'ativo'
    and p.tenant_id = clinica_fila_chamadas.tenant_id
));
revoke all on table public.clinica_fila_chamadas from anon;
revoke truncate, references, trigger on table public.clinica_fila_chamadas from authenticated;
grant select, insert, update on table public.clinica_fila_chamadas to authenticated;

create or replace function public.clinica_fila_chamadas_touch_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.clinica_fila_chamadas_touch_updated_at() from public, anon, authenticated;
drop trigger if exists trg_clinica_fila_chamadas_updated_at on public.clinica_fila_chamadas;
create trigger trg_clinica_fila_chamadas_updated_at
before update on public.clinica_fila_chamadas
for each row execute function public.clinica_fila_chamadas_touch_updated_at();


-- Garante que referências operacionais não cruzem tenant/paciente, mesmo em chamadas diretas à API.
create or replace function public.clinica_fila_chamadas_validar_referencias()
returns trigger language plpgsql set search_path = public as $$
begin
  if not exists (
    select 1 from public.clinica_pacientes p
    where p.id = new.paciente_id and p.tenant_id = new.tenant_id
  ) then
    raise exception 'FILA_PACIENTE_FORA_DO_TENANT';
  end if;

  if new.unidade_id is not null and not exists (
    select 1 from public.unidades u
    where u.id = new.unidade_id and u.tenant_id = new.tenant_id
  ) then
    raise exception 'FILA_UNIDADE_FORA_DO_TENANT';
  end if;

  if new.agenda_id is not null and not exists (
    select 1 from public.clinica_agenda a
    where a.id = new.agenda_id and a.tenant_id = new.tenant_id
      and a.paciente_id = new.paciente_id
  ) then
    raise exception 'FILA_AGENDA_INCOMPATIVEL';
  end if;

  if new.atendimento_id is not null and not exists (
    select 1 from public.clinica_atendimentos a
    where a.id = new.atendimento_id and a.tenant_id = new.tenant_id
      and a.paciente_id = new.paciente_id
  ) then
    raise exception 'FILA_ATENDIMENTO_INCOMPATIVEL';
  end if;
  return new;
end;
$$;
revoke all on function public.clinica_fila_chamadas_validar_referencias() from public, anon, authenticated;
drop trigger if exists trg_clinica_fila_chamadas_validar_referencias on public.clinica_fila_chamadas;
create trigger trg_clinica_fila_chamadas_validar_referencias
before insert or update on public.clinica_fila_chamadas
for each row execute function public.clinica_fila_chamadas_validar_referencias();

comment on table public.clinica_fila_chamadas is
  'Fila operacional compartilhada da clínica; não substitui prontuário, triagem clínica nem registro de atendimento.';
commit;
