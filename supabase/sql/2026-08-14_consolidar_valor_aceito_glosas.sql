-- Consolida o valor aceito das glosas nas guias e nas conciliacoes.
-- glosas.valor_aceito permanece como origem do dado para preservar a
-- compatibilidade com os registros e telas existentes.
alter table if exists public.conciliacoes
  add column if not exists valor_glosa_aceito numeric(15, 2) not null default 0;

alter table if exists public.guias_tiss
  add column if not exists valor_glosa_aceito numeric(15, 2) not null default 0;

comment on column public.conciliacoes.valor_glosa_aceito is
  'Soma dos valores de glosa aceitos pelo prestador nesta conciliacao.';
comment on column public.guias_tiss.valor_glosa_aceito is
  'Soma dos valores de glosa aceitos pelo prestador nesta guia.';

create or replace function public.valor_aceito_glosa_numerico(valor text)
returns numeric
language sql
immutable
as $$
  select case
    when trim(coalesce(valor, '')) ~ '^[0-9]+([,.][0-9]+)?$'
      then replace(trim(valor), ',', '.')::numeric
    else 0::numeric
  end;
$$;

create or replace function public.recalcular_valor_aceito_glosas(p_conciliacao_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_conciliacao_id is null then
    return;
  end if;

  update public.guias_tiss guia
     set valor_glosa_aceito = coalesce((
       select sum(public.valor_aceito_glosa_numerico(glosa.valor_aceito))
         from public.glosas glosa
        where glosa.guia_tiss_id = guia.id
          and glosa.status in ('aceito', 'aceita', 'deferida')
     ), 0)
   where guia.conciliacao_id = p_conciliacao_id;

  update public.conciliacoes conciliacao
     set valor_glosa_aceito = coalesce((
       select sum(public.valor_aceito_glosa_numerico(glosa.valor_aceito))
         from public.glosas glosa
        where glosa.conciliacao_id = conciliacao.id
          and glosa.status in ('aceito', 'aceita', 'deferida')
     ), 0)
   where conciliacao.id = p_conciliacao_id;
end;
$$;

create or replace function public.sincronizar_valor_aceito_glosas()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    perform public.recalcular_valor_aceito_glosas(old.conciliacao_id);
    return old;
  elsif tg_op = 'INSERT' then
    perform public.recalcular_valor_aceito_glosas(new.conciliacao_id);
    return new;
  end if;

  if new.conciliacao_id is distinct from old.conciliacao_id then
    perform public.recalcular_valor_aceito_glosas(old.conciliacao_id);
  end if;
  perform public.recalcular_valor_aceito_glosas(new.conciliacao_id);
  return new;
end;
$$;

drop trigger if exists trigger_sincronizar_valor_aceito_glosas on public.glosas;
create trigger trigger_sincronizar_valor_aceito_glosas
after insert or update of valor_aceito, status, guia_tiss_id, conciliacao_id or delete
on public.glosas
for each row execute function public.sincronizar_valor_aceito_glosas();

do $$
declare
  conciliacao record;
begin
  for conciliacao in select id from public.conciliacoes loop
    perform public.recalcular_valor_aceito_glosas(conciliacao.id);
  end loop;
end;
$$;
