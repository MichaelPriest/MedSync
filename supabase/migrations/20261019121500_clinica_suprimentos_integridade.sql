-- Hardening adicional: referências entre tenants não podem ser associadas, e saldos/movimentos
-- não podem ser alterados diretamente pela sessão web. Operações serão liberadas por RPCs transacionais.
begin;

create unique index if not exists clinica_estoque_saldos_chave_uidx
  on public.clinica_estoque_saldos (
    tenant_id, unidade_id, produto_id,
    coalesce(lote, ''),
    coalesce(validade, date '0001-01-01')
  );

create or replace function private.clinica_suprimentos_validar_referencias()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant uuid := new.tenant_id;
begin
  if tg_table_name = 'clinica_estoque_saldos'
     or tg_table_name = 'clinica_estoque_movimentos' then
    if not exists (select 1 from public.unidades u where u.id = new.unidade_id and u.tenant_id = v_tenant) then
      raise exception 'Unidade não pertence à organização ativa.' using errcode = '23514';
    end if;
    if not exists (select 1 from public.clinica_estoque_produtos p where p.id = new.produto_id and p.tenant_id = v_tenant) then
      raise exception 'Produto não pertence à organização ativa.' using errcode = '23514';
    end if;
  elsif tg_table_name = 'clinica_compras' then
    if new.unidade_id is not null and not exists (select 1 from public.unidades u where u.id = new.unidade_id and u.tenant_id = v_tenant) then
      raise exception 'Unidade não pertence à organização ativa.' using errcode = '23514';
    end if;
    if new.fornecedor_id is not null and not exists (select 1 from public.clinica_fornecedores f where f.id = new.fornecedor_id and f.tenant_id = v_tenant) then
      raise exception 'Fornecedor não pertence à organização ativa.' using errcode = '23514';
    end if;
  elsif tg_table_name = 'clinica_compra_itens' then
    if not exists (select 1 from public.clinica_compras c where c.id = new.compra_id and c.tenant_id = v_tenant) then
      raise exception 'Compra não pertence à organização ativa.' using errcode = '23514';
    end if;
    if new.produto_id is not null and not exists (select 1 from public.clinica_estoque_produtos p where p.id = new.produto_id and p.tenant_id = v_tenant) then
      raise exception 'Produto não pertence à organização ativa.' using errcode = '23514';
    end if;
  elsif tg_table_name = 'clinica_estoque_transferencias' then
    if not exists (select 1 from public.unidades u where u.id = new.origem_unidade_id and u.tenant_id = v_tenant)
       or not exists (select 1 from public.unidades u where u.id = new.destino_unidade_id and u.tenant_id = v_tenant) then
      raise exception 'As unidades de origem e destino devem pertencer à organização ativa.' using errcode = '23514';
    end if;
  elsif tg_table_name = 'clinica_estoque_transferencia_itens' then
    if not exists (select 1 from public.clinica_estoque_transferencias t where t.id = new.transferencia_id and t.tenant_id = v_tenant) then
      raise exception 'Transferência não pertence à organização ativa.' using errcode = '23514';
    end if;
    if not exists (select 1 from public.clinica_estoque_produtos p where p.id = new.produto_id and p.tenant_id = v_tenant) then
      raise exception 'Produto não pertence à organização ativa.' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
revoke all on function private.clinica_suprimentos_validar_referencias() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array[
    'clinica_estoque_saldos','clinica_estoque_movimentos','clinica_compras',
    'clinica_compra_itens','clinica_estoque_transferencias','clinica_estoque_transferencia_itens'
  ] loop
    execute format('drop trigger if exists trg_validar_referencias_%I on public.%I', t, t);
    execute format('create trigger trg_validar_referencias_%I before insert or update on public.%I for each row execute function private.clinica_suprimentos_validar_referencias()', t, t);
  end loop;
end $$;

revoke insert, update, delete on table public.clinica_estoque_saldos from authenticated;
revoke insert, update, delete on table public.clinica_estoque_movimentos from authenticated;
revoke insert, update, delete on table public.clinica_estoque_transferencias from authenticated;
revoke insert, update, delete on table public.clinica_estoque_transferencia_itens from authenticated;
grant select on table public.clinica_estoque_saldos to authenticated;
grant select on table public.clinica_estoque_movimentos to authenticated;
grant select on table public.clinica_estoque_transferencias to authenticated;
grant select on table public.clinica_estoque_transferencia_itens to authenticated;

commit;
