-- Complementos do workspace ambulatorial: laudos assináveis e itens de autorização.
-- Regras derivadas de referências funcionais, adaptadas ao modelo clinica_* e ao isolamento por tenant.

create table if not exists public.clinica_autorizacao_itens (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  autorizacao_id uuid not null references public.clinica_autorizacoes_tiss(id) on delete cascade,
  atendimento_id uuid not null references public.clinica_atendimentos(id) on delete cascade,
  guia_item_id uuid references public.clinica_guia_itens(id) on delete set null,
  sequencia integer not null default 1 check (sequencia > 0),
  codigo_tabela text not null default '22',
  codigo_procedimento text not null,
  descricao text,
  quantidade_solicitada numeric(12,4) not null default 1 check (quantidade_solicitada > 0),
  quantidade_autorizada numeric(12,4) not null default 0 check (quantidade_autorizada >= 0),
  quantidade_utilizada numeric(12,4) not null default 0 check (quantidade_utilizada >= 0),
  valor_unitario numeric(14,2) check (valor_unitario is null or valor_unitario >= 0),
  status text not null default 'pendente'
    check (status in ('pendente','autorizado','parcial','negado','cancelado')),
  validade_ate date,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint clinica_autorizacao_itens_seq_unique unique (autorizacao_id, sequencia)
);

create index if not exists clinica_autorizacao_itens_atendimento_idx
  on public.clinica_autorizacao_itens (tenant_id, atendimento_id, codigo_procedimento);
create index if not exists clinica_autorizacao_itens_guia_item_idx
  on public.clinica_autorizacao_itens (guia_item_id) where guia_item_id is not null;

alter table public.clinica_autorizacao_itens enable row level security;

drop policy if exists clinica_autorizacao_itens_tenant_select on public.clinica_autorizacao_itens;
create policy clinica_autorizacao_itens_tenant_select
  on public.clinica_autorizacao_itens for select to authenticated
  using (exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and coalesce(p.status, 'ativo') = 'ativo'
      and p.tenant_id = clinica_autorizacao_itens.tenant_id
  ));

drop policy if exists clinica_autorizacao_itens_tenant_insert on public.clinica_autorizacao_itens;
create policy clinica_autorizacao_itens_tenant_insert
  on public.clinica_autorizacao_itens for insert to authenticated
  with check (exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and coalesce(p.status, 'ativo') = 'ativo'
      and p.tenant_id = clinica_autorizacao_itens.tenant_id
  ));

drop policy if exists clinica_autorizacao_itens_tenant_update on public.clinica_autorizacao_itens;
create policy clinica_autorizacao_itens_tenant_update
  on public.clinica_autorizacao_itens for update to authenticated
  using (exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and coalesce(p.status, 'ativo') = 'ativo'
      and p.tenant_id = clinica_autorizacao_itens.tenant_id
  ))
  with check (exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and coalesce(p.status, 'ativo') = 'ativo'
      and p.tenant_id = clinica_autorizacao_itens.tenant_id
  ));

grant select, insert, update on table public.clinica_autorizacao_itens to authenticated;

