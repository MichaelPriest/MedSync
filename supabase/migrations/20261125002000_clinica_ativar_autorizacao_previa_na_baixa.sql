-- Ativação operacional da autorização antecipada a partir de uma sessão real.
create or replace function public.clinica_opcoes_previas_baixa(p_tenant_id uuid,p_agenda_ids uuid[])
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare base public.clinica_agenda%rowtype; v_first uuid; v_count int; v_result jsonb;
begin
 if not exists(select 1 from public.profiles p where p.id=auth.uid() and p.tenant_id=p_tenant_id and coalesce(p.status,'ativo')='ativo' and (p.role='admin_grupo' or p.is_tenant_admin)) then raise exception 'ACESSO_RESTRITO_BAIXA' using errcode='42501';end if;
 if coalesce(cardinality(p_agenda_ids),0) not between 1 and 100 then return '[]'::jsonb;end if;
 select a.* into base from public.clinica_agenda a where a.tenant_id=p_tenant_id and a.id=any(p_agenda_ids) order by a.inicio,a.id limit 1;
 if base.id is null or base.serie_id is null or base.beneficiario_id is null or base.codigo_tuss_previsto is null or base.codigo_tabela_previsto is null then return '[]'::jsonb;end if;
 v_first:=base.id;
 select count(*) into v_count from public.clinica_agenda a where a.tenant_id=p_tenant_id and a.id=any(p_agenda_ids)
 and (a.serie_id,a.paciente_id,a.beneficiario_id,a.convenio_id,a.unidade_id,a.codigo_tabela_previsto,a.codigo_tuss_previsto) is not distinct from (base.serie_id,base.paciente_id,base.beneficiario_id,base.convenio_id,base.unidade_id,base.codigo_tabela_previsto,base.codigo_tuss_previsto)
 and a.tipo='terapia' and a.fim>a.inicio and a.fim<=now() and a.autorizacao_guia_compartilhada_id is null
 and date_trunc('month',a.inicio at time zone 'America/Sao_Paulo')=date_trunc('month',base.inicio at time zone 'America/Sao_Paulo')
 and ((a.id=v_first and a.status in ('agendado','confirmado','presente','atendido')) or (a.status in ('agendado','confirmado') and a.checkin_em is null and not exists(select 1 from public.clinica_atendimentos x where x.tenant_id=a.tenant_id and x.agenda_id=a.id)));
 if v_count<>cardinality(p_agenda_ids) then return '[]'::jsonb;end if;
 if exists(select 1 from public.clinica_atendimentos a join public.clinica_guias_tiss g on g.atendimento_id=a.id and g.tenant_id=a.tenant_id where a.tenant_id=p_tenant_id and a.agenda_id=v_first and (g.autorizacao_id is not null or g.status not in ('rascunho','pendencia') or g.numero_lote is not null or g.protocolo is not null or g.xml_enviado is not null or g.guia_conciliacao_id is not null)) then return '[]'::jsonb;end if;
 select coalesce(jsonb_agg(jsonb_build_object('previa_id',r.id,'numero_guia_operadora',r.numero_guia_operadora,'data_autorizacao',r.retorno_em,'validade_ate',r.validade_ate,'codigo_tabela',item->>'tabela','codigo',item->>'codigo','descricao',item->>'descricao','autorizadas',(item->>'concedida')::numeric,'utilizadas',0,'reservadas',0,'saldo',(item->>'concedida')::numeric,'novas',v_count) order by r.validade_ate,r.id),'[]'::jsonb)
 into v_result
 from public.clinica_autorizacoes_previas r cross join lateral jsonb_array_elements(r.itens) item
 where r.tenant_id=p_tenant_id and r.paciente_id=base.paciente_id and r.beneficiario_id=base.beneficiario_id and r.unidade_id=base.unidade_id and r.convenio_id=base.convenio_id and r.status='retorno_registrado' and r.autorizacao_tiss_id is null
 and nullif(btrim(r.senha_autorizacao),'') is not null and r.retorno_em is not null and r.validade_ate is not null
 and exists(select 1 from public.clinica_beneficiarios b where b.tenant_id=r.tenant_id and b.id=r.beneficiario_id and b.ativo)
 and not exists(select 1 from public.clinica_autorizacoes_previas next where next.anterior_id=r.id)
 and item->>'tabela'=base.codigo_tabela_previsto and item->>'codigo'=base.codigo_tuss_previsto and (item->>'concedida')::numeric>=v_count
 and not exists(select 1 from public.clinica_agenda a where a.tenant_id=p_tenant_id and a.id=any(p_agenda_ids) and ((a.inicio at time zone 'America/Sao_Paulo')::date<r.retorno_em or (a.inicio at time zone 'America/Sao_Paulo')::date>r.validade_ate))
 and not exists(select 1 from public.clinica_autorizacoes_tiss au join public.clinica_atendimentos atd on atd.id=au.atendimento_id and atd.tenant_id=au.tenant_id where au.tenant_id=r.tenant_id and atd.paciente_id=r.paciente_id and atd.beneficiario_id=r.beneficiario_id and atd.unidade_id=r.unidade_id and au.convenio_id=r.convenio_id and au.numero_guia_operadora=r.numero_guia_operadora and au.status<>'cancelada');
 return v_result;
end $$;
revoke all on function public.clinica_opcoes_previas_baixa(uuid,uuid[]) from public,anon;
grant execute on function public.clinica_opcoes_previas_baixa(uuid,uuid[]) to authenticated;

create or replace function public.clinica_baixa_sequencial_previa(p_tenant_id uuid,p_agenda_ids uuid[],p_previa_id uuid,p_confirmou_realizacao boolean default false)
returns jsonb language plpgsql security invoker set search_path='' as $$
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
 values(p_tenant_id,g.atendimento_id,r.convenio_id,r.numero_guia_operadora,r.senha_autorizacao,r.validade_ate,'autorizada',jsonb_build_object('origem','autorizacao_previa','previa_id',r.id,'solicitacao_id',r.solicitacao_id),jsonb_build_object('origem','manual','origem_registro','autorizacao_previa','previa_id',r.id,'data_autorizacao_informada',r.retorno_em,'protocolo',r.protocolo,'registrado_por',auth.uid(),'registrado_em',clock_timestamp()),r.solicitado_em::timestamp at time zone 'America/Sao_Paulo',r.retorno_em::timestamp at time zone 'America/Sao_Paulo') returning id into v_auth;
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
end $$;
revoke all on function public.clinica_baixa_sequencial_previa(uuid,uuid[],uuid,boolean) from public,anon;
grant execute on function public.clinica_baixa_sequencial_previa(uuid,uuid[],uuid,boolean) to authenticated;
