-- Sessões compartilhadas: opção explícita para SP/SADT aberta, da mesma competência.
alter table public.clinica_agenda add column if not exists autorizacao_guia_compartilhada_id uuid references public.clinica_guias_tiss(id) on delete restrict;
alter table public.clinica_agenda add column if not exists autorizacao_item_compartilhado_id uuid references public.clinica_autorizacao_itens(id) on delete restrict;
create index if not exists idx_clinica_agenda_autorizacao_compartilhada on public.clinica_agenda(tenant_id,autorizacao_item_compartilhado_id) where autorizacao_item_compartilhado_id is not null;
create index if not exists idx_clinica_agenda_guia_compartilhada on public.clinica_agenda(tenant_id,autorizacao_guia_compartilhada_id) where autorizacao_guia_compartilhada_id is not null;

create or replace function private.clinica_reservas_autorizacao_sessao(p_tenant uuid,p_item uuid,p_excluir uuid default null)
returns bigint language sql stable security invoker set search_path='' as $fn$
 select count(*) from public.clinica_agenda a where a.tenant_id=p_tenant and a.autorizacao_item_compartilhado_id=p_item
 and a.id is distinct from p_excluir and a.status in ('agendado','confirmado','presente','atendido')
 and not exists(select 1 from public.clinica_procedimentos_executados pe join public.clinica_atendimentos atd on atd.id=pe.atendimento_id and atd.tenant_id=pe.tenant_id where atd.agenda_id=a.id and pe.tenant_id=a.tenant_id and pe.guia_id=a.autorizacao_guia_compartilhada_id and pe.guia_item_id is not null)
$fn$;

create or replace function private.clinica_data_autorizacao_sessao(p_auth public.clinica_autorizacoes_tiss)
returns date language sql stable security invoker set search_path='' as $fn$
 select case when (p_auth.resposta->>'data_autorizacao_informada') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then (p_auth.resposta->>'data_autorizacao_informada')::date
 when coalesce(p_auth.resposta->>'origem','')<>'manual' then (p_auth.respondido_em at time zone 'America/Sao_Paulo')::date else null end
$fn$;

