-- Preservar o retorno parcial; consumir somente itens positivos concedidos.
CREATE OR REPLACE FUNCTION public.clinica_baixa_sequencial_previa(p_tenant_id uuid, p_agenda_ids uuid[], p_previa_id uuid, p_confirmou_realizacao boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare r public.clinica_autorizacoes_previas%rowtype; a public.clinica_agenda%rowtype; g public.clinica_guias_tiss%rowtype; gi public.clinica_guia_itens%rowtype; v_auth uuid; v_item uuid; v_first jsonb; v_rest jsonb; v_seq int:=0; m jsonb; v_ids uuid[]; v_n int; v_res jsonb; v_qty numeric;
begin
 if not exists(select 1 from public.profiles p where p.id=auth.uid() and p.tenant_id=p_tenant_id and coalesce(p.status,'ativo')='ativo' and (p.role='admin_grupo' or p.is_tenant_admin)) then raise exception 'ACESSO_RESTRITO_BAIXA' using errcode='42501';end if;
 if p_confirmou_realizacao is distinct from true then raise exception 'CONFIRME_REALIZACAO_EFETIVA';end if;
 if coalesce(cardinality(p_agenda_ids),0) not between 1 and 100 or (select count(distinct id) from unnest(p_agenda_ids) id)<>cardinality(p_agenda_ids) then raise exception 'SELECIONE_1_A_100_SESSOES_DISTINTAS';end if;
 select * into r from public.clinica_autorizacoes_previas where tenant_id=p_tenant_id and id=p_previa_id;
 if not found then raise exception 'AUTORIZACAO_PREVIA_NAO_LOCALIZADA';end if;
 -- O mesmo lock do versionamento impede dupla ativação.
 perform pg_advisory_xact_lock(hashtextextended(r.tenant_id::text||':'||r.beneficiario_id::text,0));
 perform 1 from public.clinica_agenda where tenant_id=p_tenant_id and id=any(p_agenda_ids) order by id for update;
 get diagnostics v_n=row_count;
 if v_n<>cardinality(p_agenda_ids) or not exists(select 1 from jsonb_array_elements(public.clinica_opcoes_previas_baixa(p_tenant_id,p_agenda_ids)) c where c->>'previa_id'=r.id::text) then raise exception 'AUTORIZACAO_PREVIA_INCOMPATIVEL_VENCIDA_JA_VINCULADA_OU_SEM_SALDO';end if;
 select * into a from public.clinica_agenda where tenant_id=p_tenant_id and id=any(p_agenda_ids) order by inicio,id limit 1;
 -- O primeiro atendimento real forma a guia principal; nunca criar atendimento fictício.
 v_first:=public.clinica_baixa_sequencial_integrada(p_tenant_id,array[a.id],null,null,true);
 select * into g from public.clinica_guias_tiss where tenant_id=p_tenant_id and id=(v_first#>>'{guias,0,guiaId}')::uuid for update;
 if not found or g.autorizacao_id is not null or g.tipo_guia<>'SP_SADT' or g.status not in ('rascunho','pendencia') or g.numero_lote is not null or g.protocolo is not null or g.xml_enviado is not null or g.guia_conciliacao_id is not null or exists(select 1 from public.clinica_lote_guias lg where lg.tenant_id=p_tenant_id and lg.guia_id=g.id) then raise exception 'GUIA_PRINCIPAL_NAO_EDITAVEL_OU_JA_AUTORIZADA';end if;
 if (select count(*) from public.clinica_guia_itens i where i.tenant_id=p_tenant_id and i.guia_id=g.id)<>1 then raise exception 'GUIA_PRINCIPAL_COM_OUTROS_ITENS_CONFERIR';end if;
 select * into gi from public.clinica_guia_itens where tenant_id=p_tenant_id and guia_id=g.id;
 if gi.codigo_tabela is distinct from a.codigo_tabela_previsto or gi.codigo_procedimento is distinct from a.codigo_tuss_previsto or gi.quantidade<>1 or gi.metadata->>'autorizacao_status'='autorizado' then raise exception 'ITEM_PRINCIPAL_DIVERGENTE';end if;
 insert into public.clinica_autorizacoes_tiss(tenant_id,atendimento_id,convenio_id,numero_guia_operadora,senha_autorizacao,validade_senha,status,solicitacao,resposta,solicitado_em,respondido_em)
 values(p_tenant_id,g.atendimento_id,r.convenio_id,r.numero_guia_operadora,r.senha_autorizacao,r.validade_ate,case when exists(select 1 from jsonb_array_elements(r.itens) i where (i->>'concedida')::numeric<(i->>'solicitada')::numeric) then 'parcial' else 'autorizada' end,jsonb_build_object('origem','autorizacao_previa','previa_id',r.id,'solicitacao_id',r.solicitacao_id),jsonb_build_object('origem','manual','origem_registro','autorizacao_previa','previa_id',r.id,'data_autorizacao_informada',r.retorno_em,'protocolo',r.protocolo,'registrado_por',auth.uid(),'registrado_em',clock_timestamp()),r.solicitado_em::timestamp at time zone 'America/Sao_Paulo',r.retorno_em::timestamp at time zone 'America/Sao_Paulo') returning id into v_auth;
 update public.clinica_guias_tiss set autorizacao_id=v_auth,numero_guia_operadora=r.numero_guia_operadora,updated_at=clock_timestamp() where tenant_id=p_tenant_id and id=g.id;
 for m in select value from jsonb_array_elements(r.itens) loop
  v_seq:=v_seq+1;
  insert into public.clinica_autorizacao_itens(tenant_id,autorizacao_id,atendimento_id,sequencia,codigo_tabela,codigo_procedimento,descricao,quantidade_solicitada,quantidade_autorizada,quantidade_utilizada,status,validade_ate,created_by,metadata)
  values(p_tenant_id,v_auth,g.atendimento_id,v_seq,m->>'tabela',m->>'codigo',m->>'descricao',(m->>'solicitada')::numeric,(m->>'concedida')::numeric,0,case when (m->>'concedida')::numeric>0 then 'autorizado' else 'negado' end,r.validade_ate,auth.uid(),jsonb_build_object('origem','autorizacao_previa','previa_id',r.id));
 end loop;
 select i.id,i.quantidade_autorizada into v_item,v_qty from public.clinica_autorizacao_itens i where i.tenant_id=p_tenant_id and i.autorizacao_id=v_auth and i.codigo_tabela=gi.codigo_tabela and i.codigo_procedimento=gi.codigo_procedimento;
 v_res:=public.clinica_regularizar_item_guia_autorizacao(p_tenant_id,v_auth,gi.id,v_qty,'autorizado',r.validade_ate);
 if v_res->>'status'<>'autorizado' or (v_res->>'consumido_agora')::numeric<>1 or v_res#>>'{item_autorizacao,id}'<>v_item::text then raise exception 'PRIMEIRO_CONSUMO_NAO_CONFIRMADO';end if;
 insert into public.clinica_autorizacoes_previas(tenant_id,paciente_id,unidade_id,beneficiario_id,convenio_id,solicitacao_id,versao,anterior_id,renovacao_de_id,status,numero_guia_operadora,senha_autorizacao,protocolo,solicitado_em,retorno_em,validade_ate,itens,observacoes,autorizacao_tiss_id,created_by)
 values(r.tenant_id,r.paciente_id,r.unidade_id,r.beneficiario_id,r.convenio_id,r.solicitacao_id,r.versao+1,r.id,r.renovacao_de_id,'vinculada',r.numero_guia_operadora,r.senha_autorizacao,r.protocolo,r.solicitado_em,r.retorno_em,r.validade_ate,r.itens,r.observacoes,v_auth,auth.uid());
 v_ids:=array(select id from unnest(p_agenda_ids) id where id<>a.id);
 if cardinality(v_ids)>0 then v_rest:=public.clinica_baixa_sequencial_integrada(p_tenant_id,v_ids,g.id,v_item,true);else v_rest:=jsonb_build_object('guias','[]'::jsonb);end if;
 return jsonb_build_object('total',cardinality(p_agenda_ids),'processadas',cardinality(p_agenda_ids),'pendentesCobertura',0,'guias',jsonb_build_array(jsonb_build_object('id',a.id,'guiaId',g.id,'precisaConferencia',false,'compartilhada',true))||(v_rest->'guias'),'falhas','[]'::jsonb,'consolidacao',null,'consolidacaoErro',null,'autorizacaoAtivada',v_auth,'guiaPrincipal',g.numero_guia_prestador);
end $function$;

CREATE OR REPLACE FUNCTION public.clinica_listar_autorizacoes_sessao(p_tenant_id uuid, p_agenda_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select coalesce(jsonb_agg(jsonb_build_object('guia_id',g.id,'item_id',ai.id,'numero_guia_prestador',g.numero_guia_prestador,'numero_guia_operadora',au.numero_guia_operadora,'codigo_tabela',ai.codigo_tabela,'codigo',ai.codigo_procedimento,'autorizadas',ai.quantidade_autorizada,'utilizadas',ai.quantidade_utilizada,'reservadas',private.clinica_reservas_autorizacao_sessao(a.tenant_id,ai.id,a.id),'saldo',ai.quantidade_autorizada-ai.quantidade_utilizada-private.clinica_reservas_autorizacao_sessao(a.tenant_id,ai.id,a.id),'validade_ate',least(ai.validade_ate,au.validade_senha)) order by g.created_at,ai.id),'[]'::jsonb)
 from public.clinica_agenda a
 join public.clinica_guias_tiss g on g.tenant_id=a.tenant_id and g.paciente_id=a.paciente_id and g.beneficiario_id=a.beneficiario_id and g.convenio_id=a.convenio_id and g.unidade_id=a.unidade_id
 join public.clinica_atendimentos atd on atd.tenant_id=g.tenant_id and atd.id=g.atendimento_id
 join public.clinica_autorizacoes_tiss au on au.tenant_id=g.tenant_id and au.id=g.autorizacao_id and au.atendimento_id=g.atendimento_id
 join public.clinica_autorizacao_itens ai on ai.tenant_id=au.tenant_id and ai.autorizacao_id=au.id and ai.atendimento_id=au.atendimento_id
 where auth.uid() is not null and a.tenant_id=p_tenant_id and a.id=p_agenda_id and a.tipo='terapia'
 and g.tipo_guia='SP_SADT' and g.status in ('rascunho','pendencia') and g.numero_lote is null and g.protocolo is null and g.xml_enviado is null and g.guia_conciliacao_id is null
 and not exists(select 1 from public.clinica_lote_guias lg where lg.tenant_id=g.tenant_id and lg.guia_id=g.id)
 and date_trunc('month',atd.data_entrada at time zone 'America/Sao_Paulo')=date_trunc('month',a.inicio at time zone 'America/Sao_Paulo')
 and atd.agenda_id is distinct from a.id
 and g.campos_tiss->>'tipoAtendimento'=a.tiss_tipo_atendimento and g.campos_tiss->>'regimeAtendimento'=a.tiss_regime_atendimento and g.campos_tiss->>'indicadorAcidente'=a.tiss_indicador_acidente
 and au.status in ('autorizada','parcial') and nullif(btrim(au.numero_guia_operadora),'') is not null and nullif(btrim(au.senha_autorizacao),'') is not null
 and private.clinica_data_autorizacao_sessao(au) <= (a.inicio at time zone 'America/Sao_Paulo')::date
 and (au.validade_senha is null or au.validade_senha >= (a.inicio at time zone 'America/Sao_Paulo')::date)
 and (ai.validade_ate is null or ai.validade_ate >= (a.inicio at time zone 'America/Sao_Paulo')::date)
 and ai.status in ('autorizado','parcial') and ai.codigo_tabela=a.codigo_tabela_previsto and ai.codigo_procedimento=a.codigo_tuss_previsto
 and ai.quantidade_autorizada-ai.quantidade_utilizada-private.clinica_reservas_autorizacao_sessao(a.tenant_id,ai.id,a.id)>=1
 and ai.quantidade_utilizada=(select coalesce(sum(i.quantidade),0) from public.clinica_guia_itens i join public.clinica_guias_tiss gg on gg.id=i.guia_id and gg.tenant_id=i.tenant_id where i.tenant_id=a.tenant_id and gg.status<>'cancelada' and i.metadata->>'autorizacao_status'='autorizado' and i.metadata->>'autorizacao_item_id'=ai.id::text)
 and not exists(select 1 from public.clinica_autorizacao_itens x where x.tenant_id=ai.tenant_id and x.autorizacao_id=ai.autorizacao_id and x.id<>ai.id and x.codigo_tabela=ai.codigo_tabela and x.codigo_procedimento=ai.codigo_procedimento and x.status in ('autorizado','parcial'))
 and not exists(select 1 from public.clinica_guias_tiss gg join public.clinica_autorizacoes_tiss aa on aa.id=gg.autorizacao_id and aa.tenant_id=gg.tenant_id where gg.tenant_id=g.tenant_id and gg.paciente_id=g.paciente_id and gg.beneficiario_id=g.beneficiario_id and gg.unidade_id=g.unidade_id and gg.convenio_id=g.convenio_id and gg.status<>'cancelada' and aa.id<>au.id and aa.numero_guia_operadora=au.numero_guia_operadora and aa.senha_autorizacao=au.senha_autorizacao)
$function$;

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
 if v_au.id is null or v_au.status not in ('autorizada','parcial') or v_ai.id is null or v_ai.status not in ('autorizado','parcial') or v_ai.atendimento_id is distinct from v_guia.atendimento_id or v_ai.codigo_tabela is distinct from v_proc.codigo_tabela or v_ai.codigo_procedimento is distinct from v_proc.codigo_tuss or v_proc.quantidade<>1 or v_data is null or v_data>(now() at time zone 'America/Sao_Paulo')::date or v_data is distinct from (v_ag.inicio at time zone 'America/Sao_Paulo')::date or private.clinica_data_autorizacao_sessao(v_au) is null or v_data<private.clinica_data_autorizacao_sessao(v_au) or (v_ai.validade_ate is not null and v_data>v_ai.validade_ate) or (v_au.validade_senha is not null and v_data>v_au.validade_senha) or v_ai.quantidade_utilizada+1>v_ai.quantidade_autorizada then raise exception 'AUTORIZACAO_SESSAO_DIVERGENTE_OU_SEM_SALDO'; end if;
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
