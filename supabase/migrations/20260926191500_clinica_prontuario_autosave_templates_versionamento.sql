-- Prontuário: autosave privado, templates e versionamento de registros não assinados.

alter table public.clinica_prontuario_evolucoes
  add column if not exists versao integer not null default 1;

alter table public.clinica_anamneses
  add column if not exists versao integer not null default 1;

create table if not exists public.clinica_prontuario_rascunhos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  atendimento_id uuid not null references public.clinica_atendimentos(id) on delete cascade,
  paciente_id uuid references public.clinica_pacientes(id) on delete cascade,
  profissional_id uuid references public.clinica_profissionais(id) on delete set null,
  usuario_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  tipo_registro text not null check (tipo_registro in ('evolucao','anamnese')),
  chave text not null default 'novo',
  formato text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, atendimento_id, usuario_id, tipo_registro, chave)
);

create index if not exists clinica_prontuario_rascunhos_lookup_idx
  on public.clinica_prontuario_rascunhos
  (tenant_id, atendimento_id, usuario_id, tipo_registro, chave);
create index if not exists clinica_prontuario_rascunhos_atendimento_idx
  on public.clinica_prontuario_rascunhos (atendimento_id);
create index if not exists clinica_prontuario_rascunhos_paciente_idx
  on public.clinica_prontuario_rascunhos (paciente_id);
create index if not exists clinica_prontuario_rascunhos_profissional_idx
  on public.clinica_prontuario_rascunhos (profissional_id);
create index if not exists clinica_prontuario_rascunhos_usuario_idx
  on public.clinica_prontuario_rascunhos (usuario_id);

create table if not exists public.clinica_prontuario_templates (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  tipo_registro text not null check (tipo_registro in ('evolucao','anamnese')),
  nome text not null check (char_length(btrim(nome)) between 2 and 120),
  formato text,
  escopo text not null default 'pessoal' check (escopo in ('pessoal','tenant')),
  payload jsonb not null default '{}'::jsonb,
  ativo boolean not null default true,
  created_by uuid not null references auth.users(id) on delete cascade default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists clinica_prontuario_templates_lookup_idx
  on public.clinica_prontuario_templates
  (tenant_id, tipo_registro, ativo, escopo, created_by, nome);
create index if not exists clinica_prontuario_templates_created_by_idx
  on public.clinica_prontuario_templates (created_by);

create table if not exists public.clinica_prontuario_evolucao_versoes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  evolucao_id uuid not null references public.clinica_prontuario_evolucoes(id) on delete cascade,
  versao integer not null check (versao >= 1),
  snapshot jsonb not null,
  alterado_por uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (evolucao_id, versao)
);

create index if not exists clinica_prontuario_evolucao_versoes_lookup_idx
  on public.clinica_prontuario_evolucao_versoes
  (tenant_id, evolucao_id, versao desc);
create index if not exists clinica_prontuario_evolucao_versoes_alterado_por_idx
  on public.clinica_prontuario_evolucao_versoes (alterado_por);

create table if not exists public.clinica_anamnese_versoes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  anamnese_id uuid not null references public.clinica_anamneses(id) on delete cascade,
  versao integer not null check (versao >= 1),
  snapshot jsonb not null,
  alterado_por uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (anamnese_id, versao)
);

create index if not exists clinica_anamnese_versoes_lookup_idx
  on public.clinica_anamnese_versoes
  (tenant_id, anamnese_id, versao desc);
create index if not exists clinica_anamnese_versoes_alterado_por_idx
  on public.clinica_anamnese_versoes (alterado_por);

alter table public.clinica_prontuario_rascunhos enable row level security;
alter table public.clinica_prontuario_templates enable row level security;
alter table public.clinica_prontuario_evolucao_versoes enable row level security;
alter table public.clinica_anamnese_versoes enable row level security;

drop policy if exists clinica_prontuario_rascunhos_select on public.clinica_prontuario_rascunhos;
create policy clinica_prontuario_rascunhos_select
on public.clinica_prontuario_rascunhos
for select to authenticated
using (
  usuario_id=(select auth.uid())
  and exists (
    select 1 from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=clinica_prontuario_rascunhos.tenant_id
      and coalesce(p.status,'ativo')='ativo'
  )
);

drop policy if exists clinica_prontuario_rascunhos_insert on public.clinica_prontuario_rascunhos;
create policy clinica_prontuario_rascunhos_insert
on public.clinica_prontuario_rascunhos
for insert to authenticated
with check (
  usuario_id=(select auth.uid())
  and exists (
    select 1 from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=clinica_prontuario_rascunhos.tenant_id
      and coalesce(p.status,'ativo')='ativo'
  )
);

