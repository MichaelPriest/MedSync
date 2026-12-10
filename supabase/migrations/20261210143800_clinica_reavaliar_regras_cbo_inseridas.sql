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
      and a.status in ('agendado','confirmado') and a.checkin_em is null
      and a.atendido_em is null and a.procedimento_executado_id is null
      and (
        a.codigo_convenio_cbo_id is null
        or exists (
          select 1 from public.clinica_convenio_cbo_codigos atual
          where atual.id=a.codigo_convenio_cbo_id
            and atual.tenant_id=new.tenant_id and atual.convenio_id=new.convenio_id
            and atual.cbo=new.cbo and atual.tipo_agendamento=new.tipo_agendamento
            and (new.unidade_id is null or a.unidade_id=new.unidade_id)
        )
      )
      and not exists (select 1 from public.clinica_atendimentos at
        join public.clinica_procedimentos_executados pe on pe.atendimento_id=at.id and pe.tenant_id=at.tenant_id
        where at.tenant_id=a.tenant_id and at.agenda_id=a.id);
  end if;
  if tg_op='DELETE' then return old; else return new; end if;
end $$;