\set ON_ERROR_STOP on
-- Reuse the isolated synthetic lot fixture, including roles and protocolled guides.
\ir clinica_tiss_transmissao_atomica.sql
create schema auth;
create table auth.users(id uuid primary key);
create table public.tenants(id uuid primary key);
create table public.convenios(id uuid primary key);
create table public.unidades(id uuid primary key);
insert into auth.users values('00000000-0000-0000-0000-000000000099');
insert into public.tenants values('00000000-0000-0000-0000-000000000011');
insert into public.convenios values('00000000-0000-0000-0000-000000000012');
insert into public.unidades values('00000000-0000-0000-0000-000000000013'),('00000000-0000-0000-0000-000000000014');
alter table public.clinica_guias_tiss add column numero_guia_operadora text;
\ir ../../supabase/migrations/20261215200000_clinica_tiss_operacoes_eletronicas.sql

create function public.test_clinical_operation(p_service text default 'envio_documentos',p_key text default repeat('a',64),p_endpoint text default repeat('d',64),p_ambiente text default 'PRODUCTION',p_unit uuid default '00000000-0000-0000-0000-000000000013') returns uuid language sql security invoker as $$
  select public.clinica_iniciar_operacao_tiss(
    '00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000012',p_unit,'00000000-0000-0000-0000-000000000031',
    (select updated_at from public.clinica_guias_tiss where numero_guia_prestador='G1'),
    p_service,p_ambiente,p_key,repeat('b',64),p_endpoint,'4.03.00','123456','{"natureza":"2","numero_guia_prestador":"G1","numero_documento":"DOC1"}','00000000-0000-0000-0000-000000000099')
$$;
set role authenticated;
do $$begin
 begin perform public.test_clinical_operation();raise exception 'RPC exposto';exception when insufficient_privilege then null;end;
 begin perform 1 from public.clinica_tiss_operacoes;raise exception 'histórico exposto';exception when insufficient_privilege then null;end;
end$$;
reset role;
set role service_role;
do $$begin
 begin perform public.test_clinical_operation();raise exception 'operação habilitada por padrão';exception when insufficient_privilege then null;end;
end$$;
insert into public.clinica_tiss_servicos_liberados(tenant_id,convenio_id,unidade_id,servico,ambiente,habilitado,hash_endpoint,atualizado_por)
select '00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000012','00000000-0000-0000-0000-000000000013',s,'PRODUCTION',true,repeat('d',64),'00000000-0000-0000-0000-000000000099'
from unnest(array['envio_documentos','cancelamento_guia']) s;
do $$begin
 begin perform public.test_clinical_operation(p_endpoint=>repeat('e',64));raise exception 'endpoint alterado aceito';exception when insufficient_privilege then null;end;
 begin perform public.test_clinical_operation(p_ambiente=>'HOMOLOG');raise exception 'ambiente indevido';exception when insufficient_privilege then null;end;
 begin perform public.test_clinical_operation(p_unit=>'00000000-0000-0000-0000-000000000014');raise exception 'unidade indevida';exception when insufficient_privilege then null;end;
 update public.clinica_atendimentos set metadata='{"simulacao_teste":true}' where id='00000000-0000-0000-0000-000000000021';
 begin perform public.test_clinical_operation();raise exception 'simulação aceita';exception when check_violation then null;end;
 update public.clinica_atendimentos set metadata='{}';
 if public.test_clinical_operation() is null then raise exception 'tentativa ausente';end if;
 begin perform public.test_clinical_operation();raise exception 'documento duplicado';exception when unique_violation then null;end;
 if public.test_clinical_operation('cancelamento_guia',repeat('c',64)) is null then raise exception 'cancelamento não registrado';end if;
 begin perform public.test_clinical_operation('cancelamento_guia',repeat('f',64));raise exception 'cancelamento incerto duplicado';exception when unique_violation then null;end;
 begin perform public.test_clinical_operation('envio_documentos',repeat('e',64));raise exception 'documento após cancelamento incerto';exception when unique_violation then null;end;
 if (select count(*) from public.clinica_tiss_operacoes where estado='resultado_incerto')<>2 then raise exception 'registro incorreto';end if;
 if (select count(*) from public.clinica_guias_tiss where status='protocolada')<>2 then raise exception 'cadastro alterado';end if;
end$$;
reset role;
select 'OK: opt-in, endpoint, ambiente, unidade, RLS/privilégios, simulação, duplicidade e preservação do cadastro' as resultado;
