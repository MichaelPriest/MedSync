-- Agenda Clínica por unidade: faixa horária e duração por tipo de atendimento.
-- Mantém a unidade corporativa como contexto obrigatório e usa a configuração
-- da unidade para calcular o horário final quando p_fim não é informado.

alter table public.clinica_configuracoes
  add column if not exists agenda_hora_inicio time not null default time '07:00',
  add column if not exists agenda_hora_fim time not null default time '20:00',
  add column if not exists agenda_intervalo_minutos smallint not null default 30
    check (agenda_intervalo_minutos between 5 and 120),
  add column if not exists duracao_consulta_minutos smallint not null default 30
    check (duracao_consulta_minutos between 5 and 480),
  add column if not exists duracao_retorno_minutos smallint not null default 20
    check (duracao_retorno_minutos between 5 and 480),
  add column if not exists duracao_terapia_minutos smallint not null default 50
    check (duracao_terapia_minutos between 5 and 480),
  add column if not exists duracao_exame_minutos smallint not null default 30
    check (duracao_exame_minutos between 5 and 480),
  add column if not exists duracao_procedimento_minutos smallint not null default 30
    check (duracao_procedimento_minutos between 5 and 480);

do $do$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid='public.clinica_configuracoes'::regclass
      and conname='clinica_configuracoes_agenda_periodo_check'
  ) then
    alter table public.clinica_configuracoes
      add constraint clinica_configuracoes_agenda_periodo_check
      check (agenda_hora_fim > agenda_hora_inicio);
  end if;
end
$do$;

