-- A materialização é uma operação interna atômica, não uma concessão de UPDATE na tabela de faturamento.
CREATE OR REPLACE FUNCTION private.clinica_materializar_procedimentos_executados(p_tenant_id uuid, p_atendimento_id uuid, p_guia_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_guia public.clinica_guias_tiss%rowtype;
  v_timezone text:='America/Sao_Paulo';
  v_result jsonb;
  v_item_id uuid;
  v_materializados integer:=0;
  v_pendencias jsonb:='[]'::jsonb;
  r public.clinica_procedimentos_executados%rowtype;
begin
  if (select auth.uid()) is null or not exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.tenant_id=p_tenant_id and coalesce(p.status,'ativo')='ativo') then
    raise exception 'USUARIO_SEM_ACESSO_A_ORGANIZACAO' using errcode='42501';
  end if;
  select * into v_guia
  from public.clinica_guias_tiss g
  where g.id=p_guia_id and g.tenant_id=p_tenant_id
    and g.atendimento_id=p_atendimento_id
  for update;

  if not found then
    raise exception 'GUIA_NAO_LOCALIZADA_PARA_MATERIALIZACAO' using errcode='P0002';
  end if;

  if v_guia.status not in ('rascunho','pendencia') or v_guia.numero_lote is not null or v_guia.protocolo is not null or v_guia.xml_enviado is not null or v_guia.guia_conciliacao_id is not null or exists(select 1 from public.clinica_lote_guias lg where lg.tenant_id=p_tenant_id and lg.guia_id=v_guia.id) then
    return jsonb_build_object(
      'materializados',0,
      'pendencias',jsonb_build_array(jsonb_build_object(
        'codigo','GUIA_NAO_EDITAVEL',
        'mensagem','A guia já não aceita novos itens assistenciais.'
      ))
    );
  end if;

  select coalesce(
    (
      select c.timezone from public.clinica_configuracoes c
      where c.tenant_id=p_tenant_id and c.unidade_id=v_guia.unidade_id
        and nullif(btrim(coalesce(c.timezone,'')),'') is not null
      order by c.updated_at desc limit 1
    ),
    (
      select c.timezone from public.clinica_configuracoes c
      where c.tenant_id=p_tenant_id and c.unidade_id is null
        and nullif(btrim(coalesce(c.timezone,'')),'') is not null
      order by c.updated_at desc limit 1
    ),
    'America/Sao_Paulo'
  ) into v_timezone;

  if not exists (select 1 from pg_catalog.pg_timezone_names where name=v_timezone) then
    v_timezone:='America/Sao_Paulo';
  end if;

  for r in
    select * from public.clinica_procedimentos_executados p
    where p.tenant_id=p_tenant_id and p.atendimento_id=p_atendimento_id
      and p.paciente_id=v_guia.paciente_id and p.status='executado' and p.guia_item_id is null
    order by p.executado_em,p.created_at,p.id
    for update
  loop
    begin
      v_result:=public.clinica_lancar_item_guia_tiss_completo(
        p_tenant_id,p_guia_id,coalesce(r.codigo_tabela,'22'),r.codigo_tuss,r.descricao,r.executado_em,
        r.quantidade,r.profissional_id,
        coalesce(nullif(r.metadata->>'cbo_execucao',''),(
          select nullif(btrim(coalesce(pr.cbo,'')),'')
          from public.clinica_profissionais pr
          where pr.id=r.profissional_id and pr.tenant_id=p_tenant_id
        )),
        r.via_acesso,r.tecnica_utilizada,r.reducao_acrescimo,
        case when r.fim_em is null then null
             else to_char(r.fim_em at time zone v_timezone,'HH24:MI') end,
        r.grau_participacao
      );

      v_item_id:=nullif(v_result #>> '{item,id}','')::uuid;
      if v_item_id is null then
        raise exception 'ITEM_GUIA_NAO_RETORNADO' using errcode='P0002';
      end if;

      if jsonb_typeof(r.metadata->'especialidade_execucao')='object' then
        update public.clinica_guia_itens gi set metadata=coalesce(gi.metadata,'{}'::jsonb)||jsonb_build_object('especialidade_execucao',r.metadata->'especialidade_execucao')
        where gi.id=v_item_id and gi.tenant_id=p_tenant_id and gi.guia_id=p_guia_id;
      end if;

      update public.clinica_procedimentos_executados p
         set guia_id=p_guia_id,
             guia_item_id=v_item_id,
             materializado_em=now(),
             ultima_tentativa_materializacao_em=now(),
             materializacao_erro=null,
             metadata=coalesce(p.metadata,'{}'::jsonb)
               || jsonb_build_object(
                 'precificacao',v_result->'precificacao',
                 'autorizacao',v_result->'autorizacao'
               ),
             updated_at=now()
       where p.id=r.id and p.tenant_id=p_tenant_id;

      v_materializados:=v_materializados+1;
    exception when others then
      update public.clinica_procedimentos_executados p
         set ultima_tentativa_materializacao_em=now(),
             materializacao_erro=sqlerrm,
             updated_at=now()
       where p.id=r.id and p.tenant_id=p_tenant_id;

      v_pendencias:=v_pendencias || jsonb_build_array(jsonb_build_object(
        'procedimento_executado_id',r.id,
        'codigo_tuss',r.codigo_tuss,
        'descricao',r.descricao,
        'erro',sqlerrm
      ));
    end;
  end loop;

  return jsonb_build_object('materializados',v_materializados,'pendencias',v_pendencias);
end
$function$;
revoke all on function private.clinica_materializar_procedimentos_executados(uuid,uuid,uuid) from public,anon;
grant execute on function private.clinica_materializar_procedimentos_executados(uuid,uuid,uuid) to authenticated;
