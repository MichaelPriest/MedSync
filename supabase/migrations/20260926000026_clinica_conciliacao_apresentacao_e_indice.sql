-- Complementa a ponte Clínica -> Conciliação com índice do FK e data de apresentação.
-- A data de processamento da Conciliação representa, para lotes originados na
-- Clínica, a data em que o lote foi apresentado/enviado.

create index if not exists clinica_conciliacao_bridge_conciliacao_idx
  on medsync_core.clinica_conciliacao_bridge (conciliacao_id);

create or replace function private.trg_sync_clinica_lote_to_conciliacao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v_conciliacao_id uuid;
begin
  if new.status in ('enviado','protocolado','processado') then
    v_conciliacao_id := private.sync_clinica_lote_to_conciliacao(new.id);

    if v_conciliacao_id is not null then
      update public.conciliacoes c
         set data_processamento = coalesce(
               c.data_processamento,
               new.data_envio::date,
               new.created_at::date,
               current_date
             ),
             updated_at = now()
       where c.id = v_conciliacao_id;
    end if;
  end if;

  return new;
end
$fn$;

revoke all on function private.trg_sync_clinica_lote_to_conciliacao()
  from public, anon, authenticated;

update public.conciliacoes c
set data_processamento = coalesce(
      c.data_processamento,
      l.data_envio::date,
      l.created_at::date,
      current_date
    ),
    updated_at = now()
from public.clinica_lotes_tiss l
where c.metadata->>'clinica_lote_id' = l.id::text
  and c.metadata->>'origem' = 'medsync_clinica'
  and c.data_processamento is null;
