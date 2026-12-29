-- Apenas o backend consulta vínculos definidos em app_metadata pelo administrador.
create or replace function public.medsync_empresas_login(p_owner uuid, p_session uuid)
returns table (perfil uuid, empresa uuid, nome text, papel text, principal boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, t.id, t.nome::text, p.role::text, p.id = p_owner
  from public.profiles p
  join auth.users u on u.id=p.id
  join public.tenants t on t.id=p.tenant_id
  where exists (select 1 from auth.sessions s where s.user_id=p_owner and s.id=p_session
    and (s.not_after is null or s.not_after>now()))
    and exists (select 1 from public.profiles o join auth.users a on a.id=o.id
      where o.id=p_owner and o.status='ativo' and a.deleted_at is null
      and (a.banned_until is null or a.banned_until<=now())
      and a.raw_app_meta_data->>'medsync_owner' is null)
    and p.status='ativo' and coalesce(t.is_active,true) and t.status='ativo'
    and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
    and (p.id=p_owner or (
      u.raw_app_meta_data->>'medsync_owner'=p_owner::text
      and u.raw_app_meta_data->>'tenant_id'=p.tenant_id::text
      and u.email=('ms-'||p_owner::text||'@'||p.tenant_id::text||'.delegado.invalid')
    ))
  order by 5 desc,3
$$;
revoke all on function public.medsync_empresas_login(uuid,uuid) from public, anon, authenticated;
grant execute on function public.medsync_empresas_login(uuid,uuid) to service_role;

create or replace function public.minhas_empresas_medsync()
returns table (perfil uuid, empresa uuid, nome text, papel text, principal boolean)
language sql stable security definer set search_path = '' as $$
  select * from public.medsync_empresas_login(auth.uid(), (auth.jwt()->>'session_id')::uuid)
$$;
revoke all on function public.minhas_empresas_medsync() from public, anon;
grant execute on function public.minhas_empresas_medsync() to authenticated;
