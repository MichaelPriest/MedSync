-- MedSync Clinica — núcleo financeiro operacional.
-- Mantém o financeiro próprio da Clínica (particular, coparticipação, despesas,
-- impostos e repasses) e deixa recebimentos TISS/convênio vinculados à Conciliação
-- como fonte de verdade quando houver integração entre os produtos.

create table if not exists public.clinica_financeiro_titulos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  unidade_id uuid references public.unidades(id) on delete set null,
  tipo text not null check (tipo in ('receber','pagar')),
  natureza text not null check (natureza in (
    'faturamento_convenio',
    'paciente_particular',
    'coparticipacao',
    'repasse_profissional',
    'salario',
    'imposto',
    'fornecedor',
    'despesa_operacional',
    'reembolso',
    'outro'
  )),
  origem text not null default 'manual' check (origem in (
    'manual','atendimento','guia_tiss','lote_tiss','contrato_profissional','conciliacao','outro'
  )),
  origem_id uuid,
  atendimento_id uuid references public.clinica_atendimentos(id) on delete set null,
  guia_id uuid references public.clinica_guias_tiss(id) on delete set null,
  convenio_id uuid references public.convenios(id) on delete set null,
  paciente_id uuid references public.clinica_pacientes(id) on delete set null,
  profissional_id uuid references public.clinica_profissionais(id) on delete set null,
  conciliacao_id uuid references public.conciliacoes(id) on delete set null,
  descricao text not null,
  numero_documento text,
  competencia date,
  emitido_em date not null default current_date,
  vencimento_em date,
  valor_original numeric(14,2) not null default 0 check (valor_original >= 0),
  valor_desconto numeric(14,2) not null default 0 check (valor_desconto >= 0),
  valor_acrescimo numeric(14,2) not null default 0 check (valor_acrescimo >= 0),
  valor_tributos numeric(14,2) not null default 0 check (valor_tributos >= 0),
  valor_liquido numeric(14,2) generated always as (
    round(greatest(0, valor_original - valor_desconto + valor_acrescimo - valor_tributos)::numeric, 2)
  ) stored,
  valor_baixado numeric(14,2) not null default 0 check (valor_baixado >= 0),
  saldo numeric(14,2) not null default 0 check (saldo >= 0),
  status text not null default 'aberto' check (status in (
    'previsto','aberto','parcial','pago','vencido','cancelado'
  )),
  tributos_detalhe jsonb not null default '{}'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists clinica_financeiro_titulos_origem_uidx
  on public.clinica_financeiro_titulos (tenant_id, origem, origem_id, tipo, natureza)
  where origem_id is not null and status <> 'cancelado';

create index if not exists clinica_financeiro_titulos_status_idx
  on public.clinica_financeiro_titulos (tenant_id, tipo, status, vencimento_em);
create index if not exists clinica_financeiro_titulos_convenio_idx
  on public.clinica_financeiro_titulos (tenant_id, convenio_id, vencimento_em);
create index if not exists clinica_financeiro_titulos_profissional_idx
  on public.clinica_financeiro_titulos (tenant_id, profissional_id, vencimento_em);

create table if not exists public.clinica_financeiro_movimentos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  titulo_id uuid not null references public.clinica_financeiro_titulos(id) on delete cascade,
  tipo text not null check (tipo in ('baixa','estorno','ajuste_positivo','ajuste_negativo')),
  valor numeric(14,2) not null check (valor > 0),
  realizado_em timestamptz not null default now(),
  forma_pagamento text,
  conta text,
  referencia text,
  comprovante_storage_path text,
  observacoes text,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists clinica_financeiro_movimentos_titulo_idx
  on public.clinica_financeiro_movimentos (tenant_id, titulo_id, realizado_em desc);

