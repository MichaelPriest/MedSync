\set ON_ERROR_STOP on
-- Disposable PostgreSQL fixture; no production credentials or data.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create table public.clinica_lotes_tiss (
 id uuid primary key, tenant_id uuid not null, convenio_id uuid not null, unidade_id uuid,
 numero_lote text not null, versao_tiss text not null, status text not null, quantidade_guias integer not null,
 protocolo text, data_envio timestamptz, portal_enviado_em timestamptz, modo_envio text,
 xml_enviado text, metadata jsonb not null default '{}', resposta_tiss jsonb not null default '{}',
 updated_at timestamptz not null default now()
);
create table public.clinica_atendimentos(id uuid primary key,tenant_id uuid not null,metadata jsonb not null default '{}');
create table public.clinica_guias_tiss(
 id uuid primary key, tenant_id uuid not null, convenio_id uuid not null, unidade_id uuid,
 atendimento_id uuid not null references public.clinica_atendimentos, versao_tiss text not null,
 numero_guia_prestador text, numero_lote text, status text not null, protocolo text,
 xml_enviado text,updated_at timestamptz default now()
);
create table public.clinica_lote_guias(tenant_id uuid not null,lote_id uuid not null references public.clinica_lotes_tiss,guia_id uuid not null references public.clinica_guias_tiss,primary key(lote_id,guia_id));
create table public.tiss_mensagens_recebidas(id uuid primary key,tenant_id uuid not null,convenio_id uuid not null,hash_sha256 text,versao_tiss text,tipo_mensagem text,numero_protocolo text,metadata jsonb default '{}');
grant usage on schema public to authenticated,service_role;
grant select,insert,update,delete on all tables in schema public to authenticated,service_role;
\ir ../../supabase/migrations/20261215193000_clinica_tiss_transmissao_atomica.sql

insert into public.clinica_lotes_tiss(id,tenant_id,convenio_id,unidade_id,numero_lote,versao_tiss,status,quantidade_guias,xml_enviado)
values ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000012','00000000-0000-0000-0000-000000000013','L1','4.03.00','pronto_envio',2,'<lote/>');
insert into public.clinica_atendimentos(id,tenant_id) values
('00000000-0000-0000-0000-000000000021','00000000-0000-0000-0000-000000000011'),
('00000000-0000-0000-0000-000000000022','00000000-0000-0000-0000-000000000011');
insert into public.clinica_guias_tiss(id,tenant_id,convenio_id,unidade_id,atendimento_id,versao_tiss,numero_guia_prestador,numero_lote,status)
select ('00000000-0000-0000-0000-00000000003'||n)::uuid,'00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000012','00000000-0000-0000-0000-000000000013',('00000000-0000-0000-0000-00000000002'||n)::uuid,'4.03.00','G'||n,'L1','em_lote' from generate_series(1,2) n;
insert into public.clinica_lote_guias select tenant_id,'00000000-0000-0000-0000-000000000001',id from public.clinica_guias_tiss;
insert into public.tiss_mensagens_recebidas(id,tenant_id,convenio_id,hash_sha256,versao_tiss,tipo_mensagem,numero_protocolo,metadata)
values ('00000000-0000-0000-0000-000000000041','00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000012',repeat('b',64),'4.03.00','RETORNO_TECNICO_INFORMATIVO','P1','{"clinica_lote_id":"00000000-0000-0000-0000-000000000001"}');

-- Helpers exist only in this fixture, not in the migration.
create function public.test_claim(p_tenant uuid default '00000000-0000-0000-0000-000000000011') returns jsonb language sql security invoker as $$
 select public.clinica_iniciar_transmissao_tiss(p_tenant,'00000000-0000-0000-0000-000000000012','00000000-0000-0000-0000-000000000001',
 (select updated_at from public.clinica_lotes_tiss where numero_lote='L1'),'<lote/>',repeat('a',64),
 array['00000000-0000-0000-0000-000000000031','00000000-0000-0000-0000-000000000032']::uuid[],array['G1','G2'],'00000000-0000-0000-0000-000000000099')
