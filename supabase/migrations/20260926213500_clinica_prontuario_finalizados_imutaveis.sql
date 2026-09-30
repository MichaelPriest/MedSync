create or replace function public.clinica_proteger_triagem_concluida()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_catalog
as $fn$
begin
  if old.concluida_em is not null then
    raise exception 'TRIAGEM_CONCLUIDA_IMUTAVEL' using errcode='23514';
  end if;
  return case when tg_op='DELETE' then old else new end;
end
$fn$;

drop trigger if exists trg_clinica_proteger_triagem_concluida
  on public.clinica_triagens;
create trigger trg_clinica_proteger_triagem_concluida
before update or delete on public.clinica_triagens
for each row execute function public.clinica_proteger_triagem_concluida();

create or replace function public.clinica_proteger_avaliacao_finalizada()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_catalog
as $fn$
begin
  if old.status in ('concluida','cancelada') then
    raise exception 'AVALIACAO_FINALIZADA_IMUTAVEL' using errcode='23514';
  end if;
  return case when tg_op='DELETE' then old else new end;
end
$fn$;

drop trigger if exists trg_clinica_proteger_avaliacao_finalizada
  on public.clinica_avaliacoes_interprofissionais;
create trigger trg_clinica_proteger_avaliacao_finalizada
before update or delete on public.clinica_avaliacoes_interprofissionais
for each row execute function public.clinica_proteger_avaliacao_finalizada();

revoke all on function public.clinica_proteger_triagem_concluida()
  from public, anon, authenticated;
revoke all on function public.clinica_proteger_avaliacao_finalizada()
  from public, anon, authenticated;
