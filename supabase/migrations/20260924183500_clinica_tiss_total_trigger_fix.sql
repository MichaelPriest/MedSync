-- Corrige o trigger de total criado no nucleo clinico.
create or replace function public.clinica_recalcular_total_guia()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_guia_id uuid;
begin
  if tg_op = 'DELETE' then
    v_guia_id := old.guia_id;
  else
    v_guia_id := new.guia_id;
  end if;

  update public.clinica_guias_tiss g
     set valor_total = coalesce((
       select sum(i.valor_total)
       from public.clinica_guia_itens i
       where i.guia_id = v_guia_id
     ), 0),
         updated_at = now()
   where g.id = v_guia_id;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

revoke all on function public.clinica_recalcular_total_guia() from public, anon, authenticated;
