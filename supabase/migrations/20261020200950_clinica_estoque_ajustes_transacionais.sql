-- Ajustes manuais de estoque: registro imutável, saldo e livro de movimentos atômicos.
begin;

create table if not exists public.clinica_estoque_ajustes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  unidade_id uuid not null references public.unidades(id) on delete restrict,
  produto_id uuid not null references public.clinica_estoque_produtos(id) on delete restrict,
  tipo text not null check (tipo in ('ajuste_entrada','ajuste_saida')),
  quantidade numeric(14,3) not null check (quantidade > 0),
  lote text,
  validade date,
  custo_unitario numeric(14,4) not null default 0 check (custo_unitario >= 0),
  motivo text not null check (length(btrim(motivo)) > 0),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists clinica_estoque_ajustes_tenant_unidade_idx
  on public.clinica_estoque_ajustes(tenant_id, unidade_id, created_at desc);
create index if not exists clinica_estoque_ajustes_produto_idx
  on public.clinica_estoque_ajustes(tenant_id, produto_id, created_at desc);
create index if not exists clinica_estoque_ajustes_created_by_idx
  on public.clinica_estoque_ajustes(created_by);

alter table public.clinica_estoque_ajustes enable row level security;
drop policy if exists clinica_estoque_ajustes_select_tenant on public.clinica_estoque_ajustes;
create policy clinica_estoque_ajustes_select_tenant
on public.clinica_estoque_ajustes for select to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id = (select auth.uid())
    and coalesce(p.status,'ativo') = 'ativo'
    and p.tenant_id = clinica_estoque_ajustes.tenant_id
));
revoke all on public.clinica_estoque_ajustes from anon, authenticated;
grant select on public.clinica_estoque_ajustes to authenticated;

drop trigger if exists trg_auditoria_clinica_estoque_ajustes on public.clinica_estoque_ajustes;
create trigger trg_auditoria_clinica_estoque_ajustes
after insert or update or delete on public.clinica_estoque_ajustes
for each row execute function private.clinica_financeiro_registrar_auditoria();

