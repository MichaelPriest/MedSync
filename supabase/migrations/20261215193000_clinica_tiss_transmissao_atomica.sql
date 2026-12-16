-- Clinical TISS: transaction boundary and protected uncertain submission.
-- Only service_role may claim/confirm after authenticated Edge authorization and XSD checks.
-- No operator calls or data changes occur on migration execution.

create or replace function public.clinica_guardar_lote_transmissao()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.metadata ? 'envio_webservice' and current_user <> 'service_role' then
      raise exception 'TENTATIVA_TISS_PROTEGIDA' using errcode='42501';
    end if;
    return new;
  end if;
  if tg_op = 'DELETE' then
    if old.metadata->'envio_webservice'->>'estado' = 'resultado_incerto' then
      raise exception 'LOTE_TRANSMISSAO_INCERTA' using errcode='23514';
    end if;
    return old;
  end if;
  if (old.metadata->'envio_webservice') is distinct from (new.metadata->'envio_webservice')
     and current_user <> 'service_role' then
    raise exception 'TENTATIVA_TISS_PROTEGIDA' using errcode='42501';
  end if;
  if old.metadata->'envio_webservice'->>'estado' = 'resultado_incerto' then
    if current_user <> 'service_role'
       or new.metadata->'envio_webservice'->>'estado' is distinct from 'recibo_validado'
       or new.metadata->'envio_webservice'->>'id' is distinct from old.metadata->'envio_webservice'->>'id'
       or new.status <> 'protocolado'
       or nullif(btrim(new.protocolo),'') is null
       or new.xml_enviado is distinct from old.xml_enviado
       or new.tenant_id is distinct from old.tenant_id
       or new.convenio_id is distinct from old.convenio_id
       or new.unidade_id is distinct from old.unidade_id
       or new.numero_lote is distinct from old.numero_lote
       or new.versao_tiss is distinct from old.versao_tiss
    then raise exception 'LOTE_TRANSMISSAO_INCERTA' using errcode='23514'; end if;
  end if;
  return new;
end;
$$;

drop trigger if exists clinica_guardar_lote_transmissao on public.clinica_lotes_tiss;
create trigger clinica_guardar_lote_transmissao before insert or update or delete on public.clinica_lotes_tiss
for each row execute function public.clinica_guardar_lote_transmissao();

-- Lock parent before composition changes. This also catches the existing
-- SECURITY DEFINER composition RPC and the direct portal/cancellation flows.
create or replace function public.clinica_guardar_composicao_transmissao()
returns trigger language plpgsql security invoker set search_path = ''
as $$
declare v_id uuid; v_estado text;
begin
  for v_id in select distinct x from unnest(
    case when tg_op='INSERT' then array[new.lote_id]
         when tg_op='DELETE' then array[old.lote_id]
         else array[old.lote_id,new.lote_id] end
  ) as t(x) order by x loop
    select l.metadata->'envio_webservice'->>'estado' into v_estado
      from public.clinica_lotes_tiss l where l.id=v_id for update;
    if v_estado='resultado_incerto' then
      raise exception 'LOTE_TRANSMISSAO_INCERTA' using errcode='23514';
    end if;
  end loop;
  if tg_op='DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists clinica_guardar_composicao_transmissao on public.clinica_lote_guias;
create trigger clinica_guardar_composicao_transmissao before insert or update or delete on public.clinica_lote_guias
for each row execute function public.clinica_guardar_composicao_transmissao();

create or replace function public.clinica_guardar_guia_transmissao()
returns trigger language plpgsql security invoker set search_path = ''
as $$
declare v_lote record;
begin
  for v_lote in
    select l.id,l.metadata->'envio_webservice'->>'estado' as estado
    from public.clinica_lotes_tiss l join public.clinica_lote_guias lg
      on lg.lote_id=l.id and lg.tenant_id=l.tenant_id
    where lg.guia_id=old.id and lg.tenant_id=old.tenant_id
      and l.status not in ('cancelado','rejeitado')
    order by l.id for key share of l
  loop
    if v_lote.estado='resultado_incerto' then
      raise exception 'GUIA_COM_TRANSMISSAO_INCERTA' using errcode='23514';
    end if;
  end loop;
  if tg_op='DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists clinica_guardar_guia_transmissao on public.clinica_guias_tiss;
create trigger clinica_guardar_guia_transmissao before update or delete on public.clinica_guias_tiss
for each row execute function public.clinica_guardar_guia_transmissao();

