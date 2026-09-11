-- Autoriza o relay Gmail da Vercel a entregar somente e-mails pertencentes ao evento TISS em processamento.
-- O dispatch_token é uma capacidade aleatória por evento; nenhum segredo global do Supabase é exposto à Vercel.

create or replace function public.authorize_tiss_email_delivery(
  p_evento_id uuid,
  p_dispatch_token text,
  p_email text
)
returns boolean
language sql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
  select exists (
    select 1
    from public.tiss_email_notificacoes n
    join public.profiles p
      on p.tenant_id = n.tenant_id
    where n.id = p_evento_id
      and p_dispatch_token is not null
      and length(p_dispatch_token) = 48
      and extensions.digest(coalesce(n.dispatch_token, ''), 'sha256') = extensions.digest(p_dispatch_token, 'sha256')
      and n.status = 'enviando'
      and p.status = 'ativo'
      and lower(coalesce(p.email, '')) = lower(coalesce(p_email, ''))
      and coalesce((p.preferencias->>'notificacoes_tiss_email')::boolean, true) is true
  );
$$;

revoke all on function public.authorize_tiss_email_delivery(uuid, text, text) from public;
grant execute on function public.authorize_tiss_email_delivery(uuid, text, text) to anon, service_role;

comment on function public.authorize_tiss_email_delivery(uuid, text, text) is
  'Valida uma entrega Gmail usando evento+dispatch_token e limita o destinatário a perfil ativo do mesmo tenant.';
