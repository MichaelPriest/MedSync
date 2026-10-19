-- Preço autoritativo no backend para lançamentos da guia clínica.
-- Remove definitivamente o parâmetro manual de valor do RPC de procedimentos
-- e grava snapshot explícito/auditável da precificação contratual.

drop function if exists public.clinica_lancar_item_guia_com_autorizacao(
  uuid,uuid,text,text,text,timestamp with time zone,numeric,numeric,uuid,text
);

-- RPC legado substituído por clinica_lancar_outra_despesa_guia_tuss.
-- Removê-lo evita uma segunda porta de lançamento com regras antigas.
drop function if exists public.clinica_lancar_outra_despesa_guia(
  uuid,uuid,text,text,timestamp with time zone,numeric,text
);

create or replace function public.clinica_lancar_item_guia_com_autorizacao(
  p_tenant_id uuid,
  p_guia_id uuid,
  p_codigo_tabela text,
  p_codigo_procedimento text,
  p_descricao text,
  p_data_execucao timestamp with time zone,
  p_quantidade numeric,
  p_profissional_id uuid,
  p_cbo text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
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

  if btrim(coalesce(p_codigo_tabela,'')) <> '22' then
    raise exception 'PROCEDIMENTO_EXIGE_TUSS22' using errcode = '22023';
  end if;

  v_tabela_tuss := 22;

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
$$;

revoke all on function public.clinica_lancar_item_guia_com_autorizacao(
  uuid,uuid,text,text,text,timestamp with time zone,numeric,uuid,text
) from public, anon;
grant execute on function public.clinica_lancar_item_guia_com_autorizacao(
  uuid,uuid,text,text,text,timestamp with time zone,numeric,uuid,text
) to authenticated;

-- Reforça a mesma regra para outras despesas: preço zero/nulo nunca é fallback.
create or replace function public.clinica_lancar_outra_despesa_guia_tuss(
  p_tenant_id uuid,
  p_guia_id uuid,
  p_tabela_tuss integer,
  p_codigo_tuss text,
  p_codigo_despesa text,
  p_descricao text,
  p_data_execucao timestamptz,
  p_quantidade numeric,
  p_unidade_medida text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_guia public.clinica_guias_tiss%rowtype;
  v_item public.clinica_guia_itens%rowtype;
  v_precificacao jsonb;
  v_snapshot jsonb;
  v_quantidade numeric := coalesce(p_quantidade,0);
  v_execucao timestamptz := coalesce(p_data_execucao,now());
  v_valor_unitario numeric;
  v_sequencia integer;
  v_codigo_despesa text := btrim(coalesce(p_codigo_despesa,''));
  v_unidade text := btrim(coalesce(p_unidade_medida,''));
  v_tipo_despesa text;
  v_descricao text;
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=p_tenant_id
      and coalesce(p.status,'ativo')='ativo'
  ) then
    raise exception 'USUARIO_SEM_ACESSO_A_ORGANIZACAO' using errcode='42501';
  end if;

  if p_tabela_tuss not in (18,19,20) then
    raise exception 'TABELA_OUTRA_DESPESA_INVALIDA' using errcode='22023';
  end if;

  if nullif(btrim(coalesce(p_codigo_tuss,'')),'') is null then
    raise exception 'CODIGO_OUTRA_DESPESA_OBRIGATORIO' using errcode='22023';
  end if;

  if v_quantidade <= 0 then
    raise exception 'QUANTIDADE_DESPESA_INVALIDA' using errcode='22023';
  end if;

  if v_unidade !~ '^[0-9]{3}$' or v_unidade::integer < 1 or v_unidade::integer > 61 then
    raise exception 'UNIDADE_MEDIDA_TISS60_INVALIDA' using errcode='22023';
  end if;

  if v_codigo_despesa not in ('01','02','03','05','07','08') then
    raise exception 'CODIGO_DESPESA_TISS25_INVALIDO' using errcode='22023';
  end if;

  if (p_tabela_tuss=18 and v_codigo_despesa not in ('01','05','07'))
     or (p_tabela_tuss=19 and v_codigo_despesa not in ('03','08'))
     or (p_tabela_tuss=20 and v_codigo_despesa<>'02') then
    raise exception 'CODIGO_DESPESA_INCOMPATIVEL_COM_TABELA_TUSS' using errcode='22023';
  end if;

  select * into v_guia
  from public.clinica_guias_tiss
  where tenant_id=p_tenant_id and id=p_guia_id
  for update;

  if not found then
    raise exception 'GUIA_NAO_LOCALIZADA' using errcode='22023';
  end if;

  if v_guia.tipo_guia<>'SP_SADT' then
    raise exception 'OUTRA_DESPESA_EXIGE_GUIA_SP_SADT' using errcode='22023';
  end if;

  if v_guia.convenio_id is null then
    raise exception 'GUIA_SEM_CONVENIO_PARA_PRECIFICACAO' using errcode='22023';
  end if;

  if p_tabela_tuss=18 and not exists (
    select 1
    from public.clinica_tuss_diarias_taxas_catalogo c
    where c.tabela_tuss=18 and c.codigo=btrim(p_codigo_tuss) and c.ativo=true
  ) then
    raise exception 'CODIGO_TUSS18_NAO_LOCALIZADO' using errcode='22023';
  end if;

  v_tipo_despesa := case v_codigo_despesa
    when '01' then 'gases'
    when '02' then 'medicamento'
    when '03' then 'material'
    when '05' then 'diaria'
    when '07' then 'taxa_aluguel'
    when '08' then 'opme'
  end;

  begin
    v_precificacao := public.clinica_calcular_valor_procedimento(
      p_tenant_id,
      v_guia.convenio_id,
      v_guia.unidade_id,
      v_execucao,
      p_tabela_tuss,
      btrim(p_codigo_tuss),
      v_quantidade,
      jsonb_build_object(
        'origem','lancamento_outra_despesa',
        'tipo_lancamento','outra_despesa',
        'tipo_despesa',v_tipo_despesa,
        'codigo_despesa',v_codigo_despesa,
        'unidade_medida',v_unidade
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
        raise exception 'SEM_PRECO_CONTRATADO_VIGENTE: configure o código % da TUSS % na tabela/contrato vigente do convênio antes de lançar.',
          btrim(p_codigo_tuss),p_tabela_tuss
          using errcode='22023';
      end if;
      raise;
  end;

  v_valor_unitario := nullif(v_precificacao->>'valor_unitario','')::numeric;
  if v_valor_unitario is null or v_valor_unitario <= 0 then
    raise exception 'SEM_PRECO_CONTRATADO_VIGENTE: o código % da TUSS % não possui preço contratual positivo vigente.',
      btrim(p_codigo_tuss),p_tabela_tuss
      using errcode='22023';
  end if;

  v_descricao := coalesce(
    nullif(v_precificacao #>> '{item,descricao}',''),
    nullif(btrim(coalesce(p_descricao,'')),'')
  );
  if v_descricao is null and p_tabela_tuss=18 then
    select c.descricao into v_descricao
    from public.clinica_tuss_diarias_taxas_catalogo c
    where c.tabela_tuss=18 and c.codigo=btrim(p_codigo_tuss)
    limit 1;
  end if;

  v_snapshot := jsonb_build_object(
    'contrato', v_precificacao->'contrato',
    'tabela', v_precificacao->'tabela',
    'item_origem', v_precificacao->'item',
    'tuss', jsonb_build_object(
      'tabela', p_tabela_tuss,
      'codigo', btrim(p_codigo_tuss)
    ),
    'quantidade', v_quantidade,
    'valor_unitario_calculado', v_valor_unitario,
    'valor_total_calculado', nullif(v_precificacao->>'valor_total','')::numeric,
    'componentes', v_precificacao->'componentes_unitarios',
    'regras_aplicadas', coalesce(v_precificacao->'regras_aplicadas', '[]'::jsonb),
    'precificado_em', clock_timestamp()
  );

  select coalesce(max(sequencia),0)+1 into v_sequencia
  from public.clinica_guia_itens
  where tenant_id=p_tenant_id and guia_id=p_guia_id;

  insert into public.clinica_guia_itens (
    tenant_id,guia_id,sequencia,codigo_tabela,codigo_procedimento,descricao,
    data_execucao,quantidade,valor_unitario,reducao_acrescimo,
    tipo_lancamento,tipo_despesa,codigo_despesa,unidade_medida,metadata
  ) values (
    p_tenant_id,p_guia_id,v_sequencia,p_tabela_tuss::text,btrim(p_codigo_tuss),v_descricao,
    v_execucao,v_quantidade,v_valor_unitario,1,
    'outra_despesa',v_tipo_despesa,v_codigo_despesa,v_unidade,
    jsonb_build_object(
      'autorizacao_status','nao_aplicavel',
      'valor_origem','tabela_contratada',
      'tipo_lancamento','outra_despesa',
      'tipo_despesa',v_tipo_despesa,
      'codigo_despesa',v_codigo_despesa,
      'unidade_medida',v_unidade,
      'precificacao_snapshot',v_snapshot,
      'precificacao',v_precificacao
    )
  )
  returning * into v_item;

  return jsonb_build_object(
    'item',to_jsonb(v_item),
    'precificacao',v_precificacao,
    'autorizacao',jsonb_build_object('status','nao_aplicavel')
  );
end;
$$;

revoke all on function public.clinica_lancar_outra_despesa_guia_tuss(
  uuid,uuid,integer,text,text,text,timestamptz,numeric,text
) from public,anon;
grant execute on function public.clinica_lancar_outra_despesa_guia_tuss(
  uuid,uuid,integer,text,text,text,timestamptz,numeric,text
) to authenticated;

comment on function public.clinica_lancar_item_guia_com_autorizacao(
  uuid,uuid,text,text,text,timestamp with time zone,numeric,uuid,text
) is 'Lança procedimento TUSS 22 com preço calculado exclusivamente no backend pelo contrato/tabela vigente; não aceita valor manual.';

comment on function public.clinica_lancar_outra_despesa_guia_tuss(
  uuid,uuid,integer,text,text,text,timestamp with time zone,numeric,text
) is 'Lança outras despesas TISS 18/19/20 com preço calculado exclusivamente no backend e snapshot auditável da precificação.';