drop policy if exists clinica_prontuario_rascunhos_update on public.clinica_prontuario_rascunhos;
create policy clinica_prontuario_rascunhos_update
on public.clinica_prontuario_rascunhos
for update to authenticated
using (
  usuario_id=(select auth.uid())
  and exists (
    select 1 from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=clinica_prontuario_rascunhos.tenant_id
      and coalesce(p.status,'ativo')='ativo'
  )
)
with check (
  usuario_id=(select auth.uid())
  and exists (
    select 1 from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=clinica_prontuario_rascunhos.tenant_id
      and coalesce(p.status,'ativo')='ativo'
  )
);

drop policy if exists clinica_prontuario_rascunhos_delete on public.clinica_prontuario_rascunhos;
create policy clinica_prontuario_rascunhos_delete
on public.clinica_prontuario_rascunhos
for delete to authenticated
using (
  usuario_id=(select auth.uid())
  and exists (
    select 1 from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=clinica_prontuario_rascunhos.tenant_id
      and coalesce(p.status,'ativo')='ativo'
  )
);

drop policy if exists clinica_prontuario_templates_select on public.clinica_prontuario_templates;
create policy clinica_prontuario_templates_select
on public.clinica_prontuario_templates
for select to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=clinica_prontuario_templates.tenant_id
      and coalesce(p.status,'ativo')='ativo'
  )
  and (escopo='tenant' or created_by=(select auth.uid()))
);

drop policy if exists clinica_prontuario_templates_insert on public.clinica_prontuario_templates;
create policy clinica_prontuario_templates_insert
on public.clinica_prontuario_templates
for insert to authenticated
with check (
  created_by=(select auth.uid())
  and exists (
    select 1 from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=clinica_prontuario_templates.tenant_id
      and coalesce(p.status,'ativo')='ativo'
  )
);

drop policy if exists clinica_prontuario_templates_update on public.clinica_prontuario_templates;
create policy clinica_prontuario_templates_update
on public.clinica_prontuario_templates
for update to authenticated
using (
  created_by=(select auth.uid())
  and exists (
    select 1 from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=clinica_prontuario_templates.tenant_id
      and coalesce(p.status,'ativo')='ativo'
  )
)
with check (
  created_by=(select auth.uid())
  and exists (
    select 1 from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=clinica_prontuario_templates.tenant_id
      and coalesce(p.status,'ativo')='ativo'
  )
);

drop policy if exists clinica_prontuario_templates_delete on public.clinica_prontuario_templates;
create policy clinica_prontuario_templates_delete
on public.clinica_prontuario_templates
for delete to authenticated
using (
  created_by=(select auth.uid())
  and exists (
    select 1 from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=clinica_prontuario_templates.tenant_id
      and coalesce(p.status,'ativo')='ativo'
  )
);

drop policy if exists clinica_prontuario_evolucao_versoes_select on public.clinica_prontuario_evolucao_versoes;
create policy clinica_prontuario_evolucao_versoes_select
on public.clinica_prontuario_evolucao_versoes
for select to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=clinica_prontuario_evolucao_versoes.tenant_id
      and coalesce(p.status,'ativo')='ativo'
  )
);

drop policy if exists clinica_anamnese_versoes_select on public.clinica_anamnese_versoes;
create policy clinica_anamnese_versoes_select
on public.clinica_anamnese_versoes
for select to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=clinica_anamnese_versoes.tenant_id
      and coalesce(p.status,'ativo')='ativo'
  )
);

revoke all on public.clinica_prontuario_rascunhos from public,anon;
revoke all on public.clinica_prontuario_templates from public,anon;
revoke all on public.clinica_prontuario_evolucao_versoes from public,anon;
revoke all on public.clinica_anamnese_versoes from public,anon;

grant select,insert,update,delete on public.clinica_prontuario_rascunhos to authenticated;
grant select,insert,update,delete on public.clinica_prontuario_templates to authenticated;
grant select on public.clinica_prontuario_evolucao_versoes to authenticated;
grant select on public.clinica_anamnese_versoes to authenticated;

