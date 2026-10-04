-- Agenda Clínica: encaixe explícito e cancelamento auditável.
alter table public.clinica_agenda
  add column if not exists encaixe boolean not null default false,
  add column if not exists motivo_encaixe text,
  add column if not exists cancelado_por uuid references auth.users(id) on delete set null;

create index if not exists clinica_agenda_tenant_encaixe_inicio_idx
  on public.clinica_agenda (tenant_id, encaixe, inicio);

create or replace function public.clinica_criar_encaixe(
  p_tenant_id uuid,
  p_unidade_id uuid,
  p_paciente_id uuid,
  p_beneficiario_id uuid,
  p_profissional_id uuid,
  p_convenio_id uuid,
  p_inicio timestamptz,
  p_fim timestamptz,
  p_tipo text,
  p_observacao text,
  p_motivo_encaixe text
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
  v_motivo text;
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501';
  end if;

  if not exists (
    select 1 from public.profiles p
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
    where u.id=p_unidade_id and u.tenant_id=p_tenant_id
      and coalesce(u.status,'ativo') <> 'inativo'
  ) then
    raise exception 'UNIDADE_NAO_LOCALIZADA_OU_INATIVA' using errcode='22023';
  end if;

  if p_paciente_id is null or p_inicio is null then
    raise exception 'PACIENTE_E_INICIO_OBRIGATORIOS' using errcode='22023';
  end if;

  if p_profissional_id is null then
    raise exception 'PROFISSIONAL_ENCAIXE_OBRIGATORIO' using errcode='22023';
  end if;

  if not exists (
    select 1 from public.clinica_pacientes p
    where p.id=p_paciente_id and p.tenant_id=p_tenant_id
  ) then
    raise exception 'PACIENTE_NAO_LOCALIZADO' using errcode='22023';
  end if;

  if not exists (
    select 1 from public.clinica_profissionais p
    where p.id=p_profissional_id and p.tenant_id=p_tenant_id and p.ativo=true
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

  v_motivo := nullif(btrim(coalesce(p_motivo_encaixe,'')),'');
  if v_motivo is null then
    raise exception 'MOTIVO_ENCAIXE_OBRIGATORIO' using errcode='22023';
  end if;

  v_tipo := coalesce(nullif(btrim(coalesce(p_tipo,'')),''),'consulta');

  select case v_tipo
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

  -- Encaixe permite sobreposição do profissional, mas não ignora escala,
  -- férias, bloqueios ou indisponibilidades.
  perform private.clinica_validar_disponibilidade_profissional(
    p_tenant_id,p_unidade_id,p_profissional_id,p_inicio,v_fim
  );

  perform pg_advisory_xact_lock(hashtextextended(
    'clinica-agenda-paciente:' || p_tenant_id::text || ':' || p_paciente_id::text, 0
  ));
  perform pg_advisory_xact_lock(hashtextextended(
    'clinica-agenda-profissional:' || p_tenant_id::text || ':' || p_profissional_id::text, 0
  ));

  -- O próprio paciente nunca pode ter compromissos sobrepostos.
  select a.* into v_conflict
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

  insert into public.clinica_agenda (
    tenant_id,unidade_id,paciente_id,beneficiario_id,profissional_id,
    convenio_id,inicio,fim,tipo,status,observacao,created_by,
    encaixe,motivo_encaixe
  ) values (
    p_tenant_id,p_unidade_id,p_paciente_id,p_beneficiario_id,p_profissional_id,
    p_convenio_id,p_inicio,v_fim,v_tipo,'agendado',
    nullif(btrim(coalesce(p_observacao,'')),''),
    (select auth.uid()),true,v_motivo
  )
  returning * into v_result;

  return v_result;
end
$fn$;

revoke all on function public.clinica_criar_encaixe(
  uuid,uuid,uuid,uuid,uuid,uuid,timestamptz,timestamptz,text,text,text
) from public,anon;
grant execute on function public.clinica_criar_encaixe(
  uuid,uuid,uuid,uuid,uuid,uuid,timestamptz,timestamptz,text,text,text
) to authenticated;

create or replace function public.clinica_cancelar_agendamento(
  p_tenant_id uuid,
  p_agenda_id uuid,
  p_motivo text
)
returns public.clinica_agenda
language plpgsql
security invoker
set search_path = public, pg_catalog
as $fn$
declare
  v_result public.clinica_agenda%rowtype;
  v_motivo text;
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501';
  end if;

  v_motivo := nullif(btrim(coalesce(p_motivo,'')),'');
  if v_motivo is null then
    raise exception 'MOTIVO_CANCELAMENTO_OBRIGATORIO' using errcode='22023';
  end if;

  update public.clinica_agenda
     set status='cancelado',
         cancelado_em=now(),
         cancelado_por=(select auth.uid()),
         motivo_cancelamento=v_motivo,
         updated_at=now()
   where tenant_id=p_tenant_id
     and id=p_agenda_id
     and status in ('agendado','confirmado')
  returning * into v_result;

  if not found then
    raise exception 'AGENDAMENTO_NAO_PODE_SER_CANCELADO' using errcode='22023';
  end if;

  return v_result;
end
$fn$;

revoke all on function public.clinica_cancelar_agendamento(uuid,uuid,text)
from public,anon;
grant execute on function public.clinica_cancelar_agendamento(uuid,uuid,text)
to authenticated;
