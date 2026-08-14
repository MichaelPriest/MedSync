alter table if exists public.conciliacoes
  add column if not exists valor_recurso_deferido numeric(15, 2) not null default 0,
  add column if not exists valor_recurso_indeferido numeric(15, 2) not null default 0;

alter table if exists public.guias_tiss
  add column if not exists valor_recurso_deferido numeric(15, 2) not null default 0,
  add column if not exists valor_recurso_indeferido numeric(15, 2) not null default 0;

comment on column public.conciliacoes.valor_recurso_deferido is
  'Total dos recursos deferidos pela operadora nesta conciliacao.';
comment on column public.conciliacoes.valor_recurso_indeferido is
  'Total dos recursos indeferidos pela operadora nesta conciliacao.';
comment on column public.guias_tiss.valor_recurso_deferido is
  'Total dos itens de recurso deferidos para esta guia.';
comment on column public.guias_tiss.valor_recurso_indeferido is
  'Total dos itens de recurso indeferidos para esta guia.';
