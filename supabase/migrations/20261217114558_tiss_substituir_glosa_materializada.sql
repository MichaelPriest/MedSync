-- Impede que o resumo operacional da guia seja contado junto aos itens TISS.
-- A substituição é transacional, por guia e tenant, sem alterar os totais da conciliação.
create or replace function public.tiss_substituir_glosa_materializada()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  escopo record;
  resumo record;
  total_guia numeric;
  total_detalhes numeric;
  quantidade_detalhes bigint;
  quantidade_outros bigint;
  quantidade_resumos bigint;
begin
  for escopo in
    select distinct tenant_id, conciliacao_id, guia_tiss_id
    from novas_glosas
    where guia_tiss_id is not null
      and metadata->>'origem' in ('webservice_tiss','materializacao_guia_existente')
    order by tenant_id, conciliacao_id, guia_tiss_id
  loop
    -- Serializa verificações na mesma guia, sem bloquear chaves estrangeiras de leitura.
    select t.valor_glosa_guia into total_guia
    from public.guias_tiss t
    where t.id=escopo.guia_tiss_id and t.tenant_id=escopo.tenant_id
      and t.conciliacao_id=escopo.conciliacao_id
    for no key update;
    if not found then continue; end if;

    select count(*), coalesce(sum(g.valor),0) into quantidade_detalhes,total_detalhes
    from public.glosas g
    where g.tenant_id=escopo.tenant_id and g.conciliacao_id=escopo.conciliacao_id
      and g.guia_tiss_id=escopo.guia_tiss_id and g.metadata->>'origem'='webservice_tiss'
      and nullif(btrim(g.codigo_glosa),'') is not null and g.valor>0;
    if quantidade_detalhes=0 then continue; end if;

    select count(*) into quantidade_resumos
    from public.glosas g
    where g.tenant_id=escopo.tenant_id and g.conciliacao_id=escopo.conciliacao_id
      and g.guia_tiss_id=escopo.guia_tiss_id
      and g.metadata->>'origem'='materializacao_guia_existente';
    if quantidade_resumos=0 then continue; end if;

    select count(*) into quantidade_outros
    from public.glosas g
    where g.tenant_id=escopo.tenant_id and g.conciliacao_id=escopo.conciliacao_id
      and g.guia_tiss_id=escopo.guia_tiss_id
      and not (coalesce(g.metadata->>'origem','')='materializacao_guia_existente'
        or (coalesce(g.metadata->>'origem','')='webservice_tiss'
          and nullif(btrim(g.codigo_glosa),'') is not null and g.valor>0));

    for resumo in
      select g.id,g.valor,g.codigo_glosa,g.status,g.possui_recurso,g.valor_aceito
      from public.glosas g
      where g.tenant_id=escopo.tenant_id and g.conciliacao_id=escopo.conciliacao_id
        and g.guia_tiss_id=escopo.guia_tiss_id and g.metadata->>'origem'='materializacao_guia_existente'
      for update
    loop
      -- Se houver decisão, vínculo, divergência de valor ou outro tipo de glosa,
      -- rejeita a inserção concorrente em vez de apagar histórico ou duplicar saldo.
      if quantidade_resumos<>1 or quantidade_outros<>0
        or resumo.valor<=0 or total_guia is distinct from resumo.valor
        or total_detalhes is distinct from resumo.valor
        or resumo.status is distinct from 'pendente'
        or resumo.possui_recurso is distinct from false
        or resumo.valor_aceito is not null or nullif(btrim(resumo.codigo_glosa),'') is not null
        or exists(select 1 from public.recursos r where r.glosa_id=resumo.id)
        or exists(select 1 from public.recursos_glosa r where r.glosa_id=resumo.id)
        or exists(select 1 from public.anexos r where r.glosa_id=resumo.id)
        or exists(select 1 from public.guias_tiss r where r.glosa_id=resumo.id)
        or exists(select 1 from public.recurso_instancias r where r.glosa_id=resumo.id)
      then
        raise exception 'Glosa resumida e detalhada coexistem com valores ou vínculos que exigem revisão. Nenhum item desta inserção foi gravado.'
          using errcode='23514';
      end if;

      if current_user not in ('postgres','service_role') then
        raise exception 'Substituição de glosa resumida exige processamento administrativo.' using errcode='42501';
      end if;

      delete from public.glosas g
      where g.id=resumo.id and g.tenant_id=escopo.tenant_id and g.conciliacao_id=escopo.conciliacao_id;
      if not found then
        raise exception 'Não foi possível substituir a glosa resumida com segurança.' using errcode='23514';
      end if;
    end loop;
  end loop;
  return null;
end;
$$;

revoke execute on function public.tiss_substituir_glosa_materializada() from public, anon, authenticated;
grant execute on function public.tiss_substituir_glosa_materializada() to service_role;

drop trigger if exists tiss_substituir_glosa_materializada on public.glosas;
create trigger tiss_substituir_glosa_materializada
after insert on public.glosas
referencing new table as novas_glosas
for each statement execute function public.tiss_substituir_glosa_materializada();
