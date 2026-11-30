-- Permite as categorias realmente utilizadas pelos fluxos de anexos da Clínica.
-- Os anexos de atendimento e de prontuário já são enviados pelo frontend;
-- a restrição anterior aceitava apenas categorias genéricas e rejeitava esses uploads.
alter table public.clinica_anexos
  drop constraint if exists clinica_anexos_categoria_check;

alter table public.clinica_anexos
  add constraint clinica_anexos_categoria_check
  check (
    categoria = any (
      array[
        'documento',
        'imagem',
        'laudo',
        'exame',
        'termo',
        'outro',
        'atendimento',
        'prontuario'
      ]::text[]
    )
  );