create or replace function private.clinica_versionar_evolucao_rascunho()
returns trigger
language plpgsql
security definer
set search_path=''
as $fn$
begin
  if old.assinado_em is not null then
    return new;
  end if;

  if row(
    old.tipo,old.titulo,old.conteudo,old.subjetivo,old.objetivo,old.avaliacao,old.plano,old.conteudo_estruturado
  ) is distinct from row(
    new.tipo,new.titulo,new.conteudo,new.subjetivo,new.objetivo,new.avaliacao,new.plano,new.conteudo_estruturado
  ) then
    insert into public.clinica_prontuario_evolucao_versoes (
      tenant_id,evolucao_id,versao,snapshot,alterado_por
    ) values (
      old.tenant_id,
      old.id,
      old.versao,
      jsonb_build_object(
        'tipo',old.tipo,
        'titulo',old.titulo,
        'conteudo',old.conteudo,
        'subjetivo',old.subjetivo,
        'objetivo',old.objetivo,
        'avaliacao',old.avaliacao,
        'plano',old.plano,
        'conteudo_estruturado',old.conteudo_estruturado,
        'created_at',old.created_at,
        'updated_at',old.updated_at
      ),
      (select auth.uid())
    )
    on conflict (evolucao_id,versao) do nothing;

    new.versao := old.versao + 1;
  else
    new.versao := old.versao;
  end if;

  return new;
end
$fn$;

create or replace function private.clinica_versionar_anamnese_rascunho()
returns trigger
language plpgsql
security definer
set search_path=''
as $fn$
begin
  if old.assinado_em is not null then
    return new;
  end if;

  if row(
    old.queixa_principal,
    old.historia_doenca_atual,
    old.antecedentes_pessoais,
    old.antecedentes_familiares,
    old.habitos_vida,
    old.medicacoes_uso,
    old.revisao_sistemas,
    old.exame_fisico_geral,
    old.hipotese_diagnostica,
    old.conduta_inicial,
    old.metadata
  ) is distinct from row(
    new.queixa_principal,
    new.historia_doenca_atual,
    new.antecedentes_pessoais,
    new.antecedentes_familiares,
    new.habitos_vida,
    new.medicacoes_uso,
    new.revisao_sistemas,
    new.exame_fisico_geral,
    new.hipotese_diagnostica,
    new.conduta_inicial,
    new.metadata
  ) then
    insert into public.clinica_anamnese_versoes (
      tenant_id,anamnese_id,versao,snapshot,alterado_por
    ) values (
      old.tenant_id,
      old.id,
      old.versao,
      jsonb_build_object(
        'queixa_principal',old.queixa_principal,
        'historia_doenca_atual',old.historia_doenca_atual,
        'antecedentes_pessoais',old.antecedentes_pessoais,
        'antecedentes_familiares',old.antecedentes_familiares,
        'habitos_vida',old.habitos_vida,
        'medicacoes_uso',old.medicacoes_uso,
        'revisao_sistemas',old.revisao_sistemas,
        'exame_fisico_geral',old.exame_fisico_geral,
        'hipotese_diagnostica',old.hipotese_diagnostica,
        'conduta_inicial',old.conduta_inicial,
        'metadata',old.metadata,
        'created_at',old.created_at,
        'updated_at',old.updated_at
      ),
      (select auth.uid())
    )
    on conflict (anamnese_id,versao) do nothing;

    new.versao := old.versao + 1;
  else
    new.versao := old.versao;
  end if;

  return new;
end
$fn$;

drop trigger if exists trg_clinica_versionar_evolucao
  on public.clinica_prontuario_evolucoes;
create trigger trg_clinica_versionar_evolucao
before update on public.clinica_prontuario_evolucoes
for each row execute function private.clinica_versionar_evolucao_rascunho();

drop trigger if exists trg_clinica_versionar_anamnese
  on public.clinica_anamneses;
create trigger trg_clinica_versionar_anamnese
before update on public.clinica_anamneses
for each row execute function private.clinica_versionar_anamnese_rascunho();

revoke all on function private.clinica_versionar_evolucao_rascunho() from public,anon,authenticated;
revoke all on function private.clinica_versionar_anamnese_rascunho() from public,anon,authenticated;

comment on table public.clinica_prontuario_rascunhos is
  'Autosave privado por usuário e atendimento; não compõe o registro clínico oficial até ser salvo.';
comment on table public.clinica_prontuario_templates is
  'Modelos reutilizáveis de evolução e anamnese, pessoais ou compartilhados no tenant.';
comment on table public.clinica_prontuario_evolucao_versoes is
  'Snapshots das versões anteriores de evoluções ainda não assinadas.';
comment on table public.clinica_anamnese_versoes is
  'Snapshots das versões anteriores de anamneses ainda não assinadas.';
