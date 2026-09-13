-- Issue #79: preserve the semantic difference between an absent tax nature
-- and a tax explicitly reported as zero by the TISS source.
--
-- Existing historical values are left untouched. This migration only removes
-- defaults/NOT NULL constraints that would otherwise turn missing source data
-- into synthetic zeroes on future writes.

alter table public.conciliacoes
  alter column valor_irrf drop not null,
  alter column valor_irrf drop default,
  alter column valor_iss drop not null,
  alter column valor_iss drop default,
  alter column valor_inss drop not null,
  alter column valor_inss drop default,
  alter column valor_pis drop not null,
  alter column valor_pis drop default,
  alter column valor_cofins drop not null,
  alter column valor_cofins drop default,
  alter column valor_csll drop not null,
  alter column valor_csll drop default,
  alter column valor_tributos drop default;

alter table public.guias_tiss
  alter column valor_irrf drop not null,
  alter column valor_irrf drop default,
  alter column valor_iss drop not null,
  alter column valor_iss drop default,
  alter column valor_inss drop not null,
  alter column valor_inss drop default,
  alter column valor_pis drop not null,
  alter column valor_pis drop default,
  alter column valor_cofins drop not null,
  alter column valor_cofins drop default,
  alter column valor_csll drop not null,
  alter column valor_csll drop default,
  alter column valor_tributos drop default;
