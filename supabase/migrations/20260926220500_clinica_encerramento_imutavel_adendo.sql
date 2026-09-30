alter table public.clinica_prontuario_adendos
  drop constraint if exists clinica_prontuario_adendos_tipo_registro_check;

alter table public.clinica_prontuario_adendos
  add constraint clinica_prontuario_adendos_tipo_registro_check
  check (tipo_registro in ('triagem','avaliacao_interprofissional','encerramento'));

create or replace function public.clinica_validar_adendo_prontuario()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_catalog
as $fn$
declare
  v_atendimento uuid;
  v_paciente uuid;
begin
  if tg_op='UPDATE' and (
    new.tenant_id is distinct from old.tenant_id
    or new.atendimento_id is distinct from old.atendimento_id
    or new.paciente_id is distinct from old.paciente_id
    or new.tipo_registro is distinct from old.tipo_registro
    or new.registro_origem_id is distinct from old.registro_origem_id
    or new.created_by is distinct from old.created_by
  ) then
    raise exception 'VINCULO_ADENDO_PRONTUARIO_IMUTAVEL' using errcode='23514';
  end if;

  if new.tipo_registro='triagem' then
    select t.atendimento_id,t.paciente_id
      into v_atendimento,v_paciente
      from public.clinica_triagens t
     where t.id=new.registro_origem_id
       and t.tenant_id=new.tenant_id
       and t.concluida_em is not null;
  elsif new.tipo_registro='avaliacao_interprofissional' then
    select a.atendimento_id,a.paciente_id
      into v_atendimento,v_paciente
      from public.clinica_avaliacoes_interprofissionais a
     where a.id=new.registro_origem_id
       and a.tenant_id=new.tenant_id
       and a.status in ('concluida','cancelada');
  elsif new.tipo_registro='encerramento' then
    select e.atendimento_id,e.paciente_id
      into v_atendimento,v_paciente
      from public.clinica_atendimento_encerramentos e
     where e.id=new.registro_origem_id
       and e.tenant_id=new.tenant_id;
  else
    raise exception 'TIPO_ADENDO_PRONTUARIO_INVALIDO' using errcode='23514';
  end if;

  if v_atendimento is null then
    raise exception 'REGISTRO_ORIGINAL_NAO_FINALIZADO_OU_NAO_LOCALIZADO' using errcode='23503';
  end if;

  if v_atendimento is distinct from new.atendimento_id
     or v_paciente is distinct from new.paciente_id then
    raise exception 'ADENDO_DEVE_PERTENCER_AO_MESMO_EPISODIO_E_PACIENTE' using errcode='23514';
  end if;

  return new;
end
$fn$;

create or replace function public.clinica_proteger_encerramento_finalizado()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_catalog
as $fn$
begin
  raise exception 'ENCERRAMENTO_AMBULATORIAL_IMUTAVEL' using errcode='23514';
end
$fn$;

revoke all on function public.clinica_proteger_encerramento_finalizado()
  from public, anon, authenticated;

drop trigger if exists trg_clinica_proteger_encerramento_finalizado
  on public.clinica_atendimento_encerramentos;
create trigger trg_clinica_proteger_encerramento_finalizado
before update or delete on public.clinica_atendimento_encerramentos
for each row execute function public.clinica_proteger_encerramento_finalizado();
