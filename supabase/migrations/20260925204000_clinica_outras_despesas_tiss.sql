-- Outras Despesas TISS na Clínica: lançamento separado, valor sempre contratual
-- e dados necessários para serialização correta no XML SP/SADT.

alter table public.clinica_guia_itens
  add column if not exists codigo_despesa text,
  add column if not exists unidade_medida text;

create or replace function public.clinica_lancar_outra_despesa_guia(
  p_tenant_id uuid,
  p_guia_id uuid,
  p_codigo_tuss text,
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
  v_catalogo public.clinica_tuss_diarias_taxas_catalogo%rowtype;
  v_precificacao jsonb;
  v_quantidade numeric := coalesce(p_quantidade, 0);
  v_execucao timestamptz := coalesce(p_data_execucao, now());
  v_valor_unitario numeric;
  v_sequencia integer;
  v_tipo_despesa text;
  v_codigo_despesa text;
  v_unidade text := btrim(coalesce(p_unidade_medida,''));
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

  if nullif(btrim(coalesce(p_codigo_tuss,'')),'') is null then
    raise exception 'CODIGO_TUSS18_OBRIGATORIO' using errcode='22023';
  end if;

  if v_quantidade <= 0 then
    raise exception 'QUANTIDADE_DESPESA_INVALIDA' using errcode='22023';
  end if;

  if v_unidade !~ '^[0-9]{3}$' or v_unidade::integer < 1 or v_unidade::integer > 61 then
    raise exception 'UNIDADE_MEDIDA_TISS60_INVALIDA' using errcode='22023';
  end if;

  select * into v_guia
  from public.clinica_guias_tiss
  where tenant_id=p_tenant_id and id=p_guia_id
  for update;

  if not found then
    raise exception 'GUIA_NAO_LOCALIZADA' using errcode='22023';
  end if;

  if v_guia.tipo_guia <> 'SP_SADT' then
    raise exception 'OUTRA_DESPESA_EXIGE_GUIA_SP_SADT' using errcode='22023';
  end if;

  if v_guia.convenio_id is null then
    raise exception 'GUIA_SEM_CONVENIO_PARA_PRECIFICACAO' using errcode='22023';
  end if;

  select * into v_catalogo
  from public.clinica_tuss_diarias_taxas_catalogo c
  where c.tabela_tuss=18
    and c.codigo=btrim(p_codigo_tuss)
    and c.ativo=true
  limit 1;

  if not found then
    raise exception 'CODIGO_TUSS18_NAO_LOCALIZADO' using errcode='22023';
  end if;

  if upper(v_catalogo.descricao) like 'DIÁRIA%' or upper(v_catalogo.descricao) like 'DIARIA%' then
    v_tipo_despesa := 'diaria';
    v_codigo_despesa := '05';
  elsif upper(v_catalogo.descricao) like '%GAS%' then
    v_tipo_despesa := 'gases';
    v_codigo_despesa := '01';
  else
    v_tipo_despesa := 'taxa_aluguel';
    v_codigo_despesa := '07';
  end if;

  begin
    v_precificacao := public.clinica_calcular_valor_procedimento(
      p_tenant_id,
      v_guia.convenio_id,
      v_guia.unidade_id,
      v_execucao,
      18,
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
        raise exception 'SEM_PRECO_CONTRATADO_VIGENTE: configure o código % da TUSS 18 na tabela/contrato vigente do convênio antes de lançar.',
          btrim(p_codigo_tuss)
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
    v_catalogo.descricao,
    nullif(btrim(coalesce(p_descricao,'')),'')
  );

  select coalesce(max(sequencia),0)+1 into v_sequencia
  from public.clinica_guia_itens
  where tenant_id=p_tenant_id and guia_id=p_guia_id;

  insert into public.clinica_guia_itens (
    tenant_id,guia_id,sequencia,codigo_tabela,codigo_procedimento,descricao,
    data_execucao,quantidade,valor_unitario,reducao_acrescimo,
    tipo_lancamento,tipo_despesa,codigo_despesa,unidade_medida,metadata
  ) values (
    p_tenant_id,p_guia_id,v_sequencia,'18',btrim(p_codigo_tuss),v_descricao,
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

revoke all on function public.clinica_lancar_outra_despesa_guia(
  uuid,uuid,text,text,timestamptz,numeric,text
) from public,anon;
grant execute on function public.clinica_lancar_outra_despesa_guia(
  uuid,uuid,text,text,timestamptz,numeric,text
) to authenticated;

comment on column public.clinica_guia_itens.codigo_despesa is
  'Código TISS 25 da despesa: 01 gases, 02 medicamentos, 03 materiais, 05 diárias, 07 taxas/aluguéis, 08 OPME.';
comment on column public.clinica_guia_itens.unidade_medida is
  'Código TISS 60 da unidade de medida usado no Anexo de Outras Despesas.';
