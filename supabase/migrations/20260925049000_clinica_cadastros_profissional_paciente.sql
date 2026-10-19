-- MedSync Clinica - ampliacao cadastral de profissionais e pacientes.
-- Mantem dados de identificacao/contato separados dos contratos e documentos versionados.

alter table public.clinica_profissionais
  add column if not exists rg text,
  add column if not exists orgao_emissor_rg text,
  add column if not exists data_nascimento date,
  add column if not exists telefone text,
  add column if not exists celular text,
  add column if not exists email text,
  add column if not exists cep text,
  add column if not exists logradouro text,
  add column if not exists numero text,
  add column if not exists complemento text,
  add column if not exists bairro text,
  add column if not exists cidade text,
  add column if not exists uf varchar(2),
  add column if not exists chave_pix text,
  add column if not exists banco text,
  add column if not exists agencia text,
  add column if not exists conta text,
  add column if not exists tipo_conta text;

alter table public.clinica_pacientes
  add column if not exists rg text,
  add column if not exists orgao_emissor_rg text,
  add column if not exists uf_rg varchar(2),
  add column if not exists data_emissao_rg date,
  add column if not exists nome_mae text,
  add column if not exists nome_pai text,
  add column if not exists estado_civil text,
  add column if not exists nacionalidade text,
  add column if not exists naturalidade text,
  add column if not exists profissao text,
  add column if not exists telefone_secundario text,
  add column if not exists contato_emergencia_nome text,
  add column if not exists contato_emergencia_parentesco text,
  add column if not exists contato_emergencia_telefone text,
  add column if not exists responsavel_nome text,
  add column if not exists responsavel_cpf text,
  add column if not exists responsavel_parentesco text,
  add column if not exists responsavel_telefone text,
  add column if not exists observacoes_cadastrais text;

create table if not exists public.clinica_profissional_contratos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  profissional_id uuid not null references public.clinica_profissionais(id) on delete cascade,
  unidade_id uuid references public.unidades(id) on delete set null,
  convenio_id uuid references public.convenios(id) on delete set null,
  numero_contrato text,
  tipo_vinculo text not null default 'prestacao_servico'
    check (tipo_vinculo in ('clt','pj','autonomo','prestacao_servico','cooperado','outro')),
  forma_remuneracao text not null default 'salario'
    check (forma_remuneracao in ('salario','repasse_percentual','valor_procedimento','hora','misto')),
  vigencia_inicio date not null,
  vigencia_fim date,
  valor_salario numeric check (valor_salario is null or valor_salario >= 0),
  percentual_repasse numeric check (percentual_repasse is null or (percentual_repasse >= 0 and percentual_repasse <= 100)),
  valor_hora numeric check (valor_hora is null or valor_hora >= 0),
  valor_fixo_procedimento numeric check (valor_fixo_procedimento is null or valor_fixo_procedimento >= 0),
  carga_horaria_mensal numeric check (carga_horaria_mensal is null or carga_horaria_mensal >= 0),
  dia_pagamento integer check (dia_pagamento is null or dia_pagamento between 1 and 31),
  status text not null default 'ativo' check (status in ('rascunho','ativo','suspenso','encerrado')),
  observacoes text,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (vigencia_fim is null or vigencia_fim >= vigencia_inicio)
);

create index if not exists clinica_profissional_contratos_vigencia_idx
  on public.clinica_profissional_contratos (tenant_id, profissional_id, status, vigencia_inicio desc);

create table if not exists public.clinica_profissional_documentos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  profissional_id uuid not null references public.clinica_profissionais(id) on delete cascade,
  tipo text not null,
  numero text,
  orgao_emissor text,
  emitido_em date,
  validade_ate date,
  storage_path text,
  nome_arquivo text,
  mime_type text,
  status text not null default 'valido' check (status in ('valido','pendente','vencido','substituido')),
  observacoes text,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists clinica_profissional_documentos_idx
  on public.clinica_profissional_documentos (tenant_id, profissional_id, tipo, validade_ate);

create table if not exists public.clinica_paciente_documentos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  paciente_id uuid not null references public.clinica_pacientes(id) on delete cascade,
  tipo text not null,
  numero text,
  orgao_emissor text,
  emitido_em date,
  validade_ate date,
  storage_path text,
  nome_arquivo text,
  mime_type text,
  status text not null default 'valido' check (status in ('valido','pendente','vencido','substituido')),
  observacoes text,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists clinica_paciente_documentos_idx
  on public.clinica_paciente_documentos (tenant_id, paciente_id, tipo, validade_ate);

do $rls$
declare t text;
begin
  foreach t in array array[
    'clinica_profissional_contratos',
    'clinica_profissional_documentos',
    'clinica_paciente_documentos'
  ]
  loop
    execute format('alter table public.%I enable row level security',t);
    execute format('drop policy if exists %I on public.%I',t||'_select_tenant',t);
    execute format('drop policy if exists %I on public.%I',t||'_insert_tenant',t);
    execute format('drop policy if exists %I on public.%I',t||'_update_tenant',t);
    execute format('drop policy if exists %I on public.%I',t||'_delete_tenant',t);
    execute format('create policy %I on public.%I for select to authenticated using (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and coalesce(p.status,''ativo'')=''ativo'' and p.tenant_id=%I.tenant_id))',t||'_select_tenant',t,t);
    execute format('create policy %I on public.%I for insert to authenticated with check (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and coalesce(p.status,''ativo'')=''ativo'' and p.tenant_id=%I.tenant_id))',t||'_insert_tenant',t,t);
    execute format('create policy %I on public.%I for update to authenticated using (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and coalesce(p.status,''ativo'')=''ativo'' and p.tenant_id=%I.tenant_id)) with check (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and coalesce(p.status,''ativo'')=''ativo'' and p.tenant_id=%I.tenant_id))',t||'_update_tenant',t,t,t);
    execute format('create policy %I on public.%I for delete to authenticated using (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and coalesce(p.status,''ativo'')=''ativo'' and p.tenant_id=%I.tenant_id))',t||'_delete_tenant',t,t);
    execute format('revoke all on table public.%I from anon',t);
    execute format('revoke truncate, references, trigger on table public.%I from authenticated',t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated',t);
  end loop;
end
$rls$;

comment on table public.clinica_profissional_contratos is
  'Vigencias e condicoes de remuneracao acordadas com profissionais da Clinica.';
comment on table public.clinica_profissional_documentos is
  'Documentos cadastrais e profissionais com validade e referencia de arquivo.';
comment on table public.clinica_paciente_documentos is
  'Documentacao cadastral do paciente com validade e referencia de arquivo.';
