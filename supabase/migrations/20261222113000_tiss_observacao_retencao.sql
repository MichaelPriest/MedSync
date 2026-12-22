-- Reusable snapshot lookup for scheduled informational TISS returns.
-- Existing rows have no observation scope; the index contains only new snapshots.
create index if not exists tiss_mensagens_observacao_escopo_v1_idx
on public.tiss_mensagens_recebidas (tenant_id, convenio_id, (metadata->>'observacao_escopo_v1'), recebido_em desc, id desc)
where metadata->>'observacao_escopo_v1' is not null;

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
