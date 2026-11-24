-- Especialidades do mesmo profissional e CBO por sessao. Não altera dados históricos.
alter table public.clinica_profissionais add column if not exists especialidades_adicionais jsonb not null default '[]'::jsonb;
alter table public.clinica_agenda add column if not exists cbo_atendimento text, add column if not exists especialidade_atendimento text, add column if not exists especialidade_snapshot jsonb;

create or replace function private.clinica_validar_especialidades_profissional()
returns trigger language plpgsql set search_path='' as $func$
declare
 v_espec jsonb;
 v_cbo text;
 v_label text;
 v_conselho text;
 v_numero text;
 v_uf text;
 v_cbo_lista text[]:=array[]::text[];
 v_saida jsonb:='[]'::jsonb;
begin
 if jsonb_typeof(new.especialidades_adicionais) is distinct from 'array' or jsonb_array_length(new.especialidades_adicionais)>30 then raise exception 'ESPECIALIDADES_ADICIONAIS_INVALIDAS' using errcode='22023'; end if;
 for v_espec in select value from jsonb_array_elements(new.especialidades_adicionais) loop
  v_cbo:=nullif(btrim(v_espec->>'cbo'),'');
  select d.display into v_label from public.ans_fhir_dominios_ativos d where d.tabela=24 and d.codigo=v_cbo and d.codigo<>'999999' limit 1;
  if not found or v_cbo=new.cbo or v_cbo=any(v_cbo_lista) then raise exception 'CBO_ADICIONAL_INVALIDO_OU_DUPLICADO' using errcode='22023'; end if;
  v_conselho:=nullif(btrim(v_espec->>'codigo_conselho_ans'),'');
  v_numero:=nullif(btrim(v_espec->>'numero_conselho'),'');
  v_uf:=upper(nullif(btrim(v_espec->>'uf_conselho'),''));
  if v_conselho is null or v_numero is null or v_numero !~ '^[0-9]+$' or v_uf is null or v_uf not in ('AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO') or not exists(select 1 from public.ans_fhir_dominios_ativos d where d.tabela=26 and d.codigo=v_conselho) then
    raise exception 'REGISTRO_PROFISSIONAL_DA_ESPECIALIDADE_INCOMPLETO' using errcode='22023';
  end if;
  v_cbo_lista:=array_append(v_cbo_lista,v_cbo);
  v_saida:=v_saida||jsonb_build_array(jsonb_build_object('cbo',v_cbo,'especialidade',v_label,'codigo_conselho_ans',v_conselho,'conselho',coalesce(nullif(btrim(v_espec->>'conselho'),''),v_conselho),'numero_conselho',v_numero,'uf_conselho',v_uf));
 end loop;
 new.especialidades_adicionais:=v_saida;
 return new;
end
$func$;
drop trigger if exists trg_clinica_especialidades_profissional on public.clinica_profissionais;
create trigger trg_clinica_especialidades_profissional before insert or update of especialidades_adicionais,cbo on public.clinica_profissionais for each row execute function private.clinica_validar_especialidades_profissional();

CREATE OR REPLACE FUNCTION private.clinica_codigo_agenda()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 v_mapa public.clinica_convenio_cbo_codigos%rowtype;
 v_cbo text;
 v_selecionado uuid:=new.codigo_convenio_cbo_id;
 v_quantidade integer;
 v_prof public.clinica_profissionais%rowtype;
 v_espec jsonb;
