\set ON_ERROR_STOP on
\ir clinica_tiss_recuperacao_operacoes.sql
-- Minimal schema for synthetic prior authorisation independent of an attendance.
create table public.clinica_beneficiarios(id uuid primary key,tenant_id uuid,paciente_id uuid,convenio_id uuid,unidade_id uuid,ativo boolean,numero_carteira text);
create table public.clinica_profissionais(id uuid primary key,tenant_id uuid,unidade_id uuid,ativo boolean,numero_conselho text,cbo text);
create table public.clinica_autorizacoes_previas(id uuid primary key,tenant_id uuid,convenio_id uuid,unidade_id uuid,paciente_id uuid,beneficiario_id uuid,solicitacao_id uuid,versao integer,status text,itens jsonb);
grant select,update on public.clinica_beneficiarios,public.clinica_profissionais,public.clinica_autorizacoes_previas to service_role;
insert into public.clinica_beneficiarios values('00000000-0000-0000-0000-000000000061','00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000062','00000000-0000-0000-0000-000000000012','00000000-0000-0000-0000-000000000013',true,'TESTE1');
insert into public.clinica_profissionais values('00000000-0000-0000-0000-000000000063','00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000013',true,'TESTE123','251510');
insert into public.clinica_autorizacoes_previas values('00000000-0000-0000-0000-000000000064','00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000012','00000000-0000-0000-0000-000000000013','00000000-0000-0000-0000-000000000062','00000000-0000-0000-0000-000000000061','00000000-0000-0000-0000-000000000065',1,'rascunho','[{"tabela":"22","codigo":"12345678","descricao":"Teste","solicitada":10,"concedida":0}]');
\ir ../../supabase/migrations/20261215210000_clinica_tiss_solicitacao_previa_eletronica.sql
create function public.test_prior_request(p_environment text default 'HOMOLOG',p_card text default 'TESTE1',p_endpoint text default 'https://example.invalid/tiss',p_unit uuid default '00000000-0000-0000-0000-000000000013') returns uuid language sql security invoker as $$
 select public.clinica_iniciar_solicitacao_previa_tiss('00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000012',p_unit,'00000000-0000-0000-0000-000000000064','00000000-0000-0000-0000-000000000063',p_environment,'4.03.00',p_endpoint,'TESTE0001','123456',repeat('a',64),jsonb_build_object('carteira',p_card,'itens','[{"tabela":"22","codigo":"12345678","descricao":"Teste","solicitada":10,"concedida":0}]'::jsonb),'00000000-0000-0000-0000-000000000099')
$$;
set role authenticated;
do $$begin
 begin perform 1 from public.clinica_tiss_autorizacao_envios;raise exception 'histórico exposto';exception when insufficient_privilege then null;end;
 begin perform public.test_prior_request();raise exception 'RPC exposto';exception when insufficient_privilege then null;end;
end$$;
reset role;
set role service_role;
do $$begin
 begin perform public.test_prior_request();raise exception 'endpoint liberado por padrão';exception when insufficient_privilege then null;end;
end$$;
insert into public.clinica_tiss_autorizacao_endpoints(tenant_id,convenio_id,unidade_id,ambiente,versao_tiss,endpoint,habilitado,atualizado_por) values('00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000012','00000000-0000-0000-0000-000000000013','HOMOLOG','4.03.00','https://example.invalid/tiss',true,'00000000-0000-0000-0000-000000000099');
do $$begin
 begin perform public.test_prior_request('PRODUCTION');raise exception 'produção habilitada indevidamente';exception when insufficient_privilege then null;end;
 begin perform public.test_prior_request(p_endpoint=>'https://other.invalid/tiss');raise exception 'endpoint divergente';exception when insufficient_privilege then null;end;
 begin perform public.test_prior_request(p_card=>'OUTRA');raise exception 'carteira divergente';exception when check_violation then null;end;
 update public.clinica_profissionais set ativo=false;
 begin perform public.test_prior_request();raise exception 'profissional inativo';exception when check_violation then null;end;
 update public.clinica_profissionais set ativo=true;
 if public.test_prior_request() is null then raise exception 'tentativa não registrada';end if;
 begin perform public.test_prior_request();raise exception 'duplicidade';exception when unique_violation then null;end;
 if (select count(*) from public.clinica_tiss_autorizacao_envios where estado='resultado_incerto')<>1 then raise exception 'histórico divergente';end if;
 if exists(select 1 from public.clinica_autorizacoes_previas where status<>'rascunho') then raise exception 'cadastro administrativo alterado';end if;
end$$;
reset role;
select 'OK: autorização prévia, escopo, endpoint, ambiente, profissional, beneficiário, tentativa única e rascunho preservado' as resultado;

\ir ../../supabase/migrations/20261215213000_clinica_tiss_monitoramento_autorizacoes.sql
set role authenticated;
do $$begin
 begin perform public.clinica_listar_monitoramento_previa_tiss();raise exception 'RPC de monitoramento exposto';exception when insufficient_privilege then null;end;
end$$;
reset role;
set role service_role;
do $$begin
 update public.clinica_tiss_autorizacao_envios set estado='solicitada';
 if exists(select 1 from public.clinica_listar_monitoramento_previa_tiss()) then raise exception 'monitoramento ativo sem liberação';end if;
 begin update public.clinica_tiss_autorizacao_endpoints set monitoramento_intervalo_minutos=1;raise exception 'intervalo inválido aceito';exception when check_violation then null;end;
 update public.clinica_tiss_autorizacao_endpoints set monitoramento_endpoint='https://example.invalid/status';
 if (select count(*) from public.clinica_listar_monitoramento_previa_tiss())<>1 then raise exception 'pendência elegível ausente';end if;
 update public.clinica_tiss_autorizacao_envios set monitoramento_proxima_consulta=now()+interval '1 hour';
 if exists(select 1 from public.clinica_listar_monitoramento_previa_tiss()) then raise exception 'consulta antecipada';end if;
 update public.clinica_tiss_autorizacao_envios set monitoramento_proxima_consulta=now(),estado='autorizada';
 if exists(select 1 from public.clinica_listar_monitoramento_previa_tiss()) then raise exception 'retorno conclusivo consultado';end if;
 update public.clinica_tiss_autorizacao_envios set estado='resultado_incerto';
 if exists(select 1 from public.clinica_listar_monitoramento_previa_tiss()) then raise exception 'tentativa incerta consultada automaticamente';end if;
 update public.clinica_tiss_autorizacao_envios set estado='solicitada';
 update public.clinica_tiss_autorizacao_endpoints set habilitado=false;
 if exists(select 1 from public.clinica_listar_monitoramento_previa_tiss()) then raise exception 'endpoint revogado consultado';end if;
end$$;
reset role;
select 'OK: monitoramento opt-in, intervalo, escopo, permissão e estados' as resultado;
