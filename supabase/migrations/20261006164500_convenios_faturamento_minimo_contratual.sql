alter table public.convenios
  add column if not exists faturamento_minimo_mensal numeric,
  add column if not exists procedimentos_fora_faturamento_minimo text[] not null default '{}'::text[];

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'convenios_faturamento_minimo_mensal_check'
  ) then
    alter table public.convenios
      add constraint convenios_faturamento_minimo_mensal_check
      check (faturamento_minimo_mensal is null or faturamento_minimo_mensal >= 0);
  end if;
end $$;

comment on column public.convenios.faturamento_minimo_mensal is
  'Valor mínimo mensal contratual garantido pela operadora, quando aplicável.';
comment on column public.convenios.procedimentos_fora_faturamento_minimo is
  'Códigos de procedimentos que são faturados por fora e não compõem a base do mínimo contratual.';
