-- Completa os dados de execução dos itens TISS sem permitir preço unitário manual.
-- O valor unitário continua vindo da tabela/contrato. O fator TISS passa a compor
-- o valor total: quantidade x valor_unitario x reducao_acrescimo.

alter table public.clinica_guia_itens
  alter column valor_total drop expression;

alter table public.clinica_guia_itens
  alter column reducao_acrescimo set default 1;

create or replace function private.clinica_guia_item_calcular_total()
returns trigger
language plpgsql
set search_path = public, pg_catalog
as $fn$
begin
  new.reducao_acrescimo := coalesce(new.reducao_acrescimo, 1);

  if new.reducao_acrescimo <= 0 then
    raise exception 'FATOR_REDUCAO_ACRESCIMO_INVALIDO'
      using errcode = '22023';
  end if;

  new.valor_total := round(
    coalesce(new.quantidade, 0)
    * coalesce(new.valor_unitario, 0)
    * new.reducao_acrescimo,
    2
  );

  return new;
end
$fn$;

drop trigger if exists trg_clinica_guia_item_calcular_total
  on public.clinica_guia_itens;

create trigger trg_clinica_guia_item_calcular_total
before insert or update of quantidade, valor_unitario, reducao_acrescimo
on public.clinica_guia_itens
for each row execute function private.clinica_guia_item_calcular_total();

update public.clinica_guia_itens
set reducao_acrescimo = coalesce(reducao_acrescimo, 1);

alter table public.clinica_guia_itens
  alter column reducao_acrescimo set not null;

create or replace function public.clinica_lancar_item_guia_tiss_completo(
  p_tenant_id uuid,
  p_guia_id uuid,
  p_codigo_tabela text,
  p_codigo_procedimento text,
  p_descricao text,
  p_data_execucao timestamptz,
  p_quantidade numeric,
  p_profissional_id uuid,
  p_cbo text,
  p_via_acesso text,
  p_tecnica_utilizada text,
  p_reducao_acrescimo numeric,
  p_hora_final text,
  p_grau_participacao text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $fn$
declare
  v_result jsonb;
  v_item_id uuid;
  v_item_json jsonb;
  v_fator numeric := coalesce(p_reducao_acrescimo, 1);
  v_hora_final text := nullif(btrim(coalesce(p_hora_final, '')), '');
  v_grau text := nullif(btrim(coalesce(p_grau_participacao, '')), '');
begin
  if v_fator <= 0 then
    raise exception 'FATOR_REDUCAO_ACRESCIMO_INVALIDO' using errcode='22023';
  end if;

  if v_hora_final is not null and v_hora_final !~ '^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$' then
    raise exception 'HORA_FINAL_TISS_INVALIDA' using errcode='22007';
  end if;

  v_result := public.clinica_lancar_item_guia_com_autorizacao(
    p_tenant_id,
    p_guia_id,
    p_codigo_tabela,
    p_codigo_procedimento,
    p_descricao,
    p_data_execucao,
    p_quantidade,
    p_profissional_id,
    p_cbo
  );

  v_item_id := nullif(v_result #>> '{item,id}', '')::uuid;
  if v_item_id is null then
    raise exception 'ITEM_GUIA_NAO_RETORNADO' using errcode='P0002';
  end if;

  update public.clinica_guia_itens i
     set via_acesso = nullif(btrim(coalesce(p_via_acesso, '')), ''),
         tecnica_utilizada = nullif(btrim(coalesce(p_tecnica_utilizada, '')), ''),
         reducao_acrescimo = v_fator,
         metadata = coalesce(i.metadata, '{}'::jsonb)
           || jsonb_strip_nulls(jsonb_build_object(
                'hora_final', v_hora_final,
                'grau_participacao', v_grau
              ))
   where i.tenant_id = p_tenant_id
     and i.id = v_item_id
  returning to_jsonb(i) into v_item_json;

  if v_item_json is null then
    raise exception 'ITEM_GUIA_NAO_LOCALIZADO_APOS_LANCAMENTO' using errcode='P0002';
  end if;

  return jsonb_set(v_result, '{item}', v_item_json, true);
end
$fn$;

revoke all on function public.clinica_lancar_item_guia_tiss_completo(
  uuid,uuid,text,text,text,timestamptz,numeric,uuid,text,text,text,numeric,text,text
) from public, anon;
grant execute on function public.clinica_lancar_item_guia_tiss_completo(
  uuid,uuid,text,text,text,timestamptz,numeric,uuid,text,text,text,numeric,text,text
) to authenticated;

create or replace function public.clinica_lancar_outra_despesa_guia_tiss_completa(
  p_tenant_id uuid,
  p_guia_id uuid,
  p_tabela_tuss integer,
  p_codigo_tuss text,
  p_codigo_despesa text,
  p_descricao text,
  p_data_execucao timestamptz,
  p_quantidade numeric,
  p_unidade_medida text,
  p_reducao_acrescimo numeric,
  p_hora_final text,
  p_registro_anvisa text,
  p_referencia_fabricante text,
  p_autorizacao_funcionamento text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $fn$
declare
  v_result jsonb;
  v_item_id uuid;
  v_item_json jsonb;
  v_fator numeric := coalesce(p_reducao_acrescimo, 1);
  v_hora_final text := nullif(btrim(coalesce(p_hora_final, '')), '');
begin
  if v_fator <= 0 then
    raise exception 'FATOR_REDUCAO_ACRESCIMO_INVALIDO' using errcode='22023';
  end if;

  if v_hora_final is not null and v_hora_final !~ '^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$' then
    raise exception 'HORA_FINAL_TISS_INVALIDA' using errcode='22007';
  end if;

  v_result := public.clinica_lancar_outra_despesa_guia_tuss(
    p_tenant_id,
    p_guia_id,
    p_tabela_tuss,
    p_codigo_tuss,
    p_codigo_despesa,
    p_descricao,
    p_data_execucao,
    p_quantidade,
    p_unidade_medida
  );

  v_item_id := nullif(v_result #>> '{item,id}', '')::uuid;
  if v_item_id is null then
    raise exception 'ITEM_GUIA_NAO_RETORNADO' using errcode='P0002';
  end if;

  update public.clinica_guia_itens i
     set reducao_acrescimo = v_fator,
         metadata = coalesce(i.metadata, '{}'::jsonb)
           || jsonb_strip_nulls(jsonb_build_object(
                'hora_final', v_hora_final,
                'registro_anvisa', nullif(btrim(coalesce(p_registro_anvisa, '')), ''),
                'referencia_fabricante', nullif(btrim(coalesce(p_referencia_fabricante, '')), ''),
                'autorizacao_funcionamento', nullif(btrim(coalesce(p_autorizacao_funcionamento, '')), '')
              ))
   where i.tenant_id = p_tenant_id
     and i.id = v_item_id
  returning to_jsonb(i) into v_item_json;

  if v_item_json is null then
    raise exception 'ITEM_GUIA_NAO_LOCALIZADO_APOS_LANCAMENTO' using errcode='P0002';
  end if;

  return jsonb_set(v_result, '{item}', v_item_json, true);
end
$fn$;

revoke all on function public.clinica_lancar_outra_despesa_guia_tiss_completa(
  uuid,uuid,integer,text,text,text,timestamptz,numeric,text,numeric,text,text,text,text
) from public, anon;
grant execute on function public.clinica_lancar_outra_despesa_guia_tiss_completa(
  uuid,uuid,integer,text,text,text,timestamptz,numeric,text,numeric,text,text,text,text
) to authenticated;
