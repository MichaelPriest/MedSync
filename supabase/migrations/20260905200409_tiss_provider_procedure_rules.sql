create table if not exists private.tiss_prestador_regras (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  convenio_id uuid not null references public.convenios(id) on delete cascade,
  codigo_procedimento varchar(40) not null,
  papel varchar(20) not null,
  codigo_prestador varchar(40) not null,
  escopo varchar(40),
  ativo boolean not null default true,
  evidencia text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tiss_prestador_regras_papel_check check (papel in ('ORIGEM','SOLICITANTE','EXECUTANTE')),
  constraint tiss_prestador_regras_unique unique (convenio_id, codigo_procedimento, papel)
);

create index if not exists idx_tiss_prestador_regras_lookup
  on private.tiss_prestador_regras (convenio_id, codigo_procedimento, papel)
  where ativo = true;

create or replace function public.aplicar_regra_prestador_tiss_guia()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_item jsonb;
  v_proc text;
  v_exec text;
  v_solic text;
  v_scope text;
  v_existing text;
begin
  if new.convenio_id is null or jsonb_typeof(coalesce(new.procedimentos, '[]'::jsonb)) <> 'array' then
    return new;
  end if;

  for v_item in select value from jsonb_array_elements(coalesce(new.procedimentos, '[]'::jsonb)) loop
    v_proc := coalesce(v_item->>'codigoProcedimento', v_item->>'codigo_procedimento', v_item->>'codigo');
    if coalesce(v_proc, '') = '' then
      continue;
    end if;

    select case when count(distinct codigo_prestador) = 1 then min(codigo_prestador) else null end,
           case when count(distinct escopo) = 1 then min(escopo) else null end
      into v_exec, v_scope
      from private.tiss_prestador_regras
     where convenio_id = new.convenio_id
       and codigo_procedimento = v_proc
       and papel = 'EXECUTANTE'
       and ativo = true;

    if v_exec is not null then
      v_existing := regexp_replace(coalesce(new.codigo_prestador_operadora, ''), '\D', '', 'g');
      if v_existing <> '' and ltrim(v_existing, '0') <> ltrim(regexp_replace(v_exec, '\D', '', 'g'), '0') then
        raise exception 'Código do prestador da guia (%) diverge da regra do procedimento % (%).', new.codigo_prestador_operadora, v_proc, v_exec
          using errcode = '23514';
      end if;
      new.codigo_prestador_operadora := v_exec;
      new.codigo_prestador_executante := coalesce(nullif(new.codigo_prestador_executante, ''), v_exec);
      new.escopo_prestador := coalesce(nullif(new.escopo_prestador, ''), v_scope);
    end if;

    select case when count(distinct codigo_prestador) = 1 then min(codigo_prestador) else null end
      into v_solic
      from private.tiss_prestador_regras
     where convenio_id = new.convenio_id
       and codigo_procedimento = v_proc
       and papel = 'SOLICITANTE'
       and ativo = true;

    if v_solic is not null then
      new.codigo_prestador_solicitante := coalesce(nullif(new.codigo_prestador_solicitante, ''), v_solic);
    end if;
  end loop;

  return new;
end;
$$;

revoke all on function public.aplicar_regra_prestador_tiss_guia() from public, anon, authenticated;

drop trigger if exists trg_aplicar_regra_prestador_tiss_guia on public.guias_tiss;
create trigger trg_aplicar_regra_prestador_tiss_guia
before insert or update of procedimentos, convenio_id, codigo_prestador_operadora
on public.guias_tiss
for each row execute function public.aplicar_regra_prestador_tiss_guia();

with alvo as (
  select c.tenant_id, c.id as convenio_id
  from public.convenios c
  join public.convenios_integracao ci on ci.convenio_id = c.id
  where coalesce(c.registro_ans, c.codigo_ans) = '005711'
    and upper(coalesce(ci.integration_provider, '')) = 'ORIZON'
    and ci.prestador_codigos @> '[{"codigo":"56509"}]'::jsonb
    and ci.prestador_codigos @> '[{"codigo":"975249"}]'::jsonb
), regras(codigo_procedimento, papel, codigo_prestador, escopo) as (
  values
    ('84250267','ORIGEM','975249','TERAPIA'), ('84250267','EXECUTANTE','975249','TERAPIA'), ('84250267','SOLICITANTE','56509','TERAPIA'),
    ('84250917','ORIGEM','975249','TERAPIA'), ('84250917','EXECUTANTE','975249','TERAPIA'), ('84250917','SOLICITANTE','56509','TERAPIA'),
    ('84250925','ORIGEM','975249','TERAPIA'), ('84250925','EXECUTANTE','975249','TERAPIA'), ('84250925','SOLICITANTE','56509','TERAPIA'),
    ('84250933','ORIGEM','975249','TERAPIA'), ('84250933','EXECUTANTE','975249','TERAPIA'), ('84250933','SOLICITANTE','56509','TERAPIA'),
    ('84250950','ORIGEM','975249','TERAPIA'), ('84250950','EXECUTANTE','975249','TERAPIA'), ('84250950','SOLICITANTE','56509','TERAPIA')
)
insert into private.tiss_prestador_regras (tenant_id, convenio_id, codigo_procedimento, papel, codigo_prestador, escopo, evidencia)
select a.tenant_id, a.convenio_id, r.codigo_procedimento, r.papel, r.codigo_prestador, r.escopo,
       'XML terapias Bradesco/Bloomy TISS 4.01.00, lote 5914143091, enviado pelo usuário em 2026-09-05'
from alvo a cross join regras r
on conflict (convenio_id, codigo_procedimento, papel)
do update set codigo_prestador = excluded.codigo_prestador,
              escopo = excluded.escopo,
              ativo = true,
              evidencia = excluded.evidencia,
              updated_at = now();
