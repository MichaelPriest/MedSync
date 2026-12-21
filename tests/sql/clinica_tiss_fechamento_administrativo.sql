\set ON_ERROR_STOP on
begin;
do $$begin
 if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin;end if;
 if not exists(select 1 from pg_roles where rolname='anon') then create role anon nologin;end if;
end$$;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth to authenticated,anon;
create table public.profiles(id uuid primary key,tenant_id uuid,unidade_id uuid,role text,is_tenant_admin boolean,status text,nome_completo text);
create table public.unidades(id uuid primary key,tenant_id uuid,nome text);
create table public.convenios(id uuid primary key,tenant_id uuid,nome text);
create table public.clinica_lotes_tiss(id uuid primary key,tenant_id uuid,unidade_id uuid,convenio_id uuid,competencia varchar,status text,quantidade_guias integer,valor_total numeric);
create table public.clinica_lote_guias(id uuid primary key,tenant_id uuid,lote_id uuid,guia_id uuid,valor_guia numeric);
-- IDs curtos determinísticos somente nesta base de testes.
create function public.fixture_id(n integer) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid $$;
insert into profiles values
 (fixture_id(1),fixture_id(11),null,'admin_grupo',true,'ativo','Admin teste'),
 (fixture_id(2),fixture_id(11),fixture_id(21),'usuario',false,'ativo','Operador teste'),
 (fixture_id(3),fixture_id(11),fixture_id(22),'usuario',false,'ativo','Outra unidade'),
 (fixture_id(4),fixture_id(12),null,'admin_grupo',true,'ativo','Outro tenant'),
 (fixture_id(5),fixture_id(11),null,'admin_grupo',true,'inativo','Inativo');
insert into unidades values (fixture_id(21),fixture_id(11),'Unidade teste'),(fixture_id(22),fixture_id(11),'Unidade 2'),(fixture_id(23),fixture_id(12),'Outra organização');
insert into convenios values (fixture_id(31),fixture_id(11),'Convênio teste'),(fixture_id(32),fixture_id(12),'Outro convênio');
insert into clinica_lotes_tiss values
 (fixture_id(41),fixture_id(11),fixture_id(21),fixture_id(31),'2026-12','enviado',1,100),
 (fixture_id(42),fixture_id(11),fixture_id(21),fixture_id(31),'2026-12','rascunho',2,150),
 (fixture_id(43),fixture_id(11),fixture_id(21),fixture_id(31),'2026-12','cancelado',9,900),
 (fixture_id(44),fixture_id(11),fixture_id(22),fixture_id(31),'2026-12','enviado',1,800),
 (fixture_id(45),fixture_id(12),fixture_id(23),fixture_id(32),'2026-12','enviado',1,999);
insert into clinica_lote_guias values
 (fixture_id(51),fixture_id(11),fixture_id(41),fixture_id(61),100),
 (fixture_id(52),fixture_id(11),fixture_id(42),fixture_id(61),149),
 (fixture_id(53),fixture_id(11),fixture_id(44),fixture_id(64),800);
\ir ../../supabase/migrations/20261221113019_clinica_fechamento_administrativo.sql

create function public.fixture_contexto(p_before integer default null) returns jsonb language sql security invoker as $$
 select public.clinica_contexto_fechamento(fixture_id(11),'2026-12',fixture_id(21),fixture_id(31),p_before) $$;
create function public.fixture_registrar(rev integer,acao text,foto jsonb,nota text default 'Conferência sintética',ciente boolean default true)
returns integer language sql security invoker as $$
 select public.clinica_registrar_fechamento(fixture_id(11),'2026-12',fixture_id(21),fixture_id(31),rev,acao,nota,foto,ciente) $$;