begin
 -- Se a ocupacao, operadora, unidade ou tipo mudar, nao reutilizar
 -- automaticamente uma regra escolhida para o contexto anterior.
 if tg_op='UPDATE' then
   if (new.profissional_id is distinct from old.profissional_id
      or new.convenio_id is distinct from old.convenio_id
      or new.unidade_id is distinct from old.unidade_id
      or new.tipo is distinct from old.tipo
      or new.cbo_atendimento is distinct from old.cbo_atendimento)
     and new.codigo_convenio_cbo_id is not distinct from old.codigo_convenio_cbo_id then
     v_selecionado:=null;
   end if;
 end if;
 new.codigo_cobranca_vinculo_id:=null;
 new.codigo_convenio_cbo_id:=null;
 new.codigo_tuss_previsto:=null;
 new.codigo_tabela_previsto:=null;
 new.descricao_procedimento_previsto:=null;
 if tg_op='UPDATE' then
   if old.status not in ('agendado','confirmado') or old.checkin_em is not null or old.atendido_em is not null then
     if new.cbo_atendimento is distinct from old.cbo_atendimento or new.profissional_id is distinct from old.profissional_id then raise exception 'ESPECIALIDADE_AGENDA_JA_INICIADA' using errcode='22023'; end if;
     new.especialidade_atendimento:=old.especialidade_atendimento;
     new.especialidade_snapshot:=old.especialidade_snapshot;
   elsif new.profissional_id is distinct from old.profissional_id and new.cbo_atendimento is not distinct from old.cbo_atendimento then
     new.cbo_atendimento:=null;
   end if;
 end if;
 if new.profissional_id is null then
   new.cbo_atendimento:=null; new.especialidade_atendimento:=null; new.especialidade_snapshot:=null; return new;
 end if;
 select p.* into v_prof from public.clinica_profissionais p where p.id=new.profissional_id and p.tenant_id=new.tenant_id and p.ativo=true;
 if not found then return new; end if;
 if new.cbo_atendimento is null and jsonb_array_length(v_prof.especialidades_adicionais)=0 then new.cbo_atendimento:=v_prof.cbo; end if;
 if new.cbo_atendimento is null then new.especialidade_atendimento:=null; new.especialidade_snapshot:=null; return new; end if;
 if new.cbo_atendimento=v_prof.cbo then
   v_espec:=jsonb_build_object('cbo',v_prof.cbo,'especialidade',v_prof.especialidade,'conselho',v_prof.conselho,'codigo_conselho_ans',v_prof.codigo_conselho_ans,'numero_conselho',v_prof.numero_conselho,'uf_conselho',v_prof.uf_conselho);
 else
   select value into v_espec from jsonb_array_elements(v_prof.especialidades_adicionais) where value->>'cbo'=new.cbo_atendimento;
   if not found then raise exception 'ESPECIALIDADE_NAO_CADASTRADA_PARA_PROFISSIONAL' using errcode='22023'; end if;
 end if;
 if tg_op='UPDATE' and old.especialidade_snapshot is not null and new.cbo_atendimento=old.cbo_atendimento and new.profissional_id=old.profissional_id and (old.status not in ('agendado','confirmado') or old.checkin_em is not null) then v_espec:=old.especialidade_snapshot; end if;
 new.especialidade_snapshot:=v_espec;
 new.especialidade_atendimento:=v_espec->>'especialidade';
 v_cbo:=new.cbo_atendimento;
 if new.convenio_id is null or v_cbo is null then return new; end if;

 if v_selecionado is not null then
   select m.* into v_mapa from public.clinica_convenio_cbo_codigos m
   where m.id=v_selecionado and m.tenant_id=new.tenant_id and m.convenio_id=new.convenio_id
     and m.cbo=v_cbo and m.tipo_agendamento=new.tipo and m.ativo=true
     and (m.unidade_id is null or m.unidade_id=new.unidade_id);
   if not found then
     raise exception 'REGRA_CBO_NAO_COMPATIVEL_COM_CONVENIO_UNIDADE_PROFISSIONAL'
       using errcode='22023';
   end if;
 else
   select count(*) into v_quantidade from public.clinica_convenio_cbo_codigos m
   where m.tenant_id=new.tenant_id and m.convenio_id=new.convenio_id and m.cbo=v_cbo
     and m.tipo_agendamento=new.tipo and m.ativo=true
     and (m.unidade_id is null or m.unidade_id=new.unidade_id);
   if v_quantidade=1 then
     select m.* into v_mapa from public.clinica_convenio_cbo_codigos m
     where m.tenant_id=new.tenant_id and m.convenio_id=new.convenio_id and m.cbo=v_cbo
       and m.tipo_agendamento=new.tipo and m.ativo=true
       and (m.unidade_id is null or m.unidade_id=new.unidade_id) limit 1;
   else
     return new;
   end if;
 end if;
 new.codigo_convenio_cbo_id:=v_mapa.id;
 new.codigo_tuss_previsto:=v_mapa.codigo_tuss;
 new.codigo_tabela_previsto:=v_mapa.codigo_tabela;
 new.descricao_procedimento_previsto:=v_mapa.descricao;
 return new;
