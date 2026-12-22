-- One consistent, tenant-RLS-protected page across the hot inbox and archive
-- index. Archived payloads are subsequently read from the verified private gzip.
create or replace function public.medsync_tiss_monitor_history(
 p_tenant uuid,p_convenio uuid,p_from timestamptz,p_until timestamptz,p_limit integer default 500
) returns table(id uuid,recebido_em timestamptz,arquivo_historico boolean,mensagem jsonb)
language plpgsql stable security invoker set search_path=''
as $function$
begin
 if p_tenant is null or p_convenio is null or p_from is null or p_until is null
  or p_until<=p_from or p_until-p_from>interval '25 hours'
  or p_limit is null or p_limit not between 1 and 500
 then raise exception 'invalid_tiss_monitor_range'; end if;
 if public.check_tenant_access(p_tenant) is distinct from true then return; end if;
 return query
 with live as materialized (
  select m.id,m.recebido_em,false as arquivo_historico,
   jsonb_build_object('id',m.id,'tenant_id',m.tenant_id,'convenio_id',m.convenio_id,
    'tipo_mensagem',m.tipo_mensagem,'versao_tiss',m.versao_tiss,'numero_protocolo',m.numero_protocolo,
    'numero_demonstrativo',m.numero_demonstrativo,'status_processamento',m.status_processamento,
    'tentativas',m.tentativas,'recebido_em',m.recebido_em,'processado_em',m.processado_em,
    'erro_processamento',m.erro_processamento,'conciliacao_id',m.conciliacao_id,'metadata',m.metadata) mensagem
  from public.tiss_mensagens_recebidas m
  where m.tenant_id=p_tenant and m.convenio_id=p_convenio and m.recebido_em>=p_from and m.recebido_em<p_until
  order by m.recebido_em desc,m.id desc limit p_limit
 ), archived as materialized (
  select i.message_id id,i.recebido_em,true as arquivo_historico,null::jsonb mensagem
  from public.medsync_tiss_archive_items i
  where i.tenant_id=p_tenant and i.convenio_id=p_convenio and i.recebido_em>=p_from and i.recebido_em<p_until
    and i.arquivo_estado in ('movendo','arquivado')
    and not exists(select 1 from public.tiss_mensagens_recebidas m where m.id=i.message_id and m.tenant_id=p_tenant)
  order by i.recebido_em desc,i.message_id desc limit p_limit
 )
 select x.id,x.recebido_em,x.arquivo_historico,x.mensagem
 from (select * from live union all select * from archived) x
 order by x.recebido_em desc,x.id desc limit p_limit;
end;
$function$;
revoke all on function public.medsync_tiss_monitor_history(uuid,uuid,timestamptz,timestamptz,integer) from public,anon;
grant execute on function public.medsync_tiss_monitor_history(uuid,uuid,timestamptz,timestamptz,integer) to authenticated;
