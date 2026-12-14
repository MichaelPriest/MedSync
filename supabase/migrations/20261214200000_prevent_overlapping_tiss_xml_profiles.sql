create or replace function public.salvar_configuracao_xml_tiss(
 p_convenio_id uuid,p_versao_tiss text,p_tipo_guia text,p_nome text,p_configuracao jsonb,
 p_unidade_id uuid default null,p_id bigint default null,p_canal text default 'TODOS',
 p_vigencia_inicio date default null,p_vigencia_fim date default null
) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare v_tenant uuid; v_role text; v_old private.tiss_xml_configuracoes%rowtype; v_new private.tiss_xml_configuracoes%rowtype; v_action text;
begin
 select tenant_id,role into v_tenant,v_role from public.profiles where id=auth.uid() and (status is null or status='ativo');
 if v_tenant is null or v_role<>'admin_grupo' then raise exception 'Somente administradores ativos podem gerenciar configurações TISS.' using errcode='42501'; end if;
 if not exists(select 1 from public.convenios where id=p_convenio_id and tenant_id=v_tenant) then raise exception 'Convênio não pertence à organização.' using errcode='23503'; end if;
 if p_unidade_id is not null and not exists(select 1 from public.unidades where id=p_unidade_id and tenant_id=v_tenant) then raise exception 'Unidade não pertence à organização.' using errcode='23503'; end if;
 if p_versao_tiss not in ('4.01.00','4.02.00','4.03.00') then raise exception 'Versão TISS não suportada pelo configurador.' using errcode='22023'; end if;
 if p_tipo_guia not in ('CONSULTA','SP_SADT','HONORARIO_INDIVIDUAL','TODAS') then raise exception 'Tipo de guia inválido.' using errcode='22023'; end if;
 if coalesce(p_canal,'TODOS') not in ('TODOS','WEBSERVICE','PORTAL_XML') then raise exception 'Canal de transmissão inválido.' using errcode='22023'; end if;
 if p_vigencia_inicio is not null and p_vigencia_fim is not null and p_vigencia_fim<p_vigencia_inicio then raise exception 'Fim da vigência anterior ao início.' using errcode='22023'; end if;
 if jsonb_typeof(p_configuracao)<>'object' or octet_length(p_configuracao::text)>262144 then raise exception 'Configuração inválida ou excede 256 KB.' using errcode='22023'; end if;
 if coalesce(trim(p_nome),'')='' then raise exception 'Informe o nome da configuração.' using errcode='22023'; end if;
 if exists (
  select 1 from private.tiss_xml_configuracoes c where c.tenant_id=v_tenant and c.convenio_id=p_convenio_id
   and c.unidade_id is not distinct from p_unidade_id and c.versao_tiss=p_versao_tiss and c.tipo_guia=p_tipo_guia
   and c.canal=coalesce(p_canal,'TODOS') and c.ativo and c.id is distinct from p_id
   and daterange(c.vigencia_inicio,c.vigencia_fim,'[]') && daterange(p_vigencia_inicio,p_vigencia_fim,'[]')
 ) then raise exception 'Já existe um perfil ativo com o mesmo escopo e período de vigência. Edite o perfil existente ou ajuste as datas.' using errcode='23P01'; end if;
 if p_id is not null then
  select * into v_old from private.tiss_xml_configuracoes where id=p_id and tenant_id=v_tenant for update;
  if not found then raise exception 'Configuração não encontrada.' using errcode='P0002'; end if;
  update private.tiss_xml_configuracoes set convenio_id=p_convenio_id,unidade_id=p_unidade_id,versao_tiss=p_versao_tiss,tipo_guia=p_tipo_guia,canal=coalesce(p_canal,'TODOS'),vigencia_inicio=p_vigencia_inicio,vigencia_fim=p_vigencia_fim,nome=trim(p_nome),configuracao=p_configuracao,ativo=true,updated_by=auth.uid(),updated_at=now() where id=p_id returning * into v_new;
  v_action:='UPDATE';
 else
  insert into private.tiss_xml_configuracoes(tenant_id,convenio_id,unidade_id,versao_tiss,tipo_guia,canal,vigencia_inicio,vigencia_fim,nome,configuracao,created_by,updated_by)
  values(v_tenant,p_convenio_id,p_unidade_id,p_versao_tiss,p_tipo_guia,coalesce(p_canal,'TODOS'),p_vigencia_inicio,p_vigencia_fim,trim(p_nome),p_configuracao,auth.uid(),auth.uid()) returning * into v_new;
  v_action:='INSERT';
 end if;
 insert into private.tiss_xml_config_auditoria(tenant_id,configuracao_id,actor_id,acao,antes,depois) values(v_tenant,v_new.id,auth.uid(),v_action,case when v_action='UPDATE' then to_jsonb(v_old) else null end,to_jsonb(v_new));
 return jsonb_build_object('id',v_new.id,'ativo',v_new.ativo);
end $$;
