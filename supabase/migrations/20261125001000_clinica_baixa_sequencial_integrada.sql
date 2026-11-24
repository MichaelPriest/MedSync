-- Baixa em lote: saldo real, transação única e sem criar autorizações artificiais.
CREATE OR REPLACE FUNCTION private.clinica_materializar_sessao_compartilhada(p_tenant_id uuid, p_atendimento_id uuid)
 RETURNS clinica_guias_tiss
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 v_at public.clinica_atendimentos%rowtype; v_ag public.clinica_agenda%rowtype; v_guia public.clinica_guias_tiss%rowtype;
 v_ai public.clinica_autorizacao_itens%rowtype; v_au public.clinica_autorizacoes_tiss%rowtype; v_proc public.clinica_procedimentos_executados%rowtype;
 v_prof public.clinica_profissionais%rowtype; v_item public.clinica_guia_itens%rowtype;
 v_prec jsonb; v_snapshot jsonb; v_meta jsonb; v_valor numeric; v_seq integer; v_data date; v_cbo text; v_espec jsonb;
begin
 if auth.uid() is null or not exists(select 1 from public.profiles p where p.id=auth.uid() and p.tenant_id=p_tenant_id and coalesce(p.status,'ativo')='ativo') then raise exception 'USUARIO_SEM_ACESSO_A_ORGANIZACAO' using errcode='42501'; end if;
 select * into v_at from public.clinica_atendimentos where tenant_id=p_tenant_id and id=p_atendimento_id;
 select * into v_ag from public.clinica_agenda where tenant_id=p_tenant_id and id=v_at.agenda_id;
 if v_at.id is null or v_ag.id is null or v_ag.paciente_id is distinct from v_at.paciente_id or v_ag.beneficiario_id is distinct from v_at.beneficiario_id or v_ag.unidade_id is distinct from v_at.unidade_id or v_ag.convenio_id is distinct from v_at.convenio_id or v_ag.autorizacao_guia_compartilhada_id is null or v_ag.status<>'atendido' then raise exception 'SESSAO_COMPARTILHADA_NAO_CONCLUIDA'; end if;
 select * into v_guia from public.clinica_guias_tiss where tenant_id=p_tenant_id and id=v_ag.autorizacao_guia_compartilhada_id for update;
 if not found or v_guia.paciente_id is distinct from v_at.paciente_id or v_guia.beneficiario_id is distinct from v_at.beneficiario_id or v_guia.unidade_id is distinct from v_at.unidade_id or v_guia.convenio_id is distinct from v_at.convenio_id or v_at.tipo_guia_tiss<>'SP_SADT' then raise exception 'GUIA_COMPARTILHADA_INCOMPATIVEL'; end if;
 if exists(select 1 from public.clinica_guias_tiss where tenant_id=p_tenant_id and atendimento_id=p_atendimento_id and status<>'cancelada') then raise exception 'ATENDIMENTO_JA_POSSUI_GUIA_INDIVIDUAL_CONFERIR'; end if;
 select * into v_proc from public.clinica_procedimentos_executados where tenant_id=p_tenant_id and id=v_ag.procedimento_executado_id and atendimento_id=p_atendimento_id for update;
 if not found or v_proc.paciente_id is distinct from v_at.paciente_id or v_proc.status<>'executado' then raise exception 'SESSAO_SEM_PROCEDIMENTO_EXECUTADO'; end if;
 if exists(select 1 from public.clinica_procedimentos_executados where tenant_id=p_tenant_id and atendimento_id=p_atendimento_id and id<>v_proc.id and status='executado' and guia_item_id is null) then raise exception 'PROCEDIMENTOS_ADICIONAIS_EXIGEM_CONFERENCIA'; end if;
 if v_proc.guia_item_id is not null then
  if v_proc.guia_id=v_guia.id then return v_guia; end if;
  raise exception 'PROCEDIMENTO_JA_FATURADO_EM_OUTRA_GUIA';
 end if;
 if v_guia.status not in ('rascunho','pendencia') or v_guia.numero_lote is not null or v_guia.protocolo is not null or v_guia.xml_enviado is not null or v_guia.guia_conciliacao_id is not null or exists(select 1 from public.clinica_lote_guias where tenant_id=p_tenant_id and guia_id=v_guia.id) then raise exception 'GUIA_COMPARTILHADA_JA_FECHADA'; end if;
 select * into v_au from public.clinica_autorizacoes_tiss where tenant_id=p_tenant_id and id=v_guia.autorizacao_id for update;
 select * into v_ai from public.clinica_autorizacao_itens where tenant_id=p_tenant_id and id=v_ag.autorizacao_item_compartilhado_id and autorizacao_id=v_au.id for update;
 v_data:=(v_proc.executado_em at time zone 'America/Sao_Paulo')::date;
 if v_au.id is null or v_au.status<>'autorizada' or v_ai.id is null or v_ai.status not in ('autorizado','parcial') or v_ai.atendimento_id is distinct from v_guia.atendimento_id or v_ai.codigo_tabela is distinct from v_proc.codigo_tabela or v_ai.codigo_procedimento is distinct from v_proc.codigo_tuss or v_proc.quantidade<>1 or v_data is null or v_data>(now() at time zone 'America/Sao_Paulo')::date or v_data is distinct from (v_ag.inicio at time zone 'America/Sao_Paulo')::date or private.clinica_data_autorizacao_sessao(v_au) is null or v_data<private.clinica_data_autorizacao_sessao(v_au) or (v_ai.validade_ate is not null and v_data>v_ai.validade_ate) or (v_au.validade_senha is not null and v_data>v_au.validade_senha) or v_ai.quantidade_utilizada+1>v_ai.quantidade_autorizada then raise exception 'AUTORIZACAO_SESSAO_DIVERGENTE_OU_SEM_SALDO'; end if;
 if v_guia.campos_tiss->>'tipoAtendimento' is distinct from v_at.tiss_tipo_atendimento or v_guia.campos_tiss->>'regimeAtendimento' is distinct from v_at.tiss_regime_atendimento or v_guia.campos_tiss->>'indicadorAcidente' is distinct from v_at.tiss_indicador_acidente or v_guia.campos_tiss->>'caraterAtendimento' is distinct from v_at.carater_atendimento or v_guia.campos_tiss->>'atendimentoRN' is distinct from (case when v_at.atendimento_rn then 'S' else 'N' end) then raise exception 'CABECALHO_TISS_SESSAO_DIVERGENTE'; end if;
 if (public.clinica_resolver_versao_tiss(p_tenant_id,v_at.convenio_id,v_data)->>'versao_tiss') is distinct from v_guia.versao_tiss then raise exception 'VERSAO_TISS_SESSAO_DIVERGENTE'; end if;
 select * into v_prof from public.clinica_profissionais where tenant_id=p_tenant_id and id=v_proc.profissional_id;
 v_espec:=coalesce(v_proc.metadata->'especialidade_execucao','{}'::jsonb);
 v_cbo:=coalesce(nullif(v_proc.metadata->>'cbo_execucao',''),v_prof.cbo);
 if v_prof.id is null or nullif(btrim(v_prof.nome),'') is null or nullif(btrim(coalesce(v_espec->>'codigo_conselho_ans',v_prof.codigo_conselho_ans)),'') is null or nullif(btrim(coalesce(v_espec->>'numero_conselho',v_prof.numero_conselho)),'') is null or nullif(btrim(coalesce(v_espec->>'uf_conselho',v_prof.uf_conselho)),'') is null or nullif(btrim(v_cbo),'') is null or (nullif(btrim(v_prof.codigo_prestador),'') is null and length(regexp_replace(coalesce(v_prof.cpf,''),'[^0-9]','','g'))<>11) then raise exception 'PROFISSIONAL_SEM_IDENTIFICACAO_EQUIPESADT'; end if;
 v_prec:=public.clinica_calcular_valor_procedimento(p_tenant_id,v_guia.convenio_id,v_guia.unidade_id,v_proc.executado_em,v_proc.codigo_tabela::int,v_proc.codigo_tuss,1,jsonb_build_object('origem','lancamento_guia','tipo_lancamento','procedimento'));
 v_valor:=nullif(v_prec->>'valor_unitario','')::numeric;
 if v_valor is null or v_valor<=0 then raise exception 'SEM_PRECO_CONTRATADO_VIGENTE'; end if;
 v_snapshot:=jsonb_build_object('contrato',v_prec->'contrato','tabela',v_prec->'tabela','item_origem',v_prec->'item','tuss',jsonb_build_object('tabela',v_proc.codigo_tabela,'codigo',v_proc.codigo_tuss),'quantidade',1,'valor_unitario_calculado',v_valor,'valor_total_calculado',v_prec->'valor_total','componentes',v_prec->'componentes_unitarios','regras_aplicadas',coalesce(v_prec->'regras_aplicadas','[]'::jsonb),'precificado_em',clock_timestamp());
 v_meta:=jsonb_build_object('autorizacao_status','autorizado','autorizacao_id',v_au.id,'autorizacao_item_id',v_ai.id,'quantidade_autorizada',v_ai.quantidade_autorizada,'quantidade_utilizada',v_ai.quantidade_utilizada+1,'saldo_autorizado',v_ai.quantidade_autorizada-v_ai.quantidade_utilizada-1,'valor_origem','tabela_contratada','tipo_lancamento','procedimento','precificacao_snapshot',v_snapshot,'precificacao',v_prec,'origem_atendimento_id',v_at.id,'origem_agenda_id',v_ag.id,'sessao_autorizacao_compartilhada',true,'especialidade_execucao',v_espec,'hora_final',case when v_proc.fim_em is not null then to_char(v_proc.fim_em at time zone 'America/Sao_Paulo','HH24:MI') end,'grau_participacao',v_proc.grau_participacao);
 select coalesce(max(sequencia),0)+1 into v_seq from public.clinica_guia_itens where tenant_id=p_tenant_id and guia_id=v_guia.id;
 if v_seq>9999 then raise exception 'LIMITE_ITENS_GUIA_TISS'; end if;
 insert into public.clinica_guia_itens(tenant_id,guia_id,sequencia,codigo_tabela,codigo_procedimento,descricao,data_execucao,quantidade,valor_unitario,profissional_id,cbo,via_acesso,tecnica_utilizada,reducao_acrescimo,tipo_lancamento,metadata)
 values(p_tenant_id,v_guia.id,v_seq,v_proc.codigo_tabela,v_proc.codigo_tuss,coalesce(nullif(v_prec#>>'{item,descricao}',''),v_proc.descricao),v_proc.executado_em,1,v_valor,v_proc.profissional_id,v_cbo,v_proc.via_acesso,v_proc.tecnica_utilizada,coalesce(v_proc.reducao_acrescimo,1),'procedimento',v_meta) returning * into v_item;
 -- A reserva deixa de existir somente após a vinculação do procedimento à linha faturável.
 update public.clinica_procedimentos_executados set guia_id=v_guia.id,guia_item_id=v_item.id,materializado_em=now(),ultima_tentativa_materializacao_em=now(),materializacao_erro=null,metadata=coalesce(metadata,'{}'::jsonb)||jsonb_build_object('precificacao',v_prec,'autorizacao',jsonb_build_object('status','autorizado','item_id',v_ai.id)),updated_at=now() where tenant_id=p_tenant_id and id=v_proc.id;
 update public.clinica_autorizacao_itens set quantidade_utilizada=quantidade_utilizada+1,updated_at=now() where tenant_id=p_tenant_id and id=v_ai.id;
 -- O XML existente usa esta marcação para emitir equipeSadt de cada item.
 update public.clinica_guias_tiss set campos_tiss=coalesce(campos_tiss,'{}'::jsonb)||jsonb_build_object('consolidacaoAutorizacao',coalesce(campos_tiss->'consolidacaoAutorizacao','{}'::jsonb)||jsonb_build_object('modo','sessoes_vinculadas','dataAutorizacaoInformada',private.clinica_data_autorizacao_sessao(v_au),'numeroGuiaOperadora',v_au.numero_guia_operadora,'atualizadoEm',clock_timestamp())),updated_at=now() where tenant_id=p_tenant_id and id=v_guia.id returning * into v_guia;
 return v_guia;
end
$function$;
revoke all on function private.clinica_materializar_sessao_compartilhada(uuid,uuid) from public,anon;
grant execute on function private.clinica_materializar_sessao_compartilhada(uuid,uuid) to authenticated;

create or replace function public.clinica_opcoes_autorizacao_baixa(p_tenant_id uuid,p_agenda_ids uuid[])
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare v_count int; v_result jsonb;
begin
 if not exists(select 1 from public.profiles p where p.id=auth.uid() and p.tenant_id=p_tenant_id and coalesce(p.status,'ativo')='ativo' and (p.role='admin_grupo' or p.is_tenant_admin)) then raise exception 'ACESSO_RESTRITO_BAIXA' using errcode='42501';end if;
 if coalesce(cardinality(p_agenda_ids),0) not between 1 and 100 then return '[]'::jsonb; end if;
 select count(*) into v_count from public.clinica_agenda a where a.tenant_id=p_tenant_id and a.id=any(p_agenda_ids) and a.tipo='terapia' and a.status in ('agendado','confirmado','presente','atendido') and a.fim<=now();
 if v_count<>cardinality(p_agenda_ids) then return '[]'::jsonb;end if;
 with candidatos as (
 select a.id,a.autorizacao_item_compartilhado_id,c.value as item
 from public.clinica_agenda a cross join lateral jsonb_array_elements(public.clinica_listar_autorizacoes_sessao(p_tenant_id,a.id)) c(value)
 where a.tenant_id=p_tenant_id and a.id=any(p_agenda_ids)
 and ((a.autorizacao_item_compartilhado_id is null and a.status in ('agendado','confirmado') and a.checkin_em is null)
 or a.autorizacao_item_compartilhado_id::text=c.value->>'item_id')
 ), grupos as (
 select (item->>'guia_id')::uuid guia_id,(item->>'item_id')::uuid item_id,
 min((item->>'saldo')::numeric-case when autorizacao_item_compartilhado_id is not null then 1 else 0 end) saldo_livre,
 count(distinct id) sessoes,count(*) filter(where autorizacao_item_compartilhado_id is null) novas
 from candidatos group by 1,2
 )
 select coalesce(jsonb_agg(jsonb_build_object('guia_id',g.id,'item_id',i.id,'numero_guia_prestador',g.numero_guia_prestador,'numero_guia_operadora',au.numero_guia_operadora,'data_autorizacao',private.clinica_data_autorizacao_sessao(au),'validade_ate',least(i.validade_ate,au.validade_senha),'codigo_tabela',i.codigo_tabela,'codigo',i.codigo_procedimento,'descricao',i.descricao,'autorizadas',i.quantidade_autorizada,'utilizadas',i.quantidade_utilizada,'reservadas',private.clinica_reservas_autorizacao_sessao(p_tenant_id,i.id,null),'saldo',x.saldo_livre,'novas',x.novas) order by g.created_at,i.id),'[]'::jsonb)
 into v_result from grupos x join public.clinica_guias_tiss g on g.id=x.guia_id and g.tenant_id=p_tenant_id join public.clinica_autorizacao_itens i on i.id=x.item_id and i.tenant_id=p_tenant_id join public.clinica_autorizacoes_tiss au on au.id=g.autorizacao_id and au.tenant_id=p_tenant_id
 where x.sessoes=v_count and x.saldo_livre>=x.novas;
 return v_result;
end $$;
revoke all on function public.clinica_opcoes_autorizacao_baixa(uuid,uuid[]) from public,anon;
grant execute on function public.clinica_opcoes_autorizacao_baixa(uuid,uuid[]) to authenticated;

create or replace function public.clinica_baixa_sequencial_integrada(p_tenant_id uuid,p_agenda_ids uuid[],p_guia_id uuid default null,p_item_id uuid default null,p_confirmou_realizacao boolean default false)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare a public.clinica_agenda%rowtype; base public.clinica_agenda%rowtype; atd public.clinica_atendimentos%rowtype; g public.clinica_guias_tiss%rowtype; pe public.clinica_procedimentos_executados%rowtype; gi public.clinica_guia_itens%rowtype; v_n int; v_rows jsonb:='[]'::jsonb; v_pend int:=0; v_data date; v_now timestamptz:=clock_timestamp();
begin
 if not exists(select 1 from public.profiles p where p.id=auth.uid() and p.tenant_id=p_tenant_id and coalesce(p.status,'ativo')='ativo' and (p.role='admin_grupo' or p.is_tenant_admin)) then raise exception 'ACESSO_RESTRITO_BAIXA' using errcode='42501';end if;
 if p_confirmou_realizacao is distinct from true then raise exception 'CONFIRME_REALIZACAO_EFETIVA';end if;
 if coalesce(cardinality(p_agenda_ids),0) not between 1 and 100 or (select count(distinct id) from unnest(p_agenda_ids) id)<>cardinality(p_agenda_ids) then raise exception 'SELECIONE_1_A_100_SESSOES_DISTINTAS';end if;
 if (p_guia_id is null)<>(p_item_id is null) then raise exception 'VINCULO_INCOMPLETO';end if;
 perform 1 from public.clinica_agenda where tenant_id=p_tenant_id and id=any(p_agenda_ids) order by id for update;
 get diagnostics v_n=row_count;
 if v_n<>cardinality(p_agenda_ids) then raise exception 'SESSAO_NAO_LOCALIZADA';end if;
 select * into base from public.clinica_agenda where tenant_id=p_tenant_id and id=p_agenda_ids[1];
 for a in select * from public.clinica_agenda where tenant_id=p_tenant_id and id=any(p_agenda_ids) order by inicio,id loop
  if a.tipo<>'terapia' or a.serie_id is null or a.beneficiario_id is null or a.convenio_id is null or a.codigo_tuss_previsto is null or a.codigo_tabela_previsto is null or a.profissional_id is null or a.fim is null or a.fim<=a.inicio or a.fim>v_now or a.status not in ('agendado','confirmado','presente','atendido') or (a.serie_id,a.paciente_id,a.beneficiario_id,a.convenio_id,a.unidade_id,a.codigo_tabela_previsto,a.codigo_tuss_previsto) is distinct from (base.serie_id,base.paciente_id,base.beneficiario_id,base.convenio_id,base.unidade_id,base.codigo_tabela_previsto,base.codigo_tuss_previsto) or date_trunc('month',a.inicio at time zone 'America/Sao_Paulo')<>date_trunc('month',base.inicio at time zone 'America/Sao_Paulo') then raise exception 'SESSAO_INCOMPATIVEL_OU_FUTURA: %',a.id;end if;
  if a.autorizacao_guia_compartilhada_id is not null and (a.autorizacao_guia_compartilhada_id,a.autorizacao_item_compartilhado_id) is distinct from (p_guia_id,p_item_id) then raise exception 'SESSAO_JA_VINCULADA_A_OUTRA_AUTORIZACAO';end if;
 end loop;
 if p_guia_id is not null then
  perform 1 from public.clinica_guias_tiss where tenant_id=p_tenant_id and id=p_guia_id for update;
  perform 1 from public.clinica_autorizacao_itens where tenant_id=p_tenant_id and id=p_item_id for update;
  if not exists(select 1 from jsonb_array_elements(public.clinica_opcoes_autorizacao_baixa(p_tenant_id,p_agenda_ids)) c where c->>'guia_id'=p_guia_id::text and c->>'item_id'=p_item_id::text) then raise exception 'AUTORIZACAO_INCOMPATIVEL_OU_SEM_SALDO_PARA_TODA_SELECAO';end if;
  select private.clinica_data_autorizacao_sessao(au) into v_data from public.clinica_guias_tiss gg join public.clinica_autorizacoes_tiss au on au.id=gg.autorizacao_id and au.tenant_id=gg.tenant_id where gg.id=p_guia_id and gg.tenant_id=p_tenant_id;
  for a in select * from public.clinica_agenda where tenant_id=p_tenant_id and id=any(p_agenda_ids) order by id loop
   if a.autorizacao_guia_compartilhada_id is null then perform public.clinica_vincular_autorizacao_sessao(p_tenant_id,a.id,p_guia_id,p_item_id,false);end if;
  end loop;
 end if;
 for a in select * from public.clinica_agenda where tenant_id=p_tenant_id and id=any(p_agenda_ids) order by inicio,id loop
  if a.status='agendado' then update public.clinica_agenda set status='confirmado',confirmado_em=coalesce(confirmado_em,v_now),updated_at=v_now where tenant_id=p_tenant_id and id=a.id;end if;
  if a.status in ('agendado','confirmado') then perform public.clinica_checkin_agenda(p_tenant_id,a.id);end if;
  select * into atd from public.clinica_atendimentos where tenant_id=p_tenant_id and agenda_id=a.id for update;
  if not found or atd.status='cancelado' then raise exception 'ATENDIMENTO_NAO_LOCALIZADO_OU_CANCELADO: %',a.id;end if;
  if a.status<>'atendido' then
   if atd.status='aberto' then update public.clinica_atendimentos set data_entrada=a.inicio,metadata=coalesce(metadata,'{}'::jsonb)||jsonb_build_object('baixa_administrativa_tardia',true,'data_assistencial_declarada',a.inicio,'baixa_registrada_em',v_now,'baixa_registrada_por',auth.uid(),'origem_baixa','baixa_sequencial_integrada','autorizacao_data_informada',v_data),updated_at=v_now where id=atd.id and tenant_id=p_tenant_id;end if;
   update public.clinica_agenda set status='atendido',atendido_em=coalesce(atendido_em,v_now),updated_at=v_now where tenant_id=p_tenant_id and id=a.id;
  end if;
  g:=public.clinica_garantir_guia_faturamento(p_tenant_id,atd.id);
  select e.* into pe from public.clinica_agenda ag join public.clinica_procedimentos_executados e on e.id=ag.procedimento_executado_id and e.tenant_id=ag.tenant_id where ag.id=a.id and ag.tenant_id=p_tenant_id and e.atendimento_id=atd.id and e.status='executado';
  if not found or pe.guia_item_id is null or pe.guia_id is distinct from g.id or pe.codigo_tabela<>a.codigo_tabela_previsto or pe.codigo_tuss<>a.codigo_tuss_previsto or pe.quantidade<>1 then raise exception 'LANCAMENTO_NAO_CONFIRMADO: sessão % — %',a.id,coalesce(pe.materializacao_erro,'procedimento divergente');end if;
  select * into gi from public.clinica_guia_itens where tenant_id=p_tenant_id and guia_id=g.id and id=pe.guia_item_id;
  if not found or gi.quantidade<>1 then raise exception 'ITEM_FATURAMENTO_DIVERGENTE';end if;
  if p_guia_id is not null and (g.id<>p_guia_id or gi.metadata->>'autorizacao_item_id' is distinct from p_item_id::text or gi.metadata->>'autorizacao_status' is distinct from 'autorizado') then raise exception 'CONSUMO_AUTORIZACAO_NAO_CONFIRMADO';end if;
  if coalesce(gi.metadata->>'autorizacao_status','pendente')<>'autorizado' then v_pend:=v_pend+1;end if;
  v_rows:=v_rows||jsonb_build_array(jsonb_build_object('id',a.id,'guiaId',g.id,'precisaConferencia',coalesce(gi.metadata->>'autorizacao_status','pendente')<>'autorizado','compartilhada',p_guia_id is not null));
 end loop;
 return jsonb_build_object('total',cardinality(p_agenda_ids),'processadas',cardinality(p_agenda_ids),'pendentesCobertura',v_pend,'guias',v_rows,'falhas','[]'::jsonb,'consolidacao',null,'consolidacaoErro',null);
end $$;
revoke all on function public.clinica_baixa_sequencial_integrada(uuid,uuid[],uuid,uuid,boolean) from public,anon;
grant execute on function public.clinica_baixa_sequencial_integrada(uuid,uuid[],uuid,uuid,boolean) to authenticated;
