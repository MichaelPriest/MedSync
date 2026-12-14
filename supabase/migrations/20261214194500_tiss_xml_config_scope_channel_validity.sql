alter table private.tiss_xml_configuracoes
  add column if not exists canal text not null default 'TODOS' check (canal in ('TODOS','WEBSERVICE','PORTAL_XML')),
  add column if not exists vigencia_inicio date,
  add column if not exists vigencia_fim date;
alter table private.tiss_xml_configuracoes drop constraint if exists tiss_xml_config_vigencia_check;
alter table private.tiss_xml_configuracoes add constraint tiss_xml_config_vigencia_check
  check (vigencia_inicio is null or vigencia_fim is null or vigencia_fim >= vigencia_inicio);

drop function if exists public.salvar_configuracao_xml_tiss(uuid,text,text,text,jsonb,uuid,bigint);
drop function if exists public.obter_configuracao_xml_tiss_runtime(uuid,uuid,uuid,text,text);

create or replace function public.listar_configuracoes_xml_tiss(p_convenio_id uuid default null,p_unidade_id uuid default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare v_tenant uuid; v_role text; v_result jsonb;
begin
 select tenant_id,role into v_tenant,v_role from public.profiles where id=auth.uid() and (status is null or status='ativo');
 if v_tenant is null or v_role<>'admin_grupo' then raise exception 'Somente administradores ativos podem gerenciar configurações TISS.' using errcode='42501'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'convenio_id',c.convenio_id,'convenio_nome',cv.nome,'unidade_id',c.unidade_id,'unidade_nome',u.nome,'versao_tiss',c.versao_tiss,'tipo_guia',c.tipo_guia,'canal',c.canal,'vigencia_inicio',c.vigencia_inicio,'vigencia_fim',c.vigencia_fim,'nome',c.nome,'configuracao',c.configuracao,'ativo',c.ativo,'updated_at',c.updated_at) order by cv.nome,c.versao_tiss,c.tipo_guia,c.nome),'[]'::jsonb)
 into v_result from private.tiss_xml_configuracoes c join public.convenios cv on cv.id=c.convenio_id and cv.tenant_id=v_tenant left join public.unidades u on u.id=c.unidade_id and u.tenant_id=v_tenant
 where c.tenant_id=v_tenant and (p_convenio_id is null or c.convenio_id=p_convenio_id) and (p_unidade_id is null or c.unidade_id is null or c.unidade_id=p_unidade_id);
 return v_result;
end $$;

create or replace function public.salvar_configuracao_xml_tiss(p_convenio_id uuid,p_versao_tiss text,p_tipo_guia text,p_nome text,p_configuracao jsonb,p_unidade_id uuid default null,p_id bigint default null,p_canal text default 'TODOS',p_vigencia_inicio date default null,p_vigencia_fim date default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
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

create or replace function public.obter_configuracao_xml_tiss_runtime(p_tenant_id uuid,p_convenio_id uuid,p_unidade_id uuid,p_versao_tiss text,p_tipo_guia text,p_data date default current_date,p_canal text default 'TODOS')
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare v_result jsonb;
begin
 if coalesce(auth.role(),'')<>'service_role' then raise exception 'Acesso restrito ao runtime TISS.' using errcode='42501'; end if;
 if not exists(select 1 from public.convenios where id=p_convenio_id and tenant_id=p_tenant_id) then raise exception 'Convênio não pertence à organização.' using errcode='23503'; end if;
 select c.configuracao into v_result from private.tiss_xml_configuracoes c where c.tenant_id=p_tenant_id and c.convenio_id=p_convenio_id and c.ativo and c.versao_tiss=p_versao_tiss and c.tipo_guia in (p_tipo_guia,'TODAS') and c.canal in (coalesce(p_canal,'TODOS'),'TODOS') and (c.unidade_id is null or c.unidade_id=p_unidade_id) and (c.vigencia_inicio is null or c.vigencia_inicio<=p_data) and (c.vigencia_fim is null or c.vigencia_fim>=p_data)
 order by (c.unidade_id is not null) desc,(c.tipo_guia=p_tipo_guia) desc,(c.canal=coalesce(p_canal,'TODOS')) desc,(c.vigencia_inicio is not null) desc,c.vigencia_inicio desc nulls last,c.updated_at desc limit 1;
 return coalesce(v_result,'{}'::jsonb);
end $$;

revoke all on function public.salvar_configuracao_xml_tiss(uuid,text,text,text,jsonb,uuid,bigint,text,date,date) from public,anon;
revoke all on function public.obter_configuracao_xml_tiss_runtime(uuid,uuid,uuid,text,text,date,text) from public,anon,authenticated;
grant execute on function public.salvar_configuracao_xml_tiss(uuid,text,text,text,jsonb,uuid,bigint,text,date,date) to authenticated;
grant execute on function public.obter_configuracao_xml_tiss_runtime(uuid,uuid,uuid,text,text,date,text) to service_role;
