-- Permite que uma mesma operadora/convênio utilize identidades diferentes do prestador
-- conforme o escopo assistencial (ex.: consultas x terapias), preservando o campo legado.

alter table public.convenios_integracao
  add column if not exists prestador_codigos jsonb not null default '[]'::jsonb,
  add column if not exists basic_auth_mode text not null default 'HTTP_BASIC';

alter table public.convenios_integracao
  drop constraint if exists convenios_integracao_basic_auth_mode_check;

alter table public.convenios_integracao
  add constraint convenios_integracao_basic_auth_mode_check
  check (upper(basic_auth_mode) in ('HTTP_BASIC', 'TISS_HEADER', 'BOTH'));

comment on column public.convenios_integracao.prestador_codigos is
  'Lista de identidades do prestador por escopo. Estrutura esperada: [{codigo, escopo, descricao, ativo}]. O campo codigo_prestador_operadora permanece como fallback legado.';

comment on column public.convenios_integracao.basic_auth_mode is
  'Para integrações DIRECT com BASIC: HTTP_BASIC envia Authorization, TISS_HEADER envia loginSenhaPrestador no cabeçalho TISS, BOTH envia em ambos. Orizon sempre usa o cabeçalho TISS conforme adapter específico.';
