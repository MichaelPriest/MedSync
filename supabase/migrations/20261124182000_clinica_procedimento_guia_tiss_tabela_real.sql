-- Preserva codigo real de tabela TISS por operadora em materializacao, precificacao e guia.
CREATE OR REPLACE FUNCTION private.clinica_materializar_procedimentos_executados(p_tenant_id uuid, p_atendimento_id uuid, p_guia_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_guia public.clinica_guias_tiss%rowtype;
  v_timezone text:='America/Sao_Paulo';
  v_result jsonb;
  v_item_id uuid;
  v_materializados integer:=0;
  v_pendencias jsonb:='[]'::jsonb;
  r public.clinica_procedimentos_executados%rowtype;
begin
  select * into v_guia
  from public.clinica_guias_tiss g
  where g.id=p_guia_id and g.tenant_id=p_tenant_id
    and g.atendimento_id=p_atendimento_id
  for update;

  if not found then
    raise exception 'GUIA_NAO_LOCALIZADA_PARA_MATERIALIZACAO' using errcode='P0002';
  end if;

  if v_guia.status not in ('rascunho','pendencia') then
    return jsonb_build_object(
      'materializados',0,
      'pendencias',jsonb_build_array(jsonb_build_object(
        'codigo','GUIA_NAO_EDITAVEL',
        'mensagem','A guia já não aceita novos itens assistenciais.'
      ))
    );
  end if;

  select coalesce(
    (
      select c.timezone from public.clinica_configuracoes c
      where c.tenant_id=p_tenant_id and c.unidade_id=v_guia.unidade_id
        and nullif(btrim(coalesce(c.timezone,'')),'') is not null
      order by c.updated_at desc limit 1
    ),
    (
      select c.timezone from public.clinica_configuracoes c
      where c.tenant_id=p_tenant_id and c.unidade_id is null
        and nullif(btrim(coalesce(c.timezone,'')),'') is not null
      order by c.updated_at desc limit 1
    ),
    'America/Sao_Paulo'
  ) into v_timezone;

  if not exists (select 1 from pg_catalog.pg_timezone_names where name=v_timezone) then
    v_timezone:='America/Sao_Paulo';
  end if;

  for r in
    select * from public.clinica_procedimentos_executados p
    where p.tenant_id=p_tenant_id and p.atendimento_id=p_atendimento_id
      and p.status='executado' and p.guia_item_id is null
    order by p.executado_em,p.created_at,p.id
    for update
  loop
    begin
      v_result:=public.clinica_lancar_item_guia_tiss_completo(
        p_tenant_id,p_guia_id,coalesce(r.codigo_tabela,'22'),r.codigo_tuss,r.descricao,r.executado_em,
        r.quantidade,r.profissional_id,
        (
          select nullif(btrim(coalesce(pr.cbo,'')),'')
          from public.clinica_profissionais pr
          where pr.id=r.profissional_id and pr.tenant_id=p_tenant_id
        ),
        r.via_acesso,r.tecnica_utilizada,r.reducao_acrescimo,
        case when r.fim_em is null then null
             else to_char(r.fim_em at time zone v_timezone,'HH24:MI') end,
        r.grau_participacao
      );

      v_item_id:=nullif(v_result #>> '{item,id}','')::uuid;
      if v_item_id is null then
        raise exception 'ITEM_GUIA_NAO_RETORNADO' using errcode='P0002';
      end if;

      update public.clinica_procedimentos_executados p
         set guia_id=p_guia_id,
             guia_item_id=v_item_id,
             materializado_em=now(),
             ultima_tentativa_materializacao_em=now(),
             materializacao_erro=null,
             metadata=coalesce(p.metadata,'{}'::jsonb)
               || jsonb_build_object(
                 'precificacao',v_result->'precificacao',
                 'autorizacao',v_result->'autorizacao'
               ),
             updated_at=now()
       where p.id=r.id and p.tenant_id=p_tenant_id;

      v_materializados:=v_materializados+1;
    exception when others then
      update public.clinica_procedimentos_executados p
         set ultima_tentativa_materializacao_em=now(),
             materializacao_erro=sqlerrm,
             updated_at=now()
       where p.id=r.id and p.tenant_id=p_tenant_id;

      v_pendencias:=v_pendencias || jsonb_build_array(jsonb_build_object(
        'procedimento_executado_id',r.id,
        'codigo_tuss',r.codigo_tuss,
        'descricao',r.descricao,
        'erro',sqlerrm
      ));
    end;
  end loop;

  return jsonb_build_object('materializados',v_materializados,'pendencias',v_pendencias);
end
$function$;

CREATE OR REPLACE FUNCTION public.clinica_lancar_item_guia_com_autorizacao(p_tenant_id uuid, p_guia_id uuid, p_codigo_tabela text, p_codigo_procedimento text, p_descricao text, p_data_execucao timestamp with time zone, p_quantidade numeric, p_profissional_id uuid, p_cbo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_guia public.clinica_guias_tiss%rowtype;
  v_auth public.clinica_autorizacao_itens%rowtype;
  v_item public.clinica_guia_itens%rowtype;
  v_quantidade numeric := coalesce(p_quantidade, 0);
  v_execucao timestamptz := coalesce(p_data_execucao, now());
  v_sequencia integer;
  v_saldo numeric;
  v_auth_valida boolean := false;
  v_metadata jsonb := '{}'::jsonb;
  v_precificacao jsonb;
  v_snapshot jsonb;
  v_valor_unitario numeric;
  v_tabela_tuss integer;
  v_descricao text;
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode = '42501';
  end if;

  if not exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.tenant_id = p_tenant_id
      and coalesce(p.status, 'ativo') = 'ativo'
  ) then
    raise exception 'USUARIO_SEM_ACESSO_A_ORGANIZACAO' using errcode = '42501';
  end if;

  if nullif(btrim(coalesce(p_codigo_procedimento, '')), '') is null then
    raise exception 'CODIGO_PROCEDIMENTO_OBRIGATORIO' using errcode = '22023';
  end if;

  if v_quantidade <= 0 then
    raise exception 'QUANTIDADE_PROCEDIMENTO_INVALIDA' using errcode = '22023';
  end if;

  if btrim(coalesce(p_codigo_tabela,'')) !~ '^[0-9]{2}

  select *
    into v_guia
    from public.clinica_guias_tiss
   where tenant_id = p_tenant_id
     and id = p_guia_id
   for update;

  if not found then
    raise exception 'GUIA_NAO_LOCALIZADA' using errcode = '22023';
  end if;

  if v_guia.convenio_id is null then
    raise exception 'GUIA_SEM_CONVENIO_PARA_PRECIFICACAO' using errcode = '22023';
  end if;

  begin
    v_precificacao := public.clinica_calcular_valor_procedimento(
      p_tenant_id,
      v_guia.convenio_id,
      v_guia.unidade_id,
      v_execucao,
      v_tabela_tuss,
      btrim(p_codigo_procedimento),
      v_quantidade,
      jsonb_build_object(
        'origem', 'lancamento_guia',
        'tipo_lancamento', 'procedimento'
      )
    );
  exception
    when others then
      if sqlerrm like '%CONTRATO_PRECIFICACAO_NAO_LOCALIZADO%'
         or sqlerrm like '%DEPARA_TUSS_PRECIFICACAO_NAO_LOCALIZADO%'
         or sqlerrm like '%VALOR_BASE_NAO_CONFIGURADO%'
         or sqlerrm like '%VALOR_REFERENCIAL_NAO_CONFIGURADO%'
         or sqlerrm like '%REFERENCIA_%_NAO_CONFIGURADA%'
         or sqlerrm like '%VALOR_%_NAO_CONFIGURADO%' then
        raise exception 'SEM_PRECO_CONTRATADO_VIGENTE: configure o código % da tabela TISS % no contrato vigente do convênio antes de lançar.',
          btrim(p_codigo_procedimento),p_codigo_tabela
          using errcode = '22023';
      end if;
      raise;
  end;

  v_valor_unitario := nullif(v_precificacao->>'valor_unitario','')::numeric;
  if v_valor_unitario is null or v_valor_unitario <= 0 then
    raise exception 'SEM_PRECO_CONTRATADO_VIGENTE: o código % da tabela TISS % não possui preço contratual positivo vigente.',
      btrim(p_codigo_procedimento),p_codigo_tabela
      using errcode = '22023';
  end if;

  v_descricao := coalesce(
    nullif(v_precificacao #>> '{item,descricao}', ''),
    nullif(btrim(coalesce(p_descricao,'')), '')
  );

  v_snapshot := jsonb_build_object(
    'contrato', v_precificacao->'contrato',
    'tabela', v_precificacao->'tabela',
    'item_origem', v_precificacao->'item',
    'tuss', jsonb_build_object(
      'tabela', p_codigo_tabela,
      'codigo', btrim(p_codigo_procedimento)
    ),
    'quantidade', v_quantidade,
    'valor_unitario_calculado', v_valor_unitario,
    'valor_total_calculado', nullif(v_precificacao->>'valor_total','')::numeric,
    'componentes', v_precificacao->'componentes_unitarios',
    'regras_aplicadas', coalesce(v_precificacao->'regras_aplicadas', '[]'::jsonb),
    'precificado_em', clock_timestamp()
  );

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

  v_metadata := v_metadata || jsonb_build_object(
    'valor_origem', 'tabela_contratada',
    'tipo_lancamento', 'procedimento',
    'precificacao_snapshot', v_snapshot,
    'precificacao', v_precificacao
  );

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
    tipo_lancamento,
    tipo_despesa,
    metadata
  ) values (
    p_tenant_id,
    p_guia_id,
    v_sequencia,
    p_codigo_tabela,
    btrim(p_codigo_procedimento),
    v_descricao,
    v_execucao,
    v_quantidade,
    v_valor_unitario,
    p_profissional_id,
    nullif(btrim(coalesce(p_cbo, '')), ''),
    'procedimento',
    null,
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
    'precificacao', v_precificacao,
    'autorizacao', jsonb_build_object(
      'status', coalesce(v_metadata->>'autorizacao_status', 'nao_aplicavel'),
      'item_id', v_auth.id,
      'saldo_antes', v_metadata->'saldo_autorizado_antes',
      'saldo_depois', v_metadata->'saldo_autorizado_depois',
      'mensagem', v_metadata->>'autorizacao_mensagem'
    )
  );
end
$function$
 then
    raise exception 'CODIGO_TABELA_TISS_INVALIDO' using errcode = '22023';
  end if;

  v_tabela_tuss := p_codigo_tabela::integer;

  select *
    into v_guia
    from public.clinica_guias_tiss
   where tenant_id = p_tenant_id
     and id = p_guia_id
   for update;

  if not found then
    raise exception 'GUIA_NAO_LOCALIZADA' using errcode = '22023';
  end if;

  if v_guia.convenio_id is null then
    raise exception 'GUIA_SEM_CONVENIO_PARA_PRECIFICACAO' using errcode = '22023';
  end if;

  begin
    v_precificacao := public.clinica_calcular_valor_procedimento(
      p_tenant_id,
      v_guia.convenio_id,
      v_guia.unidade_id,
      v_execucao,
      v_tabela_tuss,
      btrim(p_codigo_procedimento),
      v_quantidade,
      jsonb_build_object(
        'origem', 'lancamento_guia',
        'tipo_lancamento', 'procedimento'
      )
    );
  exception
    when others then
      if sqlerrm like '%CONTRATO_PRECIFICACAO_NAO_LOCALIZADO%'
         or sqlerrm like '%DEPARA_TUSS_PRECIFICACAO_NAO_LOCALIZADO%'
         or sqlerrm like '%VALOR_BASE_NAO_CONFIGURADO%'
         or sqlerrm like '%VALOR_REFERENCIAL_NAO_CONFIGURADO%'
         or sqlerrm like '%REFERENCIA_%_NAO_CONFIGURADA%'
         or sqlerrm like '%VALOR_%_NAO_CONFIGURADO%' then
        raise exception 'SEM_PRECO_CONTRATADO_VIGENTE: configure o código % da TUSS 22 na tabela/contrato vigente do convênio antes de lançar.',
          btrim(p_codigo_procedimento)
          using errcode = '22023';
      end if;
      raise;
  end;

  v_valor_unitario := nullif(v_precificacao->>'valor_unitario','')::numeric;
  if v_valor_unitario is null or v_valor_unitario <= 0 then
    raise exception 'SEM_PRECO_CONTRATADO_VIGENTE: o código % da TUSS 22 não possui preço contratual positivo vigente.',
      btrim(p_codigo_procedimento)
      using errcode = '22023';
  end if;

  v_descricao := coalesce(
    nullif(v_precificacao #>> '{item,descricao}', ''),
    nullif(btrim(coalesce(p_descricao,'')), '')
  );

  v_snapshot := jsonb_build_object(
    'contrato', v_precificacao->'contrato',
    'tabela', v_precificacao->'tabela',
    'item_origem', v_precificacao->'item',
    'tuss', jsonb_build_object(
      'tabela', v_tabela_tuss,
      'codigo', btrim(p_codigo_procedimento)
    ),
    'quantidade', v_quantidade,
    'valor_unitario_calculado', v_valor_unitario,
    'valor_total_calculado', nullif(v_precificacao->>'valor_total','')::numeric,
    'componentes', v_precificacao->'componentes_unitarios',
    'regras_aplicadas', coalesce(v_precificacao->'regras_aplicadas', '[]'::jsonb),
    'precificado_em', clock_timestamp()
  );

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

  v_metadata := v_metadata || jsonb_build_object(
    'valor_origem', 'tabela_contratada',
    'tipo_lancamento', 'procedimento',
    'precificacao_snapshot', v_snapshot,
    'precificacao', v_precificacao
  );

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
    tipo_lancamento,
    tipo_despesa,
    metadata
  ) values (
    p_tenant_id,
    p_guia_id,
    v_sequencia,
    '22',
    btrim(p_codigo_procedimento),
    v_descricao,
    v_execucao,
    v_quantidade,
    v_valor_unitario,
    p_profissional_id,
    nullif(btrim(coalesce(p_cbo, '')), ''),
    'procedimento',
    null,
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
    'precificacao', v_precificacao,
    'autorizacao', jsonb_build_object(
      'status', coalesce(v_metadata->>'autorizacao_status', 'nao_aplicavel'),
      'item_id', v_auth.id,
      'saldo_antes', v_metadata->'saldo_autorizado_antes',
      'saldo_depois', v_metadata->'saldo_autorizado_depois',
      'mensagem', v_metadata->>'autorizacao_mensagem'
    )
  );
end
$function$;
