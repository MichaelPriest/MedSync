create or replace function public.obter_regras_prestador_tiss_runtime(
  p_tenant_id uuid,
  p_convenio_id uuid,
  p_unidade_id uuid default null,
  p_data date default current_date
) returns jsonb
language plpgsql
security definer
set search_path=pg_catalog,public,private
as $$
declare v_result jsonb;
begin
  if coalesce(auth.role(),'') <> 'service_role' then
    raise exception 'Acesso restrito ao runtime TISS.' using errcode='42501';
  end if;
  if not exists (
    select 1 from public.convenios c
    where c.id=p_convenio_id and c.tenant_id=p_tenant_id
  ) then
    raise exception 'Convênio não pertence à organização.' using errcode='23503';
  end if;
  select coalesce(jsonb_agg(to_jsonb(chosen) order by chosen.codigo_procedimento,chosen.papel),'[]'::jsonb)
  into v_result
  from (
    select distinct on (r.codigo_procedimento,r.papel)
      r.id,r.convenio_id,r.unidade_id,r.codigo_procedimento,r.papel,
      r.codigo_prestador,r.escopo,r.vigencia_inicio,r.vigencia_fim
    from private.tiss_prestador_regras r
    where r.tenant_id=p_tenant_id
      and r.convenio_id=p_convenio_id
      and r.ativo=true
      and (r.unidade_id is null or r.unidade_id=p_unidade_id)
      and (r.vigencia_inicio is null or r.vigencia_inicio<=p_data)
      and (r.vigencia_fim is null or r.vigencia_fim>=p_data)
    order by r.codigo_procedimento,r.papel,
      (r.unidade_id is not null) desc,
      (r.vigencia_inicio is not null) desc,
      r.vigencia_inicio desc nulls last,
      r.updated_at desc
  ) chosen;
  return v_result;
end;
$$;
revoke all on function public.obter_regras_prestador_tiss_runtime(uuid,uuid,uuid,date) from public,anon,authenticated;
grant execute on function public.obter_regras_prestador_tiss_runtime(uuid,uuid,uuid,date) to service_role;
