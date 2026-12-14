create table if not exists private.tiss_prestador_regras_auditoria (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  regra_id bigint,
  actor_id uuid references auth.users(id) on delete set null,
  acao text not null check (acao in ('INSERT','UPDATE','DISABLE')),
  antes jsonb,
  depois jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_tiss_prestador_regras_auditoria_tenant
  on private.tiss_prestador_regras_auditoria (tenant_id, created_at desc);

create or replace function public.listar_regras_prestador_tiss(p_convenio_id uuid default null,p_unidade_id uuid default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare v_tenant uuid; v_role text; v_result jsonb;
begin
  select p.tenant_id,p.role into v_tenant,v_role from public.profiles p
  where p.id=auth.uid() and (p.status is null or p.status='ativo');
  if v_tenant is null then raise exception 'Perfil ativo não encontrado.' using errcode='42501'; end if;
  if v_role<>'admin_grupo' then raise exception 'Somente administradores podem gerenciar regras TISS.' using errcode='42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',r.id,'convenio_id',r.convenio_id,'convenio_nome',c.nome,'unidade_id',r.unidade_id,'unidade_nome',u.nome,
    'codigo_procedimento',r.codigo_procedimento,'papel',r.papel,'codigo_prestador',r.codigo_prestador,
    'escopo',r.escopo,'vigencia_inicio',r.vigencia_inicio,'vigencia_fim',r.vigencia_fim,
    'ativo',r.ativo,'evidencia',r.evidencia,'updated_at',r.updated_at
  ) order by c.nome,r.codigo_procedimento,r.papel),'[]'::jsonb) into v_result
  from private.tiss_prestador_regras r
  join public.convenios c on c.id=r.convenio_id and c.tenant_id=v_tenant
  left join public.unidades u on u.id=r.unidade_id and u.tenant_id=v_tenant
  where r.tenant_id=v_tenant
    and (p_convenio_id is null or r.convenio_id=p_convenio_id)
    and (p_unidade_id is null or r.unidade_id is null or r.unidade_id=p_unidade_id);
  return v_result;
end; $$;

