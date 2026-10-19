-- Torna a identidade do prestador TISS sensível à unidade e à vigência do contrato.
-- Regras sem unidade continuam funcionando como fallback/default. Uma regra específica da
-- unidade prevalece sobre o fallback. Isso permite que uma unidade utilize temporariamente
-- o contrato/códigos de outra operação e passe a usar códigos próprios a partir da vigência
-- do novo contrato, sem reescrever guias históricas.

alter table private.tiss_prestador_regras
  add column if not exists unidade_id uuid references public.unidades(id) on delete cascade,
  add column if not exists vigencia_inicio date,
  add column if not exists vigencia_fim date;

comment on column private.tiss_prestador_regras.unidade_id is
  'Unidade específica da regra. NULL significa regra fallback/default do convênio.';
comment on column private.tiss_prestador_regras.vigencia_inicio is
  'Primeiro dia em que a identidade contratual pode ser usada para a unidade/procedimento.';
comment on column private.tiss_prestador_regras.vigencia_fim is
  'Último dia em que a identidade contratual pode ser usada; NULL significa vigência aberta.';

alter table private.tiss_prestador_regras
  drop constraint if exists tiss_prestador_regras_vigencia_check;
alter table private.tiss_prestador_regras
  add constraint tiss_prestador_regras_vigencia_check
  check (vigencia_fim is null or vigencia_inicio is null or vigencia_fim >= vigencia_inicio);

-- A unicidade antiga impedia coexistirem regras específicas por unidade/vigência.
alter table private.tiss_prestador_regras
  drop constraint if exists tiss_prestador_regras_unique;

drop index if exists private.tiss_prestador_regras_unique_scope;
create unique index tiss_prestador_regras_unique_scope
  on private.tiss_prestador_regras (
    convenio_id,
    coalesce(unidade_id, '00000000-0000-0000-0000-000000000000'::uuid),
    codigo_procedimento,
    papel,
    coalesce(vigencia_inicio, date '1900-01-01')
  );

drop index if exists private.idx_tiss_prestador_regras_lookup_v2;
create index idx_tiss_prestador_regras_lookup_v2
  on private.tiss_prestador_regras (
    convenio_id,
    unidade_id,
    codigo_procedimento,
    papel,
    vigencia_inicio desc
  )
  where ativo = true;

create or replace function private.resolver_regra_prestador_tiss(
  p_convenio_id uuid,
  p_unidade_id uuid,
  p_codigo_procedimento text,
  p_papel text,
  p_data_referencia date
)
returns table (
  codigo_prestador text,
  escopo text,
  ambigua boolean
)
language sql
stable
security definer
set search_path = pg_catalog, public, private
as $$
  with candidatos as (
    select
      r.codigo_prestador::text,
      r.escopo::text,
      r.vigencia_inicio,
      case
        when p_unidade_id is not null and r.unidade_id = p_unidade_id then 0
        else 1
      end as prioridade_unidade
    from private.tiss_prestador_regras r
    where r.convenio_id = p_convenio_id
      and r.codigo_procedimento = p_codigo_procedimento
      and r.papel = p_papel
      and r.ativo = true
      and (r.unidade_id is null or r.unidade_id = p_unidade_id)
      and (r.vigencia_inicio is null or r.vigencia_inicio <= p_data_referencia)
      and (r.vigencia_fim is null or r.vigencia_fim >= p_data_referencia)
  ),
  melhor_unidade as (
    select min(prioridade_unidade) as prioridade_unidade
    from candidatos
  ),
  mesma_unidade as (
    select c.*
    from candidatos c
    join melhor_unidade m using (prioridade_unidade)
  ),
  melhor_vigencia as (
    select max(coalesce(vigencia_inicio, date '1900-01-01')) as vigencia_inicio
    from mesma_unidade
  ),
  finais as (
    select m.*
    from mesma_unidade m
    cross join melhor_vigencia v
    where coalesce(m.vigencia_inicio, date '1900-01-01') = v.vigencia_inicio
  )
  select
    case when count(distinct codigo_prestador) = 1 then min(codigo_prestador) end,
    case when count(distinct escopo) = 1 then min(escopo) end,
    count(distinct codigo_prestador) > 1
  from finais
  having count(*) > 0;
$$;

