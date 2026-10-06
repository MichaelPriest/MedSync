-- Regras contratuais podem variar por unidade para o mesmo convênio.
-- NULL no vínculo herda a configuração padrão cadastrada em public.convenios.

alter table public.convenios_unidades
  add column if not exists faturamento_minimo_mensal numeric,
  add column if not exists procedimentos_fora_faturamento_minimo text[];

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'convenios_unidades_faturamento_minimo_mensal_check'
  ) then
    alter table public.convenios_unidades
      add constraint convenios_unidades_faturamento_minimo_mensal_check
      check (faturamento_minimo_mensal is null or faturamento_minimo_mensal >= 0);
  end if;
end $$;

comment on column public.convenios_unidades.faturamento_minimo_mensal is
  'Override por unidade do faturamento mínimo mensal; null herda o valor padrão do convênio.';
comment on column public.convenios_unidades.procedimentos_fora_faturamento_minimo is
  'Override por unidade dos procedimentos fora do mínimo; null herda a lista padrão do convênio.';

-- Unimed Salto/Itu - regras específicas do tenant Bloomy.
update public.convenios_unidades cu
set faturamento_minimo_mensal = 200000
from public.unidades u, public.convenios c
where u.id = cu.unidade_id
  and c.id = cu.convenio_id
  and u.tenant_id = cu.tenant_id
  and c.tenant_id = cu.tenant_id
  and regexp_replace(coalesce(c.cnpj, ''), '\\D', '', 'g') = '58837188000107'
  and regexp_replace(coalesce(u.cnpj, ''), '\\D', '', 'g') = '20384928000558';

update public.convenios_unidades cu
set faturamento_minimo_mensal = 400000
from public.unidades u, public.convenios c
where u.id = cu.unidade_id
  and c.id = cu.convenio_id
  and u.tenant_id = cu.tenant_id
  and c.tenant_id = cu.tenant_id
  and regexp_replace(coalesce(c.cnpj, ''), '\\D', '', 'g') = '58837188000107'
  and regexp_replace(coalesce(u.cnpj, ''), '\\D', '', 'g') = '20384928000396';