create or replace function public.salvar_regra_prestador_tiss(
  p_convenio_id uuid,p_codigo_procedimento text,p_papel text,p_codigo_prestador text,
  p_escopo text default null,p_unidade_id uuid default null,p_vigencia_inicio date default null,
  p_vigencia_fim date default null,p_evidencia text default null,p_id bigint default null
) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare v_tenant uuid; v_role text; v_old private.tiss_prestador_regras%rowtype; v_new private.tiss_prestador_regras%rowtype; v_action text;
begin
  select p.tenant_id,p.role into v_tenant,v_role from public.profiles p
  where p.id=auth.uid() and (p.status is null or p.status='ativo');
  if v_tenant is null then raise exception 'Perfil ativo não encontrado.' using errcode='42501'; end if;
  if v_role<>'admin_grupo' then raise exception 'Somente administradores podem gerenciar regras TISS.' using errcode='42501'; end if;
  if not exists(select 1 from public.convenios c where c.id=p_convenio_id and c.tenant_id=v_tenant) then raise exception 'Convênio não pertence à organização.' using errcode='23503'; end if;
  if p_unidade_id is not null and not exists(select 1 from public.unidades u where u.id=p_unidade_id and u.tenant_id=v_tenant) then raise exception 'Unidade não pertence à organização.' using errcode='23503'; end if;
  if coalesce(p_codigo_procedimento,'') !~ '^[0-9]{1,40}$' then raise exception 'Código TUSS inválido.' using errcode='22023'; end if;
  if p_papel not in ('ORIGEM','SOLICITANTE','EXECUTANTE') then raise exception 'Papel TISS inválido.' using errcode='22023'; end if;
  if coalesce(trim(p_codigo_prestador),'')='' then raise exception 'Código do prestador obrigatório.' using errcode='22023'; end if;
  if p_escopo is not null and upper(p_escopo) not in ('CONSULTA','TERAPIA','SP_SADT','INTERNACAO') then raise exception 'Classificação TISS inválida.' using errcode='22023'; end if;
  if p_vigencia_inicio is not null and p_vigencia_fim is not null and p_vigencia_fim<p_vigencia_inicio then raise exception 'Fim da vigência anterior ao início.' using errcode='22023'; end if;
  if p_id is not null then
    select * into v_old from private.tiss_prestador_regras where id=p_id and tenant_id=v_tenant for update;
    if not found then raise exception 'Regra não encontrada.' using errcode='P0002'; end if;
    update private.tiss_prestador_regras set convenio_id=p_convenio_id,unidade_id=p_unidade_id,
      codigo_procedimento=p_codigo_procedimento,papel=p_papel,codigo_prestador=trim(p_codigo_prestador),
      escopo=upper(nullif(trim(p_escopo),'')),vigencia_inicio=p_vigencia_inicio,vigencia_fim=p_vigencia_fim,
      evidencia=nullif(trim(p_evidencia),''),ativo=true,updated_at=now()
    where id=p_id returning * into v_new;
    v_action:='UPDATE';
  else
    insert into private.tiss_prestador_regras(tenant_id,convenio_id,unidade_id,codigo_procedimento,papel,codigo_prestador,escopo,vigencia_inicio,vigencia_fim,evidencia,ativo)
    values(v_tenant,p_convenio_id,p_unidade_id,p_codigo_procedimento,p_papel,trim(p_codigo_prestador),
      upper(nullif(trim(p_escopo),'')),p_vigencia_inicio,p_vigencia_fim,nullif(trim(p_evidencia),''),true)
    returning * into v_new;
    v_action:='INSERT';
  end if;
  insert into private.tiss_prestador_regras_auditoria(tenant_id,regra_id,actor_id,acao,antes,depois)
  values(v_tenant,v_new.id,auth.uid(),v_action,case when v_action='UPDATE' then to_jsonb(v_old) else null end,to_jsonb(v_new));
  return jsonb_build_object('id',v_new.id,'ativo',v_new.ativo);
end; $$;

create or replace function public.desativar_regra_prestador_tiss(p_id bigint)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare v_tenant uuid; v_role text; v_old private.tiss_prestador_regras%rowtype; v_new private.tiss_prestador_regras%rowtype;
begin
  select p.tenant_id,p.role into v_tenant,v_role from public.profiles p
  where p.id=auth.uid() and (p.status is null or p.status='ativo');
  if v_tenant is null then raise exception 'Perfil ativo não encontrado.' using errcode='42501'; end if;
  if v_role<>'admin_grupo' then raise exception 'Somente administradores podem gerenciar regras TISS.' using errcode='42501'; end if;
  select * into v_old from private.tiss_prestador_regras where id=p_id and tenant_id=v_tenant for update;
  if not found then raise exception 'Regra não encontrada.' using errcode='P0002'; end if;
  update private.tiss_prestador_regras set ativo=false,updated_at=now() where id=p_id returning * into v_new;
  insert into private.tiss_prestador_regras_auditoria(tenant_id,regra_id,actor_id,acao,antes,depois)
  values(v_tenant,v_new.id,auth.uid(),'DISABLE',to_jsonb(v_old),to_jsonb(v_new));
  return jsonb_build_object('id',v_new.id,'ativo',false);
end; $$;

revoke all on function public.listar_regras_prestador_tiss(uuid,uuid) from public,anon;
revoke all on function public.salvar_regra_prestador_tiss(uuid,text,text,text,text,uuid,date,date,text,bigint) from public,anon;
revoke all on function public.desativar_regra_prestador_tiss(bigint) from public,anon;
grant execute on function public.listar_regras_prestador_tiss(uuid,uuid) to authenticated;
grant execute on function public.salvar_regra_prestador_tiss(uuid,text,text,text,text,uuid,date,date,text,bigint) to authenticated;
grant execute on function public.desativar_regra_prestador_tiss(bigint) to authenticated;