-- Apenas guias e procedimentos autorizados com saldo real; nenhuma inferência de quantidade.
create or replace function public.clinica_listar_autorizacoes_sessao(p_tenant_id uuid,p_agenda_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $fn$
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
 and au.status='autorizada' and nullif(btrim(au.numero_guia_operadora),'') is not null and nullif(btrim(au.senha_autorizacao),'') is not null
 and private.clinica_data_autorizacao_sessao(au) <= (a.inicio at time zone 'America/Sao_Paulo')::date
 and (au.validade_senha is null or au.validade_senha >= (a.inicio at time zone 'America/Sao_Paulo')::date)
 and (ai.validade_ate is null or ai.validade_ate >= (a.inicio at time zone 'America/Sao_Paulo')::date)
 and ai.status in ('autorizado','parcial') and ai.codigo_tabela=a.codigo_tabela_previsto and ai.codigo_procedimento=a.codigo_tuss_previsto
 and ai.quantidade_autorizada-ai.quantidade_utilizada-private.clinica_reservas_autorizacao_sessao(a.tenant_id,ai.id,a.id)>=1
 and ai.quantidade_utilizada=(select coalesce(sum(i.quantidade),0) from public.clinica_guia_itens i join public.clinica_guias_tiss gg on gg.id=i.guia_id and gg.tenant_id=i.tenant_id where i.tenant_id=a.tenant_id and gg.status<>'cancelada' and i.metadata->>'autorizacao_status'='autorizado' and i.metadata->>'autorizacao_item_id'=ai.id::text)
 and not exists(select 1 from public.clinica_autorizacao_itens x where x.tenant_id=ai.tenant_id and x.autorizacao_id=ai.autorizacao_id and x.id<>ai.id and x.codigo_tabela=ai.codigo_tabela and x.codigo_procedimento=ai.codigo_procedimento and x.status in ('autorizado','parcial'))
 and not exists(select 1 from public.clinica_guias_tiss gg join public.clinica_autorizacoes_tiss aa on aa.id=gg.autorizacao_id and aa.tenant_id=gg.tenant_id where gg.tenant_id=g.tenant_id and gg.paciente_id=g.paciente_id and gg.beneficiario_id=g.beneficiario_id and gg.unidade_id=g.unidade_id and gg.convenio_id=g.convenio_id and gg.status<>'cancelada' and aa.id<>au.id and aa.numero_guia_operadora=au.numero_guia_operadora and aa.senha_autorizacao=au.senha_autorizacao)
$fn$;

create or replace function public.clinica_vincular_autorizacao_sessao(p_tenant_id uuid,p_agenda_id uuid,p_guia_id uuid,p_item_id uuid,p_aplicar_serie boolean default false)
returns jsonb language plpgsql security invoker set search_path='' as $fn$
declare v_agenda public.clinica_agenda%rowtype; v_id uuid; v_ids uuid[]; v_qtd int:=0; v_candidatos jsonb;
begin
 if auth.uid() is null then raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501'; end if;
 select * into v_agenda from public.clinica_agenda where tenant_id=p_tenant_id and id=p_agenda_id for update;
 if not found or v_agenda.status not in ('agendado','confirmado') or v_agenda.checkin_em is not null then raise exception 'SESSAO_NAO_EDITAVEL' using errcode='23514'; end if;
 if (p_guia_id is null) <> (p_item_id is null) then raise exception 'VINCULO_INCOMPLETO' using errcode='22023'; end if;
 v_ids:=array[p_agenda_id];
 if p_guia_id is not null and p_aplicar_serie and v_agenda.serie_id is not null then
  select array_agg(a.id order by a.inicio,a.id) into v_ids from public.clinica_agenda a where a.tenant_id=p_tenant_id and a.serie_id=v_agenda.serie_id and a.paciente_id=v_agenda.paciente_id and a.beneficiario_id=v_agenda.beneficiario_id and a.convenio_id=v_agenda.convenio_id and a.unidade_id=v_agenda.unidade_id and a.tipo='terapia' and a.codigo_tabela_previsto=v_agenda.codigo_tabela_previsto and a.codigo_tuss_previsto=v_agenda.codigo_tuss_previsto and a.status in ('agendado','confirmado') and a.checkin_em is null and a.autorizacao_guia_compartilhada_id is null and date_trunc('month',a.inicio at time zone 'America/Sao_Paulo')=date_trunc('month',v_agenda.inicio at time zone 'America/Sao_Paulo');
  v_ids:=array(select distinct id from unnest(coalesce(v_ids,array[]::uuid[])||array[p_agenda_id]) id order by id);
 end if;
 if cardinality(v_ids)>100 then raise exception 'MAXIMO_100_SESSOES_POR_VINCULO'; end if;
 -- Serialize operações que compartilham a mesma guia e o mesmo saldo.
 if p_guia_id is not null then
  perform 1 from public.clinica_guias_tiss where tenant_id=p_tenant_id and id=p_guia_id for update;
  perform 1 from public.clinica_autorizacao_itens where tenant_id=p_tenant_id and id=p_item_id for update;
 end if;
 foreach v_id in array v_ids loop
  perform 1 from public.clinica_agenda where tenant_id=p_tenant_id and id=v_id and status in ('agendado','confirmado') and checkin_em is null for update;
  if not found then raise exception 'SESSAO_ALTERADA_ATUALIZE' using errcode='23514'; end if;
  if p_item_id is not null then
   v_candidatos:=public.clinica_listar_autorizacoes_sessao(p_tenant_id,v_id);
   if not exists(select 1 from jsonb_array_elements(v_candidatos) c where c->>'guia_id'=p_guia_id::text and c->>'item_id'=p_item_id::text) then raise exception 'AUTORIZACAO_INCOMPATIVEL_OU_SALDO_INSUFICIENTE: nenhuma sessão foi alterada' using errcode='23514'; end if;
  end if;
  update public.clinica_agenda set autorizacao_guia_compartilhada_id=p_guia_id,autorizacao_item_compartilhado_id=p_item_id,updated_at=now() where tenant_id=p_tenant_id and id=v_id;
  v_qtd:=v_qtd+1;
 end loop;
 return jsonb_build_object('quantidade',v_qtd,'agendamento',(select to_jsonb(a) from public.clinica_agenda a where a.id=p_agenda_id and a.tenant_id=p_tenant_id));
end
$fn$;

-- Bloqueia mudança de escopo/CBO/procedimento depois de vincular. Desvincule antes do check-in.
create or replace function private.clinica_proteger_vinculo_sessao()
returns trigger language plpgsql security invoker set search_path='' as $fn$
begin
 if (new.autorizacao_guia_compartilhada_id is null) <> (new.autorizacao_item_compartilhado_id is null) then raise exception 'VINCULO_AUTORIZACAO_INCOMPLETO'; end if;
 if tg_op='UPDATE' and old.autorizacao_guia_compartilhada_id is not null then
  if (new.autorizacao_guia_compartilhada_id is distinct from old.autorizacao_guia_compartilhada_id or new.autorizacao_item_compartilhado_id is distinct from old.autorizacao_item_compartilhado_id) and (old.status not in ('agendado','confirmado') or old.checkin_em is not null) then raise exception 'VINCULO_AUTORIZACAO_JA_INICIADO'; end if;
  if new.autorizacao_guia_compartilhada_id is not null and (new.paciente_id is distinct from old.paciente_id or new.beneficiario_id is distinct from old.beneficiario_id or new.unidade_id is distinct from old.unidade_id or new.convenio_id is distinct from old.convenio_id or new.codigo_tuss_previsto is distinct from old.codigo_tuss_previsto or new.codigo_tabela_previsto is distinct from old.codigo_tabela_previsto or new.inicio is distinct from old.inicio or new.tipo is distinct from old.tipo or new.tiss_tipo_atendimento is distinct from old.tiss_tipo_atendimento or new.tiss_regime_atendimento is distinct from old.tiss_regime_atendimento or new.tiss_indicador_acidente is distinct from old.tiss_indicador_acidente) then raise exception 'DESVINCULE_AUTORIZACAO_ANTES_DE_ALTERAR_SESSAO'; end if;
 end if;
 if new.autorizacao_item_compartilhado_id is not null and (tg_op='INSERT' or new.autorizacao_item_compartilhado_id is distinct from old.autorizacao_item_compartilhado_id or new.autorizacao_guia_compartilhada_id is distinct from old.autorizacao_guia_compartilhada_id) then
  if tg_op='INSERT' then raise exception 'VINCULE_AUTORIZACAO_APOS_CRIAR_SESSAO'; end if;
  perform 1 from public.clinica_guias_tiss where tenant_id=new.tenant_id and id=new.autorizacao_guia_compartilhada_id for update;
  perform 1 from public.clinica_autorizacao_itens where tenant_id=new.tenant_id and id=new.autorizacao_item_compartilhado_id for update;
  if old.status not in ('agendado','confirmado') or old.checkin_em is not null or not exists(select 1 from jsonb_array_elements(public.clinica_listar_autorizacoes_sessao(new.tenant_id,new.id)) c where c->>'guia_id'=new.autorizacao_guia_compartilhada_id::text and c->>'item_id'=new.autorizacao_item_compartilhado_id::text) then raise exception 'AUTORIZACAO_INCOMPATIVEL_OU_SALDO_INSUFICIENTE'; end if;
 end if;
 return new;
end
$fn$;
drop trigger if exists trg_clinica_z_vinculo_autorizacao_sessao on public.clinica_agenda;
create trigger trg_clinica_z_vinculo_autorizacao_sessao before insert or update on public.clinica_agenda for each row execute function private.clinica_proteger_vinculo_sessao();

create or replace function private.clinica_proteger_saldo_reservado()
returns trigger language plpgsql security invoker set search_path='' as $fn$
declare v_reservas bigint;
begin
 v_reservas:=private.clinica_reservas_autorizacao_sessao(old.tenant_id,old.id);
 if v_reservas>0 and (new.quantidade_autorizada-new.quantidade_utilizada<v_reservas or new.status not in ('autorizado','parcial') or new.codigo_tabela is distinct from old.codigo_tabela or new.codigo_procedimento is distinct from old.codigo_procedimento or new.autorizacao_id is distinct from old.autorizacao_id) then raise exception 'SALDO_RESERVADO_PARA_SESSOES_AGENDADAS' using errcode='23514'; end if;
 return new;
end
$fn$;
drop trigger if exists trg_clinica_proteger_saldo_reservado on public.clinica_autorizacao_itens;
create trigger trg_clinica_proteger_saldo_reservado before update of quantidade_autorizada,quantidade_utilizada,status,codigo_tabela,codigo_procedimento,autorizacao_id on public.clinica_autorizacao_itens for each row execute function private.clinica_proteger_saldo_reservado();

create or replace function private.clinica_proteger_guia_compartilhada()
returns trigger language plpgsql security invoker set search_path='' as $fn$
begin
 if exists(select 1 from public.clinica_agenda a where a.tenant_id=old.tenant_id and a.autorizacao_guia_compartilhada_id=old.id and a.status in ('agendado','confirmado','presente','atendido')) then
  if new.autorizacao_id is distinct from old.autorizacao_id or new.paciente_id is distinct from old.paciente_id or new.beneficiario_id is distinct from old.beneficiario_id or new.unidade_id is distinct from old.unidade_id or new.convenio_id is distinct from old.convenio_id then raise exception 'GUIA_COM_SESSOES_VINCULADAS'; end if;
  if new.status is distinct from old.status and new.status not in ('rascunho','pendencia') and exists(select 1 from public.clinica_agenda a where a.tenant_id=old.tenant_id and a.autorizacao_guia_compartilhada_id=old.id and a.status in ('agendado','confirmado','presente','atendido') and private.clinica_reservas_autorizacao_sessao(a.tenant_id,a.autorizacao_item_compartilhado_id)>0) then raise exception 'GUIA_COM_SESSOES_RESERVADAS_PENDENTES: finalize ou desvincule as sessões futuras antes de liberar' using errcode='23514'; end if;
 end if;
 return new;
end
$fn$;
drop trigger if exists trg_clinica_proteger_guia_compartilhada on public.clinica_guias_tiss;
create trigger trg_clinica_proteger_guia_compartilhada before update of status,autorizacao_id,paciente_id,beneficiario_id,unidade_id,convenio_id on public.clinica_guias_tiss for each row execute function private.clinica_proteger_guia_compartilhada();

create or replace function private.clinica_materializar_sessao_compartilhada(p_tenant_id uuid,p_atendimento_id uuid)
returns public.clinica_guias_tiss language plpgsql security invoker set search_path='' as $fn$
declare
 v_at public.clinica_atendimentos%rowtype; v_ag public.clinica_agenda%rowtype; v_guia public.clinica_guias_tiss%rowtype;
 v_ai public.clinica_autorizacao_itens%rowtype; v_au public.clinica_autorizacoes_tiss%rowtype; v_proc public.clinica_procedimentos_executados%rowtype;
 v_prof public.clinica_profissionais%rowtype; v_item public.clinica_guia_itens%rowtype;
 v_prec jsonb; v_snapshot jsonb; v_meta jsonb; v_valor numeric; v_seq integer; v_data date; v_cbo text; v_espec jsonb;
begin
 if auth.uid() is null then raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501'; end if;
 select * into v_at from public.clinica_atendimentos where tenant_id=p_tenant_id and id=p_atendimento_id;
 select * into v_ag from public.clinica_agenda where tenant_id=p_tenant_id and id=v_at.agenda_id;
 if v_ag.autorizacao_guia_compartilhada_id is null or v_ag.status<>'atendido' then raise exception 'SESSAO_COMPARTILHADA_NAO_CONCLUIDA'; end if;
 select * into v_guia from public.clinica_guias_tiss where tenant_id=p_tenant_id and id=v_ag.autorizacao_guia_compartilhada_id for update;
 if not found or v_guia.paciente_id is distinct from v_at.paciente_id or v_guia.beneficiario_id is distinct from v_at.beneficiario_id or v_guia.unidade_id is distinct from v_at.unidade_id or v_guia.convenio_id is distinct from v_at.convenio_id or v_at.tipo_guia_tiss<>'SP_SADT' then raise exception 'GUIA_COMPARTILHADA_INCOMPATIVEL'; end if;
 if exists(select 1 from public.clinica_guias_tiss where tenant_id=p_tenant_id and atendimento_id=p_atendimento_id and status<>'cancelada') then raise exception 'ATENDIMENTO_JA_POSSUI_GUIA_INDIVIDUAL_CONFERIR'; end if;
 select * into v_proc from public.clinica_procedimentos_executados where tenant_id=p_tenant_id and id=v_ag.procedimento_executado_id and atendimento_id=p_atendimento_id for update;
 if not found or v_proc.status<>'executado' then raise exception 'SESSAO_SEM_PROCEDIMENTO_EXECUTADO'; end if;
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
$fn$;
CREATE OR REPLACE FUNCTION public.clinica_garantir_guia_faturamento(p_tenant_id uuid, p_atendimento_id uuid)
 RETURNS clinica_guias_tiss
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_atendimento public.clinica_atendimentos%rowtype;
  v_guia public.clinica_guias_tiss%rowtype;
  v_resolucao jsonb;
  v_versao_tiss text;
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id=(select auth.uid()) and p.tenant_id=p_tenant_id
      and coalesce(p.status,'ativo')='ativo'
  ) then
    raise exception 'USUARIO_SEM_ACESSO_A_ORGANIZACAO' using errcode='42501';
  end if;

  select * into v_atendimento
  from public.clinica_atendimentos a
  where a.id=p_atendimento_id and a.tenant_id=p_tenant_id;

  if not found then
    raise exception 'ATENDIMENTO_NAO_LOCALIZADO' using errcode='P0002';
  end if;
  if v_atendimento.convenio_id is null then
    raise exception 'ATENDIMENTO_SEM_CONVENIO'
      using errcode='23514',
            hint='Vincule um convênio ao atendimento antes de encaminhá-lo ao faturamento.';
  end if;

  if exists(select 1 from public.clinica_agenda a where a.tenant_id=p_tenant_id and a.id=v_atendimento.agenda_id and a.autorizacao_guia_compartilhada_id is not null) then
    return private.clinica_materializar_sessao_compartilhada(p_tenant_id,p_atendimento_id);
  end if;

  select * into v_guia
  from public.clinica_guias_tiss g
  where g.tenant_id=p_tenant_id and g.atendimento_id=p_atendimento_id
    and g.tipo_guia=v_atendimento.tipo_guia_tiss
  order by g.created_at desc limit 1;

  if not found then
    v_resolucao:=public.clinica_resolver_versao_tiss(
      p_tenant_id,v_atendimento.convenio_id,
      coalesce(v_atendimento.data_entrada::date,current_date)
    );
    v_versao_tiss:=nullif(btrim(coalesce(v_resolucao->>'versao_tiss','')),'');

    if v_versao_tiss is null then
      raise exception 'CONVENIO_SEM_VERSAO_TISS_VIGENTE'
        using errcode='23514',
              hint='Configure a versão TISS vigente do convênio para a data do atendimento.';
    end if;

    insert into public.clinica_guias_tiss (
      tenant_id,unidade_id,atendimento_id,paciente_id,beneficiario_id,
      convenio_id,profissional_id,tipo_guia,versao_tiss,status,campos_tiss
    ) values (
      p_tenant_id,v_atendimento.unidade_id,v_atendimento.id,
      v_atendimento.paciente_id,v_atendimento.beneficiario_id,
      v_atendimento.convenio_id,v_atendimento.profissional_id,
      v_atendimento.tipo_guia_tiss,v_versao_tiss,'rascunho',
      jsonb_build_object(
        'caraterAtendimento',v_atendimento.carater_atendimento,
        'indicacaoClinica',v_atendimento.indicacao_clinica,
        'tipoAtendimento',v_atendimento.tiss_tipo_atendimento,
        'indicadorAcidente',v_atendimento.tiss_indicador_acidente,
        'tipoConsulta',v_atendimento.tiss_tipo_consulta,
        'motivoEncerramento',v_atendimento.tiss_motivo_encerramento,
        'coberturaEspecial',v_atendimento.tiss_cobertura_especial,
        'regimeAtendimento',v_atendimento.tiss_regime_atendimento,
        'saudeOcupacional',v_atendimento.tiss_saude_ocupacional,
        'atendimentoRN',case when v_atendimento.atendimento_rn then 'S' else 'N' end
      )
    ) returning * into v_guia;
  end if;

  if v_guia.status in ('rascunho','pendencia') then
    perform private.clinica_materializar_procedimentos_executados(
      p_tenant_id,p_atendimento_id,v_guia.id
    );
    select * into v_guia
    from public.clinica_guias_tiss g
    where g.id=v_guia.id and g.tenant_id=p_tenant_id;
  end if;

  return v_guia;
