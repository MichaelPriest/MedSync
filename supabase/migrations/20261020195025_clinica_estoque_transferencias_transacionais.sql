-- Transferências de estoque entre unidades: operações transacionais e auditáveis.
-- Aditiva; não aplica a migration nem altera dados existentes.
begin;

-- Saldos e livro de movimentos são derivados; toda alteração deve passar por RPC
-- transacional, nunca por escrita direta do cliente.
revoke insert, update, delete on public.clinica_estoque_saldos from authenticated;
revoke insert, update, delete on public.clinica_estoque_movimentos from authenticated;

revoke insert, update, delete on public.clinica_estoque_transferencias from authenticated;
revoke insert, update, delete on public.clinica_estoque_transferencia_itens from authenticated;
grant select on public.clinica_estoque_transferencias, public.clinica_estoque_transferencia_itens to authenticated;

create or replace function public.clinica_estoque_criar_transferencia(
  p_tenant_id uuid,
  p_origem_unidade_id uuid,
  p_destino_unidade_id uuid,
  p_itens jsonb,
  p_observacao text default null
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
  v_item jsonb;
  v_produto uuid;
  v_qtd numeric(14,3);
  v_lote text;
  v_validade date;
  v_custo numeric(14,4);
  v_controla_lote boolean;
  v_controla_validade boolean;
begin
  if v_uid is null then raise exception 'Autenticação obrigatória.' using errcode='42501'; end if;
  if not exists (select 1 from public.profiles p where p.id=v_uid and p.tenant_id=p_tenant_id and coalesce(p.status,'ativo')='ativo') then
    raise exception 'Organização inválida ou perfil inativo.' using errcode='42501';
  end if;
  if p_origem_unidade_id is null or p_destino_unidade_id is null or p_origem_unidade_id=p_destino_unidade_id then
    raise exception 'Selecione unidades de origem e destino diferentes.' using errcode='22023';
  end if;
  if not exists(select 1 from public.unidades u where u.id=p_origem_unidade_id and u.tenant_id=p_tenant_id)
     or not exists(select 1 from public.unidades u where u.id=p_destino_unidade_id and u.tenant_id=p_tenant_id) then
    raise exception 'As duas unidades devem pertencer à organização.' using errcode='42501';
  end if;
  if jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens)=0 then
    raise exception 'Informe ao menos um item para transferir.' using errcode='22023';
  end if;

  insert into public.clinica_estoque_transferencias(tenant_id,origem_unidade_id,destino_unidade_id,status,observacao,created_by)
  values(p_tenant_id,p_origem_unidade_id,p_destino_unidade_id,'solicitada',nullif(btrim(p_observacao),''),v_uid)
  returning id into v_id;

  for v_item in select value from jsonb_array_elements(p_itens) loop
    v_produto := nullif(v_item->>'produto_id','')::uuid;
    v_qtd := nullif(v_item->>'quantidade','')::numeric;
    v_lote := nullif(btrim(v_item->>'lote'),'');
    v_validade := nullif(v_item->>'validade','')::date;
    if v_produto is null or v_qtd is null or v_qtd <= 0 then
      raise exception 'Produto e quantidade positiva são obrigatórios.' using errcode='22023';
    end if;
    select p.controla_lote, p.controla_validade into v_controla_lote, v_controla_validade
      from public.clinica_estoque_produtos p
      where p.id=v_produto and p.tenant_id=p_tenant_id and p.ativo;
    if not found then
      raise exception 'Produto inválido, inativo ou de outra organização.' using errcode='23514';
    end if;
    if coalesce(v_controla_lote,false) and v_lote is null then
      raise exception 'Informe o lote para este produto.' using errcode='22023';
    end if;
    if coalesce(v_controla_validade,false) and v_validade is null then
      raise exception 'Informe a validade para este produto.' using errcode='22023';
    end if;
    v_custo := 0;
    select s.custo_unitario into v_custo
      from public.clinica_estoque_saldos s
      where s.tenant_id=p_tenant_id and s.unidade_id=p_origem_unidade_id and s.produto_id=v_produto
        and s.lote is not distinct from v_lote and s.validade is not distinct from v_validade
      limit 1;
    insert into public.clinica_estoque_transferencia_itens(tenant_id,transferencia_id,produto_id,quantidade,lote,validade,custo_unitario)
    values(p_tenant_id,v_id,v_produto,v_qtd,v_lote,v_validade,coalesce(v_custo,0));
  end loop;
  return v_id;
end $$;

