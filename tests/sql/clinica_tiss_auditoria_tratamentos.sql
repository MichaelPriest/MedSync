\set ON_ERROR_STOP on
-- Isolated PostgreSQL fixture. All identifiers/names are synthetic.
begin;
do $$begin
 if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin;end if;
 if not exists(select 1 from pg_roles where rolname='anon') then create role anon nologin;end if;
end$$;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth to authenticated,anon;
create table public.profiles(id uuid primary key,tenant_id uuid,unidade_id uuid,role text,is_tenant_admin boolean,status text,nome_completo text);
create table public.clinica_guias_tiss(id uuid primary key,tenant_id uuid,unidade_id uuid,atendimento_id uuid,status text,valor_total numeric);
create table public.clinica_guia_eventos(id uuid primary key default gen_random_uuid(),tenant_id uuid,guia_id uuid,atendimento_id uuid,tipo text,status_anterior text,status_novo text,descricao text,dados jsonb,created_by uuid,created_at timestamptz default now());
alter table public.clinica_guia_eventos enable row level security;
create policy eventos_read on public.clinica_guia_eventos for select to authenticated using(exists(select 1 from public.profiles p where p.id=auth.uid() and p.tenant_id=clinica_guia_eventos.tenant_id and coalesce(p.status,'ativo')='ativo'));
grant select on public.profiles,public.clinica_guia_eventos to authenticated;
insert into public.profiles values
 ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000011',null,'admin_grupo',true,'ativo','Admin teste'),
 ('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000021','usuario',false,'ativo','Responsável teste'),
 ('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000022','usuario',false,'ativo','Outra unidade'),
 ('00000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000012',null,'admin_grupo',true,'ativo','Outro tenant'),
 ('00000000-0000-0000-0000-000000000005','00000000-0000-0000-0000-000000000011',null,'usuario',false,'inativo','Inativo'),
 ('00000000-0000-0000-0000-000000000006','00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000021','usuario',false,'ativo','Não atribuído');
insert into public.clinica_guias_tiss values
 ('00000000-0000-0000-0000-000000000031','00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000021',null,'pronta_envio',100),
 ('00000000-0000-0000-0000-000000000032','00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000021',null,'enviada',200),
 ('00000000-0000-0000-0000-000000000033','00000000-0000-0000-0000-000000000012','00000000-0000-0000-0000-000000000021',null,'pendencia',300);
\ir ../../supabase/migrations/20261220210000_clinica_auditoria_tratamentos.sql
-- Convenience wrappers are security invoker; all calls below exercise grants.
create function public.test_auditoria_contexto(p_guia uuid default '00000000-0000-0000-0000-000000000031') returns jsonb language sql security invoker as $$
 select public.clinica_auditoria_tratamento_contexto('00000000-0000-0000-0000-000000000011',p_guia) $$;
