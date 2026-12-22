-- Allow a bounded internal archival preflight to scan references without altering API-wide timeouts.
alter function public.medsync_tiss_archive_begin_empty_move(uuid,jsonb,jsonb,uuid,boolean) set statement_timeout to '45s';
notify pgrst, 'reload schema';
