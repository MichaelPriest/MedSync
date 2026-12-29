begin;
create temporary table profiles(id uuid,tenant_id uuid,status text, role text);
create temporary table users(id uuid,raw_app_meta_data jsonb,email text,banned_until timestamptz,deleted_at timestamptz);
create temporary table tenants(id uuid,nome text,status text,is_active boolean);
create temporary table sessions(user_id uuid,id uuid,not_after timestamptz);
-- Apenas o backend consulta vínculos definidos em app_metadata pelo administrador.
create or replace function pg_temp.medsync_empresas_login(p_owner uuid, p_session uuid)
returns table (perfil uuid, empresa uuid, nome text, papel text, principal boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, t.id, t.nome::text, p.role::text, p.id = p_owner
  from pg_temp.profiles p
  join pg_temp.users u on u.id=p.id
  join pg_temp.tenants t on t.id=p.tenant_id
  where exists (select 1 from pg_temp.sessions s where s.user_id=p_owner and s.id=p_session
    and (s.not_after is null or s.not_after>now()))
    and exists (select 1 from pg_temp.profiles o join pg_temp.users a on a.id=o.id
      where o.id=p_owner and o.status='ativo' and a.deleted_at is null
      and (a.banned_until is null or a.banned_until<=now())
      and a.raw_app_meta_data->>'medsync_owner' is null)
    and p.status='ativo' and coalesce(t.is_active,true) and t.status='ativo'
    and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
    and (p.id=p_owner or (
      u.raw_app_meta_data->>'medsync_owner'=p_owner::text
      and u.raw_app_meta_data->>'tenant_id'=p.tenant_id::text
      and u.email=('ms-'||p_owner::text||'@'||p.tenant_id::text||'.delegado.invalid')
    ))
  order by 5 desc,3
$$;

do $test$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); x uuid:=gen_random_uuid(); y uuid:=gen_random_uuid(); s uuid:=gen_random_uuid();
begin
insert into pg_temp.sessions values(a,s,null);
insert into pg_temp.tenants values(x,'Primeira','ativo',true),(y,'Segunda','ativo',true);
insert into pg_temp.profiles values(a,x,'ativo','admin_grupo'),(b,y,'ativo','usuario'),(c,y,'ativo','financeiro');
insert into pg_temp.users values(a,'{}','a@example.invalid',null,null),(b,jsonb_build_object('medsync_owner',a,'tenant_id',y),'ms-'||a||'@'||y||'.delegado.invalid',null,null),(c,'{}','c@example.invalid',null,null);
if (select count(*) from pg_temp.medsync_empresas_login(a,s))<>2 or not exists(select from pg_temp.medsync_empresas_login(a,s) where perfil=b and empresa=y and papel='usuario' and not principal) then raise exception 'vínculos'; end if;
if exists(select from pg_temp.medsync_empresas_login(c,s)) then raise exception 'sessão';end if;
update pg_temp.profiles set status='inativo' where id=b;
if (select count(*) from pg_temp.medsync_empresas_login(a,s))<>1 then raise exception 'revogação';end if;
update pg_temp.sessions set not_after=now()-interval '1 day';
if exists(select from pg_temp.medsync_empresas_login(a,s)) then raise exception 'expirada';end if;
end $test$;
select 'ok' result;rollback;