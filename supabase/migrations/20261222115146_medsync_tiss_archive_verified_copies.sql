-- Private manifest for verified archive copies. No original rows or objects removed.
create table if not exists public.medsync_tiss_archive_batches (
  id uuid primary key,
  tenant_id uuid not null,
  kind text not null check (kind in ('status_processado','demonstrativo_sem_dados')),
  archive_path text not null unique,
  archive_sha256 text not null check (archive_sha256 ~ '^[0-9a-f]{64}$'),
  payload_sha256 text not null check (payload_sha256 ~ '^[0-9a-f]{64}$'),
  message_ids uuid[] not null,
  attachment_ids uuid[] not null,
  item_count int not null check (item_count between 1 and 40),
  source_xml_bytes bigint not null check (source_xml_bytes > 0),
  uncompressed_bytes bigint not null check (uncompressed_bytes > 0),
  compressed_bytes bigint not null check (compressed_bytes > 0),
  created_at timestamptz not null default now(),
  verified_at timestamptz not null,
  check (cardinality(message_ids)=item_count and cardinality(attachment_ids)=item_count)
);
alter table public.medsync_tiss_archive_batches enable row level security;
revoke all on table public.medsync_tiss_archive_batches from public, anon, authenticated, service_role;
grant select, insert on table public.medsync_tiss_archive_batches to service_role;
comment on table public.medsync_tiss_archive_batches is 'Manifesto interno de copias TISS compactadas e verificadas. Nao autoriza expurgo de originais.';