create or replace function public.clinica_estoque_enviar_transferencia(p_transferencia_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_t public.clinica_estoque_transferencias%rowtype;
  v_i record;
  v_saldo public.clinica_estoque_saldos%rowtype;
begin
  if v_uid is null then raise exception 'Autenticação obrigatória.' using errcode='42501'; end if;
  select t.* into v_t from public.clinica_estoque_transferencias t
  join public.profiles p on p.id=v_uid and p.tenant_id=t.tenant_id and coalesce(p.status,'ativo')='ativo'
  where t.id=p_transferencia_id for update of t;
  if not found then raise exception 'Transferência não encontrada para a organização ativa.' using errcode='42501'; end if;
  if v_t.status <> 'solicitada' then raise exception 'Somente transferências solicitadas podem ser enviadas.' using errcode='23514'; end if;
  if not exists(select 1 from public.clinica_estoque_transferencia_itens i where i.tenant_id=v_t.tenant_id and i.transferencia_id=v_t.id) then
    raise exception 'Transferência sem itens.' using errcode='23514';
  end if;

  for v_i in select i.* from public.clinica_estoque_transferencia_itens i
    where i.tenant_id=v_t.tenant_id and i.transferencia_id=v_t.id order by i.produto_id,i.lote,i.validade
  loop
    perform pg_advisory_xact_lock(hashtextextended(concat_ws('|',v_t.tenant_id,v_t.origem_unidade_id,v_i.produto_id,coalesce(v_i.lote,'∅'),coalesce(v_i.validade::text,'∅')),0));
    select s.* into v_saldo from public.clinica_estoque_saldos s
      where s.tenant_id=v_t.tenant_id and s.unidade_id=v_t.origem_unidade_id and s.produto_id=v_i.produto_id
        and s.lote is not distinct from v_i.lote and s.validade is not distinct from v_i.validade
      for update;
    if not found or v_saldo.quantidade < v_i.quantidade then
      raise exception 'ESTOQUE_INSUFICIENTE: saldo insuficiente para produto %.',v_i.produto_id using errcode='23514';
    end if;
    update public.clinica_estoque_saldos set quantidade=quantidade-v_i.quantidade,updated_at=now() where id=v_saldo.id;
    insert into public.clinica_estoque_movimentos(tenant_id,unidade_id,produto_id,tipo,quantidade,custo_unitario,lote,validade,origem_tipo,origem_id,observacao,created_by)
    values(v_t.tenant_id,v_t.origem_unidade_id,v_i.produto_id,'transferencia_saida',v_i.quantidade,v_i.custo_unitario,v_i.lote,v_i.validade,'transferencia_clinica',v_t.id,'Envio entre unidades',v_uid);
  end loop;
  update public.clinica_estoque_transferencias set status='em_transito',enviada_em=now(),updated_at=now() where id=v_t.id;
  return jsonb_build_object('id',v_t.id,'status','em_transito');
end $$;

create or replace function public.clinica_estoque_receber_transferencia(p_transferencia_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_t public.clinica_estoque_transferencias%rowtype;
  v_i record;
  v_saldo public.clinica_estoque_saldos%rowtype;
begin
  if v_uid is null then raise exception 'Autenticação obrigatória.' using errcode='42501'; end if;
  select t.* into v_t from public.clinica_estoque_transferencias t
  join public.profiles p on p.id=v_uid and p.tenant_id=t.tenant_id and coalesce(p.status,'ativo')='ativo'
  where t.id=p_transferencia_id for update of t;
  if not found then raise exception 'Transferência não encontrada para a organização ativa.' using errcode='42501'; end if;
  if v_t.status <> 'em_transito' then raise exception 'Somente transferências em trânsito podem ser recebidas.' using errcode='23514'; end if;

  for v_i in select i.* from public.clinica_estoque_transferencia_itens i
    where i.tenant_id=v_t.tenant_id and i.transferencia_id=v_t.id order by i.produto_id,i.lote,i.validade
  loop
    perform pg_advisory_xact_lock(hashtextextended(concat_ws('|',v_t.tenant_id,v_t.destino_unidade_id,v_i.produto_id,coalesce(v_i.lote,'∅'),coalesce(v_i.validade::text,'∅')),0));
    select s.* into v_saldo from public.clinica_estoque_saldos s
      where s.tenant_id=v_t.tenant_id and s.unidade_id=v_t.destino_unidade_id and s.produto_id=v_i.produto_id
        and s.lote is not distinct from v_i.lote and s.validade is not distinct from v_i.validade
      for update;
    if found then
      update public.clinica_estoque_saldos set quantidade=quantidade+v_i.quantidade,
        custo_unitario=case when quantidade+v_i.quantidade=0 then v_i.custo_unitario
          else round(((quantidade*custo_unitario)+(v_i.quantidade*v_i.custo_unitario))/(quantidade+v_i.quantidade),4) end,
        updated_at=now() where id=v_saldo.id;
    else
      insert into public.clinica_estoque_saldos(tenant_id,unidade_id,produto_id,lote,validade,quantidade,custo_unitario)
      values(v_t.tenant_id,v_t.destino_unidade_id,v_i.produto_id,v_i.lote,v_i.validade,v_i.quantidade,v_i.custo_unitario);
    end if;
    insert into public.clinica_estoque_movimentos(tenant_id,unidade_id,produto_id,tipo,quantidade,custo_unitario,lote,validade,origem_tipo,origem_id,observacao,created_by)
    values(v_t.tenant_id,v_t.destino_unidade_id,v_i.produto_id,'transferencia_entrada',v_i.quantidade,v_i.custo_unitario,v_i.lote,v_i.validade,'transferencia_clinica',v_t.id,'Recebimento entre unidades',v_uid);
  end loop;
  update public.clinica_estoque_transferencias set status='recebida',recebida_em=now(),recebido_por=v_uid,updated_at=now() where id=v_t.id;
  return jsonb_build_object('id',v_t.id,'status','recebida');
end $$;

revoke all on function public.clinica_estoque_criar_transferencia(uuid,uuid,uuid,jsonb,text) from public, anon;
revoke all on function public.clinica_estoque_enviar_transferencia(uuid) from public, anon;
revoke all on function public.clinica_estoque_receber_transferencia(uuid) from public, anon;
grant execute on function public.clinica_estoque_criar_transferencia(uuid,uuid,uuid,jsonb,text) to authenticated;
grant execute on function public.clinica_estoque_enviar_transferencia(uuid) to authenticated;
grant execute on function public.clinica_estoque_receber_transferencia(uuid) to authenticated;

commit;
