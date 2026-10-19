-- Check-in ambulatorial idempotente: agenda -> atendimento.
-- Escopo estritamente ambulatorial; nunca cria internacao ou guia hospitalar.

create unique index if not exists clinica_atendimentos_agenda_uidx
  on public.clinica_atendimentos (agenda_id)
  where agenda_id is not null;

create or replace function public.clinica_checkin_agenda(
  p_tenant_id uuid,
  p_agenda_id uuid
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_catalog, extensions
as $$
declare
  v_agenda public.clinica_agenda%rowtype;
  v_atendimento public.clinica_atendimentos%rowtype;
  v_tipo_guia text;
  v_codigo text;
  v_agora timestamptz := now();
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode = '42501';
  end if;

  select *
    into v_agenda
    from public.clinica_agenda
   where id = p_agenda_id
     and tenant_id = p_tenant_id
   for update;

  if not found then
    raise exception 'AGENDAMENTO_NAO_LOCALIZADO';
  end if;

  if v_agenda.status in ('cancelado', 'faltou') then
    raise exception 'AGENDAMENTO_NAO_PODE_REALIZAR_CHECKIN';
  end if;

  select *
    into v_atendimento
    from public.clinica_atendimentos
   where tenant_id = p_tenant_id
     and agenda_id = p_agenda_id
   limit 1;

  if found then
    update public.clinica_agenda
       set status = case when status = 'atendido' then status else 'presente' end,
           confirmado_em = coalesce(confirmado_em, v_agora),
           checkin_em = coalesce(checkin_em, v_agora),
           updated_at = v_agora
     where id = p_agenda_id
       and tenant_id = p_tenant_id;

    return jsonb_build_object(
      'atendimento_id', v_atendimento.id,
      'codigo_atendimento', v_atendimento.codigo_atendimento,
      'status_atendimento', v_atendimento.status,
      'ja_existente', true
    );
  end if;

  v_tipo_guia := case
    when lower(coalesce(v_agenda.tipo, 'consulta')) in ('consulta', 'retorno') then 'CONSULTA'
    else 'SP_SADT'
  end;

  v_codigo := concat(
    'ATD-',
    to_char(clock_timestamp(), 'YYYYMMDDHH24MISSMS'),
    '-',
    upper(substr(gen_random_uuid()::text, 1, 6))
  );

  insert into public.clinica_atendimentos (
    tenant_id,
    unidade_id,
    agenda_id,
    paciente_id,
    beneficiario_id,
    convenio_id,
    profissional_id,
    codigo_atendimento,
    tipo_atendimento,
    tipo_guia_tiss,
    carater_atendimento,
    indicacao_clinica,
    data_entrada,
    status,
    metadata
  ) values (
    p_tenant_id,
    v_agenda.unidade_id,
    v_agenda.id,
    v_agenda.paciente_id,
    v_agenda.beneficiario_id,
    v_agenda.convenio_id,
    v_agenda.profissional_id,
    v_codigo,
    'ambulatorial',
    v_tipo_guia,
    'ELETIVO',
    nullif(btrim(coalesce(v_agenda.observacao, '')), ''),
    v_agora,
    'aberto',
    jsonb_build_object(
      'origem', 'agenda',
      'agenda_tipo', v_agenda.tipo,
      'checkin_em', v_agora
    )
  )
  returning * into v_atendimento;

  update public.clinica_agenda
     set status = 'presente',
         confirmado_em = coalesce(confirmado_em, v_agora),
         checkin_em = coalesce(checkin_em, v_agora),
         updated_at = v_agora
   where id = p_agenda_id
     and tenant_id = p_tenant_id;

  return jsonb_build_object(
    'atendimento_id', v_atendimento.id,
    'codigo_atendimento', v_atendimento.codigo_atendimento,
    'status_atendimento', v_atendimento.status,
    'tipo_guia_tiss', v_atendimento.tipo_guia_tiss,
    'ja_existente', false
  );
exception
  when unique_violation then
    select *
      into v_atendimento
      from public.clinica_atendimentos
     where tenant_id = p_tenant_id
       and agenda_id = p_agenda_id
     limit 1;

    if found then
      return jsonb_build_object(
        'atendimento_id', v_atendimento.id,
        'codigo_atendimento', v_atendimento.codigo_atendimento,
        'status_atendimento', v_atendimento.status,
        'ja_existente', true
      );
    end if;
    raise;
end
$$;

revoke all on function public.clinica_checkin_agenda(uuid, uuid) from public, anon;
grant execute on function public.clinica_checkin_agenda(uuid, uuid) to authenticated;

comment on function public.clinica_checkin_agenda(uuid, uuid) is
  'Realiza check-in ambulatorial e cria, de forma idempotente, o atendimento vinculado ao agendamento. Consulta/retorno usam guia CONSULTA; demais tipos ambulatoriais usam SP_SADT.';