create function public.test_auditoria_salvar(p_esperado uuid,p_situacao text,p_resp uuid,p_nota text default 'Providência teste',p_guia uuid default '00000000-0000-0000-0000-000000000031') returns uuid language sql security invoker as $$
 select public.clinica_registrar_tratamento_auditoria('00000000-0000-0000-0000-000000000011',p_guia,p_esperado,p_situacao,p_resp,p_nota) $$;

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
do $$declare v uuid; c jsonb;begin
 c:=public.test_auditoria_contexto();
 if c->>'pode_atribuir'<>'true' or jsonb_array_length(c->'candidatos')<>3 then raise exception 'candidatos incorretos %',c;end if;
 begin perform public.test_auditoria_salvar(null,'em_tratamento','00000000-0000-0000-0000-000000000003');raise exception 'falhou isolamento unidade';
 exception when others then if sqlerrm<>'RESPONSAVEL_AUDITORIA_INVALIDO' then raise;end if;end;
 begin perform public.test_auditoria_salvar(null,'em_tratamento','00000000-0000-0000-0000-000000000004');raise exception 'falhou isolamento tenant';
 exception when others then if sqlerrm<>'RESPONSAVEL_AUDITORIA_INVALIDO' then raise;end if;end;
 begin perform public.test_auditoria_salvar(null,'em_tratamento','00000000-0000-0000-0000-000000000005');raise exception 'falhou perfil inativo';
 exception when others then if sqlerrm<>'RESPONSAVEL_AUDITORIA_INVALIDO' then raise;end if;end;
 begin perform public.test_auditoria_salvar(null,'revisado',null,'teste','00000000-0000-0000-0000-000000000032');raise exception 'alterou guia enviada';
 exception when others then if sqlerrm<>'GUIA_AUDITORIA_FECHADA' then raise;end if;end;
 begin perform public.test_auditoria_salvar(null,'revisado',null);raise exception 'revisão sem responsável';
 exception when others then if sqlerrm<>'RESPONSAVEL_AUDITORIA_OBRIGATORIO' then raise;end if;end;
 begin perform public.test_auditoria_salvar(null,'pendente',null,' ');raise exception 'aceitou nota vazia';
 exception when others then if sqlerrm<>'JUSTIFICATIVA_AUDITORIA_INVALIDA' then raise;end if;end;
 v:=public.test_auditoria_salvar(null,'em_tratamento','00000000-0000-0000-0000-000000000002');
 begin perform public.test_auditoria_salvar(null,'pendente',null);raise exception 'aceitou versão desatualizada';
 exception when serialization_failure then null;end;
 if (public.test_auditoria_contexto()#>>'{atual,id}')<>v::text then raise exception 'evento atual incorreto';end if;
end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000006',true);
do $$begin
 if (public.test_auditoria_contexto()->>'pode_editar')<>'false' then raise exception 'não atribuído edita';end if;
 begin perform public.test_auditoria_salvar(null,'pendente',null);raise exception 'não atribuído escreveu';
 exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
do $$declare v uuid; c jsonb;begin
 c:=public.test_auditoria_contexto();
 if c->>'pode_editar'<>'true' or c->>'pode_atribuir'<>'false' then raise exception 'permissão responsável';end if;
 v:=(c#>>'{atual,id}')::uuid;
 begin perform public.test_auditoria_salvar(v,'aguardando','00000000-0000-0000-0000-000000000006');raise exception 'responsável reatribuiu';
 exception when insufficient_privilege then null;end;
 perform public.test_auditoria_salvar(v,'revisado','00000000-0000-0000-0000-000000000002','Revisão teste');
 if (select situacao from public.clinica_auditoria_tratamentos_resumo('00000000-0000-0000-0000-000000000011',array['00000000-0000-0000-0000-000000000031']::uuid[]))<>'revisado' then raise exception 'resumo incorreto';end if;
 if jsonb_array_length(public.test_auditoria_contexto()->'historico')<>2 then raise exception 'histórico incorreto';end if;
 begin update public.clinica_guia_eventos set descricao='alterado';raise exception 'permitiu edição da trilha';
 exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004',true);
do $$begin
 begin perform public.test_auditoria_contexto();raise exception 'leu outro tenant';exception when insufficient_privilege then null;end;
 begin perform public.test_auditoria_salvar(null,'pendente',null);raise exception 'escreveu outro tenant';exception when insufficient_privilege then null;end;
end$$;
reset role;
do $$begin
 if (select status from public.clinica_guias_tiss where id='00000000-0000-0000-0000-000000000031')<>'pronta_envio' or
 (select valor_total from public.clinica_guias_tiss where id='00000000-0000-0000-0000-000000000031')<>100 then raise exception 'guia modificada';end if;
 if (select count(*) from public.clinica_guia_eventos)<>2 then raise exception 'eventos inesperados';end if;
 if not exists(select 1 from public.clinica_guia_eventos where created_by='00000000-0000-0000-0000-000000000002' and dados->>'situacao'='revisado') then raise exception 'autor não registrado';end if;
 if has_function_privilege('anon','public.clinica_registrar_tratamento_auditoria(uuid,uuid,uuid,text,uuid,text)','EXECUTE') then raise exception 'anon tem acesso';end if;
end$$;
-- Upgrade on a populated synthetic trail, exercising both API versions.
\ir ../../supabase/migrations/20261221141500_clinica_auditoria_prazo_interno.sql
create function public.test_auditoria_prazo(p_esperado uuid,p_prazo date,p_situacao text default 'em_tratamento')
returns uuid language sql security invoker as $$
 select public.clinica_registrar_tratamento_auditoria_v2('00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000031',p_esperado,p_situacao,'00000000-0000-0000-0000-000000000002','Prazo teste',p_prazo)
$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
do $$declare v uuid;c jsonb;begin
 v:=(public.test_auditoria_contexto()#>>'{atual,id}')::uuid;
 begin perform public.test_auditoria_prazo(v,date '2200-01-01');raise exception 'aceitou data inválida';exception when others then if sqlerrm<>'PRAZO_AUDITORIA_INVALIDO' then raise;end if;end;
 v:=public.test_auditoria_prazo(v,date '2026-12-30');
 c:=public.test_auditoria_contexto();
 if c#>>'{atual,dados,prazo_ate}' is distinct from '2026-12-30' then raise exception 'prazo não registrado';end if;
 if (select prazo_ate from public.clinica_auditoria_tratamentos_resumo_v2('00000000-0000-0000-0000-000000000011',array['00000000-0000-0000-0000-000000000031']::uuid[])) is distinct from '2026-12-30' then raise exception 'resumo v2 incorreto';end if;
 begin perform public.test_auditoria_prazo(null,date '2026-12-31');raise exception 'aceitou concorrência';exception when serialization_failure then null;end;
end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
do $$declare v uuid;c jsonb;begin
 v:=(public.test_auditoria_contexto()#>>'{atual,id}')::uuid;
 begin perform public.test_auditoria_prazo(v,date '2027-01-01');raise exception 'responsável mudou prazo';exception when insufficient_privilege then null;end;
 begin perform public.test_auditoria_prazo(v,null);raise exception 'responsável removeu prazo';exception when insufficient_privilege then null;end;
 -- Cliente anterior à migração mantém a data.
 v:=public.test_auditoria_salvar(v,'aguardando','00000000-0000-0000-0000-000000000002');
 if public.test_auditoria_contexto()#>>'{atual,dados,prazo_ate}' is distinct from '2026-12-30' then raise exception 'legado apagou prazo';end if;
 v:=public.test_auditoria_prazo(v,date '2026-12-30','revisado');
 if public.test_auditoria_contexto()#>>'{atual,dados,prazo_ate}' is distinct from '2026-12-30' then raise exception 'revisão apagou prazo';end if;
end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004',true);
do $$begin
 begin perform public.test_auditoria_prazo(null,date '2026-12-30');raise exception 'outro tenant escreveu prazo';exception when insufficient_privilege then null;end;
 begin perform public.clinica_auditoria_tratamentos_resumo_v2('00000000-0000-0000-0000-000000000011',array['00000000-0000-0000-0000-000000000031']::uuid[]);raise exception 'outro tenant consultou prazo';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
do $$declare v uuid;c jsonb;begin
 v:=(public.test_auditoria_contexto()#>>'{atual,id}')::uuid;
 v:=public.test_auditoria_prazo(v,null,'pendente');
 c:=public.test_auditoria_contexto();
 if c#>>'{atual,dados,prazo_ate}' is not null or c#>>'{atual,dados,prazo_anterior}' is distinct from '2026-12-30' then raise exception 'remoção sem histórico';end if;
 if jsonb_array_length(c->'historico')<>6 then raise exception 'histórico inesperado';end if;
end$$;
reset role;
do $$begin
 if has_function_privilege('anon','public.clinica_registrar_tratamento_auditoria_v2(uuid,uuid,uuid,text,uuid,text,date)','execute') or
 has_function_privilege('anon','clinica_auditoria_privado.registrar_tratamento(uuid,uuid,uuid,text,uuid,text,date,boolean)','execute') then raise exception 'grants inseguros';end if;
 if (select valor_total from public.clinica_guias_tiss where id='00000000-0000-0000-0000-000000000031')<>100 or
 (select count(*) from public.clinica_guia_eventos)<>6 then raise exception 'guias ou histórico alterados';end if;
end$$;
rollback;
select 'OK: tratamento, histórico, isolamento, concorrência e guia preservada' as resultado;
