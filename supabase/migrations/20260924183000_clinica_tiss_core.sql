-- MedSync Clinica TISS - nucleo canonico (fase 1)
-- Mantem dados clinicos/operacionais separados dos XMLs e da conciliacao financeira.
-- A versao TISS e escolhida por guia/operadora no momento do faturamento.

create extension if not exists pgcrypto;

create table if not exists public.clinica_pacientes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  nome text not null,
  nome_social text,
  cpf text,
  cns text,
  data_nascimento date,
  sexo text,
  telefone text,
  email text,
  cep text,
  logradouro text,
  numero text,
  complemento text,
  bairro text,
  cidade text,
  uf varchar(2),
  status text not null default 'ativo' check (status in ('ativo','inativo')),
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists clinica_pacientes_tenant_cpf_uidx
  on public.clinica_pacientes (tenant_id, cpf)
  where cpf is not null and btrim(cpf) <> '';
create index if not exists clinica_pacientes_tenant_nome_idx
  on public.clinica_pacientes (tenant_id, nome);

create table if not exists public.clinica_beneficiarios (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  paciente_id uuid not null references public.clinica_pacientes(id) on delete cascade,
  convenio_id uuid not null references public.convenios(id) on delete restrict,
  unidade_id uuid references public.unidades(id) on delete set null,
  numero_carteira text not null,
  plano text,
  registro_ans text,
  validade_carteira date,
  titular_nome text,
  titular_documento text,
  atendimento_rn boolean not null default false,
  ativo boolean not null default true,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint clinica_beneficiarios_unique unique (tenant_id, convenio_id, numero_carteira)
);

create index if not exists clinica_beneficiarios_paciente_idx
  on public.clinica_beneficiarios (tenant_id, paciente_id);

