create or replace function public.desativar_configuracao_xml_tiss(p_id bigint)
returns jsonb language plpgsql security definer
set search_path = pg_catalog, public, private
as $$
declare v_tenant uuid; v_role text; v_before private.tiss_xml_configuracoes%rowtype; v_after private.tiss_xml_configuracoes%rowtype;
begin
  select tenant_id,role into v_tenant,v_role from public.profiles
  where id=auth.uid() and (status is null or status='ativo');
  if v_tenant is null or v_role <> 'admin_grupo' then
    raise exception 'Acesso restrito a administradores.' using errcode='42501';
  end if;
  select * into v_before from private.tiss_xml_configuracoes
  where id=p_id and tenant_id=v_tenant for update;
  if not found then raise exception 'Configuração não encontrada.' using errcode='P0002'; end if;
  update private.tiss_xml_configuracoes set ativo=false,updated_by=auth.uid(),updated_at=now()
  where id=p_id returning * into v_after;
  insert into private.tiss_xml_config_auditoria(tenant_id,configuracao_id,actor_id,acao,antes,depois)
  values(v_tenant,v_after.id,auth.uid(),'DISABLE',to_jsonb(v_before),to_jsonb(v_after));
  return jsonb_build_object('id',v_after.id,'ativo',false);
end $$;
