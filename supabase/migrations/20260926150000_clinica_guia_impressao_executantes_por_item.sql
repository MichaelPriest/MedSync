-- Mantém o profissional executante por item/sequência na impressão SP/SADT,
-- incluindo o grau de participação gravado no lançamento TISS.

create or replace function public.clinica_obter_guia_impressao_tiss(
  p_tenant_id uuid,
  p_guia_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $fn$
declare
  v_result jsonb;
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501';
  end if;

  if not exists (
    select 1
    from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=p_tenant_id
      and coalesce(p.status,'ativo')='ativo'
  ) then
    raise exception 'USUARIO_SEM_ACESSO_A_ORGANIZACAO' using errcode='42501';
  end if;

  select jsonb_build_object(
    'guia', to_jsonb(g),
    'atendimento', to_jsonb(a),
    'paciente', to_jsonb(pac),
    'beneficiario', to_jsonb(ben),
    'convenio', to_jsonb(conv),
    'profissional', to_jsonb(prof),
    'unidade', to_jsonb(uni),
    'autorizacao', to_jsonb(aut),
    'itens', coalesce((
      select jsonb_agg(to_jsonb(i) order by i.sequencia, i.created_at)
      from public.clinica_guia_itens i
      where i.tenant_id=p_tenant_id
        and i.guia_id=g.id
    ), '[]'::jsonb),
    'profissionaisExecutantes', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'item_id', i.id,
          'primeira_sequencia', i.sequencia,
          'grau_participacao', nullif(i.metadata->>'grau_participacao',''),
          'id', ep.id,
          'nome', ep.nome,
          'cpf', ep.cpf,
          'codigo_prestador', ep.codigo_prestador,
          'codigo_conselho_ans', ep.codigo_conselho_ans,
          'conselho', ep.conselho,
          'numero_conselho', ep.numero_conselho,
          'uf_conselho', ep.uf_conselho,
          'cbo', coalesce(nullif(i.cbo,''), ep.cbo)
        )
        order by i.sequencia, ep.nome
      )
      from public.clinica_guia_itens i
      join public.clinica_profissionais ep
        on ep.id=i.profissional_id
       and ep.tenant_id=i.tenant_id
      where i.tenant_id=p_tenant_id
        and i.guia_id=g.id
    ), '[]'::jsonb),
    'convenioUnidade', (
      select to_jsonb(cuc)
      from public.convenio_unidade_config cuc
      where cuc.tenant_id=p_tenant_id
        and cuc.convenio_id=g.convenio_id
        and cuc.unidade_id=g.unidade_id
      order by cuc.updated_at desc nulls last, cuc.created_at desc
      limit 1
    )
  )
  into v_result
  from public.clinica_guias_tiss g
  left join public.clinica_atendimentos a
    on a.id=g.atendimento_id and a.tenant_id=g.tenant_id
  left join public.clinica_pacientes pac
    on pac.id=g.paciente_id and pac.tenant_id=g.tenant_id
  left join public.clinica_beneficiarios ben
    on ben.id=g.beneficiario_id and ben.tenant_id=g.tenant_id
  left join public.convenios conv
    on conv.id=g.convenio_id and conv.tenant_id=g.tenant_id
  left join public.clinica_profissionais prof
    on prof.id=g.profissional_id and prof.tenant_id=g.tenant_id
  left join public.unidades uni
    on uni.id=g.unidade_id and uni.tenant_id=g.tenant_id
  left join public.clinica_autorizacoes_tiss aut
    on aut.id=g.autorizacao_id and aut.tenant_id=g.tenant_id
  where g.tenant_id=p_tenant_id
    and g.id=p_guia_id
  limit 1;

  if v_result is null then
    raise exception 'GUIA_TISS_NAO_LOCALIZADA' using errcode='P0002';
  end if;

  return v_result;
end
$fn$;

revoke all on function public.clinica_obter_guia_impressao_tiss(uuid,uuid)
  from public, anon;
grant execute on function public.clinica_obter_guia_impressao_tiss(uuid,uuid)
  to authenticated;
