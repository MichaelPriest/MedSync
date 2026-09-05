create index if not exists idx_saas_leads_assigned_to on public.saas_leads(assigned_to);
create index if not exists idx_platform_admins_created_by on private.platform_admins(created_by);
create index if not exists idx_plano_entitlements_feature_key on public.plano_entitlements(feature_key);
