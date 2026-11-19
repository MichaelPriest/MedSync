-- Índices das novas FKs de cobrança CBO apontadas pelo advisory de performance.
create index if not exists clinica_agenda_codigo_convenio_cbo_fk_idx
on public.clinica_agenda (codigo_convenio_cbo_id)
where codigo_convenio_cbo_id is not null;

create index if not exists clinica_convenio_cbo_codigos_convenio_fk_idx
on public.clinica_convenio_cbo_codigos (convenio_id);

create index if not exists clinica_convenio_cbo_codigos_created_by_fk_idx
on public.clinica_convenio_cbo_codigos (created_by)
where created_by is not null;
