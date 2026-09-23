create or replace function public.atualizar_possui_recurso_glosa()
returns trigger
language plpgsql
as $function$
begin
  if tg_op = 'INSERT' then
    if new.glosa_id is not null then
      update public.glosas
         set possui_recurso = true,
             status = 'em_recurso',
             updated_at = now()
       where id = new.glosa_id;
    end if;
    return null;
  end if;

  if tg_op = 'UPDATE' then
    -- Alterações financeiras/status do recurso não devem reabrir a glosa.
    -- Sincronizamos a glosa somente quando o vínculo glosa_id muda.
    if new.glosa_id is distinct from old.glosa_id then
      if old.glosa_id is not null and not exists (
        select 1
          from public.recursos
         where glosa_id = old.glosa_id
           and id <> new.id
      ) then
        update public.glosas
           set possui_recurso = false,
               status = 'pendente',
               updated_at = now()
         where id = old.glosa_id;
      end if;

      if new.glosa_id is not null then
        update public.glosas
           set possui_recurso = true,
               status = 'em_recurso',
               updated_at = now()
         where id = new.glosa_id;
      end if;
    end if;
    return null;
  end if;

  if tg_op = 'DELETE' and old.glosa_id is not null then
    if not exists (
      select 1 from public.recursos where glosa_id = old.glosa_id
    ) then
      update public.glosas
         set possui_recurso = false,
             status = 'pendente',
             updated_at = now()
       where id = old.glosa_id;
    end if;
  end if;

  return null;
end;
$function$;
