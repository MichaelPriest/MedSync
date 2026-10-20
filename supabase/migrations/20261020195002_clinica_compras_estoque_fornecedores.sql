-- MedSync Clínica ambulatorial: fornecedores, compras, estoque multiunidade e trilha de auditoria.
-- Aditiva: não altera as tabelas oficiais de Conciliação/TISS nem cria receitas TISS paralelas.
begin;

create table if not exists public.clinica_fornecedores (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  razao_social text not null check (length(btrim(razao_social)) > 0),
  nome_fantasia text,
  documento text,
  email text,
  telefone text,
  contato text,
  endereco jsonb not null default '{}'::jsonb,
  dados_pagamento jsonb not null default '{}'::jsonb,
  observacoes text,
  ativo boolean not null default true,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, documento)
);
create index if not exists clinica_fornecedores_busca_idx
  on public.clinica_fornecedores (tenant_id, ativo, razao_social);

create table if not exists public.clinica_estoque_produtos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  sku text not null,
  nome text not null check (length(btrim(nome)) > 0),
  descricao text,
  categoria text not null default 'geral',
  unidade_medida text not null default 'un',
  controla_lote boolean not null default false,
  controla_validade boolean not null default false,
  estoque_minimo numeric(14,3) not null default 0 check (estoque_minimo >= 0),
  custo_medio numeric(14,4) not null default 0 check (custo_medio >= 0),
  exige_aprovacao boolean not null default false,
  ativo boolean not null default true,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, sku)
);
create index if not exists clinica_estoque_produtos_nome_idx
  on public.clinica_estoque_produtos (tenant_id, ativo, nome);

create table if not exists public.clinica_estoque_saldos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  unidade_id uuid not null references public.unidades(id) on delete restrict,
  produto_id uuid not null references public.clinica_estoque_produtos(id) on delete restrict,
  lote text,
  validade date,
  quantidade numeric(14,3) not null default 0 check (quantidade >= 0),
  custo_unitario numeric(14,4) not null default 0 check (custo_unitario >= 0),
  updated_at timestamptz not null default now(),
  constraint clinica_estoque_saldos_unicos unique nulls not distinct (tenant_id, unidade_id, produto_id, lote, validade)
);
create index if not exists clinica_estoque_saldos_unidade_idx
  on public.clinica_estoque_saldos (tenant_id, unidade_id, produto_id);

create table if not exists public.clinica_compras (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  unidade_id uuid references public.unidades(id) on delete restrict,
  fornecedor_id uuid references public.clinica_fornecedores(id) on delete restrict,
  numero text not null,
  tipo text not null default 'compra' check (tipo in ('compra','servico')),
  status text not null default 'rascunho'
    check (status in ('rascunho','solicitada','em_cotacao','aguardando_aprovacao','aprovada','pedido_emitido','recebimento_parcial','recebida','cancelada')),
  solicitada_em timestamptz not null default now(),
  prevista_para date,
  recebida_em timestamptz,
  nota_fiscal text,
  chave_nfe text,
  condicao_pagamento text,
  centro_custo text,
  observacoes text,
  subtotal numeric(14,2) not null default 0 check (subtotal >= 0),
  desconto numeric(14,2) not null default 0 check (desconto >= 0),
  frete numeric(14,2) not null default 0 check (frete >= 0),
  tributos numeric(14,2) not null default 0 check (tributos >= 0),
  total numeric(14,2) not null default 0 check (total >= 0),
  financeiro_titulo_id uuid references public.clinica_financeiro_titulos(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  aprovado_por uuid references auth.users(id) on delete set null,
  aprovado_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, numero)
);
create index if not exists clinica_compras_fila_idx
  on public.clinica_compras (tenant_id, status, solicitada_em desc);

