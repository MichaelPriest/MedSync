-- MedSync Clínica — expõe no faturamento os campos TISS do atendimento
-- necessários para validar e gerar o XML do lote sem depender de dados ocultos.

create or replace view public.clinica_tiss_fila_faturamento
with (security_invoker = true)
as
select
  g.id,
  g.tenant_id,
  g.unidade_id,
  g.atendimento_id,
  g.convenio_id,
  g.tipo_guia,
  g.numero_guia_prestador,
  g.numero_guia_operadora,
  g.versao_tiss,
  g.status,
  g.valor_total,
  g.created_at,
  p.nome as paciente_nome,
  b.numero_carteira,
  c.nome as convenio_nome,
  a.codigo_atendimento,
  a.carater_atendimento,
  pr.nome as profissional_nome,
  pr.cbo,
  coalesce(b.numero_carteira, '') <> '' as tem_carteira,
  coalesce(pr.cbo, '') <> '' as tem_cbo,
  exists (
    select 1
    from public.clinica_guia_itens gi
    where gi.guia_id = g.id
  ) as tem_itens,
  a.tiss_tipo_atendimento,
  a.tiss_indicador_acidente,
  a.tiss_tipo_consulta,
  a.tiss_motivo_encerramento,
  a.tiss_cobertura_especial,
  a.tiss_regime_atendimento,
  a.tiss_saude_ocupacional,
  a.atendimento_rn
from public.clinica_guias_tiss g
join public.clinica_atendimentos a on a.id = g.atendimento_id
join public.clinica_pacientes p on p.id = g.paciente_id
left join public.clinica_beneficiarios b on b.id = g.beneficiario_id
join public.convenios c on c.id = g.convenio_id
left join public.clinica_profissionais pr on pr.id = g.profissional_id;

grant select on public.clinica_tiss_fila_faturamento to authenticated;
