begin;

create table if not exists public.clinica_itens_grupos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  codigo text,
  nome text not null,
  descricao text,
  tipo_item text,
  ordem integer not null default 0,
  ativo boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint clinica_itens_grupos_nome_chk check (length(trim(nome)) between 2 and 120),
  constraint clinica_itens_grupos_tipo_chk check (tipo_item is null or tipo_item in ('material','medicamento','diaria','taxa','procedimento','honorario','exame','pacote','opme','gas_medicinal','servico','outro'))
);

create unique index if not exists clinica_itens_grupos_codigo_uq on public.clinica_itens_grupos(tenant_id, lower(codigo)) where codigo is not null and btrim(codigo) <> '';
create unique index if not exists clinica_itens_grupos_nome_uq on public.clinica_itens_grupos(tenant_id, lower(nome));

create table if not exists public.clinica_itens_subgrupos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  grupo_id uuid not null references public.clinica_itens_grupos(id) on delete restrict,
  codigo text,
  nome text not null,
  descricao text,
  ordem integer not null default 0,
  ativo boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint clinica_itens_subgrupos_nome_chk check (length(trim(nome)) between 2 and 120),
  constraint clinica_itens_subgrupos_grupo_nome_uq unique (tenant_id, grupo_id, nome)
);

create unique index if not exists clinica_itens_subgrupos_codigo_uq on public.clinica_itens_subgrupos(tenant_id, grupo_id, lower(codigo)) where codigo is not null and btrim(codigo) <> '';
create index if not exists clinica_itens_subgrupos_grupo_idx on public.clinica_itens_subgrupos(tenant_id, grupo_id, ativo);

create table if not exists public.clinica_itens_catalogo (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  unidade_id uuid references public.unidades(id) on delete set null,
  grupo_id uuid references public.clinica_itens_grupos(id) on delete restrict,
  subgrupo_id uuid references public.clinica_itens_subgrupos(id) on delete restrict,
  tipo_item text not null,
  codigo_interno text,
  nome text not null,
  nome_reduzido text,
  descricao text,
  especificacao_tecnica text,
  sinonimos text[] not null default '{}',
  marca text,
  fabricante text,
  modelo_referencia text,
  apresentacao text,
  principio_ativo text,
  concentracao text,
  forma_farmaceutica text,
  via_administracao text,
  registro_anvisa text,
  controlado_anvisa boolean not null default false,
  classe_terapeutica text,
  codigo_barras_ean text,
  codigo_tuss text,
  tabela_tuss text,
  codigo_cbhpm text,
  codigo_sigtap text,
  codigo_simpro text,
  codigo_brasindice text,
  codigo_proprio_operadora text,
  codigo_cnes_servico text,
  codigo_ncm text,
  codigo_cest text,
  cfop_padrao text,
  cst_icms text,
  csosn text,
  cst_pis text,
  cst_cofins text,
  cst_ipi text,
  aliquota_icms numeric(7,4),
  aliquota_iss numeric(7,4),
  aliquota_pis numeric(7,4),
  aliquota_cofins numeric(7,4),
  aliquota_ipi numeric(7,4),
  unidade_medida text not null default 'UN',
  unidade_cobranca text not null default 'UN',
  fator_conversao numeric(14,6) not null default 1,
  quantidade_embalagem numeric(14,4),
  controla_estoque boolean not null default false,
  controla_lote boolean not null default false,
  controla_validade boolean not null default false,
  estoque_minimo numeric(14,4) not null default 0,
  estoque_maximo numeric(14,4),
  exige_rastreabilidade boolean not null default false,
  exige_lote boolean not null default false,
  exige_validade boolean not null default false,
  exige_prescricao boolean not null default false,
  exige_autorizacao boolean not null default false,
  exige_laudo boolean not null default false,
  exige_anvisa boolean not null default false,
  exige_profissional_executante boolean not null default false,
  exige_conselho_profissional boolean not null default false,
  exige_cid boolean not null default false,
  permite_fracionamento boolean not null default false,
  permite_cobranca_parcial boolean not null default false,
  permite_repeticao boolean not null default true,
  requer_preparo text,
  instrucoes_uso text,
  instrucoes_cobranca text,
  tempo_estimado_minutos integer,
  quantidade_ch numeric(14,4),
  quantidade_uco numeric(14,4),
  porte text,
  porte_anestesico text,
  grau_participacao text,
  percentual_repasse_padrao numeric(7,4),
  valor_custo numeric(14,4) not null default 0,
  valor_venda numeric(14,4) not null default 0,
  valor_referencia numeric(14,4),
  valor_honorario numeric(14,4),
  valor_filme numeric(14,4),
  valor_taxa numeric(14,4),
  moeda char(3) not null default 'BRL',
  tributacao_natureza text,
  centro_custo text,
  conta_contabil text,
  fornecedor_preferencial_id uuid references public.clinica_fornecedores(id) on delete set null,
  estoque_produto_id uuid references public.clinica_estoque_produtos(id) on delete set null,
  tabela_precificacao_id uuid references public.clinica_tabelas_precificacao(id) on delete set null,
  ativo boolean not null default true,
  bloqueado_cobranca boolean not null default false,
  motivo_bloqueio text,
  vigencia_inicio date,
  vigencia_fim date,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint clinica_itens_catalogo_tipo_chk check (tipo_item in ('material','medicamento','diaria','taxa','procedimento','honorario','exame','pacote','opme','gas_medicinal','servico','outro')),
  constraint clinica_itens_catalogo_nome_chk check (length(trim(nome)) between 2 and 240),
  constraint clinica_itens_catalogo_unidade_chk check (length(trim(unidade_medida)) between 1 and 12 and length(trim(unidade_cobranca)) between 1 and 24),
  constraint clinica_itens_catalogo_fator_chk check (fator_conversao > 0),
  constraint clinica_itens_catalogo_quantidades_chk check (estoque_minimo >= 0 and (estoque_maximo is null or estoque_maximo >= estoque_minimo) and (quantidade_embalagem is null or quantidade_embalagem > 0)),
  constraint clinica_itens_catalogo_valores_chk check (valor_custo >= 0 and valor_venda >= 0 and (valor_referencia is null or valor_referencia >= 0) and (valor_honorario is null or valor_honorario >= 0)),
  constraint clinica_itens_catalogo_vigencia_chk check (vigencia_fim is null or vigencia_inicio is null or vigencia_fim >= vigencia_inicio),
  constraint clinica_itens_catalogo_tempo_chk check (tempo_estimado_minutos is null or tempo_estimado_minutos between 1 and 1440)
);

