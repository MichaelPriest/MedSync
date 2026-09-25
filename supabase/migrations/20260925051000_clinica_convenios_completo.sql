-- Cadastro operacional completo de convenios para o produto Clinica.
-- Mantem credenciais e segredos nas estruturas de integracao existentes; esta area guarda
-- dados cadastrais, TISS operacionais, contatos e planos/produtos da operadora.

create table if not exists public.clinica_convenio_configuracoes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  convenio_id uuid not null references public.convenios(id) on delete cascade,
  razao_social text,
  nome_fantasia text,
  inscricao_estadual text,
  inscricao_municipal text,
  cep text,
  logradouro text,
  numero text,
  complemento text,
  bairro text,
  cidade text,
  uf varchar(2),
  telefone_geral text,
  email_geral text,
  portal_corporativo_url text,
  portal_tiss_url text,
  portal_autorizacao_url text,
  portal_recurso_glosa_url text,
  portal_faturamento_url text,
  coordenador_tiss_nome text,
  coordenador_tiss_email text,
  coordenador_tiss_telefone text,
  suplente_tiss_nome text,
  suplente_tiss_email text,
  suplente_tiss_telefone text,
  exige_elegibilidade_previa boolean not null default true,
  exige_autorizacao_consulta boolean not null default false,
  exige_autorizacao_sadt boolean not null default true,
  exige_autorizacao_terapias boolean not null default true,
  exige_autorizacao_materiais_opme boolean not null default true,
  permite_autorizacao_manual boolean not null default true,
  exige_senha_autorizacao boolean not null default false,
  prazo_validade_autorizacao_dias integer check (prazo_validade_autorizacao_dias is null or prazo_validade_autorizacao_dias >= 0),
  prazo_faturamento_dias integer check (prazo_faturamento_dias is null or prazo_faturamento_dias >= 0),
  prazo_recurso_glosa_dias integer check (prazo_recurso_glosa_dias is null or prazo_recurso_glosa_dias >= 0),
  prazo_pagamento_dias integer check (prazo_pagamento_dias is null or prazo_pagamento_dias >= 0),
  dia_fechamento integer check (dia_fechamento is null or dia_fechamento between 1 and 31),
  exige_guia_assinada boolean not null default false,
  aceita_assinatura_digital boolean not null default true,
  exige_anexos boolean not null default false,
  exige_laudo_sadt boolean not null default false,
  lote_max_guias integer check (lote_max_guias is null or lote_max_guias > 0),
  lote_max_itens integer check (lote_max_itens is null or lote_max_itens > 0),
  observacoes_operacionais text,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, convenio_id)
);

create table if not exists public.clinica_convenio_contatos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  convenio_id uuid not null references public.convenios(id) on delete cascade,
  setor text not null check (setor in (
    'geral','autorizacao','elegibilidade','faturamento','financeiro','recurso_glosa',
    'credenciamento','tiss','suporte_tecnico','relacionamento','outro'
  )),
  nome text,
  cargo text,
  telefone text,
  whatsapp text,
  email text,
  horario_atendimento text,
  observacoes text,
  principal boolean not null default false,
  ativo boolean not null default true,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists clinica_convenio_contatos_idx
  on public.clinica_convenio_contatos (tenant_id, convenio_id, setor, ativo);

create table if not exists public.clinica_convenio_planos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  convenio_id uuid not null references public.convenios(id) on delete cascade,
  codigo text,
  nome text not null,
  registro_ans_produto text,
  rede text,
  abrangencia text,
  segmentacao_assistencial text,
  coparticipacao boolean not null default false,
  coparticipacao_percentual numeric check (
    coparticipacao_percentual is null or
    (coparticipacao_percentual >= 0 and coparticipacao_percentual <= 100)
  ),
  ativo boolean not null default true,
  vigencia_inicio date,
  vigencia_fim date,
  observacoes text,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (vigencia_fim is null or vigencia_inicio is null or vigencia_fim >= vigencia_inicio)
);

create index if not exists clinica_convenio_planos_idx
  on public.clinica_convenio_planos (tenant_id, convenio_id, ativo, nome);

do $rls$
declare t text;
begin
  foreach t in array array[
    'clinica_convenio_configuracoes',
    'clinica_convenio_contatos',
    'clinica_convenio_planos'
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

comment on table public.clinica_convenio_configuracoes is
  'Perfil cadastral e operacional do convenio no produto Clinica, sem armazenar segredos de integracao.';
comment on table public.clinica_convenio_contatos is
  'Contatos operacionais da operadora por setor.';
comment on table public.clinica_convenio_planos is
  'Planos/produtos da operadora usados no cadastro de beneficiarios e regras operacionais.';
