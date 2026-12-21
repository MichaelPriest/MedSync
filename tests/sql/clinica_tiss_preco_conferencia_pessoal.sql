\set ON_ERROR_STOP on
begin;
do $$begin
 if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin;end if;
 if not exists(select 1 from pg_roles where rolname='anon') then create role anon nologin;end if;
end$$;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth to authenticated,anon;
create table profiles(id uuid primary key,tenant_id uuid,unidade_id uuid,role text,is_tenant_admin boolean,status text);
create table clinica_guias_tiss(id uuid primary key,tenant_id uuid,unidade_id uuid);
create table clinica_guia_itens(id uuid primary key,tenant_id uuid,guia_id uuid,valor_total numeric);
create function fixture_id(n integer) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid $$;
insert into profiles values
 (fixture_id(1),fixture_id(11),fixture_id(21),'usuario',false,'ativo'),
 (fixture_id(2),fixture_id(11),fixture_id(21),'usuario',false,'ativo'),
 (fixture_id(3),fixture_id(11),fixture_id(22),'usuario',false,'ativo'),
 (fixture_id(4),fixture_id(12),null,'admin_grupo',true,'ativo'),
 (fixture_id(5),fixture_id(11),null,'admin_grupo',true,'inativo');
insert into clinica_guias_tiss values (fixture_id(31),fixture_id(11),fixture_id(21)),(fixture_id(32),fixture_id(11),fixture_id(22)),(fixture_id(33),fixture_id(12),fixture_id(23));
insert into clinica_guia_itens values (fixture_id(41),fixture_id(11),fixture_id(31),10),(fixture_id(42),fixture_id(11),fixture_id(32),20),(fixture_id(43),fixture_id(12),fixture_id(33),30);
grant select on profiles,clinica_guias_tiss,clinica_guia_itens to authenticated;
alter table profiles enable row level security;
alter table clinica_guias_tiss enable row level security;
alter table clinica_guia_itens enable row level security;
create policy own on profiles for select to authenticated using(id=auth.uid());
create policy tenant on clinica_guias_tiss for select to authenticated using(exists(select 1 from profiles p where p.tenant_id=clinica_guias_tiss.tenant_id and p.status='ativo'));
create policy tenant on clinica_guia_itens for select to authenticated using(exists(select 1 from profiles p where p.tenant_id=clinica_guia_itens.tenant_id and p.status='ativo'));
\ir ../../supabase/migrations/20261221130000_clinica_preco_conferencia_pessoal.sql
create function fixture_save(t integer,i integer,a integer,v numeric) returns void language sql security invoker as $$
 insert into clinica_preco_conferencia_pessoal(tenant_id,autor_id,competencia,item_id,assinatura,consultado_em,referencia)
 values(fixture_id(t),fixture_id(a),'2026-12',fixture_id(i),repeat('a',64),now(),v)
 on conflict(tenant_id,autor_id,competencia,item_id) do update set referencia=excluded.referencia
$$;
set local role authenticated;
select set_config('request.jwt.claim.sub',fixture_id(1)::text,true);
do $$begin
 perform fixture_save(11,41,1,12);perform fixture_save(11,41,1,15);
 if (select count(*) from clinica_preco_conferencia_pessoal)<>1 or (select referencia from clinica_preco_conferencia_pessoal)<>15 then raise exception 'upsert inválido';end if;
 begin perform fixture_save(11,42,1,12);raise exception 'outra unidade permitida';exception when insufficient_privilege then null;end;
 begin perform fixture_save(12,43,1,12);raise exception 'outro tenant permitido';exception when insufficient_privilege then null;end;
 begin perform fixture_save(11,41,2,12);raise exception 'outro autor permitido';exception when insufficient_privilege then null;end;
 begin update clinica_preco_conferencia_pessoal set autor_id=fixture_id(2);raise exception 'mudou autor';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub',fixture_id(2)::text,true);
do $$begin
 if exists(select 1 from clinica_preco_conferencia_pessoal) then raise exception 'rascunho alheio visível';end if;
 perform fixture_save(11,41,2,null);
 if (select count(*) from clinica_preco_conferencia_pessoal)<>1 then raise exception 'rascunho pessoal indisponível';end if;
end$$;
select set_config('request.jwt.claim.sub',fixture_id(5)::text,true);
do $$begin
 begin perform fixture_save(11,41,5,12);raise exception 'inativo gravou';exception when insufficient_privilege then null;end;
end$$;
reset role;
update profiles set unidade_id=fixture_id(22) where id=fixture_id(1);
set local role authenticated;
select set_config('request.jwt.claim.sub',fixture_id(1)::text,true);
do $$begin
 if exists(select 1 from clinica_preco_conferencia_pessoal) then raise exception 'rascunho da unidade anterior visível';end if;
end$$;
reset role;
do $$begin
 if has_table_privilege('anon','clinica_preco_conferencia_pessoal','select') or has_table_privilege('authenticated','clinica_preco_conferencia_pessoal','delete') then raise exception 'grants inseguros';end if;
 if (select sum(valor_total) from clinica_guia_itens)<>60 then raise exception 'itens alterados';end if;
end$$;
rollback;
select 'OK: checkpoint pessoal, isolamento e preservação dos itens' as resultado;
