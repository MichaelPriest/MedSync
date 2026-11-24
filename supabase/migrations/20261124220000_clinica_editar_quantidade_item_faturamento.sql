-- Reprecificação transacional de lançamento manual, preservando a origem assistencial.
create or replace function public.clinica_editar_quantidade_item_faturamento(
 p_tenant_id uuid,p_guia_id uuid,p_item_id uuid,p_quantidade_anterior numeric,p_quantidade numeric,
 p_hora_final text,p_via_acesso text,p_tecnica_utilizada text,p_grau_participacao text,p_unidade_medida text
) returns jsonb language plpgsql security invoker set search_path='' as $fn$
declare
 v_guia public.clinica_guias_tiss%rowtype;
 v_item public.clinica_guia_itens%rowtype;
 v_auth public.clinica_autorizacao_itens%rowtype;
 v_header public.clinica_autorizacoes_tiss%rowtype;
 v_preco jsonb;
 v_unitario numeric;
 v_delta numeric;
 v_consumido numeric;
 v_meta jsonb;
 v_snapshot jsonb;
 v_result jsonb;
 v_contexto jsonb;
begin
 if auth.uid() is null then raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501'; end if;
 if p_quantidade is null or p_quantidade<=0 or p_quantidade>99999 then raise exception 'QUANTIDADE_INVALIDA' using errcode='22023'; end if;
 select * into v_guia from public.clinica_guias_tiss where id=p_guia_id and tenant_id=p_tenant_id for update;
 if not found then raise exception 'GUIA_NAO_LOCALIZADA' using errcode='42501'; end if;
 if v_guia.status not in ('rascunho','pendencia') or v_guia.numero_lote is not null or v_guia.protocolo is not null or v_guia.xml_enviado is not null or v_guia.guia_conciliacao_id is not null or exists(select 1 from public.clinica_lote_guias where tenant_id=p_tenant_id and guia_id=p_guia_id) then raise exception 'GUIA_FECHADA_EDICAO_BLOQUEADA' using errcode='23514'; end if;
 select * into v_item from public.clinica_guia_itens where id=p_item_id and guia_id=p_guia_id and tenant_id=p_tenant_id for update;
 if not found then raise exception 'ITEM_NAO_LOCALIZADO' using errcode='42501'; end if;
 if v_item.quantidade is distinct from p_quantidade_anterior then raise exception 'QUANTIDADE_ALTERADA_ATUALIZE_A_GUIA' using errcode='40001'; end if;
 if p_quantidade = v_item.quantidade then
   return public.clinica_editar_detalhes_item_faturamento(p_tenant_id,p_guia_id,p_item_id,p_hora_final,p_via_acesso,p_tecnica_utilizada,p_grau_participacao,p_unidade_medida);
 end if;
 -- Não mudar quantidade de procedimento realizado ou de cópia de guia consolidada.
 if v_item.metadata ? 'origem_item_guia_id' or coalesce(v_item.metadata->>'consolidacao_tiss','false')='true'
 or exists(select 1 from public.clinica_procedimentos_executados where tenant_id=p_tenant_id and guia_item_id=p_item_id)
 then raise exception 'ITEM_ASSISTENCIAL_OU_CONSOLIDADO_CORRIGIR_ORIGEM' using errcode='23514'; end if;
 if v_item.data_execucao is null or v_item.codigo_tabela !~ '^[0-9]{2}$' then raise exception 'ITEM_SEM_DADOS_PRECIFICACAO' using errcode='22023'; end if;
 v_meta:=coalesce(v_item.metadata,'{}'::jsonb);
 v_delta:=p_quantidade-v_item.quantidade;
 if v_meta->>'autorizacao_status'='autorizado' then
   select * into v_header from public.clinica_autorizacoes_tiss where tenant_id=p_tenant_id and id=v_guia.autorizacao_id for update;
   if not found or v_header.status<>'autorizada' then raise exception 'AUTORIZACAO_NAO_CONFIRMADA' using errcode='23514'; end if;
   select * into v_auth from public.clinica_autorizacao_itens where tenant_id=p_tenant_id and id=nullif(v_meta->>'autorizacao_item_id','')::uuid and autorizacao_id=v_header.id for update;
   if not found or v_auth.status not in ('autorizado','parcial') or v_auth.codigo_tabela is distinct from v_item.codigo_tabela or v_auth.codigo_procedimento is distinct from v_item.codigo_procedimento or v_auth.atendimento_id is distinct from v_guia.atendimento_id or (v_auth.validade_ate is not null and v_auth.validade_ate<(v_item.data_execucao at time zone 'America/Sao_Paulo')::date) or (v_header.validade_senha is not null and v_header.validade_senha<(v_item.data_execucao at time zone 'America/Sao_Paulo')::date) then raise exception 'AUTORIZACAO_DIVERGENTE_OU_VENCIDA' using errcode='23514'; end if;
   select coalesce(sum(i.quantidade),0) into v_consumido from public.clinica_guia_itens i join public.clinica_guias_tiss g on g.id=i.guia_id and g.tenant_id=i.tenant_id where i.tenant_id=p_tenant_id and g.status<>'cancelada' and i.metadata->>'autorizacao_status'='autorizado' and i.metadata->>'autorizacao_item_id'=v_auth.id::text;
   if v_consumido is distinct from v_auth.quantidade_utilizada then raise exception 'CONSUMO_AUTORIZACAO_DIVERGENTE_CONFERIR' using errcode='23514'; end if;
   if v_auth.quantidade_utilizada+v_delta<0 or v_auth.quantidade_utilizada+v_delta>v_auth.quantidade_autorizada then raise exception 'QUANTIDADE_EXCEDE_SALDO_AUTORIZADO' using errcode='23514'; end if;
 elsif v_item.tipo_lancamento='outra_despesa' and v_meta->>'autorizacao_status'='nao_aplicavel' and not (v_meta ? 'autorizacao_item_id') then
   null;
 else
   raise exception 'REGULARIZE_AUTORIZACAO_ANTES_DE_ALTERAR_QUANTIDADE' using errcode='23514';
 end if;
 v_contexto:=case when v_item.tipo_lancamento='outra_despesa' then jsonb_build_object('origem','lancamento_outra_despesa','tipo_lancamento','outra_despesa','tipo_despesa',v_item.tipo_despesa,'codigo_despesa',v_item.codigo_despesa,'unidade_medida',v_item.unidade_medida) else jsonb_build_object('origem','lancamento_guia','tipo_lancamento','procedimento') end;
 v_preco:=public.clinica_calcular_valor_procedimento(p_tenant_id,v_guia.convenio_id,v_guia.unidade_id,v_item.data_execucao,v_item.codigo_tabela::int,v_item.codigo_procedimento,p_quantidade,v_contexto);
 v_unitario:=nullif(v_preco->>'valor_unitario','')::numeric;
 if v_unitario is null or v_unitario<=0 then raise exception 'SEM_PRECO_CONTRATADO_VIGENTE' using errcode='22023'; end if;
 v_snapshot:=jsonb_build_object('contrato',v_preco->'contrato','tabela',v_preco->'tabela','item_origem',v_preco->'item','tuss',jsonb_build_object('tabela',v_item.codigo_tabela,'codigo',v_item.codigo_procedimento),'quantidade',p_quantidade,'valor_unitario_calculado',v_unitario,'valor_total_calculado',v_preco->'valor_total','componentes',v_preco->'componentes_unitarios','regras_aplicadas',coalesce(v_preco->'regras_aplicadas','[]'::jsonb),'precificado_em',clock_timestamp());
 if v_auth.id is not null then
   update public.clinica_autorizacao_itens set quantidade_utilizada=quantidade_utilizada+v_delta,updated_at=now() where tenant_id=p_tenant_id and id=v_auth.id returning * into v_auth;
   v_meta:=v_meta||jsonb_build_object('quantidade_autorizada',v_auth.quantidade_autorizada,'quantidade_utilizada',v_auth.quantidade_utilizada,'saldo_autorizado',v_auth.quantidade_autorizada-v_auth.quantidade_utilizada,'saldo_autorizado_depois',v_auth.quantidade_autorizada-v_auth.quantidade_utilizada);
 end if;
 update public.clinica_guia_itens set quantidade=p_quantidade,valor_unitario=v_unitario,
 metadata=v_meta||jsonb_build_object('precificacao_snapshot',v_snapshot,'precificacao',v_preco,'ultima_reprecificacao_em',clock_timestamp(),'ultima_reprecificacao_por',auth.uid(),'quantidade_anterior',v_item.quantidade,'valor_unitario_anterior',v_item.valor_unitario)
 where tenant_id=p_tenant_id and guia_id=p_guia_id and id=p_item_id;
 v_result:=public.clinica_editar_detalhes_item_faturamento(p_tenant_id,p_guia_id,p_item_id,p_hora_final,p_via_acesso,p_tecnica_utilizada,p_grau_participacao,p_unidade_medida);
 return v_result;
end
$fn$;
revoke all on function public.clinica_editar_quantidade_item_faturamento(uuid,uuid,uuid,numeric,numeric,text,text,text,text,text) from public,anon;
grant execute on function public.clinica_editar_quantidade_item_faturamento(uuid,uuid,uuid,numeric,numeric,text,text,text,text,text) to authenticated;