create or replace function public.clinica_iniciar_transmissao_tiss(
  p_tenant_id uuid,p_convenio_id uuid,p_lote_id uuid,p_updated_at timestamptz,
  p_xml text,p_hash text,p_guia_ids uuid[],p_guia_numeros text[],p_user_id uuid
) returns jsonb language plpgsql security invoker set search_path = ''
as $$
declare v_lote public.clinica_lotes_tiss%rowtype; v_ids uuid[]; v_attempt jsonb; v_count integer;
begin
  if current_user <> 'service_role' then raise exception 'ACESSO_RESTRITO' using errcode='42501'; end if;
  select * into v_lote from public.clinica_lotes_tiss
    where id=p_lote_id and tenant_id=p_tenant_id and convenio_id=p_convenio_id for update;
  if not found then raise exception 'LOTE_NAO_ENCONTRADO' using errcode='P0002'; end if;
  if v_lote.status not in ('rascunho','pronto_envio') or v_lote.protocolo is not null
     or v_lote.data_envio is not null or v_lote.portal_enviado_em is not null
     or v_lote.metadata->'envio_webservice'->>'estado'='resultado_incerto'
     or v_lote.updated_at is distinct from p_updated_at
     or nullif(btrim(p_xml),'') is null or v_lote.xml_enviado is distinct from p_xml
     or v_lote.metadata->>'simulacao_teste'='true' or v_lote.metadata->>'nao_enviar_a_operadora'='true'
     or p_hash is null or p_hash !~ '^[0-9a-f]{64}$' or p_user_id is null
  then raise exception 'LOTE_NAO_DISPONIVEL_PARA_ENVIO' using errcode='23514'; end if;

  select array_agg(lg.guia_id order by lg.guia_id) into v_ids
    from public.clinica_lote_guias lg where lg.lote_id=p_lote_id and lg.tenant_id=p_tenant_id;
  if coalesce(cardinality(v_ids),0)=0 or cardinality(v_ids)<>cardinality(p_guia_ids)
     or cardinality(v_ids)<>cardinality(p_guia_numeros)
     or v_ids is distinct from array(select u.id from unnest(p_guia_ids) as u(id) order by u.id)
     or cardinality(v_ids)<>v_lote.quantidade_guias
  then raise exception 'COMPOSICAO_LOTE_ALTERADA' using errcode='23514'; end if;

  perform 1 from public.clinica_guias_tiss g where g.id=any(v_ids) order by g.id for update;
  select count(*) into v_count
    from public.clinica_guias_tiss g join unnest(p_guia_ids,p_guia_numeros) as s(id,numero)
      on s.id=g.id and s.numero=g.numero_guia_prestador
    join public.clinica_atendimentos a on a.id=g.atendimento_id and a.tenant_id=g.tenant_id
    where g.tenant_id=p_tenant_id and g.convenio_id=p_convenio_id
      and g.unidade_id is not distinct from v_lote.unidade_id and g.versao_tiss=v_lote.versao_tiss
      and g.numero_lote=v_lote.numero_lote and g.status='em_lote'
      and nullif(btrim(g.numero_guia_prestador),'') is not null
      and g.protocolo is null
      and coalesce(a.metadata->>'simulacao_teste','false')<>'true'
      and coalesce(a.metadata->>'nao_enviar_a_operadora','false')<>'true';
  if v_count<>cardinality(v_ids) then raise exception 'GUIAS_INCOMPATIVEIS_OU_SIMULACAO' using errcode='23514'; end if;

  v_attempt:=jsonb_build_object('id',gen_random_uuid(),'estado','resultado_incerto',
    'iniciado_em',clock_timestamp(),'hash_xml',p_hash,'iniciado_por',p_user_id,'guia_ids',to_jsonb(v_ids));
  update public.clinica_lotes_tiss set metadata=jsonb_set(coalesce(metadata,'{}'::jsonb),'{envio_webservice}',v_attempt,true),
    updated_at=clock_timestamp() where id=v_lote.id and tenant_id=p_tenant_id;
  return v_attempt;
end;
$$;

