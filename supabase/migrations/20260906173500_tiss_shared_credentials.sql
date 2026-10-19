-- Permite que integrações da mesma família usem uma fonte de credenciais já
-- cadastrada, sem duplicar login/senha em várias linhas e sem expor segredos.

alter table public.convenios_integracao
  add column if not exists credential_source_integration_id uuid null
    references public.convenios_integracao(id) on delete set null;

create index if not exists idx_convenios_integracao_credential_source
  on public.convenios_integracao(credential_source_integration_id)
  where credential_source_integration_id is not null;

comment on column public.convenios_integracao.credential_source_integration_id is
  'Fonte opcional de credenciais para integrações que compartilham o mesmo login/senha. Campos próprios prevalecem; a fonte apenas completa campos vazios.';

-- Porto informou a mesma credencial para as três identidades operacionais.
-- A fonte canônica permanece Porto Seguro Saúde; Porto Itaú e PortoMed usam
-- apenas a referência, sem copiar o segredo.
with source_config as (
  select ci.id
  from public.convenios_integracao ci
  join public.convenios c on c.id = ci.convenio_id
  where c.registro_ans = '000582'
  order by ci.updated_at desc nulls last
  limit 1
)
update public.convenios_integracao ci
set credential_source_integration_id = source_config.id,
    updated_at = now()
from public.convenios c, source_config
where c.id = ci.convenio_id
  and c.registro_ans in ('312126', '417491')
  and ci.id <> source_config.id;
