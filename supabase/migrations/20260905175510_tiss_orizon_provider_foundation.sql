-- Provider específico Orizon/Fature para integrações TISS 4.02.00 e 4.03.00.
-- Mantém DIRECT como padrão para não alterar integrações existentes.

alter table public.convenios_integracao
  add column if not exists integration_provider text not null default 'DIRECT',
  add column if not exists integration_environment text not null default 'PRODUCTION',
  add column if not exists url_cancelamento text,
  add column if not exists url_comprovante text,
  add column if not exists url_documentos text,
  add column if not exists orizon_documentos_enabled boolean not null default false;

-- Reconhece configurações Orizon já cadastradas por URL, sem tocar nos demais convênios.
update public.convenios_integracao
set integration_provider = 'ORIZON'
where upper(coalesce(integration_provider, 'DIRECT')) = 'DIRECT'
  and (
    lower(coalesce(url_base, '')) like '%orizonbrasil.com.br%'
    or lower(coalesce(url_lote_guias, '')) like '%orizonbrasil.com.br%'
    or lower(coalesce(url_solicitacao_demonstrativo, '')) like '%orizonbrasil.com.br%'
  );

alter table public.convenios_integracao
  drop constraint if exists convenios_integracao_provider_check;
alter table public.convenios_integracao
  add constraint convenios_integracao_provider_check
  check (upper(integration_provider) in ('DIRECT', 'ORIZON'));

alter table public.convenios_integracao
  drop constraint if exists convenios_integracao_environment_check;
alter table public.convenios_integracao
  add constraint convenios_integracao_environment_check
  check (upper(integration_environment) in ('HOMOLOG', 'PRODUCTION'));

comment on column public.convenios_integracao.integration_provider is
  'Canal técnico da integração TISS. DIRECT para webservice da operadora e ORIZON para Fature/Orizon.';
comment on column public.convenios_integracao.integration_environment is
  'Ambiente técnico do provider: HOMOLOG ou PRODUCTION.';
comment on column public.convenios_integracao.orizon_documentos_enabled is
  'Indica que a operadora contratada disponibiliza Envio Documento via Orizon.';
