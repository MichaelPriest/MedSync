-- MedSync Clinica - contratos e tabelas comerciais de precificacao.
-- Estrutura para AMB 90/92, AMB 96/99, CBHPM, tabelas proprias, SIMPRO e BRASINDICE.
-- Bases proprietarias/licenciadas devem ser importadas pelo titular da licenca; o MedSync armazena
-- apenas os dados autorizados, metadados de origem, de-para TUSS e regras de cobranca.

create table if not exists public.clinica_tabelas_precificacao (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  nome text not null,
  tipo text not null check (tipo in ('AMB90','AMB92','AMB96','AMB99','CBHPM','PROPRIA','SIMPRO','BRASINDICE')),
  edicao text,
  metodo_calculo text not null check (metodo_calculo in ('ch_sadt_filme','valor_direto','cbhpm','referencial')),
  vigencia_inicio date not null,
  vigencia_fim date,
  fonte text not null default 'manual' check (fonte in ('documento_tabela','licenciada','manual','importacao')),
  documento_referencia text,
  licenca_referencia text,
  status text not null default 'ativo' check (status in ('ativo','inativo')),
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (vigencia_fim is null or vigencia_fim >= vigencia_inicio)
);

create index if not exists clinica_tabelas_precificacao_busca_idx
  on public.clinica_tabelas_precificacao (tenant_id, tipo, status, vigencia_inicio desc);

create table if not exists public.clinica_tabela_itens_precificacao (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  tabela_id uuid not null references public.clinica_tabelas_precificacao(id) on delete cascade,
  codigo_origem text not null,
  descricao text not null,
  categoria text not null default 'outro'
    check (categoria in ('consulta','honorario','cirurgia','sadt','terapia','anestesia','taxa','material','medicamento','opme','filme','hemoterapia','pacote','outro')),
  unidade_cobranca text,
  quantidade_ch numeric not null default 0 check (quantidade_ch >= 0),
  quantidade_sadt numeric not null default 0 check (quantidade_sadt >= 0),
  quantidade_filme numeric not null default 0 check (quantidade_filme >= 0),
  porte text,
  porte_anestesico text,
  quantidade_uco numeric not null default 0 check (quantidade_uco >= 0),
  valor_base numeric check (valor_base is null or valor_base >= 0),
  multiplicador_padrao numeric not null default 1 check (multiplicador_padrao > 0),
  ativo boolean not null default true,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tabela_id, codigo_origem)
);

create index if not exists clinica_tabela_itens_precificacao_busca_idx
  on public.clinica_tabela_itens_precificacao (tenant_id, tabela_id, categoria, codigo_origem);

create table if not exists public.clinica_tabela_depara_tuss (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  tabela_id uuid not null references public.clinica_tabelas_precificacao(id) on delete cascade,
  item_id uuid not null references public.clinica_tabela_itens_precificacao(id) on delete cascade,
  tabela_tuss integer not null check (tabela_tuss > 0),
  codigo_tuss text not null,
  vigencia_inicio date not null,
  vigencia_fim date,
  ativo boolean not null default true,
  origem text not null default 'manual' check (origem in ('documento_tabela','ans','licenciada','manual','importacao')),
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (vigencia_fim is null or vigencia_fim >= vigencia_inicio)
);

create index if not exists clinica_tabela_depara_tuss_lookup_idx
  on public.clinica_tabela_depara_tuss (tenant_id, tabela_tuss, codigo_tuss, ativo, vigencia_inicio desc);

create unique index if not exists clinica_tabela_depara_tuss_unique_idx
  on public.clinica_tabela_depara_tuss (item_id, tabela_tuss, codigo_tuss, vigencia_inicio);

create table if not exists public.clinica_contratos_precificacao (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  convenio_id uuid not null references public.convenios(id) on delete restrict,
  unidade_id uuid references public.unidades(id) on delete set null,
  nome text not null,
  numero_contrato text,
  vigencia_inicio date not null,
  vigencia_fim date,
  status text not null default 'ativo' check (status in ('rascunho','ativo','suspenso','encerrado')),
  observacoes text,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (vigencia_fim is null or vigencia_fim >= vigencia_inicio)
);

create index if not exists clinica_contratos_precificacao_vigencia_idx
  on public.clinica_contratos_precificacao (tenant_id, convenio_id, unidade_id, status, vigencia_inicio desc);

create table if not exists public.clinica_contrato_tabelas_precificacao (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  contrato_id uuid not null references public.clinica_contratos_precificacao(id) on delete cascade,
  tabela_id uuid not null references public.clinica_tabelas_precificacao(id) on delete restrict,
  escopo_categoria text not null default 'todos'
    check (escopo_categoria in ('todos','consulta','honorario','cirurgia','sadt','terapia','anestesia','taxa','material','medicamento','opme','filme','hemoterapia','pacote','outro')),
  prioridade integer not null default 100 check (prioridade >= 0),
  ajuste_percentual numeric not null default 0,
  vigencia_inicio date not null,
  vigencia_fim date,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (vigencia_fim is null or vigencia_fim >= vigencia_inicio),
  unique (contrato_id, tabela_id, escopo_categoria, vigencia_inicio)
);

