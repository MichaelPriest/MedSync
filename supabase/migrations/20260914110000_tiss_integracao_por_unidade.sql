-- Permite credenciais/configurações TISS distintas por unidade sem quebrar
-- os registros atuais. As configurações existentes permanecem como padrão
-- do convênio (unidade_id IS NULL).

alter table public.convenios_integracao
  add column if not exists unidade_id uuid null;

do $$
begin
  if not exists (
    select 1
      from pg_constraint
     where conname = 'convenios_integracao_unidade_id_fkey'
       and conrelid = 'public.convenios_integracao'::regclass
  ) then
    alter table public.convenios_integracao
      add constraint convenios_integracao_unidade_id_fkey
      foreign key (unidade_id)
      references public.unidades(id)
      on delete cascade;
  end if;
end $$;

-- O índice legado permitia somente uma integração por convênio.
drop index if exists public.convenios_integracao_convenio_unique;

-- Continua existindo somente uma configuração padrão por convênio.
create unique index if not exists convenios_integracao_convenio_default_unique
  on public.convenios_integracao (convenio_id)
  where unidade_id is null;

-- E no máximo um override para cada combinação convênio + unidade.
create unique index if not exists convenios_integracao_convenio_unidade_unique
  on public.convenios_integracao (convenio_id, unidade_id)
  where unidade_id is not null;

create index if not exists idx_convenios_integracao_unidade
  on public.convenios_integracao (unidade_id)
  where unidade_id is not null;

comment on column public.convenios_integracao.unidade_id is
  'NULL = configuração padrão do convênio; preenchido = configuração WebService/TISS específica da unidade.';
