-- Agenda clínica: associação transacional de sala e prevenção de conflitos.
begin;

create or replace function private.clinica_validar_conflito_sala()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_fim timestamptz;
begin
  if new.sala_id is null or new.status = 'cancelado' then
    return new;
  end if;

  -- Serializa operações da mesma sala para evitar duas marcações concorrentes.
  perform pg_advisory_xact_lock(
    hashtextextended(concat_ws('|', new.tenant_id::text, new.sala_id::text), 0)
  );

  v_fim := coalesce(new.fim, new.inicio + interval '30 minutes');
  if exists (
    select 1
    from public.clinica_agenda a
    where a.tenant_id = new.tenant_id
      and a.sala_id = new.sala_id
      and a.id is distinct from new.id
      and a.status <> 'cancelado'
      and a.inicio < v_fim
      and coalesce(a.fim, a.inicio + interval '30 minutes') > new.inicio
  ) then
    raise exception 'CONFLITO_AGENDA_SALA'
      using errcode = '23P01';
  end if;

  return new;
end $$;

revoke all on function private.clinica_validar_conflito_sala() from public, anon, authenticated;
drop trigger if exists trg_clinica_agenda_validar_conflito_sala on public.clinica_agenda;
create trigger trg_clinica_agenda_validar_conflito_sala
before insert or update of sala_id, inicio, fim, status
on public.clinica_agenda
for each row execute function private.clinica_validar_conflito_sala();

create or replace function public.clinica_criar_agendamento_com_sala(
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
  p_sala_id uuid
)
returns public.clinica_agenda
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.clinica_agenda%rowtype;
begin
  if p_sala_id is null then
    raise exception 'SALA_OBRIGATORIA_NESTA_OPERACAO' using errcode = '22023';
  end if;

  v_row := public.clinica_criar_agendamento(
    p_tenant_id, p_unidade_id, p_paciente_id, p_beneficiario_id,
    p_profissional_id, p_convenio_id, p_inicio, p_fim, p_tipo, p_observacao
  );

  update public.clinica_agenda a
    set sala_id = p_sala_id, updated_at = now()
    where a.id = v_row.id and a.tenant_id = p_tenant_id
    returning a.* into v_row;

  if not found then
    raise exception 'AGENDAMENTO_NAO_LOCALIZADO' using errcode = 'P0002';
  end if;
  return v_row;
end $$;

create or replace function public.clinica_criar_agendamentos_recorrentes_com_sala(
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
  p_repeticoes integer,
  p_intervalo_dias integer,
  p_sala_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
  v_item jsonb;
  v_id uuid;
  v_updated jsonb := '[]'::jsonb;
begin
  if p_sala_id is null then
    raise exception 'SALA_OBRIGATORIA_NESTA_OPERACAO' using errcode = '22023';
  end if;

  v_result := public.clinica_criar_agendamentos_recorrentes(
    p_tenant_id, p_unidade_id, p_paciente_id, p_beneficiario_id,
    p_profissional_id, p_convenio_id, p_inicio, p_fim, p_tipo,
    p_observacao, p_repeticoes, p_intervalo_dias
  );

  for v_item in
    select value from jsonb_array_elements(coalesce(v_result->'agendamentos', '[]'::jsonb))
  loop
    v_id := nullif(v_item->>'id', '')::uuid;
    update public.clinica_agenda a
      set sala_id = p_sala_id, updated_at = now()
      where a.id = v_id and a.tenant_id = p_tenant_id
      returning to_jsonb(a) into v_item;

    if not found then
      raise exception 'AGENDAMENTO_RECORRENTE_NAO_LOCALIZADO' using errcode = 'P0002';
    end if;
    v_updated := v_updated || jsonb_build_array(v_item);
  end loop;

  return jsonb_build_object(
    'quantidade', coalesce((v_result->>'quantidade')::integer, jsonb_array_length(v_updated)),
    'intervalo_dias', v_result->'intervalo_dias',
    'agendamentos', v_updated
  );
end $$;

create or replace function public.clinica_criar_agendamento_encaixe_com_sala(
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
  p_motivo_encaixe text,
  p_sala_id uuid
)
returns public.clinica_agenda
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.clinica_agenda%rowtype;
begin
  if p_sala_id is null then
    raise exception 'SALA_OBRIGATORIA_NESTA_OPERACAO' using errcode = '22023';
  end if;

  v_row := public.clinica_criar_agendamento_encaixe(
    p_tenant_id, p_unidade_id, p_paciente_id, p_beneficiario_id,
    p_profissional_id, p_convenio_id, p_inicio, p_fim, p_tipo,
    p_observacao, p_motivo_encaixe
  );

  update public.clinica_agenda a
    set sala_id = p_sala_id, updated_at = now()
    where a.id = v_row.id and a.tenant_id = p_tenant_id
    returning a.* into v_row;

  if not found then
    raise exception 'AGENDAMENTO_NAO_LOCALIZADO' using errcode = 'P0002';
  end if;
  return v_row;
end $$;

revoke all on function public.clinica_criar_agendamento_com_sala(uuid,uuid,uuid,uuid,uuid,uuid,timestamptz,timestamptz,text,text,uuid) from public, anon;
revoke all on function public.clinica_criar_agendamentos_recorrentes_com_sala(uuid,uuid,uuid,uuid,uuid,uuid,timestamptz,timestamptz,text,text,integer,integer,uuid) from public, anon;
revoke all on function public.clinica_criar_agendamento_encaixe_com_sala(uuid,uuid,uuid,uuid,uuid,uuid,timestamptz,timestamptz,text,text,text,uuid) from public, anon;
grant execute on function public.clinica_criar_agendamento_com_sala(uuid,uuid,uuid,uuid,uuid,uuid,timestamptz,timestamptz,text,text,uuid) to authenticated;
grant execute on function public.clinica_criar_agendamentos_recorrentes_com_sala(uuid,uuid,uuid,uuid,uuid,uuid,timestamptz,timestamptz,text,text,integer,integer,uuid) to authenticated;
grant execute on function public.clinica_criar_agendamento_encaixe_com_sala(uuid,uuid,uuid,uuid,uuid,uuid,timestamptz,timestamptz,text,text,text,uuid) to authenticated;

comment on function public.clinica_criar_agendamento_com_sala(uuid,uuid,uuid,uuid,uuid,uuid,timestamptz,timestamptz,text,text,uuid)
is 'Cria agendamento com sala na mesma transação e bloqueia conflitos de sala.';
comment on function public.clinica_criar_agendamentos_recorrentes_com_sala(uuid,uuid,uuid,uuid,uuid,uuid,timestamptz,timestamptz,text,text,integer,integer,uuid)
is 'Cria série recorrente com sala e valida todos os conflitos atomicamente.';
comment on function public.clinica_criar_agendamento_encaixe_com_sala(uuid,uuid,uuid,uuid,uuid,uuid,timestamptz,timestamptz,text,text,text,uuid)
is 'Cria encaixe com sala e impede sobreposição física da sala.';

commit;
