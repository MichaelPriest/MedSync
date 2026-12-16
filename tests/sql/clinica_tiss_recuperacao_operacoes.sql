\set ON_ERROR_STOP on
\ir clinica_tiss_operacoes_eletronicas.sql
\ir ../../supabase/migrations/20261215203000_clinica_tiss_recuperacao_operacoes.sql
set role service_role;
insert into public.tiss_mensagens_recebidas(id,tenant_id,convenio_id,hash_sha256,versao_tiss,tipo_mensagem,metadata)
select ('00000000-0000-0000-0000-00000000005'||n)::uuid,o.tenant_id,o.convenio_id,repeat(n::text,64),o.versao_tiss,'RETORNO_TECNICO_INFORMATIVO',jsonb_build_object('operacao_clinica_id',o.id)
from generate_series(1,3) n join public.clinica_tiss_operacoes o on o.servico=case when n=1 then 'envio_documentos' else 'cancelamento_guia' end;
reset role;
create function public.test_op_receipt(p_service text,p_number integer,p_receipt jsonb,p_origin text default 'recuperacao_manual') returns jsonb language sql security invoker as $$
 select public.clinica_confirmar_operacao_tiss(o.tenant_id,o.convenio_id,o.unidade_id,o.guia_id,o.id,('00000000-0000-0000-0000-00000000005'||p_number)::uuid,repeat(p_number::text,64),p_receipt,p_origin,'00000000-0000-0000-0000-000000000099')
 from public.clinica_tiss_operacoes o where o.servico=p_service
$$;
set role authenticated;
do $$begin
 begin perform 1 from public.clinica_tiss_operacao_recibos; raise exception 'histórico exposto'; exception when insufficient_privilege then null; end;
end$$;
reset role;
set role service_role;
do $$
declare
 doc jsonb:='{"recebido":true,"numero_documento":"DOC1","protocolo_documento":"D-PROTO","validado_xsd":true,"alteracao_financeira":false}';
 pending jsonb:='{"codigo":"4","cancelamento_confirmado":false,"pendente":true,"validado_xsd":true,"alteracao_financeira":false}';
 confirmed jsonb:='{"codigo":"1","cancelamento_confirmado":true,"pendente":false,"validado_xsd":true,"alteracao_financeira":false}';
begin
 begin perform public.test_op_receipt('envio_documentos',2,doc);raise exception 'recibo de outra operação aceito';exception when check_violation then null;end;
 begin perform public.test_op_receipt('envio_documentos',1,doc||'{"numero_documento":"OUTRO"}');raise exception 'documento divergente aceito';exception when check_violation then null;end;
 if public.test_op_receipt('envio_documentos',1,doc)->>'estado'<>'recebido' then raise exception 'documento não recuperado';end if;
 if public.test_op_receipt('envio_documentos',1,doc)->>'ja_registrado'<>'true' then raise exception 'recibo não idempotente';end if;
 if public.test_op_receipt('cancelamento_guia',2,pending,'webservice')->>'estado'<>'pendente' then raise exception 'pendência não registrada';end if;
 if public.test_op_receipt('cancelamento_guia',3,confirmed)->>'estado'<>'confirmado' then raise exception 'cancelamento não confirmado';end if;
 if public.test_op_receipt('cancelamento_guia',2,pending)->>'estado'<>'confirmado' then raise exception 'estado terminal regrediu';end if;
 if (select count(*) from public.clinica_tiss_operacao_recibos)<>3 then raise exception 'histórico incompleto';end if;
 if (select count(*) from public.clinica_guias_tiss where status='protocolada')<>2 then raise exception 'guia alterada';end if;
end$$;
reset role;
select 'OK: recuperação, vinculação, idempotência, histórico, estado terminal e preservação da guia' as resultado;