end
$function$
;
CREATE OR REPLACE FUNCTION public.clinica_prontidao_antiglosa_ambulatorial(p_tenant_id uuid, p_atendimento_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_atendimento public.clinica_atendimentos%rowtype;
  v_beneficiario public.clinica_beneficiarios%rowtype;
  v_profissional public.clinica_profissionais%rowtype;
  v_unidade_cnes text;
  v_convenio_registro_ans text;
  v_autorizacao_status text;
  v_autorizacao_senha text;
  v_guia_id uuid;
  v_guia_status text;
  v_guia_versao text;
  v_itens jsonb := '[]'::jsonb;
  v_assinados integer := 0;
  v_pendencias jsonb := '[]'::jsonb;
begin
  select *
    into v_atendimento
    from public.clinica_atendimentos
   where id = p_atendimento_id
     and tenant_id = p_tenant_id;

  if not found then
    raise exception 'ATENDIMENTO_NAO_LOCALIZADO';
  end if;

  if v_atendimento.tipo_guia_tiss not in ('CONSULTA','SP_SADT','HONORARIO_INDIVIDUAL') then
    v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
      'codigo','ESCOPO_GUIA_INVALIDO',
      'grupo','Escopo ambulatorial',
      'mensagem','Tipo de guia incompatível com a Clínica ambulatorial.'
    ));
  end if;

  if v_atendimento.profissional_id is null then
    v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
      'codigo','PROFISSIONAL_AUSENTE','grupo','Cadastro prestador','mensagem','Profissional executante não informado.'
    ));
  else
    select * into v_profissional
      from public.clinica_profissionais
     where id = v_atendimento.profissional_id
       and tenant_id = p_tenant_id;

    if not found
       or nullif(btrim(coalesce(v_profissional.cbo,'')), '') is null
       or nullif(btrim(coalesce(v_profissional.conselho,'')), '') is null
       or nullif(btrim(coalesce(v_profissional.numero_conselho,'')), '') is null
       or nullif(btrim(coalesce(v_profissional.uf_conselho,'')), '') is null
       or not coalesce(v_profissional.habilitado_tiss, false) then
      v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
        'codigo','PROFISSIONAL_TISS_INCOMPLETO',
        'grupo','Cadastro prestador',
        'mensagem','Complete CBO, conselho, número/UF e habilitação TISS do profissional.'
      ));
    end if;
  end if;

  if v_atendimento.unidade_id is null then
    v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
      'codigo','UNIDADE_AUSENTE','grupo','Cadastro prestador','mensagem','Unidade prestadora não informada.'
    ));
  else
    select cnes into v_unidade_cnes
      from public.unidades
     where id = v_atendimento.unidade_id
       and tenant_id = p_tenant_id;

    if nullif(btrim(coalesce(v_unidade_cnes,'')), '') is null or v_unidade_cnes !~ '^[0-9]{7}$' then
      v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
        'codigo','CNES_INVALIDO','grupo','Cadastro prestador','mensagem','CNES da unidade deve ter 7 dígitos.'
      ));
    end if;
  end if;

  if v_atendimento.convenio_id is not null then
    select registro_ans into v_convenio_registro_ans
      from public.convenios
     where id = v_atendimento.convenio_id
       and tenant_id = p_tenant_id;

    if nullif(btrim(coalesce(v_convenio_registro_ans,'')), '') is null or v_convenio_registro_ans !~ '^[0-9]{6}$' then
      v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
        'codigo','REGISTRO_ANS_INVALIDO','grupo','Convênio / plano','mensagem','Registro ANS do convênio deve ter 6 dígitos.'
      ));
    end if;

    if v_atendimento.beneficiario_id is null then
      v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
        'codigo','BENEFICIARIO_AUSENTE','grupo','Beneficiário','mensagem','Carteirinha do beneficiário não vinculada.'
      ));
    else
      select * into v_beneficiario
        from public.clinica_beneficiarios
       where id = v_atendimento.beneficiario_id
         and tenant_id = p_tenant_id;

      if not found or nullif(btrim(coalesce(v_beneficiario.numero_carteira,'')), '') is null then
        v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
          'codigo','CARTEIRINHA_AUSENTE','grupo','Beneficiário','mensagem','Número da carteirinha não informado.'
        ));
      end if;

      if v_beneficiario.validade_carteira is not null and v_beneficiario.validade_carteira < current_date then
        v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
          'codigo','CARTEIRINHA_VENCIDA','grupo','Beneficiário','mensagem','Carteirinha do beneficiário está vencida.'
        ));
      end if;

      if coalesce(v_beneficiario.elegibilidade_status,'pendente') <> 'ativa' then
        v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
          'codigo','ELEGIBILIDADE_PENDENTE','grupo','Beneficiário','mensagem','Elegibilidade ainda não está confirmada como ativa.'
        ));
      end if;
    end if;
  end if;

  if v_atendimento.tipo_guia_tiss = 'SP_SADT'
     and nullif(btrim(coalesce(v_atendimento.indicacao_clinica,'')), '') is null then
    v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
      'codigo','INDICACAO_CLINICA_AUSENTE','grupo','Guia TISS','mensagem','Informe a indicação clínica do atendimento SP/SADT.'
    ));
  end if;

  select
    (select count(*)
       from public.clinica_prontuario_evolucoes e
      where e.tenant_id = p_tenant_id
        and e.atendimento_id = p_atendimento_id
        and e.assinado_em is not null)
    +
    (select count(*)
       from public.clinica_anamneses a
      where a.tenant_id = p_tenant_id
        and a.atendimento_id = p_atendimento_id
        and a.assinado_em is not null)
    into v_assinados;

  if v_assinados = 0 then
    v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
      'codigo','REGISTRO_CLINICO_NAO_ASSINADO','grupo','Prontuário','mensagem','Assine ao menos um registro clínico antes do faturamento.'
    ));
  end if;

  select a.status, a.senha_autorizacao
    into v_autorizacao_status, v_autorizacao_senha
    from public.clinica_autorizacoes_tiss a
   where a.tenant_id = p_tenant_id
     and a.atendimento_id = p_atendimento_id
   order by a.created_at desc
   limit 1;

  select g.id, g.status, g.versao_tiss
    into v_guia_id, v_guia_status, v_guia_versao
    from public.clinica_guias_tiss g
   where g.tenant_id = p_tenant_id
     and g.atendimento_id = p_atendimento_id
   order by g.created_at desc
   limit 1;

  if v_guia_id is null then
    select g.id,g.status,g.versao_tiss,au.status,au.senha_autorizacao into v_guia_id,v_guia_status,v_guia_versao,v_autorizacao_status,v_autorizacao_senha
    from public.clinica_agenda a join public.clinica_guias_tiss g on g.id=a.autorizacao_guia_compartilhada_id and g.tenant_id=a.tenant_id
    join public.clinica_autorizacoes_tiss au on au.id=g.autorizacao_id and au.tenant_id=g.tenant_id
    where a.id=v_atendimento.agenda_id and a.tenant_id=p_tenant_id;
  end if;

  if v_guia_id is not null then
    select coalesce(jsonb_agg(jsonb_build_object(
      'codigo_tabela', i.codigo_tabela,
      'codigo_procedimento', i.codigo_procedimento,
      'descricao', i.descricao,
      'quantidade', i.quantidade,
      'valor_unitario', i.valor_unitario,
      'valor_total', i.valor_total,
      'cbo', i.cbo
    ) order by i.sequencia), '[]'::jsonb)
      into v_itens
      from public.clinica_guia_itens i
     where i.tenant_id = p_tenant_id
       and i.guia_id = v_guia_id
       and (not exists(select 1 from public.clinica_agenda a where a.id=v_atendimento.agenda_id and a.tenant_id=p_tenant_id and a.autorizacao_guia_compartilhada_id=v_guia_id) or i.metadata->>'origem_atendimento_id'=p_atendimento_id::text);

    if jsonb_array_length(v_itens) = 0 then
      v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
        'codigo','GUIA_SEM_ITENS','grupo','Faturamento','mensagem','A guia criada ainda não possui procedimento TUSS faturável.'
      ));
    end if;
  else
    v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
      'codigo','GUIA_AINDA_NAO_GERADA','grupo','Faturamento','mensagem','A guia TISS ainda não foi gerada para conferência.'
    ));
  end if;

  return jsonb_build_object(
    'gerado_em', now(),
    'atendimento_id', v_atendimento.id,
    'tipo_guia_tiss', v_atendimento.tipo_guia_tiss,
    'indicacao_clinica', v_atendimento.indicacao_clinica,
    'beneficiario', jsonb_build_object(
      'id', v_atendimento.beneficiario_id,
      'numero_carteira', v_beneficiario.numero_carteira,
      'validade_carteira', v_beneficiario.validade_carteira,
      'elegibilidade_status', v_beneficiario.elegibilidade_status,
      'elegibilidade_protocolo', v_beneficiario.elegibilidade_protocolo
    ),
    'profissional', jsonb_build_object(
      'id', v_atendimento.profissional_id,
      'cbo', v_profissional.cbo,
      'conselho', v_profissional.conselho,
      'numero_conselho', v_profissional.numero_conselho,
      'uf_conselho', v_profissional.uf_conselho,
      'codigo_conselho_ans', v_profissional.codigo_conselho_ans
    ),
    'unidade', jsonb_build_object('id', v_atendimento.unidade_id, 'cnes', v_unidade_cnes),
    'convenio', jsonb_build_object('id', v_atendimento.convenio_id, 'registro_ans', v_convenio_registro_ans),
    'autorizacao', jsonb_build_object('status', v_autorizacao_status, 'senha', v_autorizacao_senha),
    'guia', jsonb_build_object('id', v_guia_id, 'status', v_guia_status, 'versao_tiss', v_guia_versao, 'itens', v_itens),
    'registros_clinicos_assinados', v_assinados,
    'pendencias', v_pendencias,
    'pronto_tiss', jsonb_array_length(v_pendencias) = 0
  );
end
$function$
;
revoke all on function public.clinica_listar_autorizacoes_sessao(uuid,uuid) from public,anon;
revoke all on function public.clinica_vincular_autorizacao_sessao(uuid,uuid,uuid,uuid,boolean) from public,anon;
grant execute on function public.clinica_listar_autorizacoes_sessao(uuid,uuid) to authenticated;
grant execute on function public.clinica_vincular_autorizacao_sessao(uuid,uuid,uuid,uuid,boolean) to authenticated;