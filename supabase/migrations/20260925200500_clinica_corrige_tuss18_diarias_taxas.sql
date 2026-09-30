-- Corrige a identificação da terminologia de diárias, taxas e gases medicinais.
-- No Padrão TISS, essa terminologia é TUSS 18; TUSS 22 é procedimentos/eventos em saúde.

update public.clinica_tuss_diarias_taxas_catalogo
   set tabela_tuss = 18,
       updated_at = now()
 where tabela_tuss = 22
   and coalesce(fonte_documento, '') ilike '%DIARIAS E TAXAS%';

alter table public.clinica_tuss_diarias_taxas_catalogo
  alter column tabela_tuss set default 18;

comment on table public.clinica_tuss_diarias_taxas_catalogo is
  'Catálogo TUSS 18 de referência para diárias, taxas e gases medicinais. Não representa escopo assistencial habilitado no MedSync Clínica.';
