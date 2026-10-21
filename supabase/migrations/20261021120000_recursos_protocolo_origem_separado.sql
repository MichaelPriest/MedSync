-- Separa o protocolo de faturamento/conta original do protocolo atribuído pela operadora ao recurso.
-- numero_protocolo continua representando o protocolo do recurso recebido da operadora.
begin;

alter table public.recursos
  add column if not exists numero_protocolo_origem varchar;

comment on column public.recursos.numero_protocolo_origem is
  'Protocolo original do faturamento/conta informado no XML TISS de recurso de glosa; não é o protocolo atribuído pela operadora ao recurso.';

-- Corrige recursos importados de XML que foram marcados indevidamente como já protocolados
-- apenas porque o XML contém o protocolo da conta original.
update public.recursos
set numero_protocolo_origem = coalesce(
      nullif(btrim(numero_protocolo_origem), ''),
      nullif(btrim(numero_protocolo), '')
    ),
    numero_protocolo = null
where coalesce(metadata ->> 'origem', '') in ('XML_RECURSO_GLOSA', 'LOTE_GLOSA')
  and coalesce(status, 'aberto') in ('aberto', 'pendente')
  and data_envio is null
  and data_protocolo is null
  and nullif(btrim(numero_protocolo), '') is not null;

commit;
