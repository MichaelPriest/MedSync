-- Locate each verified archive entry without exposing the private bundle.
-- Access is identical to the live TISS inbox's tenant policy.
create table if not exists public.medsync_tiss_archive_items (
  message_id uuid primary key,
  tenant_id uuid not null,
  batch_id uuid not null references public.medsync_tiss_archive_batches(id),
  attachment_id uuid not null,
  convenio_id uuid,
  tipo_mensagem text not null,
  status_processamento text not null,
  versao_tiss text,
  numero_protocolo text,
  numero_demonstrativo text,
  hash_sha256 text not null check (hash_sha256 ~ '^[0-9a-f]{64}$'),
  recebido_em timestamptz not null,
  processado_em timestamptz,
  classificacao_retorno text,
  arquivo_estado text not null default 'copiado' check (arquivo_estado in ('copiado','arquivado','restaurado')),
  unique (tenant_id, hash_sha256)
);
create index if not exists medsync_archive_items_tenant_recebido_idx
  on public.medsync_tiss_archive_items(tenant_id, recebido_em desc, message_id desc);
alter table public.medsync_tiss_archive_items enable row level security;
revoke all on table public.medsync_tiss_archive_items from public, anon, authenticated, service_role;
grant select on table public.medsync_tiss_archive_items to authenticated;
grant select, insert, update on table public.medsync_tiss_archive_items to service_role;
drop policy if exists medsync_archive_items_select_tenant on public.medsync_tiss_archive_items;
create policy medsync_archive_items_select_tenant on public.medsync_tiss_archive_items
  for select to authenticated using (public.check_tenant_access(tenant_id));

-- Backfill only rows from verified manifests, while the originals still exist.
insert into public.medsync_tiss_archive_items(
  message_id, tenant_id, batch_id, attachment_id, convenio_id, tipo_mensagem,
  status_processamento, versao_tiss, numero_protocolo, numero_demonstrativo,
  hash_sha256, recebido_em, processado_em, classificacao_retorno
)
select m.id, m.tenant_id, b.id, a.id, m.convenio_id,m.tipo_mensagem,
 m.status_processamento,m.versao_tiss,m.numero_protocolo,m.numero_demonstrativo,
 m.hash_sha256,m.recebido_em,m.processado_em,m.metadata->>'classificacao_retorno'
from public.medsync_tiss_archive_batches b
cross join lateral unnest(b.message_ids,b.attachment_ids) as item(message_id,attachment_id)
join public.tiss_mensagens_recebidas m on m.id=item.message_id and m.tenant_id=b.tenant_id
join public.anexos a on a.id=item.attachment_id and a.tenant_id=m.tenant_id and a.storage_path=m.storage_path
where b.verified_at is not null and m.metadata->>'anexo_id'=a.id::text
on conflict (message_id) do nothing;
