-- Identidade TISS Porto confirmada por XML operacional fornecido pelo usuário.
-- Não versiona login, senha ou qualquer outro segredo.
-- A ativação automática continua desligada.

with identities(registro_ans, codigo_prestador) as (
  values
    ('417491'::text, '00542600-2'::text),
    ('312126'::text, '00542600-15'::text),
    ('000582'::text, '00542600-15'::text)
)
update public.convenios_integracao ci
set
  integration_provider = 'DIRECT',
  integration_environment = 'PRODUCTION',
  versao_padrao = '4.01.00',
  versoes_aceitas = array['4.01.00']::text[],
  auth_type = 'BASIC',
  basic_auth_mode = 'TISS_HEADER',
  codigo_prestador_operadora = i.codigo_prestador,
  prestador_codigos = jsonb_build_array(jsonb_build_object(
    'codigo', i.codigo_prestador,
    'escopo', 'PADRAO',
    'descricao', 'Identidade TISS Porto confirmada',
    'ativo', true
  )),
  ativo = false,
  sincronizacao_automatica = false,
  updated_at = now()
from public.convenios c
join identities i
  on regexp_replace(coalesce(c.registro_ans, c.codigo_ans, ''), '\D', '', 'g') = i.registro_ans
where ci.convenio_id = c.id;
