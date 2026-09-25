-- Lançamentos clínicos sempre precificados pela tabela/contrato vigente.
-- Inclui suporte a outras despesas usando catálogo TUSS 18.

alter table public.clinica_guia_itens
  add column if not exists tipo_lancamento text not null default 'procedimento',
  add column if not exists tipo_despesa text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'clinica_guia_itens_tipo_lancamento_check'
      and conrelid = 'public.clinica_guia_itens'::regclass
  ) then
    alter table public.clinica_guia_itens
      add constraint clinica_guia_itens_tipo_lancamento_check
      check (tipo_lancamento in ('procedimento','outra_despesa'));
  end if;
end
$$;

update public.clinica_guia_itens
   set tipo_lancamento = case when codigo_tabela = '18' then 'outra_despesa' else 'procedimento' end,
       tipo_despesa = case
         when codigo_tabela = '18' and upper(coalesce(descricao,'')) like 'DIÁRIA%' then 'diaria'
         when codigo_tabela = '18' and upper(coalesce(descricao,'')) like 'DIARIA%' then 'diaria'
         when codigo_tabela = '18' and upper(coalesce(descricao,'')) like 'TAXA%' then 'taxa'
         when codigo_tabela = '18' and upper(coalesce(descricao,'')) like '%GAS%' then 'gases'
         when codigo_tabela = '18' then 'outra'
         else null
       end;

create or replace function public.clinica_buscar_tuss18_catalogo(
  p_busca text,
  p_limit integer default 30
)
returns table (
  codigo text,
  descricao text,
  tabela_tuss integer,
  tipo_despesa text
)
language sql
stable
security invoker
set search_path = public, pg_catalog
as $$
  select
    c.codigo,
    c.descricao,
    c.tabela_tuss,
    case
      when upper(c.descricao) like 'DIÁRIA%' then 'diaria'
      when upper(c.descricao) like 'DIARIA%' then 'diaria'
      when upper(c.descricao) like 'TAXA%' then 'taxa'
      when upper(c.descricao) like '%GAS%' then 'gases'
      else 'outra'
    end as tipo_despesa
  from public.clinica_tuss_diarias_taxas_catalogo c
  where c.ativo = true
    and c.tabela_tuss = 18
    and (
      c.codigo ilike '%' || trim(coalesce(p_busca,'')) || '%'
      or c.descricao ilike '%' || trim(coalesce(p_busca,'')) || '%'
    )
  order by
    case
      when c.codigo = regexp_replace(coalesce(p_busca,''), '[^0-9]', '', 'g') then 0
      when c.codigo ilike trim(coalesce(p_busca,'')) || '%' then 1
      when c.descricao ilike trim(coalesce(p_busca,'')) || '%' then 2
      else 3
    end,
    c.codigo
  limit least(greatest(coalesce(p_limit,30),1),50);
$$;

revoke all on function public.clinica_buscar_tuss18_catalogo(text, integer)
  from public, anon;
grant execute on function public.clinica_buscar_tuss18_catalogo(text, integer)
  to authenticated;

create or replace function public.clinica_lancar_item_guia_com_autorizacao(
  p_tenant_id uuid,
  p_guia_id uuid,
  p_codigo_tabela text,
  p_codigo_procedimento text,
  p_descricao text,
  p_data_execucao timestamp with time zone,
  p_quantidade numeric,
  p_valor_unitario numeric,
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
  v_valor_unitario numeric;
  v_tabela_tuss integer;
  v_tipo_lancamento text;
  v_tipo_despesa text;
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
    raise exception 'CODIGO_PROCEDIMENTO_OBRIGATORIO';
  end if;

  if v_quantidade <= 0 then
    raise exception 'QUANTIDADE_PROCEDIMENTO_INVALIDA';
  end if;

  if btrim(coalesce(p_codigo_tabela,'')) not in ('18','22') then
    raise exception 'TABELA_TUSS_NAO_SUPORTADA_NO_LANCAMENTO';
  end if;

  v_tabela_tuss := btrim(p_codigo_tabela)::integer;
  v_tipo_lancamento := case when v_tabela_tuss = 18 then 'outra_despesa' else 'procedimento' end;

  select *
    into v_guia
    from public.clinica_guias_tiss
   where tenant_id = p_tenant_id
     and id = p_guia_id
   for update;

  if not found then
    raise exception 'GUIA_NAO_LOCALIZADA';
  end if;

  if v_guia.convenio_id is null then
    raise exception 'GUIA_SEM_CONVENIO_PARA_PRECIFICACAO';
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
        'tipo_lancamento', v_tipo_lancamento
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
          btrim(p_codigo_procedimento), v_tabela_tuss
          using errcode = '22023';
      end if;
      raise;
  end;

  v_valor_unitario := nullif(v_precificacao->>'valor_unitario','')::numeric;
  if v_valor_unitario is null then
    raise exception 'PRECIFICACAO_SEM_VALOR_UNITARIO' using errcode = '22023';
  end if;

  v_descricao := coalesce(
    nullif(v_precificacao #>> '{item,descricao}', ''),
    nullif(btrim(coalesce(p_descricao,'')), '')
  );

  if v_tipo_lancamento = 'outra_despesa' then
    v_tipo_despesa := case
      when upper(coalesce(v_descricao,'')) like 'DIÁRIA%' then 'diaria'
      when upper(coalesce(v_descricao,'')) like 'DIARIA%' then 'diaria'
      when upper(coalesce(v_descricao,'')) like 'TAXA%' then 'taxa'
      when upper(coalesce(v_descricao,'')) like '%GAS%' then 'gases'
      else 'outra'
    end;
  end if;

  select coalesce(max(sequencia), 0) + 1
    into v_sequencia
    from public.clinica_guia_itens
   where tenant_id = p_tenant_id
     and guia_id = p_guia_id;

  if v_tipo_lancamento = 'procedimento' then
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
  else
    v_metadata := jsonb_build_object(
      'autorizacao_status', 'nao_aplicavel'
    );
  end if;

  v_metadata := v_metadata || jsonb_build_object(
    'valor_origem', 'tabela_contratada',
    'tipo_lancamento', v_tipo_lancamento,
    'tipo_despesa', v_tipo_despesa,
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
    v_tabela_tuss::text,
    btrim(p_codigo_procedimento),
    v_descricao,
    v_execucao,
    v_quantidade,
    v_valor_unitario,
    case when v_tipo_lancamento = 'procedimento' then p_profissional_id else null end,
    case when v_tipo_lancamento = 'procedimento' then nullif(btrim(coalesce(p_cbo, '')), '') else null end,
    v_tipo_lancamento,
    v_tipo_despesa,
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
  uuid,uuid,text,text,text,timestamp with time zone,numeric,numeric,uuid,text
) from public, anon;
grant execute on function public.clinica_lancar_item_guia_com_autorizacao(
  uuid,uuid,text,text,text,timestamp with time zone,numeric,numeric,uuid,text
) to authenticated;

-- O frontend não pode inserir/alterar valores diretamente.
revoke insert, update on table public.clinica_guia_itens from authenticated;

comment on column public.clinica_guia_itens.tipo_lancamento is
  'Classifica o item como procedimento ou outra despesa; o valor é sempre calculado pela tabela/contrato vigente.';
comment on column public.clinica_guia_itens.tipo_despesa is
  'Subtipo operacional da outra despesa (diaria, taxa, gases ou outra).';