create table if not exists public.clinica_compra_itens (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  compra_id uuid not null references public.clinica_compras(id) on delete cascade,
  produto_id uuid references public.clinica_estoque_produtos(id) on delete restrict,
  descricao text not null,
  quantidade numeric(14,3) not null check (quantidade > 0),
  quantidade_recebida numeric(14,3) not null default 0 check (quantidade_recebida >= 0),
  custo_unitario numeric(14,4) not null check (custo_unitario >= 0),
  desconto numeric(14,2) not null default 0 check (desconto >= 0),
  total numeric(14,2) generated always as (round(greatest(0, quantidade * custo_unitario - desconto)::numeric, 2)) stored,
  lote text,
  validade date,
  created_at timestamptz not null default now(),
  check (quantidade_recebida <= quantidade)
);
create index if not exists clinica_compra_itens_compra_idx
  on public.clinica_compra_itens (tenant_id, compra_id);

create table if not exists public.clinica_estoque_movimentos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  unidade_id uuid not null references public.unidades(id) on delete restrict,
  produto_id uuid not null references public.clinica_estoque_produtos(id) on delete restrict,
  tipo text not null check (tipo in ('entrada_compra','saida_uso','ajuste_entrada','ajuste_saida','transferencia_entrada','transferencia_saida','devolucao')),
  quantidade numeric(14,3) not null check (quantidade > 0),
  custo_unitario numeric(14,4) not null default 0 check (custo_unitario >= 0),
  lote text,
  validade date,
  origem_tipo text not null,
  origem_id uuid,
  observacao text,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists clinica_estoque_movimentos_historico_idx
  on public.clinica_estoque_movimentos (tenant_id, unidade_id, produto_id, created_at desc);

create table if not exists public.clinica_estoque_transferencias (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  origem_unidade_id uuid not null references public.unidades(id) on delete restrict,
  destino_unidade_id uuid not null references public.unidades(id) on delete restrict,
  status text not null default 'rascunho' check (status in ('rascunho','solicitada','em_transito','recebida','cancelada')),
  solicitada_em timestamptz not null default now(),
  enviada_em timestamptz,
  recebida_em timestamptz,
  observacao text,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  recebido_por uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (origem_unidade_id <> destino_unidade_id)
);
create table if not exists public.clinica_estoque_transferencia_itens (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  transferencia_id uuid not null references public.clinica_estoque_transferencias(id) on delete cascade,
  produto_id uuid not null references public.clinica_estoque_produtos(id) on delete restrict,
  quantidade numeric(14,3) not null check (quantidade > 0),
  lote text,
  validade date,
  custo_unitario numeric(14,4) not null default 0 check (custo_unitario >= 0),
  created_at timestamptz not null default now()
);
create index if not exists clinica_estoque_transferencia_itens_idx
  on public.clinica_estoque_transferencia_itens (tenant_id, transferencia_id);

create table if not exists public.clinica_financeiro_auditoria (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  entidade text not null,
  entidade_id uuid not null,
  operacao text not null check (operacao in ('INSERT','UPDATE','DELETE')),
  antes jsonb,
  depois jsonb,
  ator_id uuid references auth.users(id) on delete set null default auth.uid(),
  ocorrido_em timestamptz not null default now()
);
create index if not exists clinica_financeiro_auditoria_tenant_idx
  on public.clinica_financeiro_auditoria (tenant_id, ocorrido_em desc);

-- Registra mudanças sem permitir edição da trilha por usuários da aplicação.
create or replace function private.clinica_financeiro_registrar_auditoria()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_row jsonb; v_old jsonb; v_new jsonb; v_tenant uuid; v_id uuid;
begin
  v_old := case when tg_op <> 'INSERT' then to_jsonb(old) else null end;
  v_new := case when tg_op <> 'DELETE' then to_jsonb(new) else null end;
  -- Nunca persistir dados bancários do fornecedor na trilha de auditoria.
  if v_old is not null then v_old := v_old - 'dados_pagamento'; end if;
  if v_new is not null then v_new := v_new - 'dados_pagamento'; end if;
  v_row := coalesce(v_new, v_old);
  v_tenant := (v_row->>'tenant_id')::uuid;
  v_id := (v_row->>'id')::uuid;
  insert into public.clinica_financeiro_auditoria (tenant_id, entidade, entidade_id, operacao, antes, depois, ator_id)
  values (v_tenant, tg_table_name, v_id, tg_op, v_old, v_new, auth.uid());
  return coalesce(new, old);
