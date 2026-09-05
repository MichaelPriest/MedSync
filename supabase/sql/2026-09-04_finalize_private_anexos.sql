-- Finaliza a migração do bucket privado `anexos` sem quebrar fluxos legados.
-- URLs públicas antigas passam a ser apenas localizadores internos e nunca
-- concedem acesso direto ao objeto. O acesso real ocorre por URL assinada.

create or replace function public.normalizar_anexo_privado()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_path text;
begin
  v_path := nullif(btrim(new.storage_path), '');

  if v_path is null and new.url is not null then
    if new.url like '%/storage/v1/object/public/anexos/%' then
      v_path := split_part(
        regexp_replace(new.url, '^.*?/storage/v1/object/public/anexos/', ''),
        '?',
        1
      );
    elsif new.url like 'medsync-private://anexos/%' then
      v_path := split_part(
        regexp_replace(new.url, '^medsync-private://anexos/', ''),
        '?',
        1
      );
    end if;
  end if;

  if v_path is not null then
    new.storage_path := v_path;
    new.url := 'medsync-private://anexos/' || v_path;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_normalizar_anexo_privado on public.anexos;
create trigger trg_normalizar_anexo_privado
before insert or update of url, storage_path
on public.anexos
for each row
execute function public.normalizar_anexo_privado();

update public.anexos
set url = 'medsync-private://anexos/' || storage_path,
    updated_at = now()
where storage_path is not null
  and btrim(storage_path) <> ''
  and (
    url is null
    or url like '%/storage/v1/object/public/anexos/%'
    or url like 'medsync-private://anexos/%'
  );

comment on function public.normalizar_anexo_privado() is
'Normaliza anexos do bucket privado: mantém storage_path e persiste apenas localizador medsync-private, nunca URL pública utilizável.';
