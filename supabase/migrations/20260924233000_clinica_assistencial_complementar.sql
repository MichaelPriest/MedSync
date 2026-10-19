-- MedSync Clinica - estrutura assistencial complementar
-- Somente tabelas aditivas, isoladas por tenant via RLS.

create table if not exists public.clinica_sinais_vitais (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  atendimento_id uuid not null references public.clinica_atendimentos(id) on delete cascade,
  profissional_id uuid references public.clinica_profissionais(id) on delete set null,
  aferido_em timestamptz not null default now(),
  pressao_sistolica smallint check (pressao_sistolica between 0 and 300),
  pressao_diastolica smallint check (pressao_diastolica between 0 and 200),
  frequencia_cardiaca smallint check (frequencia_cardiaca between 0 and 300),
  frequencia_respiratoria smallint check (frequencia_respiratoria between 0 and 100),
  temperatura numeric(4,1) check (temperatura is null or temperatura between 25 and 45),
  spo2 numeric(5,2) check (spo2 is null or spo2 between 0 and 100),
  peso_kg numeric(7,2) check (peso_kg is null or peso_kg >= 0),
  altura_cm numeric(6,2) check (altura_cm is null or altura_cm >= 0),
  glicemia_mg_dl numeric(8,2) check (glicemia_mg_dl is null or glicemia_mg_dl >= 0),
  escala_dor smallint check (escala_dor is null or escala_dor between 0 and 10),
  observacao text,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists clinica_sinais_vitais_atendimento_idx
  on public.clinica_sinais_vitais (tenant_id, atendimento_id, aferido_em desc);

create table if not exists public.clinica_prescricoes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  atendimento_id uuid not null references public.clinica_atendimentos(id) on delete cascade,
  profissional_id uuid references public.clinica_profissionais(id) on delete set null,
  tipo text not null default 'medicamento'
    check (tipo in ('medicamento','orientacao','terapia','dieta','outro')),
  titulo text,
  observacoes text,
  status text not null default 'ativa'
    check (status in ('rascunho','ativa','finalizada','suspensa','cancelada')),
  prescrita_em timestamptz not null default now(),
  validade_ate date,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists clinica_prescricoes_atendimento_idx
  on public.clinica_prescricoes (tenant_id, atendimento_id, prescrita_em desc);

create table if not exists public.clinica_prescricao_itens (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  prescricao_id uuid not null references public.clinica_prescricoes(id) on delete cascade,
  descricao text not null,
  dose text,
  unidade text,
  via text,
  frequencia text,
  duracao text,
  quantidade numeric(12,3),
  instrucoes text,
  ordem integer not null default 1 check (ordem > 0),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists clinica_prescricao_itens_prescricao_idx
  on public.clinica_prescricao_itens (tenant_id, prescricao_id, ordem);

create table if not exists public.clinica_exames (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  atendimento_id uuid not null references public.clinica_atendimentos(id) on delete cascade,
  profissional_id uuid references public.clinica_profissionais(id) on delete set null,
  codigo_tuss text,
  descricao text not null,
  justificativa text,
  status text not null default 'solicitado'
    check (status in ('solicitado','autorizado','agendado','realizado','laudado','cancelado')),
  solicitado_em timestamptz not null default now(),
  realizado_em timestamptz,
  resultado_resumo text,
  laudo_texto text,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists clinica_exames_atendimento_idx
  on public.clinica_exames (tenant_id, atendimento_id, solicitado_em desc);

create table if not exists public.clinica_anexos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  atendimento_id uuid references public.clinica_atendimentos(id) on delete cascade,
  paciente_id uuid not null references public.clinica_pacientes(id) on delete cascade,
  categoria text not null default 'documento'
    check (categoria in ('documento','imagem','laudo','exame','termo','outro')),
  nome_arquivo text not null,
  mime_type text,
  storage_path text not null,
  tamanho_bytes bigint check (tamanho_bytes is null or tamanho_bytes >= 0),
  descricao text,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists clinica_anexos_paciente_idx
  on public.clinica_anexos (tenant_id, paciente_id, created_at desc);
create index if not exists clinica_anexos_atendimento_idx
  on public.clinica_anexos (tenant_id, atendimento_id, created_at desc);

do $$
declare
  t text;
begin
  foreach t in array array[
    'clinica_sinais_vitais',
    'clinica_prescricoes',
    'clinica_prescricao_itens',
    'clinica_exames',
    'clinica_anexos'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);

    execute format('drop policy if exists %I on public.%I', t || '_select_tenant', t);
    execute format('drop policy if exists %I on public.%I', t || '_insert_tenant', t);
    execute format('drop policy if exists %I on public.%I', t || '_update_tenant', t);
    execute format('drop policy if exists %I on public.%I', t || '_delete_tenant', t);

    execute format(
      'create policy %I on public.%I for select to authenticated using (exists (select 1 from public.profiles p where p.id = auth.uid() and coalesce(p.status, ''ativo'') = ''ativo'' and p.tenant_id = %I.tenant_id))',
      t || '_select_tenant', t, t
    );
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (exists (select 1 from public.profiles p where p.id = auth.uid() and coalesce(p.status, ''ativo'') = ''ativo'' and p.tenant_id = %I.tenant_id))',
      t || '_insert_tenant', t, t
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using (exists (select 1 from public.profiles p where p.id = auth.uid() and coalesce(p.status, ''ativo'') = ''ativo'' and p.tenant_id = %I.tenant_id)) with check (exists (select 1 from public.profiles p where p.id = auth.uid() and coalesce(p.status, ''ativo'') = ''ativo'' and p.tenant_id = %I.tenant_id))',
      t || '_update_tenant', t, t, t
    );
    execute format(
      'create policy %I on public.%I for delete to authenticated using (exists (select 1 from public.profiles p where p.id = auth.uid() and coalesce(p.status, ''ativo'') = ''ativo'' and p.tenant_id = %I.tenant_id))',
      t || '_delete_tenant', t, t
    );

    execute format('revoke all on table public.%I from anon', t);
    execute format('revoke truncate, references, trigger on table public.%I from authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
  end loop;
end
$$;

comment on table public.clinica_sinais_vitais is 'Afericoes clínicas vinculadas ao atendimento. Isoladas por tenant.';
comment on table public.clinica_prescricoes is 'Prescrições e orientações clínicas vinculadas ao atendimento.';
comment on table public.clinica_exames is 'Solicitações e resultados de exames do atendimento clínico.';
comment on table public.clinica_anexos is 'Metadados de anexos clínicos. O arquivo deve permanecer em storage privado.';
