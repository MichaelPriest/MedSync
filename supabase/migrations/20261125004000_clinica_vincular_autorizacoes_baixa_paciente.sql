-- Vincular os grupos escolhidos na grade, sem concluir atendimentos.
create or replace function public.clinica_vincular_autorizacoes_baixa(p_tenant_id uuid,p_grupos jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare g jsonb; a uuid; v_ids uuid[]; v_guia uuid; v_item uuid; v_count integer:=0; v_all uuid[]:=array[]::uuid[]; v_paciente uuid; v_atual uuid;
begin
 if not exists(select 1 from public.profiles p where p.id=auth.uid() and p.tenant_id=p_tenant_id and coalesce(p.status,'ativo')='ativo' and (p.role='admin_grupo' or p.is_tenant_admin)) then raise exception 'ACESSO_RESTRITO_BAIXA' using errcode='42501';end if;
 if jsonb_typeof(p_grupos) is distinct from 'array' or jsonb_array_length(p_grupos) not between 1 and 100 then raise exception 'GRUPOS_INVALIDOS';end if;
 for g in select value from jsonb_array_elements(p_grupos) loop
  v_guia:=(g->>'guia_id')::uuid;v_item:=(g->>'item_id')::uuid;
  if v_guia is null or v_item is null or jsonb_typeof(g->'agenda_ids') is distinct from 'array' then raise exception 'VINCULO_INCOMPLETO';end if;
  select array_agg(value::uuid order by value::uuid) into v_ids from jsonb_array_elements_text(g->'agenda_ids');
  if coalesce(cardinality(v_ids),0) not between 1 and 100 then raise exception 'SESSOES_INVALIDAS';end if;
  foreach a in array v_ids loop
   if a=any(v_all) then raise exception 'SESSAO_DUPLICADA';end if;
   v_all:=array_append(v_all,a);
  end loop;
 end loop;
 if cardinality(v_all)>500 then raise exception 'MAXIMO_500_SESSOES_POR_OPERACAO';end if;
 perform 1 from public.clinica_agenda where tenant_id=p_tenant_id and id=any(v_all) order by id for update;
 if (select count(*) from public.clinica_agenda where tenant_id=p_tenant_id and id=any(v_all))<>cardinality(v_all) then raise exception 'SESSAO_NAO_LOCALIZADA';end if;
 if (select count(distinct paciente_id) from public.clinica_agenda where tenant_id=p_tenant_id and id=any(v_all))<>1 then raise exception 'SELECIONE_UM_PACIENTE';end if;
 for g in select value from jsonb_array_elements(p_grupos) loop
  v_guia:=(g->>'guia_id')::uuid;v_item:=(g->>'item_id')::uuid;
  for a in select value::uuid from jsonb_array_elements_text(g->'agenda_ids') order by value::uuid loop
   if exists(select 1 from public.clinica_agenda s where s.tenant_id=p_tenant_id and s.id=a and s.autorizacao_guia_compartilhada_id is not null and (s.autorizacao_guia_compartilhada_id,s.autorizacao_item_compartilhado_id) is distinct from (v_guia,v_item)) then raise exception 'SESSAO_JA_VINCULADA_A_OUTRA_AUTORIZACAO';end if;
   perform public.clinica_vincular_autorizacao_sessao(p_tenant_id,a,v_guia,v_item,false);
   v_count:=v_count+1;
  end loop;
 end loop;
 return jsonb_build_object('quantidade',v_count);
end $$;
revoke all on function public.clinica_vincular_autorizacoes_baixa(uuid,jsonb) from public,anon;
grant execute on function public.clinica_vincular_autorizacoes_baixa(uuid,jsonb) to authenticated;
