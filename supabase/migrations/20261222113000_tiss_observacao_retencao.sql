-- Reuse existing tiss_mensagens_recebidas_convenio_idx for bounded 24h observation lookups.
-- Do not build a new index on the large inbox table during production operation.
-- Keep all failures and the most recent successful technical executions.
-- Scheduling by name is idempotent; delete at most 5,000 expired successes daily.
select cron.schedule(
  'medsync-storage-maintenance-success-log-retention', '17 3 * * *',
  $cleanup$with candidatos as (
    select runid from cron.job_run_details
    where status='succeeded' and end_time < now()-interval '30 days'
    order by end_time limit 5000
  )
  delete from cron.job_run_details d using candidatos c
  where d.runid=c.runid and d.status='succeeded'
    and d.end_time < now()-interval '30 days'$cleanup$
);
