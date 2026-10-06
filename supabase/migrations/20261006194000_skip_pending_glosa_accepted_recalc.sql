-- Glosas pendentes não alteram o valor de glosa aceita.
-- Evita recalcular todas as guias da conciliação a cada INSERT/DELETE pendente,
-- reduzindo timeouts em importações Solus com muitas guias.

create or replace function public.sincronizar_valor_aceito_glosas()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_status_old text := lower(coalesce(old.status, ''));
  v_status_new text := lower(coalesce(new.status, ''));
  v_old_relevante boolean := false;
  v_new_relevante boolean := false;
begin
  if tg_op = 'INSERT' then
    if coalesce(new.metadata->>'origem', '') = 'materializacao_guia_existente' then
      return new;
    end if;

    v_new_relevante := v_status_new in ('aceito', 'aceita', 'deferida');
    if not v_new_relevante then
      return new;
    end if;

    perform public.recalcular_valor_aceito_glosas(new.conciliacao_id);
    return new;
  elsif tg_op = 'DELETE' then
    v_old_relevante := v_status_old in ('aceito', 'aceita', 'deferida');
    if not v_old_relevante then
      return old;
    end if;

    perform public.recalcular_valor_aceito_glosas(old.conciliacao_id);
    return old;
  end if;

  v_old_relevante := v_status_old in ('aceito', 'aceita', 'deferida');
  v_new_relevante := v_status_new in ('aceito', 'aceita', 'deferida');

  if not (
    new.conciliacao_id is distinct from old.conciliacao_id
    or new.status is distinct from old.status
    or new.valor_aceito is distinct from old.valor_aceito
    or new.valor is distinct from old.valor
  ) then
    return new;
  end if;

  if new.conciliacao_id is distinct from old.conciliacao_id and v_old_relevante then
    perform public.recalcular_valor_aceito_glosas(old.conciliacao_id);
  end if;

  if v_old_relevante or v_new_relevante then
    perform public.recalcular_valor_aceito_glosas(new.conciliacao_id);
  end if;

  return new;
end;
$function$;
