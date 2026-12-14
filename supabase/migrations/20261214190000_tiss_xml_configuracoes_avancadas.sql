create table if not exists private.tiss_xml_configuracoes (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  convenio_id uuid not null references public.convenios(id) on delete cascade,
  unidade_id uuid null references public.unidades(id) on delete cascade,
  versao_tiss text not null check (versao_tiss in ('4.01.00','4.02.00','4.03.00')),
  tipo_guia text not null check (tipo_guia in ('CONSULTA','SP_SADT','HONORARIO_INDIVIDUAL','TODAS')),
  nome text not null default 'Configuração padrão',
  configuracao jsonb not null default '{}'::jsonb check (jsonb_typeof(configuracao)='object' and octet_length(configuracao::text)<=262144),
  ativo boolean not null default true,
  created_by uuid null references auth.users(id),
  updated_by uuid null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tiss_xml_config_scope_unique unique nulls not distinct (tenant_id,convenio_id,unidade_id,versao_tiss,tipo_guia,nome)
);
create index if not exists tiss_xml_config_runtime_idx on private.tiss_xml_configuracoes (tenant_id,convenio_id,versao_tiss,tipo_guia,ativo);
create table if not exists private.tiss_xml_config_auditoria (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  configuracao_id bigint not null,
  actor_id uuid null references auth.users(id),
  acao text not null check (acao in ('INSERT','UPDATE','DISABLE')),
  antes jsonb, depois jsonb, created_at timestamptz not null default now()
);
create or replace function public.listar_configuracoes_xml_tiss(p_convenio_id uuid default null,p_unidade_id uuid default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare v_tenant uuid; v_role text; v_result jsonb;
begin
 select tenant_id,role into v_tenant,v_role from public.profiles where id=auth.uid() and (status is null or status='ativo');
 if v_tenant is null or v_role<>'admin_grupo' then raise exception 'Somente administradores ativos podem gerenciar configurações TISS.' using errcode='42501'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'convenio_id',c.convenio_id,'convenio_nome',cv.nome,'unidade_id',c.unidade_id,'unidade_nome',u.nome,'versao_tiss',c.versao_tiss,'tipo_guia',c.tipo_guia,'nome',c.nome,'configuracao',c.configuracao,'ativo',c.ativo,'updated_at',c.updated_at) order by cv.nome,c.versao_tiss,c.tipo_guia,c.nome),'[]'::jsonb)
 into v_result from private.tiss_xml_configuracoes c join public.convenios cv on cv.id=c.convenio_id and cv.tenant_id=v_tenant left join public.unidades u on u.id=c.unidade_id and u.tenant_id=v_tenant
 where c.tenant_id=v_tenant and (p_convenio_id is null or c.convenio_id=p_convenio_id) and (p_unidade_id is null or c.unidade_id is null or c.unidade_id=p_unidade_id);
 return v_result;