end
$function$
;
DROP TRIGGER IF EXISTS trg_clinica_codigo_agenda ON public.clinica_agenda;
CREATE TRIGGER trg_clinica_codigo_agenda BEFORE INSERT OR UPDATE OF profissional_id, convenio_id, unidade_id, tipo, codigo_convenio_cbo_id, cbo_atendimento ON public.clinica_agenda FOR EACH ROW EXECUTE FUNCTION private.clinica_codigo_agenda();
create or replace function private.clinica_exigir_especialidade_checkin()
returns trigger language plpgsql set search_path='' as $func$
begin
 if new.profissional_id is not null and new.cbo_atendimento is null and (new.checkin_em is not null and old.checkin_em is null or new.status='atendido' and old.status is distinct from 'atendido') and exists(select 1 from public.clinica_profissionais p where p.id=new.profissional_id and p.tenant_id=new.tenant_id and jsonb_array_length(p.especialidades_adicionais)>0) then
   raise exception 'SELECIONE_ESPECIALIDADE_ANTES_DO_CHECKIN' using errcode='22023';
 end if;
 return new;
end
$func$;
drop trigger if exists trg_clinica_exigir_especialidade_checkin on public.clinica_agenda;
create trigger trg_clinica_exigir_especialidade_checkin before update of checkin_em,status on public.clinica_agenda for each row execute function private.clinica_exigir_especialidade_checkin();
CREATE OR REPLACE FUNCTION private.clinica_gerar_procedimento_ao_concluir_agenda()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 v_atendimento public.clinica_atendimentos%rowtype;
 v_mapa public.clinica_convenio_cbo_codigos%rowtype;
 v_cbo text;
 v_codigo text:=new.codigo_tuss_previsto;
 v_descricao text:=new.descricao_procedimento_previsto;
 v_vinculo uuid:=new.codigo_convenio_cbo_id;
 v_item_id uuid;
 v_tabela text:=coalesce(new.codigo_tabela_previsto,'22');
 v_candidatos integer;
begin
 if new.status is distinct from 'atendido'
    or old.status is not distinct from 'atendido' then return new; end if;
 if new.procedimento_executado_id is not null then return new; end if;
 if new.profissional_id is null or new.convenio_id is null then return new; end if;

 -- Agendamentos antigos também são contemplados caso o convênio+CBO
 -- seja parametrizado depois da criação e antes da conclusão.
 if v_codigo is null then
  select coalesce(new.cbo_atendimento,p.cbo) into v_cbo from public.clinica_profissionais p
  where p.id=new.profissional_id and p.tenant_id=new.tenant_id and p.ativo=true;
  if v_cbo is null then return new; end if;
  select count(*) into v_candidatos from public.clinica_convenio_cbo_codigos m
  where m.tenant_id=new.tenant_id and m.convenio_id=new.convenio_id
    and m.cbo=v_cbo and m.tipo_agendamento=new.tipo and m.ativo=true
    and (m.unidade_id=new.unidade_id or m.unidade_id is null);
  if v_candidatos > 1 then
    raise exception 'PROCEDIMENTO_CBO_AMBIGUO_SELECAO_OBRIGATORIA' using errcode='22023';
  end if;
  if v_candidatos = 0 then return new; end if;
  select m.* into v_mapa from public.clinica_convenio_cbo_codigos m
  where m.tenant_id=new.tenant_id and m.convenio_id=new.convenio_id
    and m.cbo=v_cbo and m.tipo_agendamento=new.tipo and m.ativo=true
    and (m.unidade_id=new.unidade_id or m.unidade_id is null) limit 1;
  v_codigo:=v_mapa.codigo_tuss;
  v_descricao:=v_mapa.descricao;
  v_vinculo:=v_mapa.id;
  v_tabela:=v_mapa.codigo_tabela;
  update public.clinica_agenda a
   set codigo_convenio_cbo_id=v_vinculo,
       codigo_cobranca_vinculo_id=null,
       codigo_tuss_previsto=v_codigo,
       codigo_tabela_previsto=v_tabela,
       descricao_procedimento_previsto=v_descricao
   where a.id=new.id and a.tenant_id=new.tenant_id;
 end if;

 select a.* into v_atendimento
 from public.clinica_atendimentos a
 where a.tenant_id=new.tenant_id and a.agenda_id=new.id
 limit 1 for update;
 if not found then
  raise exception 'REALIZE_CHECKIN_ANTES_DE_CONCLUIR' using errcode='23514';
 end if;
 if v_atendimento.status in ('cancelado','encerrado','pronto_faturar') then
  raise exception 'ATENDIMENTO_JA_FECHADO_REVISAR_FATURAMENTO' using errcode='23514';
 end if;

 -- Evitar cobrança duplicada caso o procedimento já tenha sido lançado manualmente.
 select p.id into v_item_id
 from public.clinica_procedimentos_executados p
 where p.tenant_id=new.tenant_id and p.atendimento_id=v_atendimento.id
   and p.codigo_tabela=v_tabela and p.codigo_tuss=v_codigo and p.status='executado'
 order by p.created_at limit 1;
 if v_item_id is null then
  -- A execução faturável usa exclusivamente a janela agendada, não a hora
  -- de conclusão/check-in nem o relógio do servidor.
  if new.fim is null or new.fim <= new.inicio then
    raise exception 'AGENDAMENTO_SEM_HORARIO_FINAL_VALIDO_PARA_LANCAMENTO'
      using errcode='22023';
  end if;
  insert into public.clinica_procedimentos_executados
    (tenant_id,atendimento_id,paciente_id,profissional_id,codigo_tabela,
     codigo_tuss,descricao,executado_em,fim_em,quantidade,status,created_by,metadata)
  values
    (new.tenant_id,v_atendimento.id,new.paciente_id,new.profissional_id,v_tabela,
     v_codigo,v_descricao,new.inicio,new.fim,1,'executado',auth.uid(),
     jsonb_build_object('origem','agenda_automatica','agenda_id',new.id,
       'convenio_cbo_regra_id',v_vinculo,'serie_id',new.serie_id,'especialidade_execucao',new.especialidade_snapshot,'cbo_execucao',new.cbo_atendimento))
  on conflict do nothing
  returning id into v_item_id;
  if v_item_id is null then
   select p.id into v_item_id from public.clinica_procedimentos_executados p
   where p.tenant_id=new.tenant_id
     and p.metadata->>'origem'='agenda_automatica'
     and p.metadata->>'agenda_id'=new.id::text limit 1;
  end if;
 end if;
 if v_item_id is not null then
  update public.clinica_agenda a
  set procedimento_executado_id=v_item_id,updated_at=now()
  where a.id=new.id and a.tenant_id=new.tenant_id;
 end if;
 return new;
