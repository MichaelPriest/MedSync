-- Materialização de glosa existente não altera valor aceito.
-- Evita exigir contexto auth em manutenções e não executa recálculo desnecessário.

create or replace function public.sincronizar_valor_aceito_glosas()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if tg_op = 'DELETE' then
    perform public.recalcular_valor_aceito_glosas(old.conciliacao_id);
    return old;
  elsif tg_op = 'INSERT' then
    if coalesce(new.metadata->>'origem', '') = 'materializacao_guia_existente' then
      return new;
    end if;
    perform public.recalcular_valor_aceito_glosas(new.conciliacao_id);
    return new;
  end if;

  if new.conciliacao_id is distinct from old.conciliacao_id then
    perform public.recalcular_valor_aceito_glosas(old.conciliacao_id);
  end if;
  perform public.recalcular_valor_aceito_glosas(new.conciliacao_id);
  return new;
end;
$function$;
