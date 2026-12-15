-- Preserve every accepted receipt. Only a verified, archived response can advance an operation.
create table public.clinica_tiss_operacao_recibos (
  id uuid primary key default gen_random_uuid(),
  operacao_id uuid not null references public.clinica_tiss_operacoes(id),
  mensagem_id uuid not null references public.tiss_mensagens_recebidas(id),
  tenant_id uuid not null references public.tenants(id),
  estado text not null check (estado in ('recebido','confirmado','pendente','nao_cancelado')),
  recibo jsonb not null,
  origem text not null check (origem in ('webservice','recuperacao_manual')),
  registrado_por uuid not null references auth.users(id),
  registrado_em timestamptz not null default now(),
  unique (operacao_id,mensagem_id),
  unique (mensagem_id)
);
alter table public.clinica_tiss_operacao_recibos enable row level security;
revoke all on public.clinica_tiss_operacao_recibos from public,anon,authenticated;
grant select,insert on public.clinica_tiss_operacao_recibos to service_role;

create or replace function public.clinica_confirmar_operacao_tiss(
 p_tenant_id uuid,p_convenio_id uuid,p_unidade_id uuid,p_guia_id uuid,p_operacao_id uuid,
 p_mensagem_id uuid,p_hash text,p_recibo jsonb,p_origem text,p_user_id uuid
) returns jsonb language plpgsql security invoker set search_path=''
as $$
declare v_op public.clinica_tiss_operacoes%rowtype; v_state text; v_existing record;
begin
 if current_user<>'service_role' then raise exception 'ACESSO_RESTRITO' using errcode='42501'; end if;
 select * into v_op from public.clinica_tiss_operacoes where id=p_operacao_id and tenant_id=p_tenant_id
   and convenio_id=p_convenio_id and unidade_id=p_unidade_id and guia_id=p_guia_id for update;
 if not found then raise exception 'OPERACAO_NAO_ENCONTRADA' using errcode='P0002'; end if;
 if p_recibo->>'validado_xsd' is distinct from 'true' or p_recibo->>'alteracao_financeira' is distinct from 'false'
   or p_user_id is null or coalesce(p_origem,'') not in ('webservice','recuperacao_manual')
 then raise exception 'RECIBO_INVALIDO' using errcode='23514'; end if;
 if v_op.servico='envio_documentos' then
   if p_recibo->>'recebido' is distinct from 'true'
     or p_recibo->>'numero_documento' is distinct from v_op.referencia->>'numero_documento'
     or nullif(btrim(p_recibo->>'protocolo_documento'),'') is null
   then raise exception 'RECIBO_DOCUMENTAL_DIVERGENTE' using errcode='23514'; end if;
   v_state:='recebido';
 else
   if coalesce(p_recibo->>'codigo','') not in ('1','2','3','4','5','6')
     or p_recibo->>'cancelamento_confirmado' is distinct from ((p_recibo->>'codigo'='1')::text)
     or p_recibo->>'pendente' is distinct from ((p_recibo->>'codigo'='4')::text)
   then raise exception 'RECIBO_CANCELAMENTO_DIVERGENTE' using errcode='23514'; end if;
   v_state:=case p_recibo->>'codigo' when '1' then 'confirmado' when '4' then 'pendente' else 'nao_cancelado' end;
 end if;
 if not exists(select 1 from public.tiss_mensagens_recebidas m where m.id=p_mensagem_id
   and m.tenant_id=p_tenant_id and m.convenio_id=p_convenio_id and m.versao_tiss=v_op.versao_tiss
   and m.hash_sha256=p_hash and m.tipo_mensagem='RETORNO_TECNICO_INFORMATIVO'
   and (m.metadata->>'operacao_clinica_id'=v_op.id::text))
 then raise exception 'RECIBO_NAO_ARQUIVADO_OU_DIVERGENTE' using errcode='23514'; end if;
 select r.estado,r.recibo into v_existing from public.clinica_tiss_operacao_recibos r
   where r.operacao_id=v_op.id and r.mensagem_id=p_mensagem_id;
 if found then
   if v_existing.recibo is distinct from p_recibo then raise exception 'RECIBO_DIVERGENTE' using errcode='23514'; end if;
   return jsonb_build_object('id',v_op.id,'estado',v_op.estado,'ja_registrado',true);
 end if;
 if v_op.estado not in ('resultado_incerto','pendente') then raise exception 'OPERACAO_FINALIZADA' using errcode='23514'; end if;
 insert into public.clinica_tiss_operacao_recibos(operacao_id,mensagem_id,tenant_id,estado,recibo,origem,registrado_por)
 values(v_op.id,p_mensagem_id,p_tenant_id,v_state,p_recibo,p_origem,p_user_id);
 update public.clinica_tiss_operacoes set estado=v_state,recibo=p_recibo,mensagem_id=p_mensagem_id,
   confirmado_em=clock_timestamp(),confirmado_por=p_user_id where id=v_op.id;
 return jsonb_build_object('id',v_op.id,'estado',v_state,'ja_registrado',false);
end;
$$;
revoke all on function public.clinica_confirmar_operacao_tiss(uuid,uuid,uuid,uuid,uuid,uuid,text,jsonb,text,uuid) from public,anon,authenticated;
grant execute on function public.clinica_confirmar_operacao_tiss(uuid,uuid,uuid,uuid,uuid,uuid,text,jsonb,text,uuid) to service_role;