revoke all on function private.resolver_regra_prestador_tiss(uuid, uuid, text, text, date)
  from public, anon, authenticated;

create or replace function public.aplicar_regra_prestador_tiss_guia()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_item jsonb;
  v_proc text;
  v_origem text;
  v_exec text;
  v_solic text;
  v_scope_origem text;
  v_scope_exec text;
  v_scope_solic text;
  v_amb_origem boolean;
  v_amb_exec boolean;
  v_amb_solic boolean;
  v_existing text;
  v_data date;
begin
  if new.convenio_id is null or jsonb_typeof(coalesce(new.procedimentos, '[]'::jsonb)) <> 'array' then
    return new;
  end if;

  v_data := coalesce(new.data_inicio_fat, new.data_solicitacao, new.data_emissao, current_date);

  for v_item in select value from jsonb_array_elements(coalesce(new.procedimentos, '[]'::jsonb)) loop
    v_proc := coalesce(v_item->>'codigoProcedimento', v_item->>'codigo_procedimento', v_item->>'codigo');
    if coalesce(v_proc, '') = '' then
      continue;
    end if;

    select r.codigo_prestador, r.escopo, r.ambigua
      into v_origem, v_scope_origem, v_amb_origem
      from private.resolver_regra_prestador_tiss(new.convenio_id, new.unidade_id, v_proc, 'ORIGEM', v_data) r;

    select r.codigo_prestador, r.escopo, r.ambigua
      into v_exec, v_scope_exec, v_amb_exec
      from private.resolver_regra_prestador_tiss(new.convenio_id, new.unidade_id, v_proc, 'EXECUTANTE', v_data) r;

    select r.codigo_prestador, r.escopo, r.ambigua
      into v_solic, v_scope_solic, v_amb_solic
      from private.resolver_regra_prestador_tiss(new.convenio_id, new.unidade_id, v_proc, 'SOLICITANTE', v_data) r;

    if coalesce(v_amb_origem, false) or coalesce(v_amb_exec, false) or coalesce(v_amb_solic, false) then
      raise exception 'Regra TISS ambígua para convênio %, unidade %, procedimento % e data %. Revisão manual obrigatória.',
        new.convenio_id, new.unidade_id, v_proc, v_data
        using errcode = '23514';
    end if;

    -- ORIGEM é a identidade usada no cabeçalho. Para regras legadas sem ORIGEM explícita,
    -- EXECUTANTE continua sendo aceito como fallback porque os XMLs históricos têm ambos iguais.
    if v_origem is null then
      v_origem := v_exec;
      v_scope_origem := coalesce(v_scope_origem, v_scope_exec);
    end if;

    if v_origem is not null then
      v_existing := regexp_replace(coalesce(new.codigo_prestador_operadora, ''), '\D', '', 'g');
      if v_existing <> '' and ltrim(v_existing, '0') <> ltrim(regexp_replace(v_origem, '\D', '', 'g'), '0') then
        raise exception 'Código do prestador da guia (%) diverge da regra de origem do procedimento % (%), unidade % e vigência %.',
          new.codigo_prestador_operadora, v_proc, v_origem, new.unidade_id, v_data
          using errcode = '23514';
      end if;
      new.codigo_prestador_operadora := v_origem;
    end if;

    if v_exec is not null then
      new.codigo_prestador_executante := coalesce(nullif(new.codigo_prestador_executante, ''), v_exec);
    end if;

    if v_solic is not null then
      new.codigo_prestador_solicitante := coalesce(nullif(new.codigo_prestador_solicitante, ''), v_solic);
    end if;

    new.escopo_prestador := coalesce(
      nullif(new.escopo_prestador, ''),
      v_scope_origem,
      v_scope_exec,
      v_scope_solic
    );
  end loop;

  return new;
end;
$$;

revoke all on function public.aplicar_regra_prestador_tiss_guia() from public, anon, authenticated;

drop trigger if exists trg_aplicar_regra_prestador_tiss_guia on public.guias_tiss;
create trigger trg_aplicar_regra_prestador_tiss_guia
before insert or update of procedimentos, convenio_id, unidade_id, codigo_prestador_operadora, data_inicio_fat, data_solicitacao
on public.guias_tiss
for each row execute function public.aplicar_regra_prestador_tiss_guia();