create or replace function public.clinica_estoque_ajustar_saldo(
  p_tenant_id uuid,
  p_unidade_id uuid,
  p_produto_id uuid,
  p_tipo text,
  p_quantidade numeric,
  p_lote text default null,
  p_validade date default null,
  p_custo_unitario numeric default null,
  p_motivo text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_controla_lote boolean;
  v_controla_validade boolean;
  v_custo_medio_produto numeric(14,4);
  v_saldo public.clinica_estoque_saldos%rowtype;
  v_saldo_id uuid;
  v_ajuste_id uuid := gen_random_uuid();
  v_custo numeric(14,4);
  v_custo_medio_atualizado numeric(14,4);
  v_tem_saldo boolean;
begin
  if v_uid is null then
    raise exception 'Autenticação obrigatória.' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = v_uid and p.tenant_id = p_tenant_id and coalesce(p.status,'ativo') = 'ativo'
  ) then
    raise exception 'Organização inválida ou perfil inativo.' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.unidades u where u.id = p_unidade_id and u.tenant_id = p_tenant_id
  ) then
    raise exception 'Unidade inválida para a organização.' using errcode = '42501';
  end if;
  if p_tipo not in ('ajuste_entrada','ajuste_saida') then
    raise exception 'Tipo de ajuste inválido.' using errcode = '22023';
  end if;
  if p_quantidade is null or p_quantidade <= 0 then
    raise exception 'A quantidade do ajuste deve ser positiva.' using errcode = '22023';
  end if;
  if nullif(btrim(coalesce(p_motivo,'')),'') is null then
    raise exception 'Informe o motivo do ajuste.' using errcode = '22023';
  end if;

  select p.controla_lote, p.controla_validade, p.custo_medio
    into v_controla_lote, v_controla_validade, v_custo_medio_produto
  from public.clinica_estoque_produtos p
  where p.id = p_produto_id and p.tenant_id = p_tenant_id and p.ativo;
  if not found then
    raise exception 'Produto inválido, inativo ou de outra organização.' using errcode = '23514';
  end if;
  if coalesce(v_controla_lote,false) and nullif(btrim(coalesce(p_lote,'')),'') is null then
    raise exception 'Informe o lote para este produto.' using errcode = '22023';
  end if;
  if coalesce(v_controla_validade,false) and p_validade is null then
    raise exception 'Informe a validade para este produto.' using errcode = '22023';
  end if;
  if p_custo_unitario is not null and p_custo_unitario < 0 then
    raise exception 'O custo unitário não pode ser negativo.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(concat_ws('|',p_tenant_id::text,p_unidade_id::text,p_produto_id::text,coalesce(nullif(btrim(p_lote),''),'∅'),coalesce(p_validade::text,'∅')),0));

  select s.* into v_saldo
  from public.clinica_estoque_saldos s
  where s.tenant_id = p_tenant_id
    and s.unidade_id = p_unidade_id
    and s.produto_id = p_produto_id
    and s.lote is not distinct from nullif(btrim(p_lote),'')
    and s.validade is not distinct from p_validade
  for update;
  v_tem_saldo := found;

  if p_tipo = 'ajuste_saida' and (not v_tem_saldo or v_saldo.quantidade < p_quantidade) then
    raise exception 'ESTOQUE_INSUFICIENTE: o ajuste de saída excede o saldo disponível.' using errcode = '23514';
  end if;

  v_custo := coalesce(p_custo_unitario, case when v_tem_saldo then v_saldo.custo_unitario else v_custo_medio_produto end, 0);

  insert into public.clinica_estoque_ajustes(
    id,tenant_id,unidade_id,produto_id,tipo,quantidade,lote,validade,custo_unitario,motivo,created_by
  ) values (
    v_ajuste_id,p_tenant_id,p_unidade_id,p_produto_id,p_tipo,p_quantidade,
    nullif(btrim(p_lote),''),p_validade,v_custo,btrim(p_motivo),v_uid
  );

  if v_tem_saldo then
    if p_tipo = 'ajuste_entrada' then
      update public.clinica_estoque_saldos
      set quantidade = quantidade + p_quantidade,
          custo_unitario = case
            when p_custo_unitario is null then custo_unitario
            else round(((quantidade * custo_unitario) + (p_quantidade * v_custo)) / (quantidade + p_quantidade), 4)
          end,
          updated_at = now()
      where id = v_saldo.id
      returning id into v_saldo_id;
    else
      update public.clinica_estoque_saldos
      set quantidade = quantidade - p_quantidade, updated_at = now()
      where id = v_saldo.id
      returning id into v_saldo_id;
    end if;
  else
    insert into public.clinica_estoque_saldos(
      tenant_id,unidade_id,produto_id,lote,validade,quantidade,custo_unitario
    ) values (
      p_tenant_id,p_unidade_id,p_produto_id,nullif(btrim(p_lote),''),p_validade,p_quantidade,v_custo
    )
    returning id into v_saldo_id;
  end if;

  insert into public.clinica_estoque_movimentos(
    tenant_id,unidade_id,produto_id,tipo,quantidade,custo_unitario,lote,validade,origem_tipo,origem_id,observacao,created_by
  ) values (
    p_tenant_id,p_unidade_id,p_produto_id,p_tipo,p_quantidade,v_custo,nullif(btrim(p_lote),''),p_validade,
    'ajuste_manual',v_ajuste_id,btrim(p_motivo),v_uid
  );

  select round(sum(s.quantidade * s.custo_unitario) / nullif(sum(s.quantidade),0),4)
    into v_custo_medio_atualizado
  from public.clinica_estoque_saldos s
  where s.tenant_id = p_tenant_id and s.produto_id = p_produto_id and s.quantidade > 0;
  if v_custo_medio_atualizado is not null then
    update public.clinica_estoque_produtos
      set custo_medio = v_custo_medio_atualizado, updated_at = now()
    where id = p_produto_id and tenant_id = p_tenant_id;
  end if;

  return jsonb_build_object(
    'ajuste_id',v_ajuste_id,'saldo_id',v_saldo_id,'tipo',p_tipo,
    'quantidade',p_quantidade,'custo_unitario',v_custo
  );
end $$;

revoke all on function public.clinica_estoque_ajustar_saldo(uuid,uuid,uuid,text,numeric,text,date,numeric,text) from public, anon;
grant execute on function public.clinica_estoque_ajustar_saldo(uuid,uuid,uuid,text,numeric,text,date,numeric,text) to authenticated;

comment on table public.clinica_estoque_ajustes is 'Ajustes manuais de estoque auditáveis, vinculados ao livro de movimentos e aplicados transacionalmente.';
comment on function public.clinica_estoque_ajustar_saldo(uuid,uuid,uuid,text,numeric,text,date,numeric,text)
is 'Ajusta estoque com bloqueio de concorrência, saldo não negativo, rastreabilidade e custo médio ponderado.';

commit;