create table if not exists public.clinica_profissionais (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  unidade_id uuid references public.unidades(id) on delete set null,
  nome text not null,
  cpf text,
  conselho text,
  numero_conselho text,
  uf_conselho varchar(2),
  cbo text,
  especialidade text,
  cnes text,
  codigo_prestador text,
  ativo boolean not null default true,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists clinica_profissionais_tenant_nome_idx
  on public.clinica_profissionais (tenant_id, nome);
create unique index if not exists clinica_profissionais_conselho_uidx
  on public.clinica_profissionais (tenant_id, conselho, numero_conselho, uf_conselho)
  where numero_conselho is not null and btrim(numero_conselho) <> '';

create table if not exists public.clinica_agenda (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  unidade_id uuid references public.unidades(id) on delete set null,
  paciente_id uuid not null references public.clinica_pacientes(id) on delete cascade,
  beneficiario_id uuid references public.clinica_beneficiarios(id) on delete set null,
  profissional_id uuid references public.clinica_profissionais(id) on delete set null,
  convenio_id uuid references public.convenios(id) on delete set null,
  inicio timestamptz not null,
  fim timestamptz,
  tipo text not null default 'consulta',
  status text not null default 'agendado' check (status in ('agendado','confirmado','presente','atendido','cancelado','faltou')),
  observacao text,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists clinica_agenda_unidade_inicio_idx
  on public.clinica_agenda (tenant_id, unidade_id, inicio);

create table if not exists public.clinica_atendimentos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  unidade_id uuid references public.unidades(id) on delete set null,
  agenda_id uuid references public.clinica_agenda(id) on delete set null,
  paciente_id uuid not null references public.clinica_pacientes(id) on delete restrict,
  beneficiario_id uuid references public.clinica_beneficiarios(id) on delete set null,
  convenio_id uuid references public.convenios(id) on delete set null,
  profissional_id uuid references public.clinica_profissionais(id) on delete set null,
  codigo_atendimento text not null,
  tipo_atendimento text not null default 'ambulatorial',
  tipo_guia_tiss text not null default 'SP_SADT'
    check (tipo_guia_tiss in ('CONSULTA','SP_SADT','SOLICITACAO_INTERNACAO','RESUMO_INTERNACAO','HONORARIO_INDIVIDUAL','ODONTOLOGIA')),
  carater_atendimento text not null default 'ELETIVO'
    check (carater_atendimento in ('ELETIVO','URGENCIA_EMERGENCIA')),
  indicacao_clinica text,
  data_entrada timestamptz not null default now(),
  data_saida timestamptz,
  status text not null default 'aberto'
    check (status in ('aberto','em_atendimento','aguardando_autorizacao','pronto_faturar','encerrado','cancelado')),
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint clinica_atendimentos_codigo_unique unique (tenant_id, codigo_atendimento)
);

create index if not exists clinica_atendimentos_status_idx
  on public.clinica_atendimentos (tenant_id, unidade_id, status, data_entrada desc);
create index if not exists clinica_atendimentos_paciente_idx
  on public.clinica_atendimentos (tenant_id, paciente_id, data_entrada desc);

create table if not exists public.clinica_autorizacoes_tiss (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  atendimento_id uuid not null references public.clinica_atendimentos(id) on delete cascade,
  convenio_id uuid not null references public.convenios(id) on delete restrict,
  numero_guia_operadora text,
  senha_autorizacao text,
  validade_senha date,
  status text not null default 'nao_solicitada'
    check (status in ('nao_solicitada','solicitada','autorizada','parcial','negada','cancelada')),
  solicitacao jsonb not null default '{}'::jsonb,
  resposta jsonb not null default '{}'::jsonb,
  solicitado_em timestamptz,
  respondido_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists clinica_autorizacoes_atendimento_idx
  on public.clinica_autorizacoes_tiss (tenant_id, atendimento_id, created_at desc);

create table if not exists public.clinica_guias_tiss (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  unidade_id uuid references public.unidades(id) on delete set null,
  atendimento_id uuid not null references public.clinica_atendimentos(id) on delete restrict,
  paciente_id uuid not null references public.clinica_pacientes(id) on delete restrict,
  beneficiario_id uuid references public.clinica_beneficiarios(id) on delete set null,
  convenio_id uuid not null references public.convenios(id) on delete restrict,
  profissional_id uuid references public.clinica_profissionais(id) on delete set null,
  autorizacao_id uuid references public.clinica_autorizacoes_tiss(id) on delete set null,
  tipo_guia text not null,
  numero_guia_prestador text,
  numero_guia_operadora text,
  numero_lote text,
  protocolo text,
  versao_tiss text not null default '4.03.00',
  status text not null default 'rascunho'
    check (status in ('rascunho','pendencia','pronta_envio','enviada','protocolada','processada','cancelada')),
  valor_total numeric(14,2) not null default 0 check (valor_total >= 0),
  campos_tiss jsonb not null default '{}'::jsonb,
  xml_enviado text,
  resposta_tiss jsonb not null default '{}'::jsonb,
  guia_conciliacao_id uuid references public.guias_tiss(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint clinica_guias_atendimento_tipo_unique unique (atendimento_id, tipo_guia)
);

create index if not exists clinica_guias_fila_idx
  on public.clinica_guias_tiss (tenant_id, convenio_id, status, created_at desc);
create index if not exists clinica_guias_numero_idx
  on public.clinica_guias_tiss (tenant_id, numero_guia_prestador)
  where numero_guia_prestador is not null;

create table if not exists public.clinica_guia_itens (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  guia_id uuid not null references public.clinica_guias_tiss(id) on delete cascade,
  sequencia integer not null default 1 check (sequencia > 0),
  codigo_tabela text not null default '22',
  codigo_procedimento text not null,
  descricao text,
  data_execucao timestamptz,
  quantidade numeric(12,4) not null default 1 check (quantidade > 0),
  valor_unitario numeric(14,2) not null default 0 check (valor_unitario >= 0),
  valor_total numeric(14,2) generated always as (round((quantidade * valor_unitario)::numeric, 2)) stored,
  profissional_id uuid references public.clinica_profissionais(id) on delete set null,
  cbo text,
  via_acesso text,
  tecnica_utilizada text,
  reducao_acrescimo numeric(8,4),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint clinica_guia_itens_seq_unique unique (guia_id, sequencia)
);

create index if not exists clinica_guia_itens_codigo_idx
  on public.clinica_guia_itens (tenant_id, codigo_procedimento);

create table if not exists public.clinica_prontuario_evolucoes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  atendimento_id uuid not null references public.clinica_atendimentos(id) on delete cascade,
  profissional_id uuid references public.clinica_profissionais(id) on delete set null,
  tipo text not null default 'evolucao',
  conteudo text not null,
  assinado_em timestamptz,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists clinica_prontuario_atendimento_idx
  on public.clinica_prontuario_evolucoes (tenant_id, atendimento_id, created_at desc);

-- Atualiza o total da guia a partir dos itens, sem permitir divergencia entre tela e faturamento.
create or replace function public.clinica_recalcular_total_guia()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_guia_id uuid;
begin
  v_guia_id := coalesce(new.guia_id, old.guia_id);
  update public.clinica_guias_tiss g
     set valor_total = coalesce((
       select sum(i.valor_total)
       from public.clinica_guia_itens i
       where i.guia_id = v_guia_id
     ), 0),
         updated_at = now()
   where g.id = v_guia_id;
  return coalesce(new, old);
end;
$$;

revoke all on function public.clinica_recalcular_total_guia() from public, anon, authenticated;

drop trigger if exists trg_clinica_recalcular_total_guia on public.clinica_guia_itens;
create trigger trg_clinica_recalcular_total_guia
after insert or update or delete on public.clinica_guia_itens
for each row execute function public.clinica_recalcular_total_guia();

-- View operacional: evita tratar guia incompleta como pronta para envio.
create or replace view public.clinica_tiss_fila_faturamento
with (security_invoker = true)
as
select
  g.id,
  g.tenant_id,
  g.unidade_id,
  g.atendimento_id,
  g.convenio_id,
  g.tipo_guia,
  g.numero_guia_prestador,
  g.numero_guia_operadora,
  g.versao_tiss,
  g.status,
  g.valor_total,
  g.created_at,
  p.nome as paciente_nome,
  b.numero_carteira,
  c.nome as convenio_nome,
  a.codigo_atendimento,
  a.carater_atendimento,
  pr.nome as profissional_nome,
  pr.cbo,
  (coalesce(b.numero_carteira, '') <> '') as tem_carteira,
  (coalesce(pr.cbo, '') <> '') as tem_cbo,
  exists (
    select 1 from public.clinica_guia_itens gi where gi.guia_id = g.id
  ) as tem_itens
from public.clinica_guias_tiss g
join public.clinica_atendimentos a on a.id = g.atendimento_id
join public.clinica_pacientes p on p.id = g.paciente_id
left join public.clinica_beneficiarios b on b.id = g.beneficiario_id
join public.convenios c on c.id = g.convenio_id
left join public.clinica_profissionais pr on pr.id = g.profissional_id;

-- Isolamento por tenant para todas as tabelas clinicas.
do $$
declare
  t text;
begin
  foreach t in array array[
    'clinica_pacientes',
    'clinica_beneficiarios',
    'clinica_profissionais',
    'clinica_agenda',
    'clinica_atendimentos',
    'clinica_autorizacoes_tiss',
    'clinica_guias_tiss',
    'clinica_guia_itens',
    'clinica_prontuario_evolucoes'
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

revoke all on table public.clinica_tiss_fila_faturamento from anon;
grant select on table public.clinica_tiss_fila_faturamento to authenticated;

comment on table public.clinica_guias_tiss is
  'Guia canonica da Clinica MedSync. O XML deve ser gerado conforme a versao TISS configurada por operadora/unidade, sem hardcode de uma unica versao.';
comment on table public.clinica_prontuario_evolucoes is
  'Conteudo clinico interno. Nao deve ser serializado integralmente em mensagens TISS.';
