-- Separa a identidade homologada no cabeçalho TISS da identidade contratual
-- usada no corpo financeiro. Necessário para a família Porto TISS 4.01.00:
-- o cabeçalho usa códigos com sufixo de contrato, enquanto dadosPrestador usa
-- o código base do prestador.

alter table public.convenios_integracao
  add column if not exists codigo_prestador_corpo text;

alter table public.convenios_integracao_unidades
  add column if not exists codigo_prestador_corpo text;

comment on column public.convenios_integracao.codigo_prestador_corpo is
  'Código contratual usado em dadosPrestador/dadosContratado no corpo TISS quando diferente da identidade homologada no cabeçalho.';

comment on column public.convenios_integracao_unidades.codigo_prestador_corpo is
  'Override por unidade do código contratual usado no corpo TISS, sem alterar a identidade do cabeçalho.';

update public.convenios_integracao ci
set codigo_prestador_corpo = '00542600',
    updated_at = now()
from public.convenios c
where c.id = ci.convenio_id
  and coalesce(c.registro_ans, c.codigo_ans) in ('000582', '312126', '417491')
  and coalesce(nullif(btrim(ci.codigo_prestador_corpo), ''), '') <> '00542600';
