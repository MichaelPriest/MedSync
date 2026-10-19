alter table public.convenios_integracao
  add column if not exists url_solicitacao_procedimento text,
  add column if not exists url_comunicacao_beneficiario text,
  add column if not exists url_lote_anexo text;

comment on column public.convenios_integracao.url_solicitacao_procedimento is
  'Endpoint SOAP TISS para solicitação de procedimento/autorização.';
comment on column public.convenios_integracao.url_comunicacao_beneficiario is
  'Endpoint SOAP TISS para comunicação ao beneficiário.';
comment on column public.convenios_integracao.url_lote_anexo is
  'Endpoint SOAP TISS para envio de lote de anexo.';
