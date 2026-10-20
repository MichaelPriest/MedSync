-- Workflow transacional de compras da Clínica MedSync (ambulatorial).
-- Aditivo; não toca nas evidências oficiais de receita TISS/Conciliação.
begin;

-- O financeiro legado já é a fonte usada para contas a pagar; permita a origem
-- específica da compra clínica sem alterar a semântica das receitas TISS.
alter table public.clinica_financeiro_titulos
  drop constraint if exists clinica_financeiro_titulos_origem_check;
alter table public.clinica_financeiro_titulos
  add constraint clinica_financeiro_titulos_origem_check
  check (origem in ('manual','atendimento','guia_tiss','lote_tiss','contrato_profissional','conciliacao','compras_clinica','outro'));

create table if not exists public.clinica_compra_cotacoes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  compra_id uuid not null references public.clinica_compras(id) on delete cascade,
  fornecedor_id uuid not null references public.clinica_fornecedores(id) on delete restrict,
  subtotal numeric(14,2) not null default 0 check (subtotal >= 0),
  frete numeric(14,2) not null default 0 check (frete >= 0),
  tributos numeric(14,2) not null default 0 check (tributos >= 0),
  total numeric(14,2) generated always as (round(subtotal + frete + tributos, 2)) stored,
  prazo_dias integer check (prazo_dias is null or prazo_dias >= 0),
  condicao_pagamento text,
  validade_proposta date,
  proposta jsonb not null default '{}'::jsonb,
  observacoes text,
  registrada_por uuid references auth.users(id) on delete set null default auth.uid(),
  registrada_em timestamptz not null default now()
);
create index if not exists clinica_compra_cotacoes_compra_idx
  on public.clinica_compra_cotacoes(tenant_id, compra_id, total);

create table if not exists public.clinica_compra_eventos (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  compra_id uuid not null references public.clinica_compras(id) on delete cascade,
  evento text not null,
  status_anterior text,
  status_novo text,
  detalhes jsonb not null default '{}'::jsonb,
  ator_id uuid references auth.users(id) on delete set null default auth.uid(),
  ocorrido_em timestamptz not null default now()
);
create index if not exists clinica_compra_eventos_compra_idx
  on public.clinica_compra_eventos(tenant_id, compra_id, ocorrido_em desc);

alter table public.clinica_compra_cotacoes enable row level security;
alter table public.clinica_compra_eventos enable row level security;
drop policy if exists clinica_compra_cotacoes_select_tenant on public.clinica_compra_cotacoes;
create policy clinica_compra_cotacoes_select_tenant on public.clinica_compra_cotacoes
  for select to authenticated using (exists (
    select 1 from public.profiles p where p.id=(select auth.uid())
      and coalesce(p.status,'ativo')='ativo' and p.tenant_id=clinica_compra_cotacoes.tenant_id
  ));
drop policy if exists clinica_compra_cotacoes_insert_tenant on public.clinica_compra_cotacoes;
create policy clinica_compra_cotacoes_insert_tenant on public.clinica_compra_cotacoes
  for insert to authenticated with check (exists (
    select 1 from public.profiles p where p.id=(select auth.uid())
      and coalesce(p.status,'ativo')='ativo' and p.tenant_id=clinica_compra_cotacoes.tenant_id
  ));
drop policy if exists clinica_compra_eventos_select_tenant on public.clinica_compra_eventos;
create policy clinica_compra_eventos_select_tenant on public.clinica_compra_eventos
  for select to authenticated using (exists (
    select 1 from public.profiles p where p.id=(select auth.uid())
      and coalesce(p.status,'ativo')='ativo' and p.tenant_id=clinica_compra_eventos.tenant_id
  ));
revoke all on public.clinica_compra_eventos from anon, authenticated;
grant select on public.clinica_compra_eventos to authenticated;
revoke all on public.clinica_compra_cotacoes from anon;
grant select on public.clinica_compra_cotacoes to authenticated;