end
$function$
;
CREATE OR REPLACE FUNCTION private.clinica_materializar_procedimentos_executados(p_tenant_id uuid, p_atendimento_id uuid, p_guia_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_guia public.clinica_guias_tiss%rowtype;
  v_timezone text:='America/Sao_Paulo';
  v_result jsonb;
  v_item_id uuid;
  v_materializados integer:=0;
  v_pendencias jsonb:='[]'::jsonb;
  r public.clinica_procedimentos_executados%rowtype;
begin
  select * into v_guia
  from public.clinica_guias_tiss g
  where g.id=p_guia_id and g.tenant_id=p_tenant_id
    and g.atendimento_id=p_atendimento_id
  for update;

  if not found then
    raise exception 'GUIA_NAO_LOCALIZADA_PARA_MATERIALIZACAO' using errcode='P0002';
  end if;

  if v_guia.status not in ('rascunho','pendencia') then
    return jsonb_build_object(
      'materializados',0,
      'pendencias',jsonb_build_array(jsonb_build_object(
        'codigo','GUIA_NAO_EDITAVEL',
        'mensagem','A guia já não aceita novos itens assistenciais.'
      ))
    );
  end if;

  select coalesce(
    (
      select c.timezone from public.clinica_configuracoes c
      where c.tenant_id=p_tenant_id and c.unidade_id=v_guia.unidade_id
        and nullif(btrim(coalesce(c.timezone,'')),'') is not null
      order by c.updated_at desc limit 1
    ),
    (
      select c.timezone from public.clinica_configuracoes c
      where c.tenant_id=p_tenant_id and c.unidade_id is null
        and nullif(btrim(coalesce(c.timezone,'')),'') is not null
      order by c.updated_at desc limit 1
    ),
    'America/Sao_Paulo'
  ) into v_timezone;

  if not exists (select 1 from pg_catalog.pg_timezone_names where name=v_timezone) then
    v_timezone:='America/Sao_Paulo';
  end if;

  for r in
    select * from public.clinica_procedimentos_executados p
    where p.tenant_id=p_tenant_id and p.atendimento_id=p_atendimento_id
      and p.status='executado' and p.guia_item_id is null
    order by p.executado_em,p.created_at,p.id
    for update
  loop
    begin
      v_result:=public.clinica_lancar_item_guia_tiss_completo(
        p_tenant_id,p_guia_id,coalesce(r.codigo_tabela,'22'),r.codigo_tuss,r.descricao,r.executado_em,
        r.quantidade,r.profissional_id,
        coalesce(nullif(r.metadata->>'cbo_execucao',''),(
          select nullif(btrim(coalesce(pr.cbo,'')),'')
          from public.clinica_profissionais pr
          where pr.id=r.profissional_id and pr.tenant_id=p_tenant_id
        )),
        r.via_acesso,r.tecnica_utilizada,r.reducao_acrescimo,
        case when r.fim_em is null then null
             else to_char(r.fim_em at time zone v_timezone,'HH24:MI') end,
        r.grau_participacao
      );

      v_item_id:=nullif(v_result #>> '{item,id}','')::uuid;
      if v_item_id is null then
        raise exception 'ITEM_GUIA_NAO_RETORNADO' using errcode='P0002';
      end if;

      if jsonb_typeof(r.metadata->'especialidade_execucao')='object' then
        update public.clinica_guia_itens gi set metadata=coalesce(gi.metadata,'{}'::jsonb)||jsonb_build_object('especialidade_execucao',r.metadata->'especialidade_execucao')
        where gi.id=v_item_id and gi.tenant_id=p_tenant_id and gi.guia_id=p_guia_id;
      end if;

      update public.clinica_procedimentos_executados p
         set guia_id=p_guia_id,
             guia_item_id=v_item_id,
             materializado_em=now(),
             ultima_tentativa_materializacao_em=now(),
             materializacao_erro=null,
             metadata=coalesce(p.metadata,'{}'::jsonb)
               || jsonb_build_object(
                 'precificacao',v_result->'precificacao',
                 'autorizacao',v_result->'autorizacao'
               ),
             updated_at=now()
       where p.id=r.id and p.tenant_id=p_tenant_id;

      v_materializados:=v_materializados+1;
    exception when others then
      update public.clinica_procedimentos_executados p
         set ultima_tentativa_materializacao_em=now(),
             materializacao_erro=sqlerrm,
             updated_at=now()
       where p.id=r.id and p.tenant_id=p_tenant_id;

      v_pendencias:=v_pendencias || jsonb_build_array(jsonb_build_object(
        'procedimento_executado_id',r.id,
        'codigo_tuss',r.codigo_tuss,
        'descricao',r.descricao,
        'erro',sqlerrm
      ));
    end;
  end loop;

  return jsonb_build_object('materializados',v_materializados,'pendencias',v_pendencias);
end
$function$
;
CREATE OR REPLACE FUNCTION private.clinica_copiar_cabecalho_tiss_da_agenda()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_agenda public.clinica_agenda%rowtype;
begin
  if new.agenda_id is null then return new; end if;
  select a.* into v_agenda from public.clinica_agenda a
  where a.id=new.agenda_id and a.tenant_id=new.tenant_id;
  if not found then return new; end if;

  if v_agenda.especialidade_snapshot is not null and new.profissional_id=v_agenda.profissional_id then
    new.metadata:=coalesce(new.metadata,'{}'::jsonb)||jsonb_build_object('especialidade_atendimento',v_agenda.especialidade_snapshot);
  end if;
  new.tiss_indicador_acidente := coalesce(
    nullif(new.tiss_indicador_acidente,''),v_agenda.tiss_indicador_acidente);
  new.tiss_regime_atendimento := coalesce(
    nullif(new.tiss_regime_atendimento,''),v_agenda.tiss_regime_atendimento);
  new.tiss_tipo_atendimento := coalesce(
    nullif(new.tiss_tipo_atendimento,''),v_agenda.tiss_tipo_atendimento);
  new.tiss_tipo_consulta := coalesce(
    nullif(new.tiss_tipo_consulta,''),v_agenda.tiss_tipo_consulta);
  return new;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.clinica_capturar_snapshot_regulatorio_guia()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_atendimento public.clinica_atendimentos%rowtype;
  v_paciente public.clinica_pacientes%rowtype;
  v_beneficiario public.clinica_beneficiarios%rowtype;
  v_profissional public.clinica_profissionais%rowtype;
  v_unidade public.unidades%rowtype;
  v_convenio public.convenios%rowtype;
  v_snapshot jsonb;
  v_capturado_em timestamptz := clock_timestamp();
  v_cnes_valido boolean := false;
  v_ans_valido boolean := false;
  v_cbo_valido boolean := false;
  v_conselho_valido boolean := false;
  v_carteira_presente boolean := false;
begin
  if tg_op = 'UPDATE'
     and old.status not in ('rascunho','pendencia')
     and old.snapshot_regulatorio <> '{}'::jsonb then
    if new.status in ('rascunho','pendencia') then
      raise exception 'GUIA_TISS_NAO_PODE_REABRIR_REGULATORIO' using
        errcode='23514',
        hint='Uma guia já liberada mantém o snapshot regulatório congelado e não pode retornar ao estado de elaboração.';
    end if;

    if new.unidade_id is distinct from old.unidade_id
       or new.atendimento_id is distinct from old.atendimento_id
       or new.paciente_id is distinct from old.paciente_id
       or new.beneficiario_id is distinct from old.beneficiario_id
       or new.convenio_id is distinct from old.convenio_id
       or new.profissional_id is distinct from old.profissional_id
       or new.tipo_guia is distinct from old.tipo_guia
       or new.numero_guia_prestador is distinct from old.numero_guia_prestador
       or new.numero_guia_operadora is distinct from old.numero_guia_operadora
       or new.versao_tiss is distinct from old.versao_tiss
       or new.campos_tiss is distinct from old.campos_tiss then
      raise exception 'GUIA_TISS_REGULATORIA_IMUTAVEL' using
        errcode='23514',
        hint='Dados regulatórios da guia não podem ser alterados após a liberação.';
    end if;

    return new;
  end if;

  if new.atendimento_id is not null then
    select * into v_atendimento
      from public.clinica_atendimentos
     where id = new.atendimento_id and tenant_id = new.tenant_id;
  end if;

  if new.paciente_id is not null then
    select * into v_paciente
      from public.clinica_pacientes
     where id = new.paciente_id and tenant_id = new.tenant_id;
  end if;

  if new.beneficiario_id is not null then
    select * into v_beneficiario
      from public.clinica_beneficiarios
     where id = new.beneficiario_id and tenant_id = new.tenant_id;
  end if;

  if new.profissional_id is not null then
    select * into v_profissional
      from public.clinica_profissionais
     where id = new.profissional_id and tenant_id = new.tenant_id;
  end if;

  if new.unidade_id is not null then
    select * into v_unidade
      from public.unidades
     where id = new.unidade_id and tenant_id = new.tenant_id;
  end if;

  if new.convenio_id is not null then
    select * into v_convenio
      from public.convenios
     where id = new.convenio_id and tenant_id = new.tenant_id;
  end if;

  if v_atendimento.profissional_id=new.profissional_id and jsonb_typeof(v_atendimento.metadata->'especialidade_atendimento')='object' then
    v_profissional.cbo:=coalesce(v_atendimento.metadata#>>'{especialidade_atendimento,cbo}',v_profissional.cbo);
    v_profissional.especialidade:=coalesce(v_atendimento.metadata#>>'{especialidade_atendimento,especialidade}',v_profissional.especialidade);
    v_profissional.codigo_conselho_ans:=coalesce(v_atendimento.metadata#>>'{especialidade_atendimento,codigo_conselho_ans}',v_profissional.codigo_conselho_ans);
    v_profissional.conselho:=coalesce(v_atendimento.metadata#>>'{especialidade_atendimento,conselho}',v_profissional.conselho);
    v_profissional.numero_conselho:=coalesce(v_atendimento.metadata#>>'{especialidade_atendimento,numero_conselho}',v_profissional.numero_conselho);
    v_profissional.uf_conselho:=coalesce(v_atendimento.metadata#>>'{especialidade_atendimento,uf_conselho}',v_profissional.uf_conselho);
  end if;
  v_cnes_valido := coalesce(v_unidade.cnes ~ '^[0-9]{7}$', false);
  v_ans_valido := coalesce(v_convenio.registro_ans ~ '^[0-9]{6}$', false);
  v_carteira_presente := nullif(btrim(coalesce(v_beneficiario.numero_carteira,'')), '') is not null;
  v_cbo_valido := coalesce(v_profissional.cbo ~ '^[0-9]{6}$', false)
    and coalesce(v_profissional.cbo <> '999999', false)
    and exists (
      select 1
      from public.ans_fhir_dominios_ativos d
      where d.tabela=24 and d.codigo=v_profissional.cbo
    );
  v_conselho_valido := nullif(btrim(coalesce(v_profissional.codigo_conselho_ans,'')), '') is not null
    and exists (
      select 1
      from public.ans_fhir_dominios_ativos d
      where d.tabela=26 and d.codigo=v_profissional.codigo_conselho_ans
    );

  v_snapshot := jsonb_build_object(
    'schema', 'clinica_tiss_regulatorio_v1',
    'capturado_em', v_capturado_em,
    'fonte', 'MedSync Clinica',
    'catalogos', jsonb_build_object(
      'procedimentos', 'ANS/OCL TUSS-22',
      'cbo', 'ANS FHIR TUSS-24',
      'conselho', 'ANS FHIR TUSS-26'
    ),
    'validacoes', jsonb_build_object(
      'cnes_valido', v_cnes_valido,
      'registro_ans_valido', v_ans_valido,
      'cbo_tuss24_valido', v_cbo_valido,
      'conselho_tuss26_valido', v_conselho_valido,
      'carteira_presente', v_carteira_presente,
      'profissional_habilitado_tiss', coalesce(v_profissional.habilitado_tiss,false),
      'pronto_cadastro_tiss',
        v_cnes_valido
        and v_ans_valido
        and v_carteira_presente
        and v_cbo_valido
        and v_conselho_valido
        and coalesce(v_profissional.habilitado_tiss,false)
    ),
    'guia', jsonb_build_object(
      'id', new.id,
      'tipo_guia', new.tipo_guia,
      'versao_tiss', new.versao_tiss,
      'numero_guia_prestador', new.numero_guia_prestador,
      'numero_guia_operadora', new.numero_guia_operadora,
      'campos_tiss', coalesce(new.campos_tiss, '{}'::jsonb)
    ),
    'atendimento', jsonb_build_object(
      'id', v_atendimento.id,
      'codigo_atendimento', v_atendimento.codigo_atendimento,
      'tipo_atendimento', v_atendimento.tipo_atendimento,
      'tipo_guia_tiss', v_atendimento.tipo_guia_tiss,
      'carater_atendimento', v_atendimento.carater_atendimento,
      'indicacao_clinica', v_atendimento.indicacao_clinica,
      'data_entrada', v_atendimento.data_entrada
    ),
    'paciente', jsonb_build_object(
      'id', v_paciente.id,
      'nome', v_paciente.nome,
      'nome_social', v_paciente.nome_social,
      'cpf', v_paciente.cpf,
      'cns', v_paciente.cns,
      'data_nascimento', v_paciente.data_nascimento,
      'sexo', v_paciente.sexo
    ),
    'beneficiario', jsonb_build_object(
      'id', v_beneficiario.id,
      'numero_carteira', v_beneficiario.numero_carteira,
      'plano', v_beneficiario.plano,
      'registro_ans', v_beneficiario.registro_ans,
      'validade_carteira', v_beneficiario.validade_carteira,
      'atendimento_rn', v_beneficiario.atendimento_rn,
      'elegibilidade_status', v_beneficiario.elegibilidade_status,
      'elegibilidade_verificada_em', v_beneficiario.elegibilidade_verificada_em,
      'elegibilidade_protocolo', v_beneficiario.elegibilidade_protocolo
    ),
    'profissional', jsonb_build_object(
      'id', v_profissional.id,
      'nome', v_profissional.nome,
      'conselho', v_profissional.conselho,
      'codigo_conselho_ans', v_profissional.codigo_conselho_ans,
      'numero_conselho', v_profissional.numero_conselho,
      'uf_conselho', v_profissional.uf_conselho,
      'cbo', v_profissional.cbo,
      'especialidade', v_profissional.especialidade,
      'cnes', v_profissional.cnes,
      'codigo_prestador', v_profissional.codigo_prestador,
      'habilitado_tiss', v_profissional.habilitado_tiss
    ),
    'unidade', jsonb_build_object(
      'id', v_unidade.id,
      'nome', v_unidade.nome,
      'cnpj', v_unidade.cnpj,
      'cnes', v_unidade.cnes,
      'cidade', v_unidade.cidade,
      'uf', v_unidade.uf
    ),
    'convenio', jsonb_build_object(
      'id', v_convenio.id,
      'nome', v_convenio.nome,
      'codigo_ans', v_convenio.codigo_ans,
      'registro_ans', v_convenio.registro_ans,
      'cnpj', v_convenio.cnpj
    )
  );

  new.snapshot_regulatorio := v_snapshot;
  new.snapshot_regulatorio_em := v_capturado_em;
  new.snapshot_regulatorio_hash := md5(v_snapshot::text);
  return new;
end
$function$
;
CREATE OR REPLACE FUNCTION public.clinica_definir_cabecalho_tiss_agendamentos(p_tenant_id uuid, p_agendamentos jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_entrada jsonb;
  v_agenda public.clinica_agenda%rowtype;
  v_id uuid;
  v_ids uuid[] := array[]::uuid[];
  v_total integer := 0;
  v_acidente text;
  v_regime text;
  v_tipo_atendimento text;
  v_tipo_consulta text;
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
  if jsonb_typeof(p_agendamentos) is distinct from 'array'
    or jsonb_array_length(p_agendamentos) not between 1 and 120
  then raise exception 'CABECALHO_TISS_AGENDAMENTOS_INVALIDOS' using errcode='22023'; end if;

  for v_entrada in select value from jsonb_array_elements(p_agendamentos)
  loop
    if jsonb_typeof(v_entrada) is distinct from 'object' then
      raise exception 'CABECALHO_TISS_LINHA_INVALIDA' using errcode='22023';
    end if;
    begin
      v_id := (v_entrada->>'id')::uuid;
    exception when invalid_text_representation then
      raise exception 'CABECALHO_TISS_AGENDA_ID_INVALIDO' using errcode='22023';
    end;
    if v_id is null or v_id=any(v_ids) then
      raise exception 'CABECALHO_TISS_AGENDAMENTO_DUPLICADO_OU_AUSENTE' using errcode='22023';
    end if;

    select a.* into v_agenda from public.clinica_agenda a
    where a.id=v_id and a.tenant_id=p_tenant_id
      and a.status in ('agendado','confirmado')
      and a.checkin_em is null and a.atendido_em is null
    for update;
    if not found then
      raise exception 'CABECALHO_TISS_AGENDA_NAO_EDITAVEL_OU_SEM_ACESSO' using errcode='42501';
    end if;

    v_acidente := nullif(btrim(coalesce(v_entrada->>'indicador_acidente','')),'');
    v_regime := nullif(btrim(coalesce(v_entrada->>'regime_atendimento','')),'');
    v_tipo_atendimento := nullif(btrim(coalesce(v_entrada->>'tipo_atendimento','')),'');
    v_tipo_consulta := nullif(btrim(coalesce(v_entrada->>'tipo_consulta','')),'');

    if (v_acidente is not null and v_acidente not in ('0','1','2','9'))
      or (v_regime is not null and v_regime not in ('01','02','04','05'))
      or (v_tipo_atendimento is not null and v_tipo_atendimento not in ('01','02','03','04','08','09','10','13','23'))
      or (v_tipo_consulta is not null and v_tipo_consulta not in ('1','2','3','4'))
    then raise exception 'CABECALHO_TISS_CODIGO_INVALIDO' using errcode='22023'; end if;

    if v_agenda.convenio_id is not null then
      if v_acidente is null or v_regime is null then
        raise exception 'CABECALHO_TISS_ACIDENTE_E_REGIME_OBRIGATORIOS' using errcode='22023';
      end if;
      if v_agenda.tipo in ('consulta','retorno') and v_tipo_consulta is null then
        raise exception 'CABECALHO_TISS_TIPO_CONSULTA_OBRIGATORIO' using errcode='22023';
      end if;
      if v_agenda.tipo not in ('consulta','retorno') and v_tipo_atendimento is null then
        raise exception 'CABECALHO_TISS_TIPO_ATENDIMENTO_OBRIGATORIO' using errcode='22023';
      end if;
    end if;

    update public.clinica_agenda a
      set tiss_indicador_acidente=v_acidente,
          tiss_regime_atendimento=v_regime,
          tiss_tipo_atendimento=case when v_agenda.tipo in ('consulta','retorno') then null else v_tipo_atendimento end,
          tiss_tipo_consulta=case when v_agenda.tipo in ('consulta','retorno') then v_tipo_consulta else null end,
          updated_at=now()
      where a.id=v_id and a.tenant_id=p_tenant_id;

    if v_entrada ? 'cbo_atendimento' or v_entrada ? 'regra_cbo_id' then
      update public.clinica_agenda a set
        cbo_atendimento=case when v_entrada ? 'cbo_atendimento' then nullif(v_entrada->>'cbo_atendimento','') else a.cbo_atendimento end,
        codigo_convenio_cbo_id=case when v_entrada ? 'regra_cbo_id' then nullif(v_entrada->>'regra_cbo_id','')::uuid else a.codigo_convenio_cbo_id end
        where a.id=v_id and a.tenant_id=p_tenant_id returning a.* into v_agenda;
      if not found then raise exception 'ESPECIALIDADE_AGENDA_NAO_SALVA' using errcode='42501'; end if;
      if v_agenda.cbo_atendimento is null and exists(select 1 from public.clinica_profissionais p where p.id=v_agenda.profissional_id and p.tenant_id=p_tenant_id and jsonb_array_length(p.especialidades_adicionais)>0) then raise exception 'ESPECIALIDADE_AGENDAMENTO_OBRIGATORIA' using errcode='22023'; end if;
    end if;
    v_total := v_total+1;
    v_ids := array_append(v_ids,v_id);
  end loop;

  return jsonb_build_object('quantidade',v_total,'agendamento_ids',to_jsonb(v_ids));
end;
$function$
;