create or replace function public.clinica_confirmar_transmissao_tiss(
  p_tenant_id uuid,p_convenio_id uuid,p_lote_id uuid,p_tentativa_id uuid,p_receipt_id uuid,
  p_receipt_hash text,p_protocolo text,p_recibo jsonb,p_user_id uuid,p_recuperado boolean default false
) returns jsonb language plpgsql security invoker set search_path = ''
as $$
declare v_lote public.clinica_lotes_tiss%rowtype; v_attempt jsonb; v_ids uuid[]; v_count integer;
begin
  if current_user <> 'service_role' then raise exception 'ACESSO_RESTRITO' using errcode='42501'; end if;
  select * into v_lote from public.clinica_lotes_tiss
    where id=p_lote_id and tenant_id=p_tenant_id and convenio_id=p_convenio_id for update;
  if not found then raise exception 'LOTE_NAO_ENCONTRADO' using errcode='P0002'; end if;
  v_attempt:=v_lote.metadata->'envio_webservice';
  if v_attempt->>'id' is distinct from p_tentativa_id::text or p_tentativa_id is null then
    raise exception 'TENTATIVA_TISS_DIVERGENTE' using errcode='23514';
  end if;
  if v_attempt->>'estado'='recibo_validado' and v_lote.protocolo=p_protocolo
      and v_lote.resposta_tiss->'recibo_lote'->>'mensagem_tiss_id'=p_receipt_id::text then
    return jsonb_build_object('id',v_lote.id,'protocolo',v_lote.protocolo,'status',v_lote.status,'ja_confirmado',true);
  end if;
  if v_attempt->>'estado' is distinct from 'resultado_incerto' or v_lote.status not in ('rascunho','pronto_envio')
     or v_lote.protocolo is not null or nullif(btrim(p_protocolo),'') is null or p_user_id is null
     or p_recibo->>'validado_xsd' is distinct from 'true'
     or p_recibo->>'protocolo' is distinct from p_protocolo
     or p_recibo->>'numero_lote' is distinct from v_lote.numero_lote
     or p_recibo->>'alteracao_financeira' is distinct from 'false'
  then raise exception 'RECIBO_TISS_INCOMPATIVEL' using errcode='23514'; end if;

  if not exists(select 1 from public.tiss_mensagens_recebidas m where m.id=p_receipt_id
      and m.tenant_id=p_tenant_id and m.convenio_id=p_convenio_id
      and m.hash_sha256=p_receipt_hash and m.versao_tiss=v_lote.versao_tiss
      and m.tipo_mensagem='RETORNO_TECNICO_INFORMATIVO' and m.numero_protocolo=p_protocolo
      and (nullif(m.metadata->>'clinica_lote_id','') is null or m.metadata->>'clinica_lote_id'=p_lote_id::text))
  then raise exception 'RECIBO_TISS_NAO_ARQUIVADO_OU_DIVERGENTE' using errcode='23514'; end if;

  select array_agg(lg.guia_id order by lg.guia_id) into v_ids from public.clinica_lote_guias lg
    where lg.lote_id=p_lote_id and lg.tenant_id=p_tenant_id;
  if coalesce(cardinality(v_ids),0)=0 or to_jsonb(v_ids) is distinct from v_attempt->'guia_ids'
     or p_recibo->>'quantidade_guias' is distinct from cardinality(v_ids)::text
  then raise exception 'COMPOSICAO_LOTE_DIVERGENTE' using errcode='23514'; end if;
  perform 1 from public.clinica_guias_tiss g where g.id=any(v_ids) order by g.id for update;
  if (select count(*) from public.clinica_guias_tiss g where g.id=any(v_ids) and g.tenant_id=p_tenant_id
      and g.convenio_id=p_convenio_id and g.unidade_id is not distinct from v_lote.unidade_id
      and g.numero_lote=v_lote.numero_lote and g.versao_tiss=v_lote.versao_tiss
      and g.status='em_lote' and g.protocolo is null)<>cardinality(v_ids)
  then raise exception 'GUIAS_LOTE_DIVERGENTES' using errcode='23514'; end if;

  -- Both updates commit together. If any guide fails, the attempt remains uncertain.
  update public.clinica_lotes_tiss set status='protocolado',protocolo=p_protocolo,
    data_envio=coalesce((v_attempt->>'iniciado_em')::timestamptz,clock_timestamp()),modo_envio='webservice',
    metadata=jsonb_set(metadata,'{envio_webservice}',v_attempt||jsonb_build_object(
      'estado','recibo_validado','protocolo',p_protocolo,'confirmado_em',clock_timestamp(),
      'confirmado_por',p_user_id,'recuperado_manualmente',p_recuperado),true),
    resposta_tiss=coalesce(resposta_tiss,'{}'::jsonb)||jsonb_build_object('recibo_lote',
      p_recibo||jsonb_build_object('mensagem_tiss_id',p_receipt_id),'protocolo',p_protocolo,'recebido_em',clock_timestamp()),
    updated_at=clock_timestamp() where id=p_lote_id and tenant_id=p_tenant_id;
  update public.clinica_guias_tiss set status='protocolada',protocolo=p_protocolo,
    xml_enviado=v_lote.xml_enviado,updated_at=clock_timestamp()
    where id=any(v_ids) and tenant_id=p_tenant_id and status='em_lote';
  get diagnostics v_count=row_count;
  if v_count<>cardinality(v_ids) then raise exception 'GUIAS_NAO_CONFIRMADAS' using errcode='23514'; end if;
  return jsonb_build_object('id',p_lote_id,'protocolo',p_protocolo,'status','protocolado','quantidade_guias',v_count);
end;
$$;

revoke all on function public.clinica_iniciar_transmissao_tiss(uuid,uuid,uuid,timestamptz,text,text,uuid[],text[],uuid) from public,anon,authenticated;
grant execute on function public.clinica_iniciar_transmissao_tiss(uuid,uuid,uuid,timestamptz,text,text,uuid[],text[],uuid) to service_role;
revoke all on function public.clinica_confirmar_transmissao_tiss(uuid,uuid,uuid,uuid,uuid,text,text,jsonb,uuid,boolean) from public,anon,authenticated;
grant execute on function public.clinica_confirmar_transmissao_tiss(uuid,uuid,uuid,uuid,uuid,text,text,jsonb,uuid,boolean) to service_role;