create or replace function public.clinica_registrar_laudo_exame(
  p_tenant_id uuid,
  p_exame_id uuid,
  p_profissional_id uuid default null,
  p_resultado_resumo text default null,
  p_laudo_texto text default null,
  p_assinar boolean default false
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
declare
  v_exame public.clinica_exames%rowtype;
  v_agora timestamptz := now();
  v_laudo text := btrim(coalesce(p_laudo_texto, ''));
  v_snapshot jsonb := '{}'::jsonb;
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode = '42501';
  end if;

  if v_laudo = '' then
    raise exception 'LAUDO_TEXTO_OBRIGATORIO';
  end if;

  select * into v_exame
    from public.clinica_exames
   where id = p_exame_id
     and tenant_id = p_tenant_id
   for update;

  if not found then
    raise exception 'EXAME_NAO_LOCALIZADO';
  end if;

  if v_exame.laudo_assinado_em is not null then
    raise exception 'LAUDO_ASSINADO_IMUTAVEL' using errcode = '23514';
  end if;

  if p_assinar then
    v_snapshot := jsonb_build_object(
      'exame_id', v_exame.id,
      'tenant_id', v_exame.tenant_id,
      'atendimento_id', v_exame.atendimento_id,
      'codigo_tuss', v_exame.codigo_tuss,
      'descricao', v_exame.descricao,
      'resultado_resumo', nullif(btrim(coalesce(p_resultado_resumo, '')), ''),
      'laudo_texto', v_laudo,
      'profissional_id', p_profissional_id,
      'assinado_por', (select auth.uid()),
      'assinado_em', v_agora
    );
  end if;

  update public.clinica_exames
     set resultado_resumo = nullif(btrim(coalesce(p_resultado_resumo, '')), ''),
         laudo_texto = v_laudo,
         laudado_por_profissional_id = coalesce(p_profissional_id, laudado_por_profissional_id),
         laudado_em = coalesce(laudado_em, v_agora),
         laudo_assinado_em = case when p_assinar then v_agora else laudo_assinado_em end,
         laudo_snapshot = case when p_assinar then v_snapshot else laudo_snapshot end,
         status = 'laudado',
         updated_at = v_agora
   where id = p_exame_id
     and tenant_id = p_tenant_id;

  return jsonb_build_object(
    'exame_id', p_exame_id,
    'status', 'laudado',
    'laudado_em', v_agora,
    'assinado_em', case when p_assinar then v_agora else null end
  );
end
$$;

revoke all on function public.clinica_registrar_laudo_exame(uuid, uuid, uuid, text, text, boolean) from public, anon;
grant execute on function public.clinica_registrar_laudo_exame(uuid, uuid, uuid, text, text, boolean) to authenticated;

create or replace function public.clinica_validar_saldo_autorizado(
  p_tenant_id uuid,
  p_atendimento_id uuid,
  p_codigo_procedimento text,
  p_quantidade numeric,
  p_quantidade_restaurada numeric default 0
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
declare
  v_item public.clinica_autorizacao_itens%rowtype;
  v_quantidade numeric := coalesce(p_quantidade, 0);
  v_saldo numeric;
begin
  if v_quantidade <= 0 then
    return jsonb_build_object(
      'pode', false,
      'pendente', false,
      'saldo', 0,
      'mensagem', 'Informe uma quantidade maior que zero.'
    );
  end if;

  select ai.* into v_item
    from public.clinica_autorizacao_itens ai
   where ai.tenant_id = p_tenant_id
     and ai.atendimento_id = p_atendimento_id
     and ai.codigo_procedimento = btrim(coalesce(p_codigo_procedimento, ''))
     and ai.status in ('autorizado','parcial')
   order by ai.updated_at desc
   limit 1;

  if not found then
    return jsonb_build_object(
      'pode', true,
      'pendente', true,
      'saldo', null,
      'mensagem', 'Procedimento sem autorização suficiente; manter pendência para validação antes do faturamento.'
    );
  end if;

  v_saldo := v_item.quantidade_autorizada - v_item.quantidade_utilizada + coalesce(p_quantidade_restaurada, 0);

  if v_quantidade > v_saldo then
    return jsonb_build_object(
      'pode', false,
      'pendente', false,
      'saldo', v_saldo,
      'mensagem', format('Quantidade excede o saldo autorizado. Saldo disponível: %s', v_saldo)
    );
  end if;

  return jsonb_build_object(
    'pode', true,
    'pendente', false,
    'saldo', v_saldo,
    'mensagem', ''
  );
end
$$;

revoke all on function public.clinica_validar_saldo_autorizado(uuid, uuid, text, numeric, numeric) from public, anon;
grant execute on function public.clinica_validar_saldo_autorizado(uuid, uuid, text, numeric, numeric) to authenticated;

comment on table public.clinica_autorizacao_itens is
  'Itens de autorização ambulatorial por procedimento, incluindo saldo autorizado e quantidade utilizada para prevenção de glosa.';
comment on function public.clinica_validar_saldo_autorizado(uuid, uuid, text, numeric, numeric) is
  'Valida quantidade lançada contra o saldo autorizado do procedimento no atendimento ambulatorial.';
