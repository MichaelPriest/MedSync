-- Automacao da associacao CBO/TUSS nas sessoes futuras ainda editaveis.
-- A regra especifica da unidade prevalece; ambiguidades nao sao escolhidas automaticamente.

create or replace function private.clinica_aplicar_preferencia_cbo_agenda()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare v_id uuid; v_qtd integer; v_qtd_especifica integer;
begin
  if new.status not in ('agendado','confirmado') or new.checkin_em is not null
     or new.atendido_em is not null or new.procedimento_executado_id is not null
     or new.profissional_id is null or new.convenio_id is null or new.cbo_atendimento is null then
    return new;
  end if;
  select count(*),(array_agg(m.id))[1] into v_qtd_especifica,v_id
  from public.clinica_convenio_cbo_codigos m
  where m.tenant_id=new.tenant_id and m.convenio_id=new.convenio_id
    and m.cbo=new.cbo_atendimento and m.tipo_agendamento=new.tipo
    and m.ativo and m.unidade_id=new.unidade_id;
  if v_qtd_especifica > 0 then
    if v_qtd_especifica=1 and new.codigo_convenio_cbo_id is distinct from v_id then
      update public.clinica_agenda set codigo_convenio_cbo_id=v_id,updated_at=now()
      where id=new.id and tenant_id=new.tenant_id;
    elsif v_qtd_especifica>1 and new.codigo_convenio_cbo_id is not null and not exists (
      select 1 from public.clinica_convenio_cbo_codigos m where m.id=new.codigo_convenio_cbo_id
        and m.unidade_id=new.unidade_id and m.tenant_id=new.tenant_id
        and m.convenio_id=new.convenio_id and m.cbo=new.cbo_atendimento
        and m.tipo_agendamento=new.tipo and m.ativo
    ) then
      update public.clinica_agenda set codigo_convenio_cbo_id=null,updated_at=now()
      where id=new.id and tenant_id=new.tenant_id;
    end if;
    return new;
  end if;
  select count(*),(array_agg(m.id))[1] into v_qtd,v_id
  from public.clinica_convenio_cbo_codigos m
  where m.tenant_id=new.tenant_id and m.convenio_id=new.convenio_id
    and m.cbo=new.cbo_atendimento and m.tipo_agendamento=new.tipo
    and m.ativo and m.unidade_id is null;
  if v_qtd=1 and new.codigo_convenio_cbo_id is distinct from v_id then
    update public.clinica_agenda set codigo_convenio_cbo_id=v_id,updated_at=now()
    where id=new.id and tenant_id=new.tenant_id;
  end if;
  return new;
end $$;

drop trigger if exists trg_clinica_preferencia_cbo_agenda on public.clinica_agenda;
create trigger trg_clinica_preferencia_cbo_agenda after insert or update on public.clinica_agenda
for each row execute function private.clinica_aplicar_preferencia_cbo_agenda();

create or replace function private.clinica_recalcular_agenda_apos_mudanca_profissional()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  update public.clinica_agenda a
  set cbo_atendimento=case
    when a.cbo_atendimento=old.cbo then new.cbo
    when a.cbo_atendimento is null
      and jsonb_array_length(coalesce(old.especialidades_adicionais,'[]'::jsonb))=0
      and jsonb_array_length(coalesce(new.especialidades_adicionais,'[]'::jsonb))=1
      then new.especialidades_adicionais->0->>'cbo'
    when a.cbo_atendimento is not null and a.cbo_atendimento<>coalesce(new.cbo,'')
      and not exists (select 1 from jsonb_array_elements(coalesce(new.especialidades_adicionais,'[]'::jsonb)) e(value)
        where e.value->>'cbo'=a.cbo_atendimento)
      then case when jsonb_array_length(coalesce(new.especialidades_adicionais,'[]'::jsonb))=1
        then new.especialidades_adicionais->0->>'cbo' else null end
    else a.cbo_atendimento end, updated_at=now()
  where a.tenant_id=new.tenant_id and a.profissional_id=new.id
    and a.status in ('agendado','confirmado') and a.checkin_em is null
    and a.atendido_em is null and a.procedimento_executado_id is null
    and not exists (select 1 from public.clinica_atendimentos at
      join public.clinica_procedimentos_executados pe on pe.atendimento_id=at.id and pe.tenant_id=at.tenant_id
      where at.tenant_id=a.tenant_id and at.agenda_id=a.id)
    and (a.cbo_atendimento is null or a.cbo_atendimento=old.cbo or not exists (
      select 1 from jsonb_array_elements(coalesce(new.especialidades_adicionais,'[]'::jsonb)) e(value)
      where e.value->>'cbo'=a.cbo_atendimento));
  return new;
