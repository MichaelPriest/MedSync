-- Explicita os coeficientes negociados de HM, SADT e metro quadrado de filme.
-- CH/FILME permanecem aceitos como compatibilidade com cadastros anteriores.

alter table public.clinica_tabela_itens_precificacao
  add column if not exists quantidade_hm numeric not null default 0 check (quantidade_hm >= 0),
  add column if not exists quantidade_filme_m2 numeric not null default 0 check (quantidade_filme_m2 >= 0);

alter table public.clinica_contrato_referencias_precificacao
  drop constraint if exists clinica_contrato_referencias_precificacao_componente_check;

alter table public.clinica_contrato_referencias_precificacao
  add constraint clinica_contrato_referencias_precificacao_componente_check
  check (componente in (
    'HM','CH','SADT','FILME_M2','FILME','UCO','PORTE','PORTE_ANESTESICO','OUTRO'
  ));

-- Motor auditavel de calculo por contrato/tabela vigente.
-- Regras da propria tabela sao aplicadas antes das excecoes contratuais/manuais.

create or replace function public.clinica_obter_referencia_precificacao(
  p_tenant_id uuid,
  p_contrato_id uuid,
  p_componente text,
  p_codigo text,
  p_data date
)
returns numeric
language sql
security invoker
set search_path = public, pg_catalog
stable
as $ref$
  select r.valor
  from public.clinica_contrato_referencias_precificacao r
  where r.tenant_id = p_tenant_id
    and r.contrato_id = p_contrato_id
    and r.componente = p_componente
    and r.codigo = coalesce(p_codigo, '')
    and r.vigencia_inicio <= p_data
    and (r.vigencia_fim is null or r.vigencia_fim >= p_data)
  order by r.vigencia_inicio desc, r.created_at desc
  limit 1
$ref$;

revoke all on function public.clinica_obter_referencia_precificacao(uuid,uuid,text,text,date)
  from public, anon;
grant execute on function public.clinica_obter_referencia_precificacao(uuid,uuid,text,text,date)
  to authenticated;