end $$;
revoke all on function private.clinica_financeiro_registrar_auditoria() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array[
    'clinica_fornecedores','clinica_estoque_produtos','clinica_estoque_saldos',
    'clinica_compras','clinica_compra_itens','clinica_estoque_movimentos',
    'clinica_estoque_transferencias','clinica_estoque_transferencia_itens'
  ] loop
    execute format('drop trigger if exists trg_auditoria_%I on public.%I', t, t);
    execute format('create trigger trg_auditoria_%I after insert or update or delete on public.%I for each row execute function private.clinica_financeiro_registrar_auditoria()', t, t);
  end loop;
end $$;

-- Todas as tabelas expostas aplicam isolamento pelo tenant ativo do perfil.
do $$
declare t text;
begin
  foreach t in array array[
    'clinica_fornecedores','clinica_estoque_produtos','clinica_estoque_saldos',
    'clinica_compras','clinica_compra_itens','clinica_estoque_movimentos',
    'clinica_estoque_transferencias','clinica_estoque_transferencia_itens',
    'clinica_financeiro_auditoria'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_select_tenant', t);
    execute format(
      'create policy %I on public.%I for select to authenticated using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status, ''ativo'') = ''ativo'' and p.tenant_id = %I.tenant_id))',
      t || '_select_tenant', t, t
    );
    if t <> 'clinica_financeiro_auditoria' then
      execute format('drop policy if exists %I on public.%I', t || '_insert_tenant', t);
      execute format(
        'create policy %I on public.%I for insert to authenticated with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status, ''ativo'') = ''ativo'' and p.tenant_id = %I.tenant_id))',
        t || '_insert_tenant', t, t
      );
      execute format('drop policy if exists %I on public.%I', t || '_update_tenant', t);
      execute format(
        'create policy %I on public.%I for update to authenticated using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status, ''ativo'') = ''ativo'' and p.tenant_id = %I.tenant_id)) with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status, ''ativo'') = ''ativo'' and p.tenant_id = %I.tenant_id))',
        t || '_update_tenant', t, t, t
      );
    end if;
  end loop;
end $$;

revoke all on table public.clinica_financeiro_auditoria from anon, authenticated;
grant select on table public.clinica_financeiro_auditoria to authenticated;
do $$
declare t text;
begin
  foreach t in array array[
    'clinica_fornecedores','clinica_estoque_produtos','clinica_estoque_saldos',
    'clinica_compras','clinica_compra_itens','clinica_estoque_movimentos',
    'clinica_estoque_transferencias','clinica_estoque_transferencia_itens'
  ] loop
    execute format('revoke all on table public.%I from anon', t);
    execute format('grant select, insert, update on table public.%I to authenticated', t);
  end loop;
end $$;

-- O vínculo da compra ao título financeiro é opcional até a confirmação do recebimento.
-- Receita de convênio continua exclusivamente nas tabelas oficiais conciliacoes/guias_tiss/glosas/recursos.
comment on table public.clinica_compras is 'Compras e serviços da Clínica ambulatorial; despesas somente são integradas ao financeiro após validação/recebimento, sem duplicar receitas TISS.';
comment on table public.clinica_estoque_movimentos is 'Livro imutável de movimentações de estoque por unidade, com origem rastreável.';
comment on table public.clinica_financeiro_auditoria is 'Trilha de auditoria somente leitura para usuários autenticados, isolada por tenant.';

commit;
