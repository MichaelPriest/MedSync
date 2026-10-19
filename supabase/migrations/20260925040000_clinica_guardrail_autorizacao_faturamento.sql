-- Guardrail antiglosa: uma guia ambulatorial nao pode ser liberada para lote
-- enquanto houver procedimento explicitamente pendente, negado ou cancelado.

create or replace function public.clinica_guardar_liberacao_guia_autorizacao()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
declare
  v_pendencias integer;
begin
  if new.status <> 'pronta_envio'
     or new.status is not distinct from old.status then
    return new;
  end if;

  select count(*)
    into v_pendencias
    from public.clinica_guia_itens gi
   where gi.tenant_id = new.tenant_id
     and gi.guia_id = new.id
     and coalesce(gi.metadata->>'autorizacao_status', '') in ('pendente','negado','cancelado');

  if v_pendencias > 0 then
    raise exception 'GUIA_COM_AUTORIZACAO_PROCEDIMENTO_PENDENTE'
      using
        errcode = '23514',
        detail = format('%s procedimento(s) possuem autorização pendente, negada ou cancelada.', v_pendencias),
        hint = 'Regularize os itens na Central de Autorizações antes de liberar a guia para lote.';
  end if;

  return new;
end
$$;

drop trigger if exists clinica_guias_guardar_autorizacao_pendente
  on public.clinica_guias_tiss;

create trigger clinica_guias_guardar_autorizacao_pendente
before update of status on public.clinica_guias_tiss
for each row
execute function public.clinica_guardar_liberacao_guia_autorizacao();

revoke all on function public.clinica_guardar_liberacao_guia_autorizacao()
  from public, anon, authenticated;

comment on function public.clinica_guardar_liberacao_guia_autorizacao() is
  'Trigger interno antiglosa: bloqueia pronta_envio quando um procedimento tem autorização explicitamente pendente, negada ou cancelada.';
