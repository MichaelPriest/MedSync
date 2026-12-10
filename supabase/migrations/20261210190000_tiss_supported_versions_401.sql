-- MedSync — suporte operacional restrito ao TISS 4.01.00, 4.02.00 e 4.03.00.
-- Não altera automaticamente a versão contratual de nenhum convênio legado.
-- Se houver configuração selecionada em versão antiga, a migração falha com
-- diagnóstico explícito para que o convênio seja reconfigurado antes da aplicação.

do $$
begin
  if exists (
    select 1 from public.convenios_integracao
    where versao_padrao is not null
      and versao_padrao not in ('4.01.00', '4.02.00', '4.03.00')
  ) then
    raise exception 'TISS_LEGADO_CONFIGURADO: atualize versao_padrao dos convênios antes de aplicar esta migração.';
  end if;

  if exists (
    select 1 from public.clinica_convenio_tiss_vigencias
    where versao_tiss not in ('4.01.00', '4.02.00', '4.03.00')
  ) then
    raise exception 'TISS_LEGADO_EM_VIGENCIA: encerre e substitua vigências TISS anteriores a 4.01.00 antes de aplicar esta migração.';
  end if;

  if exists (
    select 1 from public.clinica_configuracoes
    where versao_tiss_padrao not in ('4.01.00', '4.02.00', '4.03.00')
  ) then
    raise exception 'TISS_LEGADO_NA_CLINICA: atualize versao_tiss_padrao para 4.01.00, 4.02.00 ou 4.03.00 antes de aplicar esta migração.';
  end if;
end
$$;

alter table public.convenios_integracao
  alter column versoes_aceitas
  set default array['4.01.00', '4.02.00', '4.03.00']::text[];

update public.convenios_integracao ci
set versoes_aceitas = coalesce(
  (
    select array_agg(v order by v)
    from unnest(ci.versoes_aceitas) as accepted(v)
    where v in ('4.01.00', '4.02.00', '4.03.00')
  ),
  array['4.01.00', '4.02.00', '4.03.00']::text[]
);

alter table public.convenios_integracao
  drop constraint if exists convenios_integracao_versao_padrao_check;

alter table public.convenios_integracao
  add constraint convenios_integracao_versao_padrao_check
  check (
    versao_padrao is null or
    versao_padrao = any (array['4.01.00', '4.02.00', '4.03.00']::text[])
  );

alter table public.clinica_convenio_tiss_vigencias
  drop constraint if exists clinica_convenio_tiss_vigencias_versao_tiss_check;

alter table public.clinica_convenio_tiss_vigencias
  add constraint clinica_convenio_tiss_vigencias_versao_tiss_check
  check (versao_tiss = any (array['4.01.00', '4.02.00', '4.03.00']::text[]));

alter table public.clinica_configuracoes
  drop constraint if exists clinica_configuracoes_versao_tiss_padrao_check;

alter table public.clinica_configuracoes
  add constraint clinica_configuracoes_versao_tiss_padrao_check
  check (versao_tiss_padrao = any (array['4.01.00', '4.02.00', '4.03.00']::text[]));

comment on column public.convenios_integracao.versoes_aceitas is
  'Versões TISS suportadas pelo MedSync: 4.01.00, 4.02.00 e 4.03.00.';
