-- Snapshot regulatório TISS/TUSS da guia ambulatorial.
-- Captura contexto cadastral por tenant durante a elaboração e congela
-- referências regulatórias depois que a guia sai de rascunho/pendência.

alter table public.clinica_guias_tiss
  add column if not exists snapshot_regulatorio jsonb not null default '{}'::jsonb,
  add column if not exists snapshot_regulatorio_em timestamptz,
  add column if not exists snapshot_regulatorio_hash text;

create or replace function public.clinica_capturar_snapshot_regulatorio_guia()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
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
$$;

drop trigger if exists clinica_guias_snapshot_regulatorio_insert on public.clinica_guias_tiss;
create trigger clinica_guias_snapshot_regulatorio_insert
before insert on public.clinica_guias_tiss
for each row execute function public.clinica_capturar_snapshot_regulatorio_guia();

drop trigger if exists clinica_guias_snapshot_regulatorio_update on public.clinica_guias_tiss;
create trigger clinica_guias_snapshot_regulatorio_update
before update of unidade_id, atendimento_id, paciente_id, beneficiario_id, convenio_id,
  profissional_id, tipo_guia, numero_guia_prestador, numero_guia_operadora,
  versao_tiss, campos_tiss, status
on public.clinica_guias_tiss
for each row execute function public.clinica_capturar_snapshot_regulatorio_guia();

-- Backfill: snapshots legados são capturados uma única vez.
update public.clinica_guias_tiss
set status=status
where snapshot_regulatorio='{}'::jsonb;

create or replace function public.clinica_proteger_snapshot_regulatorio_guia()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_catalog
as $protect$
begin
  if new.snapshot_regulatorio is distinct from old.snapshot_regulatorio
     or new.snapshot_regulatorio_em is distinct from old.snapshot_regulatorio_em
     or new.snapshot_regulatorio_hash is distinct from old.snapshot_regulatorio_hash then
    raise exception 'SNAPSHOT_REGULATORIO_GUIA_IMUTAVEL' using
      errcode='23514',
      hint='O snapshot é mantido exclusivamente pelos triggers regulatórios da guia.';
  end if;
  return new;
end
$protect$;

drop trigger if exists clinica_guias_snapshot_regulatorio_proteger on public.clinica_guias_tiss;
create trigger clinica_guias_snapshot_regulatorio_proteger
before update of snapshot_regulatorio, snapshot_regulatorio_em, snapshot_regulatorio_hash
on public.clinica_guias_tiss
for each row
execute function public.clinica_proteger_snapshot_regulatorio_guia();

revoke all on function public.clinica_capturar_snapshot_regulatorio_guia()
from public, anon, authenticated;

revoke all on function public.clinica_proteger_snapshot_regulatorio_guia()
from public, anon, authenticated;

comment on column public.clinica_guias_tiss.snapshot_regulatorio is
  'Snapshot do contexto regulatório/cadastral TISS preservado durante elaboração e congelado após liberação da guia.';
comment on column public.clinica_guias_tiss.snapshot_regulatorio_hash is
  'Hash MD5 do JSONB canônico do snapshot regulatório para detecção de alteração.';
comment on function public.clinica_capturar_snapshot_regulatorio_guia() is
  'Trigger interno que captura contexto TISS/TUSS por tenant e impede reabertura ou alteração regulatória após a guia sair de rascunho/pendência.';

comment on function public.clinica_proteger_snapshot_regulatorio_guia() is
  'Trigger interno que impede alteração direta do snapshot regulatório em qualquer status da guia.';