create or replace function public.clinica_calcular_valor_procedimento(
  p_tenant_id uuid,
  p_convenio_id uuid,
  p_unidade_id uuid,
  p_data_hora timestamptz,
  p_tabela_tuss integer,
  p_codigo_tuss text,
  p_quantidade numeric default 1,
  p_contexto jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_catalog
as $calc$
declare
  v_data date;
  v_timezone text := coalesce(nullif(p_contexto->>'timezone',''), 'America/Sao_Paulo');
  v_local timestamp;
  v_hora time;
  v_dow integer;
  v_contrato public.clinica_contratos_precificacao%rowtype;
  v_tabela public.clinica_tabelas_precificacao%rowtype;
  v_item public.clinica_tabela_itens_precificacao%rowtype;
  v_vinculo public.clinica_contrato_tabelas_precificacao%rowtype;
  v_tabela_id uuid;
  v_item_id uuid;
  v_vinculo_id uuid;
  v_ch numeric;
  v_sadt_ref numeric;
  v_filme_ref numeric;
  v_uco_ref numeric;
  v_porte_ref numeric;
  v_porte_anest_ref numeric;
  v_honorario numeric := 0;
  v_sadt numeric := 0;
  v_filme numeric := 0;
  v_uco numeric := 0;
  v_anestesia numeric := 0;
  v_outros numeric := 0;
  v_quantidade numeric := coalesce(p_quantidade, 1);
  v_total_unitario numeric := 0;
  v_total numeric := 0;
  v_factor numeric;
  v_aplicavel boolean;
  v_componentes text[];
  v_regra record;
  v_regras_aplicadas jsonb := '[]'::jsonb;
  v_hora_inicio time;
  v_hora_fim time;
  v_idade integer;
  v_ordem integer;
  v_context_bool boolean;
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501';
  end if;

  if p_tenant_id is null
     or p_convenio_id is null
     or nullif(btrim(coalesce(p_codigo_tuss,'')), '') is null then
    raise exception 'DADOS_PRECIFICACAO_INCOMPLETOS';
  end if;

  if v_quantidade <= 0 then
    raise exception 'QUANTIDADE_PRECIFICACAO_INVALIDA';
  end if;

  v_local := coalesce(p_data_hora, now()) at time zone v_timezone;
  v_data := v_local::date;
  v_hora := v_local::time;
  v_dow := extract(dow from v_local)::integer;
  v_idade := nullif(p_contexto->>'idade','')::integer;
  v_ordem := nullif(p_contexto->>'ordem_no_ato','')::integer;

  select c.*
    into v_contrato
    from public.clinica_contratos_precificacao c
   where c.tenant_id = p_tenant_id
     and c.convenio_id = p_convenio_id
     and c.status = 'ativo'
     and c.vigencia_inicio <= v_data
     and (c.vigencia_fim is null or c.vigencia_fim >= v_data)
     and (c.unidade_id is null or c.unidade_id = p_unidade_id)
   order by case when c.unidade_id = p_unidade_id then 0 else 1 end,
            c.vigencia_inicio desc,
            c.created_at desc
   limit 1;

  if not found then
    raise exception 'CONTRATO_PRECIFICACAO_NAO_LOCALIZADO';
  end if;

  select t.id, i.id, ct.id
    into v_tabela_id, v_item_id, v_vinculo_id
    from public.clinica_contrato_tabelas_precificacao ct
    join public.clinica_tabelas_precificacao t
      on t.id = ct.tabela_id and t.tenant_id = ct.tenant_id
    join public.clinica_tabela_depara_tuss d
      on d.tabela_id = t.id and d.tenant_id = t.tenant_id
    join public.clinica_tabela_itens_precificacao i
      on i.id = d.item_id and i.tabela_id = t.id and i.tenant_id = t.tenant_id
   where ct.tenant_id = p_tenant_id
     and ct.contrato_id = v_contrato.id
     and ct.vigencia_inicio <= v_data
     and (ct.vigencia_fim is null or ct.vigencia_fim >= v_data)
     and t.status = 'ativo'
     and t.vigencia_inicio <= v_data
     and (t.vigencia_fim is null or t.vigencia_fim >= v_data)
     and i.ativo
     and d.ativo
     and d.tabela_tuss = p_tabela_tuss
     and d.codigo_tuss = btrim(p_codigo_tuss)
     and d.vigencia_inicio <= v_data
     and (d.vigencia_fim is null or d.vigencia_fim >= v_data)
     and (ct.escopo_categoria = 'todos' or ct.escopo_categoria = i.categoria)
   order by ct.prioridade asc,
            case when ct.escopo_categoria = i.categoria then 0 else 1 end,
            t.vigencia_inicio desc,
            d.vigencia_inicio desc
   limit 1;

  if not found then
    raise exception 'DEPARA_TUSS_PRECIFICACAO_NAO_LOCALIZADO';
  end if;

  select * into v_tabela
    from public.clinica_tabelas_precificacao
   where id = v_tabela_id and tenant_id = p_tenant_id;

  select * into v_item
    from public.clinica_tabela_itens_precificacao
   where id = v_item_id and tenant_id = p_tenant_id;

  select * into v_vinculo
    from public.clinica_contrato_tabelas_precificacao
   where id = v_vinculo_id and tenant_id = p_tenant_id;

  if v_tabela.metodo_calculo = 'ch_sadt_filme' then
    if coalesce(v_item.quantidade_hm, 0) > 0 or v_item.quantidade_ch > 0 then
      v_ch := public.clinica_obter_referencia_precificacao(
        p_tenant_id, v_contrato.id, 'HM', '', v_data
      );
      if v_ch is null then
        v_ch := public.clinica_obter_referencia_precificacao(
          p_tenant_id, v_contrato.id, 'CH', '', v_data
        );
      end if;
      if v_ch is null then raise exception 'REFERENCIA_HM_NAO_CONFIGURADA'; end if;
      v_honorario := coalesce(nullif(v_item.quantidade_hm, 0), v_item.quantidade_ch) * v_ch;
    end if;

    if v_item.quantidade_sadt > 0 then
      v_sadt_ref := public.clinica_obter_referencia_precificacao(
        p_tenant_id, v_contrato.id, 'SADT', '', v_data
      );
      if v_sadt_ref is null then raise exception 'REFERENCIA_SADT_NAO_CONFIGURADA'; end if;
      v_sadt := v_item.quantidade_sadt * v_sadt_ref;
    end if;

    if coalesce(v_item.quantidade_filme_m2, 0) > 0 or v_item.quantidade_filme > 0 then
      v_filme_ref := public.clinica_obter_referencia_precificacao(
        p_tenant_id, v_contrato.id, 'FILME_M2', '', v_data
      );
      if v_filme_ref is null then
        v_filme_ref := public.clinica_obter_referencia_precificacao(
          p_tenant_id, v_contrato.id, 'FILME', '', v_data
        );
      end if;
      if v_filme_ref is null then raise exception 'REFERENCIA_FILME_M2_NAO_CONFIGURADA'; end if;
      v_filme := coalesce(nullif(v_item.quantidade_filme_m2, 0), v_item.quantidade_filme) * v_filme_ref;
    end if;

  elsif v_tabela.metodo_calculo = 'valor_direto' then
    if v_item.valor_base is null then
      raise exception 'VALOR_BASE_NAO_CONFIGURADO';
    end if;
    v_outros := v_item.valor_base;

  elsif v_tabela.metodo_calculo = 'cbhpm' then
    if nullif(v_item.porte,'') is not null then
      v_porte_ref := public.clinica_obter_referencia_precificacao(
        p_tenant_id, v_contrato.id, 'PORTE', v_item.porte, v_data
      );
      if v_porte_ref is null then
        raise exception 'VALOR_PORTE_CBHPM_NAO_CONFIGURADO';
      end if;
      v_honorario := v_porte_ref;
    end if;

    if v_item.quantidade_uco > 0 then
      v_uco_ref := public.clinica_obter_referencia_precificacao(
        p_tenant_id, v_contrato.id, 'UCO', '', v_data
      );
      if v_uco_ref is null then raise exception 'VALOR_UCO_NAO_CONFIGURADO'; end if;
      v_uco := v_item.quantidade_uco * v_uco_ref;
    end if;

    if v_item.quantidade_filme > 0 then
      v_filme_ref := public.clinica_obter_referencia_precificacao(
        p_tenant_id, v_contrato.id, 'FILME', '', v_data
      );
      if v_filme_ref is null then raise exception 'REFERENCIA_FILME_NAO_CONFIGURADA'; end if;
      v_filme := v_item.quantidade_filme * v_filme_ref;
    end if;

    if nullif(v_item.porte_anestesico,'') is not null
       and (
         v_item.categoria = 'anestesia'
         or coalesce((p_contexto->>'incluir_anestesia')::boolean, false)
       ) then
      v_porte_anest_ref := public.clinica_obter_referencia_precificacao(
        p_tenant_id, v_contrato.id, 'PORTE_ANESTESICO', v_item.porte_anestesico, v_data
      );
      if v_porte_anest_ref is null then
        raise exception 'VALOR_PORTE_ANESTESICO_NAO_CONFIGURADO';
      end if;
      v_anestesia := v_porte_anest_ref;
    end if;

  else
    if v_item.valor_base is null then
      raise exception 'VALOR_REFERENCIAL_NAO_CONFIGURADO';
    end if;
    v_outros := v_item.valor_base;
  end if;

  v_honorario := v_honorario * v_item.multiplicador_padrao;
  v_sadt := v_sadt * v_item.multiplicador_padrao;
  v_filme := v_filme * v_item.multiplicador_padrao;
  v_uco := v_uco * v_item.multiplicador_padrao;
  v_anestesia := v_anestesia * v_item.multiplicador_padrao;
  v_outros := v_outros * v_item.multiplicador_padrao;

  if coalesce(v_vinculo.ajuste_percentual, 0) <> 0 then
    v_factor := 1 + (v_vinculo.ajuste_percentual / 100);
    v_honorario := v_honorario * v_factor;
    v_sadt := v_sadt * v_factor;
    v_filme := v_filme * v_factor;
    v_uco := v_uco * v_factor;
    v_anestesia := v_anestesia * v_factor;
    v_outros := v_outros * v_factor;
  end if;

  for v_regra in
    select r.*
      from public.clinica_regras_precificacao r
     where r.tenant_id = p_tenant_id
       and r.ativo
       and r.vigencia_inicio <= v_data
       and (r.vigencia_fim is null or r.vigencia_fim >= v_data)
       and (r.tabela_id = v_tabela.id or r.contrato_id = v_contrato.id)
     order by case when r.tabela_id is not null then 0 else 1 end,
              r.prioridade asc,
              r.created_at asc
  loop
    v_aplicavel := true;

    if v_regra.condicoes ? 'categorias' then
      v_aplicavel := v_aplicavel
        and (v_regra.condicoes->'categorias' ? v_item.categoria);
    end if;

    if v_regra.condicoes ? 'tuss_codigos' then
      v_aplicavel := v_aplicavel
        and (v_regra.condicoes->'tuss_codigos' ? btrim(p_codigo_tuss));
    end if;

    if v_regra.condicoes ? 'dias_semana' then
      v_aplicavel := v_aplicavel and exists (
        select 1
        from jsonb_array_elements_text(v_regra.condicoes->'dias_semana') x(valor)
        where x.valor::integer = v_dow
      );
    end if;

    if v_regra.condicoes ? 'feriado' then
      v_context_bool := coalesce((p_contexto->>'feriado')::boolean, false);
      v_aplicavel := v_aplicavel
        and v_context_bool = (v_regra.condicoes->>'feriado')::boolean;
    end if;

    if v_regra.condicoes ? 'hora_inicio' then
      v_hora_inicio := (v_regra.condicoes->>'hora_inicio')::time;
      if v_regra.condicoes ? 'hora_fim' then
        v_hora_fim := (v_regra.condicoes->>'hora_fim')::time;
        if v_hora_inicio <= v_hora_fim then
          v_aplicavel := v_aplicavel
            and v_hora >= v_hora_inicio
            and v_hora <= v_hora_fim;
        else
          v_aplicavel := v_aplicavel
            and (v_hora >= v_hora_inicio or v_hora <= v_hora_fim);
        end if;
      else
        v_aplicavel := v_aplicavel and v_hora >= v_hora_inicio;
      end if;
    elsif v_regra.condicoes ? 'hora_fim' then
      v_hora_fim := (v_regra.condicoes->>'hora_fim')::time;
      v_aplicavel := v_aplicavel and v_hora <= v_hora_fim;
    end if;

    if v_regra.condicoes ? 'urgencia' then
      v_context_bool := coalesce((p_contexto->>'urgencia')::boolean, false);
      v_aplicavel := v_aplicavel
        and v_context_bool = (v_regra.condicoes->>'urgencia')::boolean;
    end if;

    if v_regra.condicoes ? 'bilateral' then
      v_context_bool := coalesce((p_contexto->>'bilateral')::boolean, false);
      v_aplicavel := v_aplicavel
        and v_context_bool = (v_regra.condicoes->>'bilateral')::boolean;
    end if;

    if v_regra.condicoes ? 'via_acesso' then
      v_aplicavel := v_aplicavel
        and coalesce(p_contexto->>'via_acesso','') = v_regra.condicoes->>'via_acesso';
    end if;

    if v_regra.condicoes ? 'idade_min' then
      v_aplicavel := v_aplicavel
        and v_idade is not null
        and v_idade >= (v_regra.condicoes->>'idade_min')::integer;
    end if;

    if v_regra.condicoes ? 'idade_max' then
      v_aplicavel := v_aplicavel
        and v_idade is not null
        and v_idade <= (v_regra.condicoes->>'idade_max')::integer;
    end if;

    if v_regra.condicoes ? 'ordem_no_ato_min' then
      v_aplicavel := v_aplicavel
        and v_ordem is not null
        and v_ordem >= (v_regra.condicoes->>'ordem_no_ato_min')::integer;
    end if;

    if v_regra.condicoes ? 'ordem_no_ato_max' then
      v_aplicavel := v_aplicavel
        and v_ordem is not null
        and v_ordem <= (v_regra.condicoes->>'ordem_no_ato_max')::integer;
    end if;

    if not v_aplicavel then
      continue;
    end if;

    v_componentes := v_regra.aplica_componentes;

    if v_regra.tipo_regra = 'acrescimo_percentual' then
      v_factor := 1 + (v_regra.percentual / 100);
    elsif v_regra.tipo_regra = 'redutor_percentual' then
      v_factor := 1 - (v_regra.percentual / 100);
    elsif v_regra.tipo_regra = 'multiplicador' then
      v_factor := v_regra.multiplicador;
    else
      v_factor := null;
    end if;

    if v_regra.tipo_regra in ('acrescimo_percentual','redutor_percentual','multiplicador') then
      if 'total'=any(v_componentes) or 'honorario'=any(v_componentes) then
        v_honorario := v_honorario * v_factor;
      end if;
      if 'total'=any(v_componentes) or 'sadt'=any(v_componentes) then
        v_sadt := v_sadt * v_factor;
      end if;
      if 'total'=any(v_componentes) or 'filme'=any(v_componentes) then
        v_filme := v_filme * v_factor;
      end if;
      if 'total'=any(v_componentes) or 'uco'=any(v_componentes) then
        v_uco := v_uco * v_factor;
      end if;
      if 'total'=any(v_componentes) or 'anestesia'=any(v_componentes) then
        v_anestesia := v_anestesia * v_factor;
      end if;
      if 'total'=any(v_componentes) or 'outros'=any(v_componentes) then
        v_outros := v_outros * v_factor;
      end if;

    elsif v_regra.tipo_regra = 'valor_fixo' then
      if 'total'=any(v_componentes) then
        v_honorario := 0;
        v_sadt := 0;
        v_filme := 0;
        v_uco := 0;
        v_anestesia := 0;
        v_outros := v_regra.valor_fixo;
      else
        if 'honorario'=any(v_componentes) then v_honorario := v_regra.valor_fixo; end if;
        if 'sadt'=any(v_componentes) then v_sadt := v_regra.valor_fixo; end if;
        if 'filme'=any(v_componentes) then v_filme := v_regra.valor_fixo; end if;
        if 'uco'=any(v_componentes) then v_uco := v_regra.valor_fixo; end if;
        if 'anestesia'=any(v_componentes) then v_anestesia := v_regra.valor_fixo; end if;
        if 'outros'=any(v_componentes) then v_outros := v_regra.valor_fixo; end if;
      end if;
    end if;

    v_regras_aplicadas := v_regras_aplicadas || jsonb_build_array(
      jsonb_build_object(
        'id', v_regra.id,
        'nome', v_regra.nome,
        'origem', v_regra.origem,
        'tipo', v_regra.tipo_regra,
        'componentes', v_regra.aplica_componentes,
        'documento_referencia', v_regra.documento_referencia,
        'pagina_referencia', v_regra.pagina_referencia
      )
    );
  end loop;

  v_total_unitario := round(
    (v_honorario + v_sadt + v_filme + v_uco + v_anestesia + v_outros)::numeric,
    4
  );
  v_total := round((v_total_unitario * v_quantidade)::numeric, 4);

  return jsonb_build_object(
    'contrato', jsonb_build_object(
      'id', v_contrato.id,
      'nome', v_contrato.nome,
      'vigencia_inicio', v_contrato.vigencia_inicio,
      'vigencia_fim', v_contrato.vigencia_fim
    ),
    'tabela', jsonb_build_object(
      'id', v_tabela.id,
      'nome', v_tabela.nome,
      'tipo', v_tabela.tipo,
      'edicao', v_tabela.edicao,
      'metodo_calculo', v_tabela.metodo_calculo
    ),
    'item', jsonb_build_object(
      'id', v_item.id,
      'codigo_origem', v_item.codigo_origem,
      'descricao', v_item.descricao,
      'categoria', v_item.categoria,
      'tabela_tuss', p_tabela_tuss,
      'codigo_tuss', btrim(p_codigo_tuss)
    ),
    'componentes_unitarios', jsonb_build_object(
      'honorario', round(v_honorario, 4),
      'sadt', round(v_sadt, 4),
      'filme', round(v_filme, 4),
      'uco', round(v_uco, 4),
      'anestesia', round(v_anestesia, 4),
      'outros', round(v_outros, 4)
    ),
    'quantidade', v_quantidade,
    'valor_unitario', v_total_unitario,
    'valor_total', v_total,
    'regras_aplicadas', v_regras_aplicadas,
    'contexto', p_contexto
  );
end
$calc$;

revoke all on function public.clinica_calcular_valor_procedimento(
  uuid,uuid,uuid,timestamptz,integer,text,numeric,jsonb
) from public, anon;

grant execute on function public.clinica_calcular_valor_procedimento(
  uuid,uuid,uuid,timestamptz,integer,text,numeric,jsonb
) to authenticated;

comment on function public.clinica_calcular_valor_procedimento(
  uuid,uuid,uuid,timestamptz,integer,text,numeric,jsonb
) is
  'Resolve contrato e tabela vigentes, de-para TUSS, componentes AMB/CBHPM/referenciais e regras documentais/manuais, retornando memoria auditavel do calculo.';

