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
 if new.cbo_atendimento is null then
   if jsonb_array_length(v_prof.especialidades_adicionais)=0 then new.cbo_atendimento:=v_prof.cbo;
   elsif tg_op='UPDATE' then
     if old.checkin_em is not null and old.cbo_atendimento is null then new.cbo_atendimento:=v_prof.cbo; end if;
   end if;
 end if;
 if new.cbo_atendimento is null then new.especialidade_atendimento:=null; new.especialidade_snapshot:=null; return new; end if;
 if tg_op='UPDATE' and old.especialidade_snapshot is not null and new.cbo_atendimento=old.cbo_atendimento and new.profissional_id=old.profissional_id and (old.status not in ('agendado','confirmado') or old.checkin_em is not null) then v_espec:=old.especialidade_snapshot;
 elsif new.cbo_atendimento=v_prof.cbo then
   v_espec:=jsonb_build_object('cbo',v_prof.cbo,'especialidade',v_prof.especialidade,'conselho',v_prof.conselho,'codigo_conselho_ans',v_prof.codigo_conselho_ans,'numero_conselho',v_prof.numero_conselho,'uf_conselho',v_prof.uf_conselho);
 else
   select value into v_espec from jsonb_array_elements(v_prof.especialidades_adicionais) where value->>'cbo'=new.cbo_atendimento;
   if not found then raise exception 'ESPECIALIDADE_NAO_CADASTRADA_PARA_PROFISSIONAL' using errcode='22023'; end if;
 end if;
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
CREATE OR REPLACE FUNCTION private.clinica_exigir_especialidade_checkin()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if new.profissional_id is not null and new.cbo_atendimento is null and (new.checkin_em is not null and old.checkin_em is null or new.status='atendido' and old.status is distinct from 'atendido' and old.checkin_em is null) and exists(select 1 from public.clinica_profissionais p where p.id=new.profissional_id and p.tenant_id=new.tenant_id and jsonb_array_length(p.especialidades_adicionais)>0) then
   raise exception 'SELECIONE_ESPECIALIDADE_ANTES_DO_CHECKIN' using errcode='22023';
 end if;
 return new;
end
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
  v_especialidade jsonb;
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

  if v_atendimento.profissional_id=new.profissional_id and v_atendimento.agenda_id is not null then
    select a.especialidade_snapshot into v_especialidade from public.clinica_agenda a where a.id=v_atendimento.agenda_id and a.tenant_id=new.tenant_id and a.profissional_id=new.profissional_id;
    if jsonb_typeof(v_especialidade)='object' then
      v_profissional.cbo:=coalesce(v_especialidade->>'cbo',v_profissional.cbo);
      v_profissional.especialidade:=coalesce(v_especialidade->>'especialidade',v_profissional.especialidade);
      v_profissional.codigo_conselho_ans:=coalesce(v_especialidade->>'codigo_conselho_ans',v_profissional.codigo_conselho_ans);
      v_profissional.conselho:=coalesce(v_especialidade->>'conselho',v_profissional.conselho);
      v_profissional.numero_conselho:=coalesce(v_especialidade->>'numero_conselho',v_profissional.numero_conselho);
      v_profissional.uf_conselho:=coalesce(v_especialidade->>'uf_conselho',v_profissional.uf_conselho);
    end if;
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
DROP TRIGGER IF EXISTS trg_clinica_codigo_agenda ON public.clinica_agenda;
CREATE TRIGGER trg_clinica_codigo_agenda BEFORE INSERT OR UPDATE OF profissional_id, convenio_id, unidade_id, tipo, codigo_convenio_cbo_id, cbo_atendimento, especialidade_snapshot, especialidade_atendimento ON public.clinica_agenda FOR EACH ROW EXECUTE FUNCTION private.clinica_codigo_agenda();