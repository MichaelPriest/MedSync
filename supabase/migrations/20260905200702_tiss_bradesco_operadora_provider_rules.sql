with alvo as (
  select c.tenant_id, c.id as convenio_id
  from public.convenios c
  where upper(c.nome) = 'BRADESCO SAÚDE - OPERADORA DE PLANOS S/A'
    and regexp_replace(coalesce(c.registro_ans,c.codigo_ans,''),'\D','','g') = '421715'
), regras(codigo_procedimento, papel, codigo_prestador, escopo) as (
  values
    ('84250267','ORIGEM','975249','TERAPIA'), ('84250267','EXECUTANTE','975249','TERAPIA'), ('84250267','SOLICITANTE','56509','TERAPIA'),
    ('84250917','ORIGEM','975249','TERAPIA'), ('84250917','EXECUTANTE','975249','TERAPIA'), ('84250917','SOLICITANTE','56509','TERAPIA'),
    ('84250925','ORIGEM','975249','TERAPIA'), ('84250925','EXECUTANTE','975249','TERAPIA'), ('84250925','SOLICITANTE','56509','TERAPIA'),
    ('84250933','ORIGEM','975249','TERAPIA'), ('84250933','EXECUTANTE','975249','TERAPIA'), ('84250933','SOLICITANTE','56509','TERAPIA'),
    ('84250950','ORIGEM','975249','TERAPIA'), ('84250950','EXECUTANTE','975249','TERAPIA'), ('84250950','SOLICITANTE','56509','TERAPIA')
)
insert into private.tiss_prestador_regras (tenant_id, convenio_id, codigo_procedimento, papel, codigo_prestador, escopo, evidencia)
select a.tenant_id, a.convenio_id, r.codigo_procedimento, r.papel, r.codigo_prestador, r.escopo,
       'Regra confirmada pelo usuário para BRADESCO SAÚDE - OPERADORA DE PLANOS S/A (ANS 421715), baseada no mesmo conjunto terapêutico do XML Bradesco/Bloomy TISS 4.01.00.'
from alvo a cross join regras r
on conflict (convenio_id, codigo_procedimento, papel)
do update set codigo_prestador = excluded.codigo_prestador,
              escopo = excluded.escopo,
              ativo = true,
              evidencia = excluded.evidencia,
              updated_at = now();

update public.guias_tiss g
set codigo_prestador_operadora = '975249',
    codigo_prestador_executante = '975249',
    codigo_prestador_solicitante = '56509',
    escopo_prestador = 'TERAPIA',
    updated_at = now()
where g.convenio_id in (
  select c.id from public.convenios c
  where upper(c.nome) = 'BRADESCO SAÚDE - OPERADORA DE PLANOS S/A'
    and regexp_replace(coalesce(c.registro_ans,c.codigo_ans,''),'\D','','g') = '421715'
)
and exists (
  select 1
  from jsonb_array_elements(
    case when jsonb_typeof(coalesce(g.procedimentos,'[]'::jsonb)) = 'array'
         then coalesce(g.procedimentos,'[]'::jsonb)
         else '[]'::jsonb end
  ) p
  where coalesce(p->>'codigoProcedimento',p->>'codigo_procedimento',p->>'codigo') in ('84250267','84250917','84250925','84250933','84250950')
)
and coalesce(regexp_replace(g.codigo_prestador_operadora,'\D','','g'),'') in ('','975249','00000000975249');
