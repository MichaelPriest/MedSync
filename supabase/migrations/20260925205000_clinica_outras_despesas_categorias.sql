-- Busca e lançamento genéricos de Outras Despesas TISS para a Clínica.
-- TUSS 18: diárias, taxas/aluguéis e gases.
-- TUSS 19: materiais e OPME.
-- TUSS 20: medicamentos.
-- Valores continuam obrigatoriamente resolvidos pelo contrato/tabela vigente.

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
set search_path = public, pg_catalog
as $$
  select
    c.codigo,
    c.descricao,
    c.tabela_tuss,
    case
      when upper(c.descricao) like '%GAS%' then 'gases'
      when upper(c.descricao) like 'DIÁRIA%' or upper(c.descricao) like 'DIARIA%' then 'diaria'
      when upper(c.descricao) like 'TAXA%' or upper(c.descricao) like '%ALUGUEL%' then 'taxa_aluguel'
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

revoke all on function public.clinica_buscar_tuss18_catalogo(text,integer) from public,anon;
grant execute on function public.clinica_buscar_tuss18_catalogo(text,integer) to authenticated;

create or replace function public.clinica_buscar_itens_tuss_contrato(
  p_tenant_id uuid,
  p_convenio_id uuid,
  p_unidade_id uuid,
  p_tabela_tuss integer,
  p_busca text,
  p_limit integer default 30
)
returns table (
  codigo text,
  descricao text,
  tabela_tuss integer,
  tabela_nome text,
  categoria text
)
language sql
stable
security invoker
set search_path = public, pg_catalog
as $$
  with contrato as (
    select c.id
    from public.clinica_contratos_precificacao c
    where c.tenant_id=p_tenant_id
      and c.convenio_id=p_convenio_id
      and c.status='ativo'
      and c.vigencia_inicio <= current_date
      and (c.vigencia_fim is null or c.vigencia_fim >= current_date)
      and (c.unidade_id is null or c.unidade_id=p_unidade_id)
      and exists (
        select 1 from public.profiles p
        where p.id=(select auth.uid())
          and p.tenant_id=p_tenant_id
          and coalesce(p.status,'ativo')='ativo'
      )
    order by case when c.unidade_id=p_unidade_id then 0 else 1 end,
             c.vigencia_inicio desc,
             c.created_at desc
    limit 1
  ),
  candidatos as (
    select
      d.codigo_tuss as codigo,
      i.descricao,
      d.tabela_tuss,
      t.nome as tabela_nome,
      i.categoria,
      ct.prioridade,
      row_number() over (
        partition by d.codigo_tuss
        order by ct.prioridade asc, t.vigencia_inicio desc, d.vigencia_inicio desc
      ) as rn
    from contrato c
    join public.clinica_contrato_tabelas_precificacao ct
      on ct.contrato_id=c.id
     and ct.tenant_id=p_tenant_id
     and ct.vigencia_inicio <= current_date
     and (ct.vigencia_fim is null or ct.vigencia_fim >= current_date)
    join public.clinica_tabelas_precificacao t
      on t.id=ct.tabela_id
     and t.tenant_id=ct.tenant_id
     and t.status='ativo'
     and t.vigencia_inicio <= current_date
     and (t.vigencia_fim is null or t.vigencia_fim >= current_date)
    join public.clinica_tabela_depara_tuss d
      on d.tabela_id=t.id
     and d.tenant_id=t.tenant_id
     and d.ativo=true
     and d.tabela_tuss=p_tabela_tuss
     and d.vigencia_inicio <= current_date
     and (d.vigencia_fim is null or d.vigencia_fim >= current_date)
    join public.clinica_tabela_itens_precificacao i
      on i.id=d.item_id
     and i.tabela_id=t.id
     and i.tenant_id=t.tenant_id
     and i.ativo=true
    where
      ct.escopo_categoria='todos'
      or ct.escopo_categoria=i.categoria
  )
  select codigo,descricao,tabela_tuss,tabela_nome,categoria
  from candidatos
  where rn=1
    and (
      codigo ilike '%' || trim(coalesce(p_busca,'')) || '%'
      or descricao ilike '%' || trim(coalesce(p_busca,'')) || '%'
    )
  order by
    case
      when codigo=regexp_replace(coalesce(p_busca,''),'[^0-9]','','g') then 0
      when codigo ilike trim(coalesce(p_busca,'')) || '%' then 1
      when descricao ilike trim(coalesce(p_busca,'')) || '%' then 2
      else 3
    end,
    codigo
  limit least(greatest(coalesce(p_limit,30),1),50);
$$;

revoke all on function public.clinica_buscar_itens_tuss_contrato(uuid,uuid,uuid,integer,text,integer)
  from public,anon;
grant execute on function public.clinica_buscar_itens_tuss_contrato(uuid,uuid,uuid,integer,text,integer)
  to authenticated;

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
  if v_valor_unitario is null then
    raise exception 'PRECIFICACAO_SEM_VALOR_UNITARIO' using errcode='22023';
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
