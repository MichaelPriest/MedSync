create table public.saas_solicitacoes (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null default public.get_current_tenant_id() references public.tenants(id),
 autor uuid not null default auth.uid(),
 tipo text not null check (tipo in ('Plano','Cancelamento','Cobrança','Acessos','Suporte')),
 descricao text not null check (length(trim(descricao)) between 8 and 1500),
 status text not null default 'Aberta' check (status in ('Aberta','Em análise','Concluída','Recusada')),
 resposta text check(length(trim(resposta)) between 3 and 1500),
 atendente uuid, atualizado_em timestamptz not null default now(),
 criado_em timestamptz not null default now(),
 check (status='Aberta' or (resposta is not null and atendente is not null))
);
create index saas_solicitacoes_empresa on public.saas_solicitacoes(tenant_id,criado_em desc);
create index saas_solicitacoes_fila on public.saas_solicitacoes(status,criado_em desc);
alter table public.saas_solicitacoes enable row level security;
revoke all on public.saas_solicitacoes from public,anon,authenticated;
grant select,insert(tipo,descricao) on public.saas_solicitacoes to authenticated;
create policy solicitacoes_leitura on public.saas_solicitacoes for select to authenticated using (
 (select private.is_platform_admin()) or (tenant_id=(select public.get_current_tenant_id())
 and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin_grupo' and p.status='ativo')));
create policy solicitacoes_abertura on public.saas_solicitacoes for insert to authenticated with check (
 tenant_id=(select public.get_current_tenant_id()) and autor=(select auth.uid())
 and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin_grupo' and p.status='ativo'));
create function public.saas_responder_solicitacao(p_id uuid,p_estado text,p_resposta text,p_versao timestamptz)
returns void language plpgsql security definer set search_path='' as $$
begin
 if private.is_platform_admin() is not true or auth.uid() is null then raise exception 'Acesso restrito'; end if;
 if p_estado is null or p_estado not in ('Em análise','Concluída','Recusada') then raise exception 'Situação inválida'; end if;
 update public.saas_solicitacoes set status=p_estado,resposta=trim(p_resposta),atendente=auth.uid(),atualizado_em=clock_timestamp()
 where id=p_id and atualizado_em=p_versao and status in ('Aberta','Em análise');
 if not found then raise exception 'Solicitação atualizada por outro gestor ou encerrada. Atualize a lista.';end if;
end $$;
revoke all on function public.saas_responder_solicitacao(uuid,text,text,timestamptz) from public,anon;
grant execute on function public.saas_responder_solicitacao(uuid,text,text,timestamptz) to authenticated;