-- O cliente consulta o processo; mutações de compras, itens, cotações e eventos
-- são executadas apenas pelas RPCs SECURITY DEFINER acima.
revoke insert, update, delete on public.clinica_compras from authenticated;
revoke insert, update, delete on public.clinica_compra_itens from authenticated;
revoke insert, update, delete on public.clinica_compra_cotacoes from authenticated;
grant select on public.clinica_compras, public.clinica_compra_itens, public.clinica_compra_cotacoes to authenticated;

create or replace function private.clinica_compra_proteger_status()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.status is distinct from old.status
     and coalesce(current_setting('app.clinica_compras_workflow', true), '') <> 'on' then
    raise exception 'O status da compra só pode mudar pelo fluxo transacional.' using errcode='42501';
  end if;
  return new;
end $$;
revoke all on function private.clinica_compra_proteger_status() from public, anon, authenticated;
drop trigger if exists trg_clinica_compra_proteger_status on public.clinica_compras;
create trigger trg_clinica_compra_proteger_status before update of status on public.clinica_compras
for each row execute function private.clinica_compra_proteger_status();

create or replace function public.clinica_compras_criar_solicitacao(
  p_tenant_id uuid, p_unidade_id uuid, p_itens jsonb, p_justificativa text,
  p_centro_custo text default null, p_prevista_para date default null
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_compra_id uuid;
  v_item jsonb;
  v_produto uuid;
  v_quantidade numeric(14,3);
  v_custo numeric(14,4);
  v_numero text;
  v_total numeric(14,2) := 0;
begin
  if v_uid is null then raise exception 'Autenticação obrigatória.' using errcode='42501'; end if;
  if not exists(select 1 from public.profiles p where p.id=v_uid and p.tenant_id=p_tenant_id and coalesce(p.status,'ativo')='ativo') then
    raise exception 'Organização inválida ou perfil inativo.' using errcode='42501';
  end if;
  if p_unidade_id is null or not exists(select 1 from public.unidades u where u.id=p_unidade_id and u.tenant_id=p_tenant_id) then
    raise exception 'Selecione uma unidade válida da organização.' using errcode='23514';
  end if;
  if jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens)=0 then
    raise exception 'Informe pelo menos um item na solicitação.' using errcode='22023';
  end if;
  v_numero := 'CMP-' || to_char(clock_timestamp(),'YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,6));
  insert into public.clinica_compras(tenant_id,unidade_id,numero,status,centro_custo,observacoes,prevista_para,created_by)
  values(p_tenant_id,p_unidade_id,v_numero,'rascunho',nullif(btrim(p_centro_custo),''),nullif(btrim(p_justificativa),''),p_prevista_para,v_uid)
  returning id into v_compra_id;

  for v_item in select value from jsonb_array_elements(p_itens) loop
    v_produto := nullif(v_item->>'produto_id','')::uuid;
    v_quantidade := (v_item->>'quantidade')::numeric;
    v_custo := coalesce(nullif(v_item->>'custo_unitario','')::numeric,0);
    if v_quantidade <= 0 or v_custo < 0 then raise exception 'Quantidade ou custo inválido.' using errcode='22023'; end if;
    if v_produto is not null and not exists(select 1 from public.clinica_estoque_produtos p where p.id=v_produto and p.tenant_id=p_tenant_id and p.ativo) then
      raise exception 'Produto inválido, inativo ou de outra organização.' using errcode='23514';
    end if;
    insert into public.clinica_compra_itens(tenant_id,compra_id,produto_id,descricao,quantidade,custo_unitario)
    values(p_tenant_id,v_compra_id,v_produto,coalesce(nullif(btrim(v_item->>'descricao'),''),(select p.nome from public.clinica_estoque_produtos p where p.id=v_produto)),v_quantidade,v_custo);
    v_total := v_total + round(v_quantidade*v_custo,2);
  end loop;

  update public.clinica_compras set subtotal=v_total,total=v_total,updated_at=now() where id=v_compra_id;
  insert into public.clinica_compra_eventos(tenant_id,compra_id,evento,status_novo,detalhes,ator_id)
  values(p_tenant_id,v_compra_id,'solicitacao_criada','rascunho',jsonb_build_object('numero',v_numero,'itens',jsonb_array_length(p_itens)),v_uid);
  return v_compra_id;
end $$;

create or replace function public.clinica_compras_transicionar(
  p_compra_id uuid, p_novo_status text, p_fornecedor_id uuid default null,
  p_detalhes jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_compra public.clinica_compras%rowtype;
  v_anterior text;
  v_cotacao public.clinica_compra_cotacoes%rowtype;
begin
  if v_uid is null then raise exception 'Autenticação obrigatória.' using errcode='42501'; end if;
  select c.* into v_compra from public.clinica_compras c
  join public.profiles p on p.tenant_id=c.tenant_id and p.id=v_uid and coalesce(p.status,'ativo')='ativo'
  where c.id=p_compra_id for update of c;
  if not found then raise exception 'Compra não encontrada para a organização ativa.' using errcode='42501'; end if;
  v_anterior := v_compra.status;

  if p_novo_status = 'solicitada' and v_anterior='rascunho' then
    if not exists(select 1 from public.clinica_compra_itens i where i.compra_id=v_compra.id and i.tenant_id=v_compra.tenant_id) then
      raise exception 'A solicitação precisa ter itens.' using errcode='23514';
    end if;
  elsif p_novo_status='em_cotacao' and v_anterior='solicitada' then
    null;
  elsif p_novo_status='aguardando_aprovacao' and v_anterior='em_cotacao' then
    if not exists(select 1 from public.clinica_compra_cotacoes q where q.compra_id=v_compra.id and q.tenant_id=v_compra.tenant_id) then
      raise exception 'Registre ao menos uma cotação antes de solicitar aprovação.' using errcode='23514';
    end if;
  elsif p_novo_status='aprovada' and v_anterior='aguardando_aprovacao' then
    if v_compra.created_by=v_uid then raise exception 'Quem solicitou a compra não pode aprovar a própria solicitação.' using errcode='42501'; end if;
    select q.* into v_cotacao from public.clinica_compra_cotacoes q
    where q.compra_id=v_compra.id and q.tenant_id=v_compra.tenant_id and q.fornecedor_id=p_fornecedor_id
    order by q.total asc, q.registrada_em desc limit 1;
    if not found then raise exception 'Selecione um fornecedor com cotação registrada.' using errcode='23514'; end if;
    update public.clinica_compras set fornecedor_id=p_fornecedor_id,subtotal=v_cotacao.subtotal,frete=v_cotacao.frete,tributos=v_cotacao.tributos,total=v_cotacao.total,condicao_pagamento=v_cotacao.condicao_pagamento,aprovado_por=v_uid,aprovado_em=now() where id=v_compra.id;
  elsif p_novo_status='pedido_emitido' and v_anterior='aprovada' then
    if v_compra.fornecedor_id is null then raise exception 'Fornecedor aprovado não definido.' using errcode='23514'; end if;
  elsif p_novo_status='recebimento_parcial' and v_anterior='pedido_emitido' then
    null;
  elsif p_novo_status='recebida' and v_anterior in ('pedido_emitido','recebimento_parcial') then
    if exists(select 1 from public.clinica_compra_itens i where i.compra_id=v_compra.id and i.quantidade_recebida < i.quantidade) then
      raise exception 'Há itens ainda não recebidos integralmente.' using errcode='23514';
    end if;
  elsif p_novo_status='cancelada' and v_anterior in ('rascunho','solicitada','em_cotacao','aguardando_aprovacao','aprovada','pedido_emitido') then
    if exists(select 1 from public.clinica_compra_itens i where i.compra_id=v_compra.id and i.quantidade_recebida>0) then
      raise exception 'Compra com recebimento iniciado exige devolução/estorno auditado.' using errcode='23514';
    end if;
  else
    raise exception 'Transição de compra inválida: % → %.',v_anterior,p_novo_status using errcode='23514';
  end if;

  perform set_config('app.clinica_compras_workflow','on',true);
  update public.clinica_compras set status=p_novo_status,updated_at=now(),
    recebida_em=case when p_novo_status='recebida' then now() else recebida_em end
  where id=v_compra.id;
  insert into public.clinica_compra_eventos(tenant_id,compra_id,evento,status_anterior,status_novo,detalhes,ator_id)
  values(v_compra.tenant_id,v_compra.id,'transicao_status',v_anterior,p_novo_status,coalesce(p_detalhes,'{}'::jsonb) || jsonb_build_object('fornecedor_id',p_fornecedor_id),v_uid);
  return jsonb_build_object('id',v_compra.id,'status',p_novo_status,'status_anterior',v_anterior);
end $$;

create or replace function public.clinica_compras_registrar_cotacao(
  p_compra_id uuid, p_fornecedor_id uuid, p_subtotal numeric, p_frete numeric default 0,
  p_tributos numeric default 0, p_prazo_dias integer default null,
  p_condicao_pagamento text default null, p_validade_proposta date default null,
  p_proposta jsonb default '{}'::jsonb, p_observacoes text default null
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid:=auth.uid(); v_compra public.clinica_compras%rowtype; v_id uuid;
begin
  if v_uid is null then raise exception 'Autenticação obrigatória.' using errcode='42501'; end if;
  select c.* into v_compra from public.clinica_compras c join public.profiles p
    on p.id=v_uid and p.tenant_id=c.tenant_id and coalesce(p.status,'ativo')='ativo'
    where c.id=p_compra_id for update of c;
  if not found then raise exception 'Compra não encontrada para a organização ativa.' using errcode='42501'; end if;
  if v_compra.status<>'em_cotacao' then raise exception 'A compra precisa estar em cotação.' using errcode='23514'; end if;
  if not exists(select 1 from public.clinica_fornecedores f where f.id=p_fornecedor_id and f.tenant_id=v_compra.tenant_id and f.ativo) then
    raise exception 'Fornecedor inválido, inativo ou de outra organização.' using errcode='23514';
  end if;
  if p_subtotal<0 or coalesce(p_frete,0)<0 or coalesce(p_tributos,0)<0 then raise exception 'Valores da cotação não podem ser negativos.' using errcode='22023'; end if;
  insert into public.clinica_compra_cotacoes(tenant_id,compra_id,fornecedor_id,subtotal,frete,tributos,prazo_dias,condicao_pagamento,validade_proposta,proposta,observacoes,registrada_por)
  values(v_compra.tenant_id,v_compra.id,p_fornecedor_id,p_subtotal,coalesce(p_frete,0),coalesce(p_tributos,0),p_prazo_dias,nullif(btrim(p_condicao_pagamento),''),p_validade_proposta,coalesce(p_proposta,'{}'::jsonb),nullif(btrim(p_observacoes),''),v_uid)
  returning id into v_id;
  insert into public.clinica_compra_eventos(tenant_id,compra_id,evento,detalhes,ator_id)
  values(v_compra.tenant_id,v_compra.id,'cotacao_registrada',jsonb_build_object('cotacao_id',v_id,'fornecedor_id',p_fornecedor_id,'total',p_subtotal+coalesce(p_frete,0)+coalesce(p_tributos,0)),v_uid);
  return v_id;
end $$;

create or replace function public.clinica_compras_receber(
  p_compra_id uuid, p_itens jsonb, p_nota_fiscal text default null,
  p_chave_nfe text default null, p_documento_ref text default null
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid:=auth.uid(); v_compra public.clinica_compras%rowtype; v_item jsonb;
  v_item_id uuid; v_quantidade numeric(14,3); v_lote text; v_validade date;
  v_custo numeric(14,4); v_produto uuid; v_recebida numeric(14,3);
  v_total_recebido numeric(14,2):=0; v_total_pedido numeric(14,2):=0;
  v_pendentes boolean; v_movimento_id uuid; v_titulo_id uuid; v_status_novo text;
begin
  if v_uid is null then raise exception 'Autenticação obrigatória.' using errcode='42501'; end if;
  select c.* into v_compra from public.clinica_compras c join public.profiles p
    on p.id=v_uid and p.tenant_id=c.tenant_id and coalesce(p.status,'ativo')='ativo'
    where c.id=p_compra_id for update of c;
  if not found then raise exception 'Compra não encontrada para a organização ativa.' using errcode='42501'; end if;
  if v_compra.status not in ('pedido_emitido','recebimento_parcial') then raise exception 'Somente pedido emitido pode ser recebido.' using errcode='23514'; end if;
  if jsonb_typeof(p_itens)<>'array' or jsonb_array_length(p_itens)=0 then raise exception 'Informe itens recebidos.' using errcode='22023'; end if;

  for v_item in select value from jsonb_array_elements(p_itens) loop
    v_item_id:=(v_item->>'item_id')::uuid;
    v_quantidade:=(v_item->>'quantidade')::numeric;
    v_lote:=nullif(btrim(v_item->>'lote'),'');
    v_validade:=nullif(v_item->>'validade','')::date;
    select i.produto_id,i.custo_unitario,i.quantidade_recebida into v_produto,v_custo,v_recebida
    from public.clinica_compra_itens i where i.id=v_item_id and i.compra_id=v_compra.id and i.tenant_id=v_compra.tenant_id for update;
    if not found then raise exception 'Item não pertence a esta compra.' using errcode='23514'; end if;
    if v_quantidade<=0 or v_recebida+v_quantidade>(select i.quantidade from public.clinica_compra_itens i where i.id=v_item_id) then
      raise exception 'Quantidade recebida inválida ou superior ao pedido.' using errcode='23514';
    end if;
    if v_produto is null then raise exception 'Item sem produto de catálogo não pode movimentar estoque.' using errcode='23514'; end if;
    if exists(select 1 from public.clinica_estoque_produtos p where p.id=v_produto and p.tenant_id=v_compra.tenant_id and p.controla_lote and v_lote is null) then
      raise exception 'Informe o lote deste produto.' using errcode='23514';
    end if;
    if exists(select 1 from public.clinica_estoque_produtos p where p.id=v_produto and p.tenant_id=v_compra.tenant_id and p.controla_validade and v_validade is null) then
      raise exception 'Informe a validade deste produto.' using errcode='23514';
    end if;
    if v_validade is not null and v_validade<current_date then raise exception 'Não é permitido receber lote vencido.' using errcode='23514'; end if;

    update public.clinica_compra_itens set quantidade_recebida=quantidade_recebida+v_quantidade,
      lote=coalesce(v_lote,lote),validade=coalesce(v_validade,validade) where id=v_item_id;
    insert into public.clinica_estoque_saldos(tenant_id,unidade_id,produto_id,lote,validade,quantidade,custo_unitario)
    values(v_compra.tenant_id,v_compra.unidade_id,v_produto,v_lote,v_validade,v_quantidade,v_custo)
    on conflict (tenant_id,unidade_id,produto_id,(coalesce(lote,'')),(coalesce(validade,date '0001-01-01')))
    do update set quantidade=public.clinica_estoque_saldos.quantidade+excluded.quantidade,
      custo_unitario=excluded.custo_unitario,updated_at=now();
    insert into public.clinica_estoque_movimentos(tenant_id,unidade_id,produto_id,tipo,quantidade,custo_unitario,lote,validade,origem_tipo,origem_id,observacao,created_by)
    values(v_compra.tenant_id,v_compra.unidade_id,v_produto,'entrada_compra',v_quantidade,v_custo,v_lote,v_validade,'compra_recebimento',v_compra.id,coalesce(p_documento_ref,p_nota_fiscal),v_uid)
    returning id into v_movimento_id;
    v_total_recebido:=v_total_recebido+round(v_quantidade*v_custo,2);
  end loop;

  select exists(select 1 from public.clinica_compra_itens i where i.compra_id=v_compra.id and i.quantidade_recebida<i.quantidade) into v_pendentes;
  v_status_novo:=case when v_pendentes then 'recebimento_parcial' else 'recebida' end;
  perform set_config('app.clinica_compras_workflow','on',true);
  update public.clinica_compras set status=v_status_novo,nota_fiscal=coalesce(nullif(btrim(p_nota_fiscal),''),nota_fiscal),
    chave_nfe=coalesce(nullif(btrim(p_chave_nfe),''),chave_nfe),recebida_em=case when not v_pendentes then now() else recebida_em end,updated_at=now()
  where id=v_compra.id;

  if not v_pendentes then
    select coalesce(sum(i.total),0) into v_total_pedido from public.clinica_compra_itens i where i.compra_id=v_compra.id;
    insert into public.clinica_financeiro_titulos(tenant_id,unidade_id,tipo,natureza,origem,origem_id,descricao,numero_documento,emitido_em,vencimento_em,valor_original,valor_desconto,valor_acrescimo,valor_tributos,status,metadata)
    values(v_compra.tenant_id,v_compra.unidade_id,'pagar','fornecedor','outro',v_compra.id,'Compra '||v_compra.numero,coalesce(nullif(btrim(p_nota_fiscal),''),v_compra.numero),current_date,coalesce(v_compra.prevista_para,current_date),greatest(v_compra.total,v_total_pedido),0,0,0,'aberto',jsonb_build_object('origem','compras_clinica','compra_id',v_compra.id,'fornecedor_id',v_compra.fornecedor_id,'chave_nfe',p_chave_nfe))
    on conflict (tenant_id,origem,origem_id,tipo,natureza) where origem_id is not null and status<>'cancelado'
    do update set metadata=public.clinica_financeiro_titulos.metadata||excluded.metadata,updated_at=now()
    returning id into v_titulo_id;
    update public.clinica_compras set financeiro_titulo_id=coalesce(v_titulo_id,financeiro_titulo_id) where id=v_compra.id;
  end if;

  insert into public.clinica_compra_eventos(tenant_id,compra_id,evento,status_anterior,status_novo,detalhes,ator_id)
  values(v_compra.tenant_id,v_compra.id,'recebimento_registrado',v_compra.status,v_status_novo,
    jsonb_build_object('nota_fiscal',p_nota_fiscal,'chave_nfe',p_chave_nfe,'valor_recebido',v_total_recebido,'pendente',v_pendentes),v_uid);
  return jsonb_build_object('compra_id',v_compra.id,'status',v_status_novo,'financeiro_titulo_id',v_titulo_id,'valor_recebido',v_total_recebido);
end $$;

revoke all on function public.clinica_compras_criar_solicitacao(uuid,uuid,jsonb,text,text,date) from public, anon;
revoke all on function public.clinica_compras_transicionar(uuid,text,uuid,jsonb) from public, anon;
revoke all on function public.clinica_compras_registrar_cotacao(uuid,uuid,numeric,numeric,numeric,integer,text,date,jsonb,text) from public, anon;
revoke all on function public.clinica_compras_receber(uuid,jsonb,text,text,text) from public, anon;
grant execute on function public.clinica_compras_criar_solicitacao(uuid,uuid,jsonb,text,text,date) to authenticated;
grant execute on function public.clinica_compras_transicionar(uuid,text,uuid,jsonb) to authenticated;
grant execute on function public.clinica_compras_registrar_cotacao(uuid,uuid,numeric,numeric,numeric,integer,text,date,jsonb,text) to authenticated;
grant execute on function public.clinica_compras_receber(uuid,jsonb,text,text,text) to authenticated;

commit;