create unique index if not exists clinica_itens_catalogo_codigo_uq on public.clinica_itens_catalogo(tenant_id, lower(codigo_interno)) where codigo_interno is not null and btrim(codigo_interno) <> '';
create unique index if not exists clinica_itens_catalogo_ean_uq on public.clinica_itens_catalogo(tenant_id, codigo_barras_ean) where codigo_barras_ean is not null and btrim(codigo_barras_ean) <> '';
create index if not exists clinica_itens_catalogo_tipo_idx on public.clinica_itens_catalogo(tenant_id, tipo_item, ativo);
create index if not exists clinica_itens_catalogo_grupo_idx on public.clinica_itens_catalogo(tenant_id, grupo_id, subgrupo_id, ativo);
create index if not exists clinica_itens_catalogo_nome_idx on public.clinica_itens_catalogo(tenant_id, lower(nome));
create index if not exists clinica_itens_catalogo_tuss_idx on public.clinica_itens_catalogo(tenant_id, tabela_tuss, codigo_tuss) where codigo_tuss is not null;
create index if not exists clinica_itens_catalogo_sigtap_idx on public.clinica_itens_catalogo(tenant_id, codigo_sigtap) where codigo_sigtap is not null;
create index if not exists clinica_itens_catalogo_unidade_idx on public.clinica_itens_catalogo(tenant_id, unidade_id, ativo);
create index if not exists clinica_itens_catalogo_estoque_idx on public.clinica_itens_catalogo(tenant_id, estoque_produto_id) where estoque_produto_id is not null;

alter table public.clinica_tabela_itens_precificacao
  add column if not exists catalogo_item_id uuid references public.clinica_itens_catalogo(id) on delete set null;
create index if not exists clinica_tabela_itens_precificacao_catalogo_item_idx on public.clinica_tabela_itens_precificacao(tenant_id, catalogo_item_id) where catalogo_item_id is not null;

alter table public.clinica_guia_itens
  add column if not exists catalogo_item_id uuid references public.clinica_itens_catalogo(id) on delete set null;
create index if not exists clinica_guia_itens_catalogo_item_idx on public.clinica_guia_itens(tenant_id, catalogo_item_id) where catalogo_item_id is not null;

