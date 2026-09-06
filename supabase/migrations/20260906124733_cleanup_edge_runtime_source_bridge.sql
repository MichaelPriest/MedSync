-- Remove a ponte temporaria usada apenas durante o rollout do runtime TISS.
-- O deploy definitivo das Edge Functions agora ocorre pelo GitHub Actions/Supabase CLI.

DROP FUNCTION IF EXISTS public.get_edge_runtime_source(text);
DROP TABLE IF EXISTS private.edge_runtime_sources;