create table if not exists public.clinica_repasses_profissionais (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  unidade_id uuid references public.unidades(id) on delete set null,
  profissional_id uuid not null references public.clinica_profissionais(id) on delete restrict,
  atendimento_id uuid references public.clinica_atendimentos(id) on delete set null,
  guia_id uuid references public.clinica_guias_tiss(id) on delete set null,
  guia_item_id uuid references public.clinica_guia_itens(id) on delete set null,
  contrato_profissional_id uuid references public.clinica_profissional_contratos(id) on delete set null,
  competencia date not null,
  base_calculo numeric(14,2) not null default 0 check (base_calculo >= 0),
  percentual numeric(8,4),
  valor_fixo numeric(14,2),
  valor_repasse numeric(14,2) not null default 0 check (valor_repasse >= 0),
  status text not null default 'previsto' check (status in ('previsto','liberado','pago','cancelado')),
  titulo_pagar_id uuid references public.clinica_financeiro_titulos(id) on delete set null,
  regra_aplicada jsonb not null default '{}'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists clinica_repasses_profissionais_competencia_idx
  on public.clinica_repasses_profissionais (tenant_id, profissional_id, competencia, status);

create or replace function public.clinica_financeiro_recalcular_titulo()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $fn$
declare
  v_titulo_id uuid := coalesce(new.titulo_id, old.titulo_id);
  v_titulo public.clinica_financeiro_titulos%rowtype;
  v_movimentado numeric(14,2);
  v_saldo numeric(14,2);
  v_status text;
begin
  select *
    into v_titulo
    from public.clinica_financeiro_titulos
   where id = v_titulo_id
   for update;

  if not found then
    return coalesce(new, old);
  end if;

  select coalesce(sum(
    case m.tipo
      when 'baixa' then m.valor
      when 'ajuste_positivo' then m.valor
      when 'estorno' then -m.valor
      when 'ajuste_negativo' then -m.valor
      else 0
    end
  ), 0)
    into v_movimentado
    from public.clinica_financeiro_movimentos m
   where m.titulo_id = v_titulo_id;

  v_movimentado := greatest(0, v_movimentado);
  v_saldo := greatest(0, v_titulo.valor_liquido - v_movimentado);

  v_status := case
    when v_titulo.status = 'cancelado' then 'cancelado'
    when v_saldo <= 0 and v_titulo.valor_liquido > 0 then 'pago'
    when v_movimentado > 0 then 'parcial'
    when v_titulo.vencimento_em is not null and v_titulo.vencimento_em < current_date then 'vencido'
    when v_titulo.status = 'previsto' then 'previsto'
    else 'aberto'
  end;

  update public.clinica_financeiro_titulos
     set valor_baixado = round(v_movimentado, 2),
         saldo = round(v_saldo, 2),
         status = v_status,
         updated_at = now()
   where id = v_titulo_id;

  return coalesce(new, old);
end
$fn$;

revoke all on function public.clinica_financeiro_recalcular_titulo()
  from public, anon, authenticated;

drop trigger if exists trg_clinica_financeiro_recalcular_titulo
  on public.clinica_financeiro_movimentos;
create trigger trg_clinica_financeiro_recalcular_titulo
after insert or update or delete on public.clinica_financeiro_movimentos
for each row execute function public.clinica_financeiro_recalcular_titulo();

create or replace function public.clinica_financeiro_inicializar_saldo()
returns trigger
language plpgsql
set search_path = public, pg_catalog
as $fn$
begin
  if tg_op = 'INSERT' then
    new.saldo := greatest(0, round((new.valor_original - new.valor_desconto + new.valor_acrescimo - new.valor_tributos)::numeric, 2));
  elsif (
    new.valor_original is distinct from old.valor_original
    or new.valor_desconto is distinct from old.valor_desconto
    or new.valor_acrescimo is distinct from old.valor_acrescimo
    or new.valor_tributos is distinct from old.valor_tributos
  ) then
    new.saldo := greatest(
      0,
      round((new.valor_original - new.valor_desconto + new.valor_acrescimo - new.valor_tributos - new.valor_baixado)::numeric, 2)
    );
  end if;
  return new;
end
$fn$;

drop trigger if exists trg_clinica_financeiro_inicializar_saldo
  on public.clinica_financeiro_titulos;
create trigger trg_clinica_financeiro_inicializar_saldo
before insert or update of valor_original, valor_desconto, valor_acrescimo, valor_tributos
on public.clinica_financeiro_titulos
for each row execute function public.clinica_financeiro_inicializar_saldo();

create or replace function private.clinica_financeiro_sync_lote_tiss()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $fn$
declare
  v_prazo integer;
  v_vencimento date;
begin
  if new.status not in ('enviado','protocolado','processado') then
    return new;
  end if;

  select coalesce(cc.prazo_pagamento_dias, 30)
    into v_prazo
    from public.clinica_convenio_configuracoes cc
   where cc.tenant_id = new.tenant_id
     and cc.convenio_id = new.convenio_id
   limit 1;

  v_prazo := coalesce(v_prazo, 30);
  v_vencimento := coalesce(new.data_envio::date, current_date) + v_prazo;

  insert into public.clinica_financeiro_titulos (
    tenant_id,
    unidade_id,
    tipo,
    natureza,
    origem,
    origem_id,
    convenio_id,
    descricao,
    numero_documento,
    competencia,
    emitido_em,
    vencimento_em,
    valor_original,
    status,
    metadata
  ) values (
    new.tenant_id,
    new.unidade_id,
    'receber',
    'faturamento_convenio',
    'lote_tiss',
    new.id,
    new.convenio_id,
    concat('Lote TISS ', new.numero_lote),
    new.numero_lote,
    new.competencia,
    coalesce(new.data_envio::date, current_date),
    v_vencimento,
    new.valor_total,
    case when new.status = 'processado' then 'aberto' else 'previsto' end,
    jsonb_build_object(
      'protocolo', new.protocolo,
      'versao_tiss', new.versao_tiss,
      'modo_envio', new.modo_envio
    )
  )
  on conflict (tenant_id, origem, origem_id, tipo, natureza)
    where origem_id is not null and status <> 'cancelado'
  do update set
    valor_original = excluded.valor_original,
    numero_documento = excluded.numero_documento,
    competencia = excluded.competencia,
    vencimento_em = excluded.vencimento_em,
    convenio_id = excluded.convenio_id,
    unidade_id = excluded.unidade_id,
    metadata = public.clinica_financeiro_titulos.metadata || excluded.metadata,
    updated_at = now();

  return new;
end
$fn$;

revoke all on function private.clinica_financeiro_sync_lote_tiss()
  from public, anon, authenticated;

drop trigger if exists trg_clinica_financeiro_sync_lote_tiss
  on public.clinica_lotes_tiss;
create trigger trg_clinica_financeiro_sync_lote_tiss
after insert or update of status, valor_total, data_envio, protocolo
on public.clinica_lotes_tiss
for each row execute function private.clinica_financeiro_sync_lote_tiss();

do $rls$
declare t text;
begin
  foreach t in array array[
    'clinica_financeiro_titulos',
    'clinica_financeiro_movimentos',
    'clinica_repasses_profissionais'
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

comment on table public.clinica_financeiro_titulos is
  'Contas a receber e a pagar próprias da Clínica. Recebimentos de convênio integrados à Conciliação continuam tendo a evidência TISS como fonte financeira autoritativa.';
comment on table public.clinica_repasses_profissionais is
  'Memória de cálculo e pagamento de repasses a profissionais vinculados aos atendimentos da Clínica.';
