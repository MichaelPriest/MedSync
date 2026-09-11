-- Alinha configurações Orizon/Fature aos manuais oficiais TISS 4.02.00 (out/2025)
-- e TISS 4.03.00 (mai/2026).
--
-- Não altera valores financeiros, conciliações ou credenciais.

create or replace function private.enforce_orizon_v402_homolog_wsdl_endpoints()
returns trigger
language plpgsql
set search_path = pg_catalog, public, private
as $$
begin
  if upper(coalesce(new.integration_provider, '')) = 'ORIZON'
     and upper(coalesce(new.integration_environment, '')) = 'HOMOLOG'
     and coalesce(new.versao_padrao, '') = '4.02.00' then
    new.url_recurso_glosa := 'https://wsp.hom.orizonbrasil.com.br:6281/tiss/v40200/tissEnviaRecursoGlosa';
    new.url_status_recurso_glosa := 'https://wsp.hom.orizonbrasil.com.br:6281/tiss/v40200/tissSolicitaStatusRecurso';
  end if;
  return new;
end;
$$;

-- Corrige qualquer configuração 4.02 de homologação que tenha herdado o host
-- antigo "wsp-hom". O manual atual usa "wsp.hom".
update public.convenios_integracao
set
  url_recurso_glosa = 'https://wsp.hom.orizonbrasil.com.br:6281/tiss/v40200/tissEnviaRecursoGlosa',
  url_status_recurso_glosa = 'https://wsp.hom.orizonbrasil.com.br:6281/tiss/v40200/tissSolicitaStatusRecurso',
  updated_at = now()
where upper(coalesce(integration_provider, '')) = 'ORIZON'
  and upper(coalesce(integration_environment, '')) = 'HOMOLOG'
  and coalesce(versao_padrao, '') = '4.02.00';

-- Em homologação o demonstrativo usa /fature/tiss; em produção, os manuais
-- 4.02 e 4.03 publicam /tiss (sem /fature).
update public.convenios_integracao
set
  url_solicitacao_demonstrativo = case coalesce(versao_padrao, '')
    when '4.02.00' then 'https://wsp.orizonbrasil.com.br:6281/tiss/v40200/tissSolicitaDemonstrativo'
    when '4.03.00' then 'https://wsp.orizonbrasil.com.br:6281/tiss/v40300/tissSolicitaDemonstrativo'
    else url_solicitacao_demonstrativo
  end,
  updated_at = now()
where upper(coalesce(integration_provider, '')) = 'ORIZON'
  and upper(coalesce(integration_environment, '')) = 'PRODUCTION'
  and coalesce(versao_padrao, '') in ('4.02.00', '4.03.00');

-- Bradesco/Fature: o cadastro de identidade confirmado possui dois códigos de
-- prestador e a documentação Orizon usa codigoPrestadorNaOperadora no remetente.
-- Não escolhemos um deles por aproximação: removemos somente o fallback de CNPJ.
-- A chamada continuará exigindo código resolvido por guia/unidade/conciliação ou
-- seleção explícita quando houver mais de um código possível.
update public.convenios_integracao ci
set cnpj_prestador = null,
    updated_at = now()
from public.convenios c
where c.id = ci.convenio_id
  and upper(coalesce(ci.integration_provider, '')) = 'ORIZON'
  and coalesce(nullif(c.registro_ans, ''), nullif(c.codigo_ans, '')) in ('005711', '421715')
  and nullif(btrim(coalesce(ci.codigo_prestador_operadora, '')), '') is null
  and jsonb_array_length(coalesce(ci.prestador_codigos, '[]'::jsonb)) > 1;