create or replace function private.clinica_catalogo_validar_relacoes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.unidade_id is not null and not exists (
    select 1 from public.unidades u
    where u.id = new.unidade_id and u.tenant_id = new.tenant_id
  ) then
    raise exception 'A unidade selecionada não pertence à organização atual.' using errcode = '23514';
  end if;
  if new.grupo_id is not null and not exists (
    select 1 from public.clinica_itens_grupos g
    where g.id = new.grupo_id and g.tenant_id = new.tenant_id
  ) then
    raise exception 'O grupo selecionado não pertence à organização atual.' using errcode = '23514';
  end if;
  if new.subgrupo_id is not null and not exists (
    select 1 from public.clinica_itens_subgrupos sg
    where sg.id = new.subgrupo_id and sg.tenant_id = new.tenant_id
      and sg.grupo_id = new.grupo_id
  ) then
    raise exception 'O subgrupo deve pertencer ao grupo e à organização selecionados.' using errcode = '23514';
  end if;
  if new.estoque_produto_id is not null and not exists (
    select 1 from public.clinica_estoque_produtos p
    where p.id = new.estoque_produto_id and p.tenant_id = new.tenant_id
  ) then
    raise exception 'O produto de estoque vinculado não pertence à organização atual.' using errcode = '23514';
  end if;
  if new.fornecedor_preferencial_id is not null and not exists (
    select 1 from public.clinica_fornecedores f
    where f.id = new.fornecedor_preferencial_id and f.tenant_id = new.tenant_id
  ) then
    raise exception 'O fornecedor vinculado não pertence à organização atual.' using errcode = '23514';
  end if;
  if new.tabela_precificacao_id is not null and not exists (
    select 1 from public.clinica_tabelas_precificacao t
    where t.id = new.tabela_precificacao_id and t.tenant_id = new.tenant_id
  ) then
    raise exception 'A tabela de precificação não pertence à organização atual.' using errcode = '23514';
  end if;
  new.updated_at := now();
  if new.updated_by is null then new.updated_by := (select auth.uid()); end if;
  return new;
end;
$$;

create or replace function private.clinica_catalogo_subgrupo_validar_relacao()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.clinica_itens_grupos g
    where g.id = new.grupo_id and g.tenant_id = new.tenant_id
  ) then
    raise exception 'O grupo do subgrupo não pertence à organização atual.' using errcode = '23514';
  end if;
  new.updated_at := now();
  if new.updated_by is null then new.updated_by := (select auth.uid()); end if;
  return new;
end;
$$;

drop trigger if exists trg_clinica_itens_catalogo_relacoes on public.clinica_itens_catalogo;
create trigger trg_clinica_itens_catalogo_relacoes before insert or update on public.clinica_itens_catalogo
for each row execute function private.clinica_catalogo_validar_relacoes();

drop trigger if exists trg_clinica_itens_subgrupos_relacao on public.clinica_itens_subgrupos;
create trigger trg_clinica_itens_subgrupos_relacao before insert or update on public.clinica_itens_subgrupos
for each row execute function private.clinica_catalogo_subgrupo_validar_relacao();

create or replace function private.clinica_catalogo_atualizar_timestamp()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  if new.updated_by is null then new.updated_by := (select auth.uid()); end if;
  return new;
end;
$$;

drop trigger if exists trg_clinica_itens_grupos_updated_at on public.clinica_itens_grupos;
create trigger trg_clinica_itens_grupos_updated_at before update on public.clinica_itens_grupos
for each row execute function private.clinica_catalogo_atualizar_timestamp();

drop trigger if exists trg_clinica_itens_subgrupos_updated_at on public.clinica_itens_subgrupos;
create trigger trg_clinica_itens_subgrupos_updated_at before update on public.clinica_itens_subgrupos
for each row execute function private.clinica_catalogo_atualizar_timestamp();

alter table public.clinica_itens_grupos enable row level security;
alter table public.clinica_itens_subgrupos enable row level security;
alter table public.clinica_itens_catalogo enable row level security;

drop policy if exists clinica_itens_grupos_tenant_select on public.clinica_itens_grupos;
create policy clinica_itens_grupos_tenant_select on public.clinica_itens_grupos for select to authenticated
using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status,'ativo') = 'ativo' and p.tenant_id = clinica_itens_grupos.tenant_id));
drop policy if exists clinica_itens_grupos_tenant_insert on public.clinica_itens_grupos;
create policy clinica_itens_grupos_tenant_insert on public.clinica_itens_grupos for insert to authenticated
with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status,'ativo') = 'ativo' and p.tenant_id = clinica_itens_grupos.tenant_id));
drop policy if exists clinica_itens_grupos_tenant_update on public.clinica_itens_grupos;
create policy clinica_itens_grupos_tenant_update on public.clinica_itens_grupos for update to authenticated
using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status,'ativo') = 'ativo' and p.tenant_id = clinica_itens_grupos.tenant_id))
with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status,'ativo') = 'ativo' and p.tenant_id = clinica_itens_grupos.tenant_id));
drop policy if exists clinica_itens_grupos_tenant_delete on public.clinica_itens_grupos;
create policy clinica_itens_grupos_tenant_delete on public.clinica_itens_grupos for delete to authenticated
using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status,'ativo') = 'ativo' and p.tenant_id = clinica_itens_grupos.tenant_id));