end $$;
create or replace function public.salvar_configuracao_xml_tiss(p_convenio_id uuid,p_versao_tiss text,p_tipo_guia text,p_nome text,p_configuracao jsonb,p_unidade_id uuid default null,p_id bigint default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare v_tenant uuid; v_role text; v_old private.tiss_xml_configuracoes%rowtype; v_new private.tiss_xml_configuracoes%rowtype; v_action text;
begin
 select tenant_id,role into v_tenant,v_role from public.profiles where id=auth.uid() and (status is null or status='ativo');
 if v_tenant is null or v_role<>'admin_grupo' then raise exception 'Somente administradores ativos podem gerenciar configurações TISS.' using errcode='42501'; end if;
 if not exists(select 1 from public.convenios where id=p_convenio_id and tenant_id=v_tenant) then raise exception 'Convênio não pertence à organização.' using errcode='23503'; end if;
 if p_unidade_id is not null and not exists(select 1 from public.unidades where id=p_unidade_id and tenant_id=v_tenant) then raise exception 'Unidade não pertence à organização.' using errcode='23503'; end if;
 if p_versao_tiss not in ('4.01.00','4.02.00','4.03.00') then raise exception 'Versão TISS não suportada pelo configurador.' using errcode='22023'; end if;
 if p_tipo_guia not in ('CONSULTA','SP_SADT','HONORARIO_INDIVIDUAL','TODAS') then raise exception 'Tipo de guia inválido.' using errcode='22023'; end if;
 if jsonb_typeof(p_configuracao)<>'object' or octet_length(p_configuracao::text)>262144 then raise exception 'Configuração inválida ou excede 256 KB.' using errcode='22023'; end if;
 if coalesce(trim(p_nome),'')='' then raise exception 'Informe o nome da configuração.' using errcode='22023'; end if;
 if p_id is not null then
  select * into v_old from private.tiss_xml_configuracoes where id=p_id and tenant_id=v_tenant for update;
  if not found then raise exception 'Configuração não encontrada.' using errcode='P0002'; end if;
  update private.tiss_xml_configuracoes set convenio_id=p_convenio_id,unidade_id=p_unidade_id,versao_tiss=p_versao_tiss,tipo_guia=p_tipo_guia,nome=trim(p_nome),configuracao=p_configuracao,ativo=true,updated_by=auth.uid(),updated_at=now() where id=p_id returning * into v_new;
  v_action:='UPDATE';
 else
  insert into private.tiss_xml_configuracoes(tenant_id,convenio_id,unidade_id,versao_tiss,tipo_guia,nome,configuracao,created_by,updated_by) values(v_tenant,p_convenio_id,p_unidade_id,p_versao_tiss,p_tipo_guia,trim(p_nome),p_configuracao,auth.uid(),auth.uid()) returning * into v_new;
  v_action:='INSERT';
 end if;
 insert into private.tiss_xml_config_auditoria(tenant_id,configuracao_id,actor_id,acao,antes,depois) values(v_tenant,v_new.id,auth.uid(),v_action,case when v_action='UPDATE' then to_jsonb(v_old) else null end,to_jsonb(v_new));
 return jsonb_build_object('id',v_new.id,'ativo',v_new.ativo);
end $$;
create or replace function public.desativar_configuracao_xml_tiss(p_id bigint)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare v_tenant uuid; v_role text; v_before private.tiss_xml_configuracoes%rowtype; v_after private.tiss_xml_configuracoes%rowtype;
begin
 select tenant_id,role into v_tenant,v_role from public.profiles where id=auth.uid() and (status is null or status='ativo');
 if v_tenant is null or v_role<>'admin_grupo' then raise exception 'Acesso restrito a administradores.' using errcode='42501'; end if;
 select * into v_before from private.tiss_xml_configuracoes where id=p_id and tenant_id=v_tenant for update;
 if not found then raise exception 'Configuração não encontrada.' using errcode='P0002'; end if;
 update private.tiss_xml_configuracoes set ativo=false,updated_by=auth.uid(),updated_at=now() where id=p_id returning * into v_after;
 insert into private.tiss_xml_config_auditoria(tenant_id,configuracao_id,actor_id,acao,antes,depois) values(v_tenant,v_after.id,auth.uid(),'DISABLE',to_jsonb(v_before),to_jsonb(v_after));
 return jsonb_build_object('id',v_after.id,'ativo',false);
end $$;
create or replace function public.obter_configuracao_xml_tiss_runtime(p_tenant_id uuid,p_convenio_id uuid,p_unidade_id uuid,p_versao_tiss text,p_tipo_guia text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare v_result jsonb;
begin
 if coalesce(auth.role(),'')<>'service_role' then raise exception 'Acesso restrito ao runtime TISS.' using errcode='42501'; end if;
 if not exists(select 1 from public.convenios where id=p_convenio_id and tenant_id=p_tenant_id) then raise exception 'Convênio não pertence à organização.' using errcode='23503'; end if;
 select c.configuracao into v_result from private.tiss_xml_configuracoes c
 where c.tenant_id=p_tenant_id and c.convenio_id=p_convenio_id and c.ativo and c.versao_tiss=p_versao_tiss and c.tipo_guia in (p_tipo_guia,'TODAS') and (c.unidade_id is null or c.unidade_id=p_unidade_id)
 order by (c.unidade_id is not null) desc,(c.tipo_guia=p_tipo_guia) desc,c.updated_at desc limit 1;
 return coalesce(v_result,'{}'::jsonb);
end $$;
revoke all on function public.listar_configuracoes_xml_tiss(uuid,uuid) from public,anon;
revoke all on function public.salvar_configuracao_xml_tiss(uuid,text,text,text,jsonb,uuid,bigint) from public,anon;
revoke all on function public.desativar_configuracao_xml_tiss(bigint) from public,anon;
revoke all on function public.obter_configuracao_xml_tiss_runtime(uuid,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.listar_configuracoes_xml_tiss(uuid,uuid) to authenticated;
grant execute on function public.salvar_configuracao_xml_tiss(uuid,text,text,text,jsonb,uuid,bigint) to authenticated;
grant execute on function public.desativar_configuracao_xml_tiss(bigint) to authenticated;
grant execute on function public.obter_configuracao_xml_tiss_runtime(uuid,uuid,uuid,text,text) to service_role;
