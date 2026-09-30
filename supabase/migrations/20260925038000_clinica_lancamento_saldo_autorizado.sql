-- Lançamento ambulatorial com controle transacional de saldo autorizado.
-- Não bloqueia lançamento sem autorização: marca pendência para validação antiglosa.
-- Quando existe autorização válida, impede exceder saldo e consome quantidade de forma atômica.

create or replace function public.clinica_lancar_item_guia_com_autorizacao(
  p_tenant_id uuid,
  p_guia_id uuid,
  p_codigo_tabela text,
  p_codigo_procedimento text,
  p_descricao text,
  p_data_execucao timestamptz,
  p_quantidade numeric,
  p_valor_unitario numeric,
  p_profissional_id uuid,
  p_cbo text
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
declare
  v_guia public.clinica_guias_tiss%rowtype;
  v_auth public.clinica_autorizacao_itens%rowtype;
  v_item public.clinica_guia_itens%rowtype;
  v_quantidade numeric := coalesce(p_quantidade, 0);
  v_valor_unitario numeric := coalesce(p_valor_unitario, 0);
  v_execucao timestamptz := coalesce(p_data_execucao, now());
  v_sequencia integer;
  v_saldo numeric;
  v_auth_valida boolean := false;
  v_metadata jsonb := '{}'::jsonb;
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode = '42501';
  end if;

  if nullif(btrim(coalesce(p_codigo_procedimento, '')), '') is null then
    raise exception 'CODIGO_PROCEDIMENTO_OBRIGATORIO';
  end if;

  if v_quantidade <= 0 then
    raise exception 'QUANTIDADE_PROCEDIMENTO_INVALIDA';
  end if;

  if v_valor_unitario < 0 then
    raise exception 'VALOR_UNITARIO_INVALIDO';
  end if;

  select *
    into v_guia
    from public.clinica_guias_tiss
   where tenant_id = p_tenant_id
     and id = p_guia_id
   for update;

  if not found then
    raise exception 'GUIA_NAO_LOCALIZADA';
  end if;

  select coalesce(max(sequencia), 0) + 1
    into v_sequencia
    from public.clinica_guia_itens
   where tenant_id = p_tenant_id
     and guia_id = p_guia_id;

  select ai.*
    into v_auth
    from public.clinica_autorizacao_itens ai
   where ai.tenant_id = p_tenant_id
     and ai.atendimento_id = v_guia.atendimento_id
     and ai.codigo_procedimento = btrim(p_codigo_procedimento)
     and ai.status in ('autorizado','parcial')
   order by ai.updated_at desc, ai.created_at desc
   limit 1
   for update;

  if found then
    if v_auth.validade_ate is null or v_auth.validade_ate >= v_execucao::date then
      v_auth_valida := true;
      v_saldo := v_auth.quantidade_autorizada - v_auth.quantidade_utilizada;

      if v_quantidade > v_saldo then
        raise exception 'QUANTIDADE_EXCEDE_SALDO_AUTORIZADO: saldo disponível %', v_saldo
          using errcode = '23514';
      end if;

      v_metadata := jsonb_build_object(
        'autorizacao_status', 'autorizado',
        'autorizacao_id', v_auth.autorizacao_id,
        'autorizacao_item_id', v_auth.id,
        'saldo_autorizado_antes', v_saldo,
        'saldo_autorizado_depois', v_saldo - v_quantidade
      );
    else
      v_metadata := jsonb_build_object(
        'autorizacao_status', 'pendente',
        'autorizacao_item_id', v_auth.id,
        'autorizacao_mensagem', 'Autorização encontrada, porém fora da validade na data de execução.'
      );
    end if;
  else
    v_metadata := jsonb_build_object(
      'autorizacao_status', 'pendente',
      'autorizacao_mensagem', 'Procedimento sem autorização registrada; validar antes do faturamento.'
    );
  end if;

  insert into public.clinica_guia_itens (
    tenant_id,
    guia_id,
    sequencia,
    codigo_tabela,
    codigo_procedimento,
    descricao,
    data_execucao,
    quantidade,
    valor_unitario,
    profissional_id,
    cbo,
    metadata
  ) values (
    p_tenant_id,
    p_guia_id,
    v_sequencia,
    coalesce(nullif(btrim(coalesce(p_codigo_tabela, '')), ''), '22'),
    btrim(p_codigo_procedimento),
    nullif(btrim(coalesce(p_descricao, '')), ''),
    v_execucao,
    v_quantidade,
    v_valor_unitario,
    p_profissional_id,
    nullif(btrim(coalesce(p_cbo, '')), ''),
    v_metadata
  )
  returning * into v_item;

  if v_auth_valida then
    update public.clinica_autorizacao_itens
       set quantidade_utilizada = quantidade_utilizada + v_quantidade,
           guia_item_id = coalesce(guia_item_id, v_item.id),
           updated_at = now()
     where tenant_id = p_tenant_id
       and id = v_auth.id;
  end if;

  return jsonb_build_object(
    'item', to_jsonb(v_item),
    'autorizacao', jsonb_build_object(
      'status', coalesce(v_metadata->>'autorizacao_status', 'pendente'),
      'item_id', v_auth.id,
      'saldo_antes', v_metadata->'saldo_autorizado_antes',
      'saldo_depois', v_metadata->'saldo_autorizado_depois',
      'mensagem', v_metadata->>'autorizacao_mensagem'
    )
  );
end
$$;

revoke all on function public.clinica_lancar_item_guia_com_autorizacao(
  uuid, uuid, text, text, text, timestamptz, numeric, numeric, uuid, text
) from public, anon;

grant execute on function public.clinica_lancar_item_guia_com_autorizacao(
  uuid, uuid, text, text, text, timestamptz, numeric, numeric, uuid, text
) to authenticated;

comment on function public.clinica_lancar_item_guia_com_autorizacao(
  uuid, uuid, text, text, text, timestamptz, numeric, numeric, uuid, text
) is
  'Lança procedimento ambulatorial na guia; consome saldo autorizado quando válido e marca pendência quando não houver autorização.';
