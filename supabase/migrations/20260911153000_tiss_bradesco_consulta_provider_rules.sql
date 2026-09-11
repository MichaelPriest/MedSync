-- Regras determinísticas de identidade para consultas Bradesco/Bloomy.
-- Evidência revisada em 2026-09-11 em XMLs TISS de Santana e Tatuapé:
-- para estes procedimentos, origem/solicitante/executante = 56509.
-- Nenhum dado de paciente é persistido nesta regra.

with alvo as (
  select c.tenant_id, c.id as convenio_id
  from public.convenios c
  join public.convenios_integracao ci on ci.convenio_id = c.id
  where coalesce(c.registro_ans, c.codigo_ans) = '005711'
    and upper(coalesce(ci.integration_provider, '')) = 'ORIZON'
    and ci.prestador_codigos @> '[{"codigo":"56509"}]'::jsonb
    and ci.prestador_codigos @> '[{"codigo":"975249"}]'::jsonb
), regras(codigo_procedimento, papel, codigo_prestador, escopo) as (
  values
    ('10101012','ORIGEM','56509','CONSULTA'),
    ('10101012','EXECUTANTE','56509','CONSULTA'),
    ('10101012','SOLICITANTE','56509','CONSULTA'),
    ('10101020','ORIGEM','56509','CONSULTA'),
    ('10101020','EXECUTANTE','56509','CONSULTA'),
    ('10101020','SOLICITANTE','56509','CONSULTA'),
    ('10101028','ORIGEM','56509','CONSULTA'),
    ('10101028','EXECUTANTE','56509','CONSULTA'),
    ('10101028','SOLICITANTE','56509','CONSULTA')
), desejadas as (
  select a.tenant_id, a.convenio_id, r.*
  from alvo a cross join regras r
)
update private.tiss_prestador_regras p
set codigo_prestador = d.codigo_prestador,
    escopo = d.escopo,
    ativo = true,
    evidencia = 'XMLs TISS Bradesco/Bloomy Santana e Tatuapé, lotes 56509 revisados em 2026-09-11',
    updated_at = now()
from desejadas d
where p.convenio_id = d.convenio_id
  and p.unidade_id is null
  and p.vigencia_inicio is null
  and p.codigo_procedimento = d.codigo_procedimento
  and p.papel = d.papel;

with alvo as (
  select c.tenant_id, c.id as convenio_id
  from public.convenios c
  join public.convenios_integracao ci on ci.convenio_id = c.id
  where coalesce(c.registro_ans, c.codigo_ans) = '005711'
    and upper(coalesce(ci.integration_provider, '')) = 'ORIZON'
    and ci.prestador_codigos @> '[{"codigo":"56509"}]'::jsonb
    and ci.prestador_codigos @> '[{"codigo":"975249"}]'::jsonb
), regras(codigo_procedimento, papel, codigo_prestador, escopo) as (
  values
    ('10101012','ORIGEM','56509','CONSULTA'),
    ('10101012','EXECUTANTE','56509','CONSULTA'),
    ('10101012','SOLICITANTE','56509','CONSULTA'),
    ('10101020','ORIGEM','56509','CONSULTA'),
    ('10101020','EXECUTANTE','56509','CONSULTA'),
    ('10101020','SOLICITANTE','56509','CONSULTA'),
    ('10101028','ORIGEM','56509','CONSULTA'),
    ('10101028','EXECUTANTE','56509','CONSULTA'),
    ('10101028','SOLICITANTE','56509','CONSULTA')
), desejadas as (
  select a.tenant_id, a.convenio_id, r.*
  from alvo a cross join regras r
)
insert into private.tiss_prestador_regras (
  tenant_id, convenio_id, unidade_id, codigo_procedimento, papel,
  codigo_prestador, escopo, vigencia_inicio, vigencia_fim, ativo, evidencia
)
select
  d.tenant_id, d.convenio_id, null, d.codigo_procedimento, d.papel,
  d.codigo_prestador, d.escopo, null, null, true,
  'XMLs TISS Bradesco/Bloomy Santana e Tatuapé, lotes 56509 revisados em 2026-09-11'
from desejadas d
where not exists (
  select 1
  from private.tiss_prestador_regras p
  where p.convenio_id = d.convenio_id
    and p.unidade_id is null
    and p.vigencia_inicio is null
    and p.codigo_procedimento = d.codigo_procedimento
    and p.papel = d.papel
);
