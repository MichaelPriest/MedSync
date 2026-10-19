-- Regularizacao transacional de autorizacao por procedimento ja lancado na guia.
-- Mantem a Clinica ambulatorial e evita dupla utilizacao de saldo.

create or replace function public.clinica_regularizar_item_guia_autorizacao(
  p_tenant_id uuid,
  p_autorizacao_id uuid,
  p_guia_item_id uuid,
  p_quantidade_autorizada numeric,
  p_status text default 'autorizado',
  p_validade_ate date default null
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
declare
  v_autorizacao public.clinica_autorizacoes_tiss%rowtype;
  v_guia public.clinica_guias_tiss%rowtype;
  v_guia_item public.clinica_guia_itens%rowtype;
  v_auth_item public.clinica_autorizacao_itens%rowtype;
  v_quantidade_autorizada numeric := coalesce(p_quantidade_autorizada, 0);
  v_quantidade_solicitada numeric;
  v_saldo_antes numeric := 0;
  v_saldo_depois numeric := 0;
  v_consumir numeric := 0;
  v_ja_consumido boolean := false;
  v_status text := lower(btrim(coalesce(p_status, 'autorizado')));
  v_status_efetivo text;
  v_mensagem text := '';
  v_metadata jsonb;
  v_sequencia integer;
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode = '42501';
  end if;

  if v_status not in ('pendente','autorizado','parcial','negado','cancelado') then
    raise exception 'STATUS_AUTORIZACAO_ITEM_INVALIDO';
  end if;

  if v_quantidade_autorizada < 0 then
    raise exception 'QUANTIDADE_AUTORIZADA_INVALIDA';
  end if;

  select *
    into v_autorizacao
    from public.clinica_autorizacoes_tiss
   where tenant_id = p_tenant_id
     and id = p_autorizacao_id
   for update;

  if not found then
    raise exception 'AUTORIZACAO_NAO_LOCALIZADA';
  end if;

  select gi.*
    into v_guia_item
    from public.clinica_guia_itens gi
   where gi.tenant_id = p_tenant_id
     and gi.id = p_guia_item_id
   for update;

  if not found then
    raise exception 'ITEM_GUIA_NAO_LOCALIZADO';
  end if;

  select *
    into v_guia
    from public.clinica_guias_tiss
   where tenant_id = p_tenant_id
     and id = v_guia_item.guia_id
   for update;

  if not found then
    raise exception 'GUIA_NAO_LOCALIZADA';
  end if;

  if v_guia.atendimento_id is distinct from v_autorizacao.atendimento_id then
    raise exception 'AUTORIZACAO_FORA_DO_ATENDIMENTO_DA_GUIA' using errcode = '23514';
  end if;

  v_quantidade_solicitada := coalesce(v_guia_item.quantidade, 0);
  if v_quantidade_solicitada <= 0 then
    raise exception 'QUANTIDADE_ITEM_GUIA_INVALIDA';
  end if;

  -- Prefere o item de autorizacao ja vinculado a esta guia; caso contrario,
  -- reutiliza o item do mesmo procedimento dentro da mesma autorizacao.
  select ai.*
    into v_auth_item
    from public.clinica_autorizacao_itens ai
   where ai.tenant_id = p_tenant_id
     and ai.autorizacao_id = p_autorizacao_id
     and (
       ai.guia_item_id = p_guia_item_id
       or (
         ai.codigo_procedimento = v_guia_item.codigo_procedimento
         and ai.codigo_tabela = v_guia_item.codigo_tabela
       )
     )
   order by
     case when ai.guia_item_id = p_guia_item_id then 0 else 1 end,
     ai.updated_at desc,
     ai.created_at desc
   limit 1
   for update;

  if not found then
    select coalesce(max(sequencia), 0) + 1
      into v_sequencia
      from public.clinica_autorizacao_itens
     where tenant_id = p_tenant_id
       and autorizacao_id = p_autorizacao_id;

    insert into public.clinica_autorizacao_itens (
      tenant_id,
      autorizacao_id,
      atendimento_id,
      guia_item_id,
      sequencia,
      codigo_tabela,
      codigo_procedimento,
      descricao,
      quantidade_solicitada,
      quantidade_autorizada,
      quantidade_utilizada,
      valor_unitario,
      status,
      validade_ate
    ) values (
      p_tenant_id,
      p_autorizacao_id,
      v_guia.atendimento_id,
      p_guia_item_id,
      v_sequencia,
      v_guia_item.codigo_tabela,
      v_guia_item.codigo_procedimento,
      v_guia_item.descricao,
      v_quantidade_solicitada,
      v_quantidade_autorizada,
      0,
      v_guia_item.valor_unitario,
      v_status,
      p_validade_ate
    )
    returning * into v_auth_item;
  else
    if v_quantidade_autorizada < coalesce(v_auth_item.quantidade_utilizada, 0) then
      raise exception 'QUANTIDADE_AUTORIZADA_MENOR_QUE_UTILIZADA' using errcode = '23514';
    end if;

    update public.clinica_autorizacao_itens
       set guia_item_id = coalesce(guia_item_id, p_guia_item_id),
           quantidade_solicitada = greatest(quantidade_solicitada, v_quantidade_solicitada),
           quantidade_autorizada = v_quantidade_autorizada,
           descricao = coalesce(nullif(btrim(coalesce(v_guia_item.descricao, '')), ''), descricao),
           valor_unitario = coalesce(v_guia_item.valor_unitario, valor_unitario),
           status = v_status,
           validade_ate = p_validade_ate,
           updated_at = now()
     where tenant_id = p_tenant_id
       and id = v_auth_item.id
    returning * into v_auth_item;
  end if;

  v_ja_consumido :=
    coalesce(v_guia_item.metadata->>'autorizacao_status', '') = 'autorizado'
    and coalesce(v_guia_item.metadata->>'autorizacao_item_id', '') = v_auth_item.id::text;

  v_saldo_antes := greatest(
    coalesce(v_auth_item.quantidade_autorizada, 0) - coalesce(v_auth_item.quantidade_utilizada, 0),
    0
  );

  if v_status in ('negado','cancelado','pendente') then
    v_status_efetivo := v_status;
    v_mensagem := case v_status
      when 'negado' then 'Procedimento negado pela operadora; não liberar para faturamento.'
      when 'cancelado' then 'Autorização cancelada; não liberar para faturamento.'
      else 'Autorização ainda pendente.'
    end;
  elsif p_validade_ate is not null
        and coalesce(v_guia_item.data_execucao, now())::date > p_validade_ate then
    v_status_efetivo := 'pendente';
    v_mensagem := 'A autorização não cobre a data de execução do procedimento.';
  elsif v_ja_consumido then
    v_status_efetivo := 'autorizado';
    v_mensagem := '';
  elsif v_saldo_antes >= v_quantidade_solicitada then
    v_consumir := v_quantidade_solicitada;
    v_status_efetivo := 'autorizado';

    update public.clinica_autorizacao_itens
       set quantidade_utilizada = quantidade_utilizada + v_consumir,
           status = 'autorizado',
           updated_at = now()
     where tenant_id = p_tenant_id
       and id = v_auth_item.id
    returning * into v_auth_item;
  else
    v_status_efetivo := 'pendente';
    v_mensagem := format(
      'Quantidade executada (%s) excede o saldo autorizado (%s). Ajuste a autorização ou o lançamento antes do faturamento.',
      v_quantidade_solicitada,
      v_saldo_antes
    );

    update public.clinica_autorizacao_itens
       set status = case
             when v_quantidade_autorizada > 0 then 'parcial'
             else v_status
           end,
           updated_at = now()
     where tenant_id = p_tenant_id
       and id = v_auth_item.id
    returning * into v_auth_item;
  end if;

  v_saldo_depois := greatest(
    coalesce(v_auth_item.quantidade_autorizada, 0) - coalesce(v_auth_item.quantidade_utilizada, 0),
    0
  );

  v_metadata := coalesce(v_guia_item.metadata, '{}'::jsonb)
    || jsonb_build_object(
      'autorizacao_status', v_status_efetivo,
      'autorizacao_id', p_autorizacao_id,
      'autorizacao_item_id', v_auth_item.id,
      'quantidade_autorizada', v_auth_item.quantidade_autorizada,
      'quantidade_utilizada', v_auth_item.quantidade_utilizada,
      'saldo_autorizado', v_saldo_depois,
      'autorizacao_mensagem', nullif(v_mensagem, '')
    );

  update public.clinica_guia_itens
     set metadata = v_metadata
   where tenant_id = p_tenant_id
     and id = p_guia_item_id;

  return jsonb_build_object(
    'item_autorizacao', to_jsonb(v_auth_item),
    'guia_item_id', p_guia_item_id,
    'status', v_status_efetivo,
    'mensagem', nullif(v_mensagem, ''),
    'saldo_antes', v_saldo_antes,
    'saldo_depois', v_saldo_depois,
    'consumido_agora', v_consumir,
    'ja_consumido', v_ja_consumido
  );
end
$$;

revoke all on function public.clinica_regularizar_item_guia_autorizacao(
  uuid, uuid, uuid, numeric, text, date
) from public, anon;

grant execute on function public.clinica_regularizar_item_guia_autorizacao(
  uuid, uuid, uuid, numeric, text, date
) to authenticated;

comment on function public.clinica_regularizar_item_guia_autorizacao(
  uuid, uuid, uuid, numeric, text, date
) is
  'Regulariza autorização de um procedimento ambulatorial já lançado, sincroniza saldo utilizado e metadata antiglosa sem dupla contabilização.';
