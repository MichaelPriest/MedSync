-- Edicao tecnica de lancamento em guia aberta; nao altera consumo de autorizacao ou precos.
create or replace function public.clinica_editar_detalhes_item_faturamento(
 p_tenant_id uuid,p_guia_id uuid,p_item_id uuid,p_hora_final text,p_via_acesso text,p_tecnica_utilizada text,p_grau_participacao text,p_unidade_medida text
) returns jsonb language plpgsql security invoker set search_path='' as $fn$
declare
 v_guia public.clinica_guias_tiss%rowtype;
 v_item public.clinica_guia_itens%rowtype;
 v_hora text:=nullif(btrim(coalesce(p_hora_final,'')),'');
begin
 if auth.uid() is null then raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501'; end if;
 select * into v_guia from public.clinica_guias_tiss where tenant_id=p_tenant_id and id=p_guia_id for update;
 if not found then raise exception 'GUIA_NAO_LOCALIZADA' using errcode='42501'; end if;
 if v_guia.status not in ('rascunho','pendencia') or v_guia.numero_lote is not null or v_guia.protocolo is not null or v_guia.xml_enviado is not null or v_guia.guia_conciliacao_id is not null
 or exists(select 1 from public.clinica_lote_guias lg where lg.tenant_id=p_tenant_id and lg.guia_id=p_guia_id)
 then raise exception 'GUIA_FECHADA_EDICAO_BLOQUEADA' using errcode='23514'; end if;
 select * into v_item from public.clinica_guia_itens where tenant_id=p_tenant_id and guia_id=p_guia_id and id=p_item_id for update;
 if not found then raise exception 'ITEM_NAO_LOCALIZADO' using errcode='42501'; end if;
 if v_hora is not null and v_hora !~ '^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$' then raise exception 'HORA_FINAL_INVALIDA' using errcode='22023'; end if;
 if v_item.tipo_lancamento='outra_despesa' then
   if p_unidade_medida is null or p_unidade_medida !~ '^0[0-6][0-9]$' or p_unidade_medida::int not between 1 and 61 then raise exception 'UNIDADE_MEDIDA_INVALIDA' using errcode='22023'; end if;
   -- A unidade pode determinar o preco contratado: preservar a unidade original.
   if p_unidade_medida is distinct from v_item.unidade_medida then raise exception 'ALTERACAO_UNIDADE_EXIGE_REPRECIFICACAO' using errcode='22023'; end if;
 end if;
 update public.clinica_guia_itens set
   via_acesso=case when v_item.tipo_lancamento='outra_despesa' then via_acesso else nullif(btrim(p_via_acesso),'') end,
   tecnica_utilizada=case when v_item.tipo_lancamento='outra_despesa' then tecnica_utilizada else nullif(btrim(p_tecnica_utilizada),'') end,
   metadata=coalesce(metadata,'{}'::jsonb)-'hora_final'-'grau_participacao' || jsonb_strip_nulls(jsonb_build_object('hora_final',v_hora,'grau_participacao',case when v_item.tipo_lancamento='outra_despesa' then v_item.metadata->>'grau_participacao' else nullif(btrim(p_grau_participacao),'') end))
      ||jsonb_build_object('ultima_edicao_faturamento_em',clock_timestamp(),'ultima_edicao_faturamento_por',auth.uid())
 where tenant_id=p_tenant_id and guia_id=p_guia_id and id=p_item_id returning * into v_item;
 return to_jsonb(v_item);
end
$fn$;
revoke all on function public.clinica_editar_detalhes_item_faturamento(uuid,uuid,uuid,text,text,text,text,text) from public, anon;
grant execute on function public.clinica_editar_detalhes_item_faturamento(uuid,uuid,uuid,text,text,text,text,text) to authenticated;