$$;
create function public.test_confirm(p_hash text default repeat('b',64)) returns jsonb language sql security invoker as $$
 select public.clinica_confirmar_transmissao_tiss('00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000012',
 '00000000-0000-0000-0000-000000000001',(select (metadata->'envio_webservice'->>'id')::uuid from public.clinica_lotes_tiss where numero_lote='L1'),
 '00000000-0000-0000-0000-000000000041',p_hash,'P1',
 '{"validado_xsd":true,"protocolo":"P1","numero_lote":"L1","quantidade_guias":2,"alteracao_financeira":false}',
 '00000000-0000-0000-0000-000000000099',true)
$$;
set role authenticated;
do $$begin
 begin perform public.test_claim(); raise exception 'claim exposto ao cliente'; exception when insufficient_privilege then null; end;
end$$;
reset role;
set role service_role;
do $$begin
 begin perform public.test_claim('00000000-0000-0000-0000-000000000055'); raise exception 'escopo indevido'; exception when no_data_found then null; end;
 update public.clinica_atendimentos set metadata='{"simulacao_teste":true}' where id='00000000-0000-0000-0000-000000000021';
 begin perform public.test_claim(); raise exception 'simulação enviada'; exception when check_violation then null; end;
 update public.clinica_atendimentos set metadata='{}';
 if public.test_claim()->>'estado' <> 'resultado_incerto' then raise exception 'tentativa não registrada'; end if;
 begin perform public.test_claim(); raise exception 'reenvio permitido'; exception when check_violation then null; end;
 begin perform public.test_confirm(repeat('c',64)); raise exception 'recibo incorreto aceito'; exception when check_violation then null; end;
end$$;
reset role;
set role authenticated;
do $$begin
 begin update public.clinica_lotes_tiss set status='cancelado'; raise exception 'cancelamento indevido'; exception when check_violation then null; end;
 begin update public.clinica_lotes_tiss set metadata='{}'; raise exception 'marca apagada'; exception when insufficient_privilege then null; end;
 begin delete from public.clinica_lote_guias; raise exception 'composição alterada'; exception when check_violation then null; end;
 begin update public.clinica_guias_tiss set status='cancelada'; raise exception 'guia alterada'; exception when check_violation then null; end;
end$$;
reset role;
-- Force the second write to fail, proving the first one is rolled back.
alter table public.clinica_guias_tiss add constraint test_guide_failure check(status<>'protocolada');
set role service_role;
do $$begin
 begin perform public.test_confirm(); raise exception 'falha artificial não ocorreu'; exception when check_violation then null; end;
 if exists(select 1 from public.clinica_lotes_tiss where status<>'pronto_envio' or protocolo is not null or metadata->'envio_webservice'->>'estado'<>'resultado_incerto') then raise exception 'lote parcialmente confirmado'; end if;
 if exists(select 1 from public.clinica_guias_tiss where status<>'em_lote' or protocolo is not null) then raise exception 'guias parcialmente confirmadas'; end if;
end$$;
reset role;
alter table public.clinica_guias_tiss drop constraint test_guide_failure;
set role service_role;
do $$begin
 if public.test_confirm()->>'status'<>'protocolado' then raise exception 'confirmação falhou'; end if;
 if (select count(*) from public.clinica_guias_tiss where status='protocolada' and protocolo='P1')<>2 then raise exception 'guias não confirmadas'; end if;
 if not exists(select 1 from public.clinica_lotes_tiss where status='protocolado' and protocolo='P1' and metadata->'envio_webservice'->>'recuperado_manualmente'='true') then raise exception 'recuperação sem trilha'; end if;
 if public.test_confirm()->>'ja_confirmado'<>'true' then raise exception 'confirmação não idempotente'; end if;
end$$;
reset role;
select 'OK: privilégios, escopo, simulação, reenvio, imutabilidade, recibo, rollback, recuperação e idempotência' as resultado;
