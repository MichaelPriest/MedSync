alter table public.conciliacoes
  add column if not exists valor_irrf numeric not null default 0,
  add column if not exists valor_iss numeric not null default 0,
  add column if not exists valor_inss numeric not null default 0,
  add column if not exists valor_pis numeric not null default 0,
  add column if not exists valor_cofins numeric not null default 0,
  add column if not exists valor_csll numeric not null default 0;

alter table public.guias_tiss
  add column if not exists valor_irrf numeric not null default 0,
  add column if not exists valor_iss numeric not null default 0,
  add column if not exists valor_inss numeric not null default 0,
  add column if not exists valor_pis numeric not null default 0,
  add column if not exists valor_cofins numeric not null default 0,
  add column if not exists valor_csll numeric not null default 0;

comment on column public.conciliacoes.valor_irrf is 'IRRF TISS código 01, somente quando informado no demonstrativo/XML';
comment on column public.conciliacoes.valor_iss is 'ISS TISS código 02, somente quando informado no demonstrativo/XML';
comment on column public.conciliacoes.valor_inss is 'INSS TISS código 03, somente quando informado no demonstrativo/XML';
comment on column public.conciliacoes.valor_pis is 'PIS TISS código 04, somente quando informado no demonstrativo/XML';
comment on column public.conciliacoes.valor_cofins is 'COFINS TISS código 05, somente quando informado no demonstrativo/XML';
comment on column public.conciliacoes.valor_csll is 'CSLL TISS código 06, somente quando informado no demonstrativo/XML';

comment on column public.guias_tiss.valor_irrf is 'IRRF TISS código 01 rateado a partir do demonstrativo/XML';
comment on column public.guias_tiss.valor_iss is 'ISS TISS código 02 rateado a partir do demonstrativo/XML';
comment on column public.guias_tiss.valor_inss is 'INSS TISS código 03 rateado a partir do demonstrativo/XML';
comment on column public.guias_tiss.valor_pis is 'PIS TISS código 04 rateado a partir do demonstrativo/XML';
comment on column public.guias_tiss.valor_cofins is 'COFINS TISS código 05 rateado a partir do demonstrativo/XML';
comment on column public.guias_tiss.valor_csll is 'CSLL TISS código 06 rateado a partir do demonstrativo/XML';