create or replace function public.clinica_criar_agendamento(
  p_tenant_id uuid,
  p_unidade_id uuid,
  p_paciente_id uuid,
  p_beneficiario_id uuid,
  p_profissional_id uuid,
  p_convenio_id uuid,
  p_inicio timestamptz,
  p_fim timestamptz,
  p_tipo text,
  p_observacao text
)
returns public.clinica_agenda
language plpgsql
security definer
set search_path = public, pg_catalog
as $fn$
declare
  v_fim timestamptz;
  v_tipo text;
  v_duracao_minutos integer := 30;
  v_result public.clinica_agenda%rowtype;
  v_conflict public.clinica_agenda%rowtype;
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501';
  end if;

  if not exists (
    select 1
    from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=p_tenant_id
      and coalesce(p.status,'ativo')='ativo'
  ) then
    raise exception 'USUARIO_SEM_ACESSO_A_ORGANIZACAO' using errcode='42501';
  end if;

  if p_unidade_id is null then
    raise exception 'UNIDADE_AGENDAMENTO_OBRIGATORIA' using errcode='22023';
  end if;

  if not exists (
    select 1 from public.unidades u
    where u.id=p_unidade_id
      and u.tenant_id=p_tenant_id
      and coalesce(u.status,'ativo') <> 'inativo'
  ) then
    raise exception 'UNIDADE_NAO_LOCALIZADA_OU_INATIVA' using errcode='22023';
  end if;

  if p_paciente_id is null or p_inicio is null then
    raise exception 'PACIENTE_E_INICIO_OBRIGATORIOS' using errcode='22023';
  end if;

  if not exists (
    select 1 from public.clinica_pacientes p
    where p.id=p_paciente_id and p.tenant_id=p_tenant_id
  ) then
    raise exception 'PACIENTE_NAO_LOCALIZADO' using errcode='22023';
  end if;

  if p_profissional_id is not null and not exists (
    select 1 from public.clinica_profissionais p
    where p.id=p_profissional_id
      and p.tenant_id=p_tenant_id
      and p.ativo=true
  ) then
    raise exception 'PROFISSIONAL_NAO_LOCALIZADO_OU_INATIVO' using errcode='22023';
  end if;

  if p_beneficiario_id is not null and not exists (
    select 1 from public.clinica_beneficiarios b
    where b.id=p_beneficiario_id
      and b.tenant_id=p_tenant_id
      and b.paciente_id=p_paciente_id
  ) then
    raise exception 'BENEFICIARIO_INCOMPATIVEL_COM_PACIENTE' using errcode='22023';
  end if;

  v_tipo := coalesce(nullif(btrim(coalesce(p_tipo,'')),''),'consulta');

  select
    case v_tipo
      when 'retorno' then c.duracao_retorno_minutos
      when 'terapia' then c.duracao_terapia_minutos
      when 'exame' then c.duracao_exame_minutos
      when 'procedimento' then c.duracao_procedimento_minutos
      else c.duracao_consulta_minutos
    end
  into v_duracao_minutos
  from public.clinica_configuracoes c
  where c.tenant_id=p_tenant_id
    and (c.unidade_id=p_unidade_id or c.unidade_id is null)
  order by case when c.unidade_id=p_unidade_id then 0 else 1 end, c.updated_at desc
  limit 1;

  v_duracao_minutos := coalesce(v_duracao_minutos, 30);
  v_fim := coalesce(p_fim, p_inicio + make_interval(mins => v_duracao_minutos));

  if v_fim <= p_inicio then
    raise exception 'HORARIO_FINAL_DEVE_SER_POSTERIOR_AO_INICIO' using errcode='22023';
  end if;

  if p_profissional_id is not null then
    perform private.clinica_validar_disponibilidade_profissional(
      p_tenant_id,p_unidade_id,p_profissional_id,p_inicio,v_fim
    );
  end if;

  perform pg_advisory_xact_lock(hashtextextended(
    'clinica-agenda-paciente:' || p_tenant_id::text || ':' || p_paciente_id::text, 0
  ));
  if p_profissional_id is not null then
    perform pg_advisory_xact_lock(hashtextextended(
      'clinica-agenda-profissional:' || p_tenant_id::text || ':' || p_profissional_id::text, 0
    ));
  end if;

  select a.*
    into v_conflict
    from public.clinica_agenda a
   where a.tenant_id=p_tenant_id
     and a.paciente_id=p_paciente_id
     and a.status not in ('cancelado','faltou')
     and tstzrange(a.inicio, coalesce(a.fim, a.inicio + interval '30 minutes'), '[)')
         && tstzrange(p_inicio, v_fim, '[)')
   order by a.inicio
   limit 1;

  if found then
    raise exception 'CONFLITO_AGENDA_PACIENTE: paciente já possui agendamento entre % e %.',
      v_conflict.inicio, coalesce(v_conflict.fim, v_conflict.inicio + interval '30 minutes')
      using errcode='23P01';
  end if;

  if p_profissional_id is not null then
    select a.*
      into v_conflict
      from public.clinica_agenda a
     where a.tenant_id=p_tenant_id
       and a.profissional_id=p_profissional_id
       and a.status not in ('cancelado','faltou')
       and tstzrange(a.inicio, coalesce(a.fim, a.inicio + interval '30 minutes'), '[)')
           && tstzrange(p_inicio, v_fim, '[)')
     order by a.inicio
     limit 1;

    if found then
      raise exception 'CONFLITO_AGENDA_PROFISSIONAL: profissional já possui agendamento entre % e %.',
        v_conflict.inicio, coalesce(v_conflict.fim, v_conflict.inicio + interval '30 minutes')
        using errcode='23P01';
    end if;
  end if;

  insert into public.clinica_agenda (
    tenant_id,unidade_id,paciente_id,beneficiario_id,profissional_id,
    convenio_id,inicio,fim,tipo,status,observacao,created_by
  ) values (
    p_tenant_id,p_unidade_id,p_paciente_id,p_beneficiario_id,p_profissional_id,
    p_convenio_id,p_inicio,v_fim,v_tipo,'agendado',
    nullif(btrim(coalesce(p_observacao,'')),''),
    (select auth.uid())
  )
  returning * into v_result;

  return v_result;
end
$fn$;

revoke all on function public.clinica_criar_agendamento(
  uuid,uuid,uuid,uuid,uuid,uuid,timestamptz,timestamptz,text,text
) from public,anon;

grant execute on function public.clinica_criar_agendamento(
  uuid,uuid,uuid,uuid,uuid,uuid,timestamptz,timestamptz,text,text
) to authenticated;

comment on function public.clinica_criar_agendamento(
  uuid,uuid,uuid,uuid,uuid,uuid,timestamptz,timestamptz,text,text
) is 'Cria agendamento ambulatorial por unidade, calcula duração configurada e valida escala e conflitos.';
