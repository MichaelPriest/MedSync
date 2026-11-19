-- Agenda em lote: paciente/convênio/unidade únicos, especialista, data,
-- horário, tipo de atendimento, sala e duração individuais em cada sessão.
-- Todas as sessões pertencem à mesma série e à mesma transação.
create or replace function public.clinica_criar_agendamentos_personalizados(
  p_tenant_id uuid,
  p_unidade_id uuid,
  p_paciente_id uuid,
  p_beneficiario_id uuid,
  p_convenio_id uuid,
  p_sessoes jsonb
)
returns jsonb
language plpgsql security invoker set search_path=''
as $function$
declare
  v_sessao jsonb;
  v_inicio timestamptz;
  v_fim timestamptz;
  v_profissional_id uuid;
  v_sala_id uuid;
  v_tipo text;
  v_observacao text;
  v_minutos integer;
  v_numero integer := 0;
  v_total integer;
  v_serie uuid := gen_random_uuid();
  v_agenda public.clinica_agenda%rowtype;
  v_agendamentos jsonb := '[]'::jsonb;
  v_mes text := null;
  v_data_local date;
  v_timezone text := 'America/Sao_Paulo';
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
  if p_unidade_id is null or p_paciente_id is null then
    raise exception 'UNIDADE_E_PACIENTE_OBRIGATORIOS' using errcode='22023';
  end if;
  if jsonb_typeof(p_sessoes) is distinct from 'array' then
    raise exception 'SESSOES_INVALIDAS' using errcode='22023';
  end if;
  v_total := jsonb_array_length(p_sessoes);
  if v_total < 2 or v_total > 120 then
    raise exception 'QUANTIDADE_SESSOES_INVALIDA' using errcode='22023';
  end if;

  select c.timezone into v_timezone
  from public.clinica_configuracoes c
  where c.tenant_id=p_tenant_id
    and (c.unidade_id=p_unidade_id or c.unidade_id is null)
  order by (c.unidade_id is not null) desc, c.updated_at desc
  limit 1;
  if v_timezone is null or not exists (
    select 1 from pg_catalog.pg_timezone_names tz where tz.name=v_timezone
  ) then v_timezone:='America/Sao_Paulo'; end if;

  for v_sessao in select value from jsonb_array_elements(p_sessoes) loop
    v_numero := v_numero+1;
    if jsonb_typeof(v_sessao) is distinct from 'object' then
      raise exception 'SESSAO_INVALIDA_N_%',v_numero using errcode='22023';
    end if;
    if nullif(v_sessao->>'profissional_id','') is null
      or nullif(v_sessao->>'inicio','') is null then
      raise exception 'ESPECIALISTA_E_DATA_OBRIGATORIOS_SESSAO_%',v_numero using errcode='22023';
    end if;
    begin
      v_inicio := (v_sessao->>'inicio')::timestamptz;
      v_profissional_id := (v_sessao->>'profissional_id')::uuid;
      v_sala_id := nullif(v_sessao->>'sala_id','')::uuid;
      v_minutos := (v_sessao->>'duracao_minutos')::integer;
    exception when invalid_text_representation or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'CAMPO_INVALIDO_NA_SESSAO_%',v_numero using errcode='22023';
    end;
    if v_inicio is null or v_minutos is null or v_minutos < 5 or v_minutos > 480 then
      raise exception 'DURACAO_OU_DATA_INVALIDA_SESSAO_%',v_numero using errcode='22023';
    end if;
    v_data_local := (v_inicio at time zone v_timezone)::date;
    if v_mes is null then
      v_mes := to_char(v_data_local,'YYYY-MM');
    elsif to_char(v_data_local,'YYYY-MM') <> v_mes then
      raise exception 'SESSOES_DEVEM_SER_DO_MESMO_MES' using errcode='22023';
    end if;
    v_tipo := coalesce(nullif(btrim(v_sessao->>'tipo'),''),'terapia');
    if v_tipo not in ('consulta','retorno','terapia','exame','procedimento') then
      raise exception 'TIPO_SESSAO_INVALIDO_N_%',v_numero using errcode='22023';
    end if;
    v_observacao := nullif(btrim(coalesce(v_sessao->>'observacao','')),'');
    v_fim := v_inicio + make_interval(mins=>v_minutos);

    -- Usar a rotina existente: verifica tenant, paciente, profissional ativo,
    -- escala, conflitos de paciente e especialista; sala é checada pelo trigger.
    if v_sala_id is null then
      v_agenda := public.clinica_criar_agendamento(
        p_tenant_id,p_unidade_id,p_paciente_id,p_beneficiario_id,
        v_profissional_id,p_convenio_id,v_inicio,v_fim,v_tipo,v_observacao);
    else
      v_agenda := public.clinica_criar_agendamento_com_sala(
        p_tenant_id,p_unidade_id,p_paciente_id,p_beneficiario_id,
        v_profissional_id,p_convenio_id,v_inicio,v_fim,v_tipo,v_observacao,v_sala_id);
    end if;

    update public.clinica_agenda a
       set serie_id=v_serie
     where a.id=v_agenda.id and a.tenant_id=p_tenant_id
     returning a.* into v_agenda;
    if not found then
      raise exception 'SESSAO_NAO_PODE_SER_VINCULADA' using errcode='42501';
    end if;
    v_agendamentos := v_agendamentos || jsonb_build_array(
      jsonb_build_object(
        'id',v_agenda.id,
        'inicio',v_agenda.inicio,
        'fim',v_agenda.fim,
        'profissional_id',v_agenda.profissional_id,
        'tipo',v_agenda.tipo,
        'codigo_tuss_previsto',v_agenda.codigo_tuss_previsto
      )
    );
  end loop;

  return jsonb_build_object(
    'quantidade',v_total,'serie_id',v_serie,'mes',v_mes,
    'agendamentos',v_agendamentos
  );
end
$function$;

revoke all on function public.clinica_criar_agendamentos_personalizados(
  uuid,uuid,uuid,uuid,uuid,jsonb) from public,anon;
grant execute on function public.clinica_criar_agendamentos_personalizados(
  uuid,uuid,uuid,uuid,uuid,jsonb) to authenticated;

comment on function public.clinica_criar_agendamentos_personalizados(
  uuid,uuid,uuid,uuid,uuid,jsonb) is
 'Cria 2 a 120 sessões para o mesmo paciente em um mês. Cada sessão escolhe data, hora, profissional, tipo e sala. Erro faz rollback de todo o lote.';