create index if not exists clinica_contrato_tabelas_precificacao_idx
  on public.clinica_contrato_tabelas_precificacao (tenant_id, contrato_id, prioridade, vigencia_inicio desc);

create table if not exists public.clinica_contrato_referencias_precificacao (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  contrato_id uuid not null references public.clinica_contratos_precificacao(id) on delete cascade,
  componente text not null check (componente in ('CH','SADT','FILME','UCO','PORTE','PORTE_ANESTESICO','OUTRO')),
  codigo text not null default '',
  valor numeric not null check (valor >= 0),
  vigencia_inicio date not null,
  vigencia_fim date,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (vigencia_fim is null or vigencia_fim >= vigencia_inicio),
  unique (contrato_id, componente, codigo, vigencia_inicio)
);

create index if not exists clinica_contrato_referencias_lookup_idx
  on public.clinica_contrato_referencias_precificacao (tenant_id, contrato_id, componente, codigo, vigencia_inicio desc);

create table if not exists public.clinica_regras_precificacao (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  tabela_id uuid references public.clinica_tabelas_precificacao(id) on delete cascade,
  contrato_id uuid references public.clinica_contratos_precificacao(id) on delete cascade,
  nome text not null,
  descricao text,
  origem text not null default 'manual'
    check (origem in ('documento_tabela','manual','contratual','importacao')),
  documento_referencia text,
  pagina_referencia text,
  prioridade integer not null default 100 check (prioridade >= 0),
  tipo_regra text not null
    check (tipo_regra in ('acrescimo_percentual','redutor_percentual','multiplicador','valor_fixo')),
  percentual numeric,
  multiplicador numeric,
  valor_fixo numeric,
  aplica_componentes text[] not null default array['total']::text[],
  condicoes jsonb not null default '{}'::jsonb,
  vigencia_inicio date not null,
  vigencia_fim date,
  ativo boolean not null default true,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((tabela_id is not null)::integer + (contrato_id is not null)::integer = 1),
  check (vigencia_fim is null or vigencia_fim >= vigencia_inicio),
  check (tipo_regra <> 'acrescimo_percentual' or percentual is not null),
  check (tipo_regra <> 'redutor_percentual' or percentual is not null),
  check (tipo_regra <> 'multiplicador' or multiplicador is not null),
  check (tipo_regra <> 'valor_fixo' or valor_fixo is not null)
);

create index if not exists clinica_regras_precificacao_tabela_idx
  on public.clinica_regras_precificacao (tenant_id, tabela_id, ativo, prioridade, vigencia_inicio);

create index if not exists clinica_regras_precificacao_contrato_idx
  on public.clinica_regras_precificacao (tenant_id, contrato_id, ativo, prioridade, vigencia_inicio);

do $rls$
declare
  t text;
begin
  foreach t in array array[
    'clinica_tabelas_precificacao',
    'clinica_tabela_itens_precificacao',
    'clinica_tabela_depara_tuss',
    'clinica_contratos_precificacao',
    'clinica_contrato_tabelas_precificacao',
    'clinica_contrato_referencias_precificacao',
    'clinica_regras_precificacao'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);

    execute format('drop policy if exists %I on public.%I', t || '_select_tenant', t);
    execute format('drop policy if exists %I on public.%I', t || '_insert_tenant', t);
    execute format('drop policy if exists %I on public.%I', t || '_update_tenant', t);
    execute format('drop policy if exists %I on public.%I', t || '_delete_tenant', t);

    execute format(
      'create policy %I on public.%I for select to authenticated using (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and coalesce(p.status,''ativo'')=''ativo'' and p.tenant_id=%I.tenant_id))',
      t || '_select_tenant', t, t
    );
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and coalesce(p.status,''ativo'')=''ativo'' and p.tenant_id=%I.tenant_id))',
      t || '_insert_tenant', t, t
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and coalesce(p.status,''ativo'')=''ativo'' and p.tenant_id=%I.tenant_id)) with check (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and coalesce(p.status,''ativo'')=''ativo'' and p.tenant_id=%I.tenant_id))',
      t || '_update_tenant', t, t, t
    );
    execute format(
      'create policy %I on public.%I for delete to authenticated using (exists (select 1 from public.profiles p where p.id=(select auth.uid()) and coalesce(p.status,''ativo'')=''ativo'' and p.tenant_id=%I.tenant_id))',
      t || '_delete_tenant', t, t
    );

    execute format('revoke all on table public.%I from anon', t);
    execute format('revoke truncate, references, trigger on table public.%I from authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
  end loop;
end
$rls$;

comment on table public.clinica_tabelas_precificacao is
  'Edicoes e vigencias das tabelas comerciais do faturamento ambulatorial, incluindo AMB, CBHPM, tabelas proprias e referenciais licenciados.';
comment on table public.clinica_tabela_depara_tuss is
  'Mapeamento versionado dos codigos das tabelas comerciais para TUSS.';
comment on table public.clinica_regras_precificacao is
  'Regras de cobranca da propria tabela ou excecoes manuais/contratuais, com vigencia e referencia documental.';
