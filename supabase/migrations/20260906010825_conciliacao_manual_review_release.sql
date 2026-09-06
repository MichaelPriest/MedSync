alter table public.conciliacoes
  add column if not exists divergencia_status text not null default 'nao_avaliada',
  add column if not exists divergencia_tipo text,
  add column if not exists divergencia_observacao text,
  add column if not exists divergencia_atualizada_em timestamptz,
  add column if not exists divergencia_atualizada_por uuid,
  add column if not exists liberacao_status text not null default 'nao_solicitada',
  add column if not exists liberacao_solicitada_em timestamptz,
  add column if not exists liberacao_solicitada_por uuid,
  add column if not exists liberacao_decidida_em timestamptz,
  add column if not exists liberacao_decidida_por uuid,
  add column if not exists liberacao_observacao text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'conciliacoes_divergencia_status_check'
      and conrelid = 'public.conciliacoes'::regclass
  ) then
    alter table public.conciliacoes
      add constraint conciliacoes_divergencia_status_check
      check (divergencia_status in ('nao_avaliada','em_analise','justificada','resolvida','devolvida'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'conciliacoes_liberacao_status_check'
      and conrelid = 'public.conciliacoes'::regclass
  ) then
    alter table public.conciliacoes
      add constraint conciliacoes_liberacao_status_check
      check (liberacao_status in ('nao_solicitada','aguardando','liberada','devolvida'));
  end if;
end $$;

update public.conciliacoes
set divergencia_status = 'resolvida',
    liberacao_status = 'liberada',
    liberacao_decidida_em = coalesce(updated_at, now())
where status in ('conciliada','conciliada_com_glosa')
  and liberacao_status = 'nao_solicitada';

create index if not exists idx_conciliacoes_fluxo_manual
  on public.conciliacoes (tenant_id, liberacao_status, divergencia_status, updated_at desc);

comment on column public.conciliacoes.divergencia_status is 'Etapa interna do processo manual de conciliacao; nao corresponde a dominio TISS.';
comment on column public.conciliacoes.liberacao_status is 'Gate interno de revisao/liberacao da conciliacao manual; nao corresponde a mensagem ou status TISS.';
