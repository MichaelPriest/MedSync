-- Endurece a RPC de encaixe para respeitar RLS e remove novo FK sem índice.
-- Mantém a mesma regra operacional da função anterior, agora respeitando RLS do usuário autenticado.

create index if not exists clinica_agenda_cancelado_por_idx
  on public.clinica_agenda (cancelado_por)
  where cancelado_por is not null;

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
security invoker
set search_path = public, pg_catalog
as $fn$
declare
  v_fim timestamptz;
  v_tipo text;
  v_duracao_minutos integer := 30;
  v_result public.clinica_agenda%rowtype;
  v_conflict public.clinica_agenda%rowtype;
  v_motivo text;
  v_timezone text;
  v_inicio_local timestamp;
  v_fim_local timestamp;
  v_dia smallint;
  v_tem_escala boolean;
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
    where u.id=p_unidade_id
      and u.tenant_id=p_tenant_id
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

  select coalesce(
    (
      select c.timezone
      from public.clinica_configuracoes c
      where c.tenant_id=p_tenant_id
        and c.unidade_id=p_unidade_id
        and nullif(btrim(coalesce(c.timezone,'')),'') is not null
      order by c.updated_at desc
      limit 1
    ),
    (
      select c.timezone
      from public.clinica_configuracoes c
      where c.tenant_id=p_tenant_id
        and c.unidade_id is null
        and nullif(btrim(coalesce(c.timezone,'')),'') is not null
      order by c.updated_at desc
      limit 1
    ),
    'America/Sao_Paulo'
  ) into v_timezone;

  if not exists (select 1 from pg_catalog.pg_timezone_names where name=v_timezone) then
    v_timezone := 'America/Sao_Paulo';
  end if;

  if exists (
    select 1
    from public.clinica_profissional_excecoes_agenda e
    where e.tenant_id=p_tenant_id
      and e.profissional_id=p_profissional_id
      and e.ativo=true
      and e.tipo <> 'disponivel'
      and (e.unidade_id is null or e.unidade_id=p_unidade_id)
      and e.inicio < v_fim
      and e.fim > p_inicio
  ) then
    raise exception 'PROFISSIONAL_INDISPONIVEL_EXCECAO' using errcode='23P01';
  end if;

  if not exists (
    select 1
    from public.clinica_profissional_excecoes_agenda e
    where e.tenant_id=p_tenant_id
      and e.profissional_id=p_profissional_id
      and e.ativo=true
      and e.tipo='disponivel'
      and (e.unidade_id is null or e.unidade_id=p_unidade_id)
      and e.inicio <= p_inicio
      and e.fim >= v_fim
  ) then
    select exists (
      select 1
      from public.clinica_profissional_horarios h
      where h.tenant_id=p_tenant_id
        and h.profissional_id=p_profissional_id
        and h.ativo=true
    ) into v_tem_escala;

    if v_tem_escala then
      v_inicio_local := p_inicio at time zone v_timezone;
      v_fim_local := v_fim at time zone v_timezone;

      if v_inicio_local::date <> v_fim_local::date then
        raise exception 'PROFISSIONAL_FORA_DA_ESCALA' using errcode='23P01';
      end if;

      v_dia := extract(isodow from v_inicio_local)::smallint;

      if not exists (
        select 1
        from public.clinica_profissional_horarios h
        where h.tenant_id=p_tenant_id
          and h.profissional_id=p_profissional_id
          and h.ativo=true
          and h.dia_semana=v_dia
          and (h.unidade_id is null or h.unidade_id=p_unidade_id)
          and h.hora_inicio <= v_inicio_local::time
          and h.hora_fim >= v_fim_local::time
      ) then
        raise exception 'PROFISSIONAL_FORA_DA_ESCALA' using errcode='23P01';
      end if;
    end if;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(
    'clinica-agenda-paciente:' || p_tenant_id::text || ':' || p_paciente_id::text, 0
  ));
  perform pg_advisory_xact_lock(hashtextextended(
    'clinica-agenda-profissional:' || p_tenant_id::text || ':' || p_profissional_id::text, 0
  ));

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
