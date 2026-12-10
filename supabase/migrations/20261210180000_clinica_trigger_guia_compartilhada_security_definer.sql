-- O trigger protege guias compartilhadas e consulta funções auxiliares no schema private.
-- Executá-lo como SECURITY DEFINER evita exigir USAGE no schema private para o papel
-- que atualiza a guia via PostgREST. O search_path vazio e os nomes qualificados
-- mantêm a resolução de objetos explícita.
ALTER FUNCTION private.clinica_proteger_guia_compartilhada()
  SECURITY DEFINER;

ALTER FUNCTION private.clinica_proteger_guia_compartilhada()
  SET search_path = '';
