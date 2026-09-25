-- Agenda Clínica: criação recorrente atômica.
-- Todas as ocorrências são criadas na mesma transação. Qualquer conflito
-- aborta o conjunto inteiro para evitar séries parciais.

create or replace function public.clinica_criar_agendamentos_recorrentes(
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
  p_intervalo_dias integer
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_repeticoes integer := coalesce(p_repeticoes, 1);
  v_intervalo integer := coalesce(p_intervalo_dias, 0);
  v_idx integer;
  v_inicio timestamptz;
  v_fim timestamptz;
  v_row public.clinica_agenda%rowtype;
  v_rows jsonb := '[]'::jsonb;
begin
  if v_repeticoes < 1 or v_repeticoes > 52 then
    raise exception 'REPETICOES_AGENDA_INVALIDAS' using errcode='22023';
  end if;

  if v_repeticoes > 1 and v_intervalo not in (7,14) then
    raise exception 'INTERVALO_RECORRENCIA_INVALIDO' using errcode='22023';
  end if;

  for v_idx in 0..(v_repeticoes - 1) loop
    v_inicio := p_inicio + make_interval(days => v_idx * v_intervalo);
    v_fim := case
      when p_fim is null then null
      else p_fim + make_interval(days => v_idx * v_intervalo)
    end;

    v_row := public.clinica_criar_agendamento(
      p_tenant_id,
      p_unidade_id,
      p_paciente_id,
      p_beneficiario_id,
      p_profissional_id,
      p_convenio_id,
      v_inicio,
      v_fim,
      p_tipo,
      p_observacao
    );

    v_rows := v_rows || jsonb_build_array(to_jsonb(v_row));
  end loop;

  return jsonb_build_object(
    'quantidade', v_repeticoes,
    'intervalo_dias', v_intervalo,
    'agendamentos', v_rows
  );
end
$$;

revoke all on function public.clinica_criar_agendamentos_recorrentes(
  uuid,uuid,uuid,uuid,uuid,uuid,timestamptz,timestamptz,text,text,integer,integer
) from public,anon;

grant execute on function public.clinica_criar_agendamentos_recorrentes(
  uuid,uuid,uuid,uuid,uuid,uuid,timestamptz,timestamptz,text,text,integer,integer
) to authenticated;

comment on function public.clinica_criar_agendamentos_recorrentes(
  uuid,uuid,uuid,uuid,uuid,uuid,timestamptz,timestamptz,text,text,integer,integer
) is 'Cria série semanal/quinzenal de agendamentos ambulatoriais atomicamente, reutilizando a trava de conflitos.';
