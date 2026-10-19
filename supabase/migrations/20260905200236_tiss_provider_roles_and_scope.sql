-- Preserva os diferentes papeis do prestador dentro da mesma guia TISS.
-- Exemplo real Bradesco/Bloomy: solicitante 56509 e executante/origem 975249 em terapias.

alter table public.guias_tiss
  add column if not exists codigo_prestador_solicitante varchar(40),
  add column if not exists codigo_prestador_executante varchar(40),
  add column if not exists escopo_prestador varchar(40);

comment on column public.guias_tiss.codigo_prestador_solicitante is
  'Código do contratado solicitante na operadora, quando presente no XML TISS.';

comment on column public.guias_tiss.codigo_prestador_executante is
  'Código do contratado executante na operadora, quando presente no XML TISS.';

comment on column public.guias_tiss.escopo_prestador is
  'Escopo assistencial resolvido para seleção da identidade do prestador, por exemplo CONSULTA ou TERAPIA.';