set local role authenticated;
select set_config('request.jwt.claim.sub',fixture_id(1)::text,true);
do $$declare c jsonb; f jsonb;begin
 c:=fixture_contexto();f:=c->'fotografia';
 if c->>'pode_registrar'<>'true' or c->>'revisao'<>'0' or (f->>'valor_declarado')::numeric<>250 or (f->>'valor_vinculos')::numeric<>249 or
 (f->>'lotes_divergentes')::integer<>1 or (f->>'guias_repetidas')::integer<>1 or (f->>'lotes_historicos')::integer<>1 then raise exception 'fotografia inválida %',c;end if;
 if jsonb_array_length(public.clinica_listar_fechamentos(fixture_id(11),'2026-12',null))<>2 then raise exception 'lista inválida';end if;
 begin perform fixture_registrar(0,'reaberto',f);raise exception 'reabriu sem fechar';exception when others then if sqlerrm<>'TRANSICAO_FECHAMENTO_INVALIDA' then raise;end if;end;
 begin perform fixture_registrar(0,'fechado',f,' ',true);raise exception 'justificativa vazia';exception when others then if sqlerrm<>'JUSTIFICATIVA_FECHAMENTO_INVALIDA' then raise;end if;end;
 begin perform fixture_registrar(0,'fechado',f,'teste',false);raise exception 'sem ciência';exception when others then if sqlerrm<>'CIENCIA_FECHAMENTO_OBRIGATORIA' then raise;end if;end;
 begin perform fixture_registrar(0,'fechado',f||'{"valor_declarado":0}'::jsonb);raise exception 'aceitou fotografia forjada';exception when serialization_failure then null;end;
 if fixture_registrar(0,'fechado',f)<>1 then raise exception 'revisão incorreta';end if;
 begin perform fixture_registrar(0,'fechado',f);raise exception 'versão desatualizada';exception when serialization_failure then null;end;
 begin perform fixture_registrar(1,'fechado',f);raise exception 'duplo fechamento';exception when others then if sqlerrm<>'TRANSICAO_FECHAMENTO_INVALIDA' then raise;end if;end;
 begin perform 1 from clinica_fechamento_privado.eventos;raise exception 'leitura direta permitida';exception when insufficient_privilege then null;end;
end$$;

select set_config('request.jwt.claim.sub',fixture_id(2)::text,true);
do $$begin
 if fixture_contexto()->>'pode_registrar'<>'false' then raise exception 'operador pode registrar';end if;
 if jsonb_array_length(public.clinica_listar_fechamentos(fixture_id(11),'2026-12',null))<>1 then raise exception 'outro escopo visível';end if;
 begin perform fixture_registrar(1,'reaberto',fixture_contexto()->'fotografia');raise exception 'operador reabriu';exception when insufficient_privilege then null;end;
 begin perform public.clinica_contexto_fechamento(fixture_id(11),'2026-12',fixture_id(22),fixture_id(31));raise exception 'outra unidade visível';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub',fixture_id(4)::text,true);
do $$begin
 begin perform fixture_contexto();raise exception 'outro tenant visível';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub',fixture_id(5)::text,true);
do $$begin
 begin perform fixture_contexto();raise exception 'inativo acessou';exception when insufficient_privilege then null;end;
end$$;
reset role;
-- Mudança de composição preserva totais e deve invalidar fotografia anterior.
update clinica_lote_guias set guia_id=fixture_id(62) where id=fixture_id(52);
set local role authenticated;
select set_config('request.jwt.claim.sub',fixture_id(1)::text,true);
do $$declare c jsonb;begin
 c:=fixture_contexto();
 if c->'fotografia'->>'composicao'=c->'fotografia_registrada'->>'composicao' then raise exception 'mudança não observada';end if;
 begin perform fixture_registrar(1,'reaberto',c->'fotografia_registrada');raise exception 'fotografia antiga aceita';exception when serialization_failure then null;end;
 if fixture_registrar(1,'reaberto',c->'fotografia')<>2 then raise exception 'reabertura inválida';end if;
 c:=fixture_contexto();
 if c->>'situacao'<>'reaberto' or jsonb_array_length(c->'historico')<>2 or jsonb_array_length(fixture_contexto(2)->'historico')<>1 then raise exception 'histórico incorreto';end if;
end$$;
reset role;
do $$begin
 if has_function_privilege('anon','public.clinica_registrar_fechamento(uuid,text,uuid,uuid,integer,text,text,jsonb,boolean)','execute') or
 has_table_privilege('authenticated','clinica_fechamento_privado.eventos','insert') then raise exception 'grants inseguros';end if;
 if (select count(*) from clinica_fechamento_privado.eventos)<>2 or (select count(*) from clinica_lotes_tiss)<>5 or (select sum(valor_total) from clinica_lotes_tiss)<>2949 then raise exception 'dados originais alterados';end if;
end$$;
rollback;
select 'OK: fechamento, reabertura, isolamento, fotografia e preservação dos lotes' as resultado;
