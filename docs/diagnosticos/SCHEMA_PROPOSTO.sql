-- PROPOSTA NÃO APLICADA. Fora de supabase/migrations de propósito.
-- Rodar somente em banco descartável após revisão de dependências; não há GRANT de acesso clínico.
begin;
create schema diagnosticos_private;
revoke all on schema diagnosticos_private from public, anon, authenticated, service_role;

-- Identidades existentes são vinculadas por provisionamento futuro, não copiadas.
create table diagnosticos_private.unit_scope (
  tenant_id uuid not null references public.tenants(id),
  unit_id uuid not null references public.unidades(id),
  enabled boolean not null default false,
  primary key (tenant_id,unit_id)
);
-- O vínculo unit_id -> tenant_id exige validação no servidor na ativação e em toda operação.
-- Nenhum usuário da API recebe privilégios nesta versão da proposta.
create table diagnosticos_private.unit_roles (
  tenant_id uuid not null,
  unit_id uuid not null,
  user_id uuid not null references auth.users(id),
  role text not null check(role in ('RECEPCAO','TRIAGEM','TECNICO','REVISOR','ADMIN_CONFIG','FATURAMENTO')),
  active boolean not null default false,
  primary key(tenant_id,unit_id,user_id,role),
  foreign key(tenant_id,unit_id) references diagnosticos_private.unit_scope(tenant_id,unit_id)
);
create table diagnosticos_private.exam_versions (
  tenant_id uuid not null,
  unit_id uuid not null,
  exam_id uuid not null,
  version integer not null check(version>0),
  name text not null check(length(trim(name))>0),
  specialty text not null check(specialty in ('LIS','RIS','PATOLOGIA','CARDIOLOGIA','METODOS_GRAFICOS','ENDOSCOPIA','ESPECIALIZADOS')),
  workflow text not null check(workflow in ('sample','study','procedure')),
  definition jsonb not null check(jsonb_typeof(definition)='object'),
  primary key(tenant_id,unit_id,exam_id,version),
  foreign key(tenant_id,unit_id) references diagnosticos_private.unit_scope(tenant_id,unit_id),
  check(specialty not in ('LIS','PATOLOGIA') or workflow='sample'),
  check(specialty<>'RIS' or workflow='study')
);
create table diagnosticos_private.template_versions (
  tenant_id uuid not null,
  unit_id uuid not null,
  template_id uuid not null,
  version integer not null check(version>0),
  exam_id uuid not null,
  exam_version integer not null,
  definition jsonb not null check(jsonb_typeof(definition)='object'),
  status text not null default 'draft' check(status in ('draft','approved','retired')),
  primary key(tenant_id,unit_id,template_id,version),
  unique(tenant_id,unit_id,template_id,version,exam_id,exam_version),
  foreign key(tenant_id,unit_id,exam_id,exam_version) references diagnosticos_private.exam_versions(tenant_id,unit_id,exam_id,version)
);
create table diagnosticos_private.billing_mappings (
  tenant_id uuid not null,
  unit_id uuid not null,
  mapping_id uuid not null,
  exam_id uuid not null,
  exam_version integer not null,
  payer text not null check(payer in ('PARTICULAR','CONVENIO','SUS')),
  table_ref text not null,
  contract_ref text,
  code text not null,
  instrument text,
  version text not null,
  valid_from date not null,
  valid_until date,
  price_cents bigint not null check(price_cents>=0),
  primary key(tenant_id,unit_id,mapping_id),
  unique(tenant_id,unit_id,mapping_id,exam_id,exam_version,payer),
  foreign key(tenant_id,unit_id,exam_id,exam_version) references diagnosticos_private.exam_versions(tenant_id,unit_id,exam_id,version),
  check(valid_until is null or valid_until>=valid_from),
  check((payer='SUS' and code ~ '^[0-9]{10}$' and instrument is not null and instrument in ('BPA-I','BPA-C','APAC')) or (payer<>'SUS' and instrument is null)),
  check(payer<>'CONVENIO' or (contract_ref is not null and length(trim(contract_ref))>0 and code ~ '^[0-9]{8}$'))
);
create table diagnosticos_private.requests (
  tenant_id uuid not null,
  unit_id uuid not null,
  request_id uuid not null,
  patient_ref uuid not null,
  requester_ref uuid not null,
  service_date date not null,
  revision bigint not null default 1 check(revision>=1),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  primary key(tenant_id,unit_id,request_id),
  foreign key(tenant_id,unit_id) references diagnosticos_private.unit_scope(tenant_id,unit_id)
);
-- Patient/requester references are opaque pending identity mapping/preflight with Clínica.
create table diagnosticos_private.request_items (
  tenant_id uuid not null,
  unit_id uuid not null,
  item_id uuid not null,
  request_id uuid not null,
  exam_id uuid not null,
  exam_version integer not null,
  template_id uuid not null,
  template_version integer not null,
  mapping_id uuid not null,
  payer text not null check(payer in ('PARTICULAR','CONVENIO','SUS')),
  estimated_cents bigint not null check(estimated_cents>=0),
  state text not null default 'requested' check(state in ('requested','scheduled','received','executed','drafted','reviewed')),
  primary key(tenant_id,unit_id,item_id),
  unique(tenant_id,unit_id,request_id,exam_id),
  foreign key(tenant_id,unit_id,request_id) references diagnosticos_private.requests(tenant_id,unit_id,request_id),
  foreign key(tenant_id,unit_id,exam_id,exam_version) references diagnosticos_private.exam_versions(tenant_id,unit_id,exam_id,version),
  foreign key(tenant_id,unit_id,template_id,template_version,exam_id,exam_version) references diagnosticos_private.template_versions(tenant_id,unit_id,template_id,version,exam_id,exam_version),
  foreign key(tenant_id,unit_id,mapping_id,exam_id,exam_version,payer) references diagnosticos_private.billing_mappings(tenant_id,unit_id,mapping_id,exam_id,exam_version,payer)
);
create table diagnosticos_private.reservations (
  tenant_id uuid not null,
  unit_id uuid not null,
  item_id uuid not null,
  resource_ref uuid not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null check(ends_at>starts_at),
  primary key(tenant_id,unit_id,item_id),
  foreign key(tenant_id,unit_id,item_id) references diagnosticos_private.request_items(tenant_id,unit_id,item_id)
);
-- Agendamento persistente exige exclusão de intervalos concorrentes por paciente/recurso,
-- inclusive entre pedidos; NÃO habilitar até adicionar constraint/lock transacional.
create table diagnosticos_private.item_events (
  tenant_id uuid not null,
  unit_id uuid not null,
  item_id uuid not null,
  sequence integer not null check(sequence>0),
  event_key uuid not null,
  actor uuid not null references auth.users(id),
  occurred_at timestamptz not null default now(),
  from_state text not null,
  to_state text not null,
  evidence jsonb not null check(jsonb_typeof(evidence)='object'),
  primary key(tenant_id,unit_id,item_id,sequence),
  unique(tenant_id,unit_id,event_key),
  foreign key(tenant_id,unit_id,item_id) references diagnosticos_private.request_items(tenant_id,unit_id,item_id),
  check((from_state,to_state) in (('requested','scheduled'),('scheduled','received'),('received','executed'),('executed','drafted'),('drafted','reviewed')))
);
create table diagnosticos_private.result_drafts (
  tenant_id uuid not null,
  unit_id uuid not null,
  item_id uuid not null,
  version integer not null check(version>0),
  author uuid not null references auth.users(id),
  result jsonb not null check(jsonb_typeof(result)='object'),
  created_at timestamptz not null default now(),
  primary key(tenant_id,unit_id,item_id,version),
  foreign key(tenant_id,unit_id,item_id) references diagnosticos_private.request_items(tenant_id,unit_id,item_id)
);
create index diag_requests_patient_idx on diagnosticos_private.requests(tenant_id,unit_id,patient_ref,service_date);
create index diag_items_queue_idx on diagnosticos_private.request_items(tenant_id,unit_id,state);
create index diag_billing_lookup_idx on diagnosticos_private.billing_mappings(tenant_id,unit_id,exam_id,payer,table_ref,valid_from);
create index diag_reservations_resource_idx on diagnosticos_private.reservations(tenant_id,unit_id,resource_ref,starts_at,ends_at);
-- All tables private, forced RLS, zero policies and zero grants: deny by default.
-- No security-definer functions or exposed API. Future server transaction must verify
-- profile membership + entitlement + active unit + role, and use version/idempotency checks.
do $$
declare t text;
begin
  foreach t in array array['unit_scope','unit_roles','exam_versions','template_versions','billing_mappings','requests','request_items','reservations','item_events','result_drafts']
  loop
    execute format('alter table diagnosticos_private.%I enable row level security',t);
    execute format('alter table diagnosticos_private.%I force row level security',t);
    execute format('revoke all on table diagnosticos_private.%I from public, anon, authenticated, service_role',t);
  end loop;
end $$;
commit;
