-- Isola credenciais TISS de Porto Seguros Itaú Saúde e PortoMed.
--
-- O portal de conectividade é compartilhado pela família Porto, porém isso não
-- comprova que o mesmo login/senha esteja habilitado para todos os registros ANS.
-- Como os testes de 312126 e 417491 apresentaram erro e ainda não há retorno TISS
-- real registrado para esses convênios, removemos o fallback para a credencial da
-- Porto Seguro Saúde (000582) até homologação individual.
--
-- Não apaga credenciais próprias eventualmente cadastradas e não altera qualquer
-- dado financeiro. Apenas desliga integração/automação e remove a herança.

begin;

update public.convenios_integracao ci
set
  credential_source_integration_id = null,
  ativo = false,
  sincronizacao_automatica = false,
  updated_at = now()
from public.convenios c
where c.id = ci.convenio_id
  and regexp_replace(coalesce(c.registro_ans, c.codigo_ans, ''), '\D', '', 'g') in ('312126', '417491');

commit;
