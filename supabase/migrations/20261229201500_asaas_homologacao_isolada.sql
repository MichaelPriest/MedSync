create table public.asaas_testes (
 id uuid primary key default gen_random_uuid(),
 gestor uuid not null default auth.uid(),
 criado_em timestamptz not null default now(),
 checkout_id text unique,
 estado text not null default 'INICIADO',
 evento_id text unique,
 atualizado_em timestamptz not null default now()
);
alter table public.asaas_testes enable row level security;
revoke all on public.asaas_testes from public, anon, authenticated;
grant select, insert, update on public.asaas_testes to service_role;
create index asaas_testes_gestor on public.asaas_testes(gestor,criado_em desc);
create unique index asaas_teste_unico on public.asaas_testes(gestor) where estado in ('INICIADO','AGUARDANDO','CHECKOUT_CREATED');
create or replace function public.asaas_teste_evento(p_checkout text,p_evento text,p_id text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare v public.asaas_testes%rowtype;
begin
 if p_evento not in ('CHECKOUT_CREATED','CHECKOUT_PAID','CHECKOUT_CANCELED','CHECKOUT_EXPIRED') or nullif(trim(p_id),'') is null then return false;end if;
 select * into v from public.asaas_testes where checkout_id=p_checkout for update;
 if not found then return false; end if;
 if v.evento_id=p_id or v.estado in ('CHECKOUT_PAID','CHECKOUT_CANCELED','CHECKOUT_EXPIRED') then return true; end if;
 update public.asaas_testes set estado=p_evento,evento_id=p_id,atualizado_em=now() where id=v.id;
 return true;
end $$;
revoke all on function public.asaas_teste_evento(text,text,text) from public,anon,authenticated;
grant execute on function public.asaas_teste_evento(text,text,text) to service_role;