end $$;

drop trigger if exists trg_clinica_recalcular_agenda_profissional on public.clinica_profissionais;
create trigger trg_clinica_recalcular_agenda_profissional after update of cbo,especialidades_adicionais
on public.clinica_profissionais for each row
execute function private.clinica_recalcular_agenda_apos_mudanca_profissional();

create or replace function private.clinica_recalcular_agenda_apos_mudanca_regra_cbo()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op<>'INSERT' then
    update public.clinica_agenda a set codigo_convenio_cbo_id=null,updated_at=now()
    where a.codigo_convenio_cbo_id=old.id and a.status in ('agendado','confirmado')
      and a.checkin_em is null and a.atendido_em is null and a.procedimento_executado_id is null
      and not exists (select 1 from public.clinica_atendimentos at
        join public.clinica_procedimentos_executados pe on pe.atendimento_id=at.id and pe.tenant_id=at.tenant_id
        where at.tenant_id=a.tenant_id and at.agenda_id=a.id);
    update public.clinica_agenda a set codigo_convenio_cbo_id=null,updated_at=now()
    where a.tenant_id=old.tenant_id and a.convenio_id=old.convenio_id
      and a.cbo_atendimento=old.cbo and a.tipo=old.tipo_agendamento
      and (old.unidade_id is null or a.unidade_id=old.unidade_id)
      and a.codigo_convenio_cbo_id is null and a.status in ('agendado','confirmado')
      and a.checkin_em is null and a.atendido_em is null and a.procedimento_executado_id is null;
  end if;
  if tg_op<>'DELETE' then
    update public.clinica_agenda a set codigo_convenio_cbo_id=null,updated_at=now()
    where a.tenant_id=new.tenant_id and a.convenio_id=new.convenio_id
      and a.cbo_atendimento=new.cbo and a.tipo=new.tipo_agendamento
      and (new.unidade_id is null or a.unidade_id=new.unidade_id)
      and a.codigo_convenio_cbo_id is null and a.status in ('agendado','confirmado')
      and a.checkin_em is null and a.atendido_em is null and a.procedimento_executado_id is null;
  end if;
  if tg_op='DELETE' then return old; else return new; end if;
end $$;

drop trigger if exists trg_clinica_recalcular_agenda_regra_cbo on public.clinica_convenio_cbo_codigos;
create trigger trg_clinica_recalcular_agenda_regra_cbo after insert or update or delete
on public.clinica_convenio_cbo_codigos for each row
execute function private.clinica_recalcular_agenda_apos_mudanca_regra_cbo();

-- Backfill restrito a sessoes futuras sem execucao ou faturamento.
update public.clinica_agenda a set codigo_convenio_cbo_id=null,updated_at=now()
where a.status in ('agendado','confirmado') and a.checkin_em is null and a.atendido_em is null
  and a.procedimento_executado_id is null and a.profissional_id is not null and a.convenio_id is not null
  and (a.codigo_convenio_cbo_id is null or not exists (
    select 1 from public.clinica_convenio_cbo_codigos m where m.id=a.codigo_convenio_cbo_id
      and m.tenant_id=a.tenant_id and m.convenio_id=a.convenio_id
      and m.cbo=a.cbo_atendimento and m.tipo_agendamento=a.tipo and m.ativo
      and (m.unidade_id is null or m.unidade_id=a.unidade_id)))
  and not exists (select 1 from public.clinica_atendimentos at
    join public.clinica_procedimentos_executados pe on pe.atendimento_id=at.id and pe.tenant_id=at.tenant_id
    where at.tenant_id=a.tenant_id and at.agenda_id=a.id);
