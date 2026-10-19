-- Cadastro de identidade do prestador confirmado no portal Orizon/Fature em 2026-09-10.
-- A identidade TISS do remetente segue o choice da ANS: CNPJ OU codigoPrestadorNaOperadora.
-- Esta migração não altera ativação, sincronização automática, credenciais ou dados financeiros.

with alvos as (
  select
    ci.id as integracao_id,
    regexp_replace(coalesce(c.registro_ans, c.codigo_ans, ''), '\D', '', 'g') as registro_ans
  from public.convenios_integracao ci
  join public.convenios c on c.id = ci.convenio_id
  where upper(coalesce(ci.integration_provider, '')) = 'ORIZON'
    and regexp_replace(coalesce(c.registro_ans, c.codigo_ans, ''), '\D', '', 'g') in ('421715', '005711', '333689', '359661')
)
update public.convenios_integracao ci
set
  cnpj_prestador = case
    when alvos.registro_ans in ('333689', '359661') then '20384928000124'
    when alvos.registro_ans in ('421715', '005711') then null
    else ci.cnpj_prestador
  end,
  codigo_prestador_operadora = case
    -- Bradesco possui duas identificações possíveis no cadastro Orizon; não escolher uma globalmente.
    when alvos.registro_ans in ('421715', '005711') then null
    -- Mediservice e Omint são identificados por CNPJ; não duplicar o CNPJ como código da operadora.
    when alvos.registro_ans in ('333689', '359661') then null
    else ci.codigo_prestador_operadora
  end,
  prestador_codigos = case
    when alvos.registro_ans = '421715' then jsonb_build_array(
      jsonb_build_object('codigo', '975249', 'escopo', '', 'descricao', 'Cadastro Orizon/Fature', 'ativo', true),
      jsonb_build_object('codigo', '56509', 'escopo', '', 'descricao', 'Cadastro Orizon/Fature', 'ativo', true)
    )
    when alvos.registro_ans in ('333689', '359661') then '[]'::jsonb
    else ci.prestador_codigos
  end,
  updated_at = now()
from alvos
where ci.id = alvos.integracao_id;