drop policy if exists clinica_itens_subgrupos_tenant_select on public.clinica_itens_subgrupos;
create policy clinica_itens_subgrupos_tenant_select on public.clinica_itens_subgrupos for select to authenticated
using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status,'ativo') = 'ativo' and p.tenant_id = clinica_itens_subgrupos.tenant_id));
drop policy if exists clinica_itens_subgrupos_tenant_insert on public.clinica_itens_subgrupos;
create policy clinica_itens_subgrupos_tenant_insert on public.clinica_itens_subgrupos for insert to authenticated
with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status,'ativo') = 'ativo' and p.tenant_id = clinica_itens_subgrupos.tenant_id));
drop policy if exists clinica_itens_subgrupos_tenant_update on public.clinica_itens_subgrupos;
create policy clinica_itens_subgrupos_tenant_update on public.clinica_itens_subgrupos for update to authenticated
using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status,'ativo') = 'ativo' and p.tenant_id = clinica_itens_subgrupos.tenant_id))
with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status,'ativo') = 'ativo' and p.tenant_id = clinica_itens_subgrupos.tenant_id));
drop policy if exists clinica_itens_subgrupos_tenant_delete on public.clinica_itens_subgrupos;
create policy clinica_itens_subgrupos_tenant_delete on public.clinica_itens_subgrupos for delete to authenticated
using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status,'ativo') = 'ativo' and p.tenant_id = clinica_itens_subgrupos.tenant_id));

drop policy if exists clinica_itens_catalogo_tenant_select on public.clinica_itens_catalogo;
create policy clinica_itens_catalogo_tenant_select on public.clinica_itens_catalogo for select to authenticated
using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status,'ativo') = 'ativo' and p.tenant_id = clinica_itens_catalogo.tenant_id));
drop policy if exists clinica_itens_catalogo_tenant_insert on public.clinica_itens_catalogo;
create policy clinica_itens_catalogo_tenant_insert on public.clinica_itens_catalogo for insert to authenticated
with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status,'ativo') = 'ativo' and p.tenant_id = clinica_itens_catalogo.tenant_id));
drop policy if exists clinica_itens_catalogo_tenant_update on public.clinica_itens_catalogo;
create policy clinica_itens_catalogo_tenant_update on public.clinica_itens_catalogo for update to authenticated
using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status,'ativo') = 'ativo' and p.tenant_id = clinica_itens_catalogo.tenant_id))
with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status,'ativo') = 'ativo' and p.tenant_id = clinica_itens_catalogo.tenant_id));
drop policy if exists clinica_itens_catalogo_tenant_delete on public.clinica_itens_catalogo;
create policy clinica_itens_catalogo_tenant_delete on public.clinica_itens_catalogo for delete to authenticated
using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status,'ativo') = 'ativo' and p.tenant_id = clinica_itens_catalogo.tenant_id));

grant select, insert, update, delete on public.clinica_itens_grupos, public.clinica_itens_subgrupos, public.clinica_itens_catalogo to authenticated;
revoke all on public.clinica_itens_grupos, public.clinica_itens_subgrupos, public.clinica_itens_catalogo from anon;


create or replace function private.clinica_catalogo_validar_vinculo_item()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.catalogo_item_id is not null and not exists (
    select 1 from public.clinica_itens_catalogo i
    where i.id = new.catalogo_item_id and i.tenant_id = new.tenant_id
  ) then
    raise exception 'O item do catálogo deve pertencer à mesma organização do registro.' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_clinica_tabela_precificacao_item_catalogo_tenant on public.clinica_tabela_itens_precificacao;
create trigger trg_clinica_tabela_precificacao_item_catalogo_tenant
before insert or update of catalogo_item_id, tenant_id on public.clinica_tabela_itens_precificacao
for each row execute function private.clinica_catalogo_validar_vinculo_item();

drop trigger if exists trg_clinica_guia_item_catalogo_tenant on public.clinica_guia_itens;
create trigger trg_clinica_guia_item_catalogo_tenant
before insert or update of catalogo_item_id, tenant_id on public.clinica_guia_itens
for each row execute function private.clinica_catalogo_validar_vinculo_item();

commit;
