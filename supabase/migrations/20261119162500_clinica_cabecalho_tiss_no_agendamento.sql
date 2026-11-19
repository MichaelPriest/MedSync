-- MedSync: armazenar o cabecalho de faturamento no agendamento, antes do check-in.
-- Cada sessao de uma serie pode ter seu proprio tipo TISS.
alter table public.clinica_agenda
  add column if not exists tiss_indicador_acidente text,
  add column if not exists tiss_regime_atendimento text,
  add column if not exists tiss_tipo_atendimento text,
  add column if not exists tiss_tipo_consulta text;

alter table public.clinica_agenda
  add constraint clinica_agenda_tiss_indicador_acidente_valid
  check (tiss_indicador_acidente is null or tiss_indicador_acidente in ('0','1','2','9')),
  add constraint clinica_agenda_tiss_regime_atendimento_valid
  check (tiss_regime_atendimento is null or tiss_regime_atendimento in ('01','02','04','05')),
  add constraint clinica_agenda_tiss_tipo_atendimento_valid
  check (tiss_tipo_atendimento is null or tiss_tipo_atendimento in ('01','02','03','04','08','09','10','13','23')),
  add constraint clinica_agenda_tiss_tipo_consulta_valid
  check (tiss_tipo_consulta is null or tiss_tipo_consulta in ('1','2','3','4'));

-- Chamada unica apos a criacao da(s) sessao(oes) usando os RPCs existentes.
-- Nao aceita agendas de outro tenant, com check-in ou ja encerradas.
create or replace function public.clinica_definir_cabecalho_tiss_agendamentos(
  p_tenant_id uuid, p_agendamentos jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $function$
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

    v_total := v_total+1;
    v_ids := array_append(v_ids,v_id);
  end loop;

  return jsonb_build_object('quantidade',v_total,'agendamento_ids',to_jsonb(v_ids));
end;
$function$;

revoke all on function public.clinica_definir_cabecalho_tiss_agendamentos(uuid,jsonb)
  from public,anon;
grant execute on function public.clinica_definir_cabecalho_tiss_agendamentos(uuid,jsonb)
  to authenticated;

-- Copia os campos da agenda ao abrir o atendimento por qualquer caminho
-- (RPC de check-in, abertura individual, etc). Nunca altera registros existentes.
create or replace function private.clinica_copiar_cabecalho_tiss_da_agenda()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_agenda public.clinica_agenda%rowtype;
begin
  if new.agenda_id is null then return new; end if;
  select a.* into v_agenda from public.clinica_agenda a
  where a.id=new.agenda_id and a.tenant_id=new.tenant_id;
  if not found then return new; end if;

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
$function$;

drop trigger if exists trg_clinica_copiar_cabecalho_tiss_agenda
  on public.clinica_atendimentos;
create trigger trg_clinica_copiar_cabecalho_tiss_agenda
before insert or update of agenda_id
on public.clinica_atendimentos
for each row
execute function private.clinica_copiar_cabecalho_tiss_da_agenda();

comment on function public.clinica_definir_cabecalho_tiss_agendamentos(uuid,jsonb) is
  'Grava para cada agendamento os campos TISS selecionados antes da abertura do atendimento, respeitando tenant e autorizacao.';
