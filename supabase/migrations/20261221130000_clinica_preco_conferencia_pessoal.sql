-- Rascunho pessoal consultivo: não é laudo, contrato, fechamento ou valor faturado.
create table public.clinica_preco_conferencia_pessoal (
  tenant_id uuid not null,
  autor_id uuid not null default auth.uid(),
  competencia text not null check (competencia ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  item_id uuid not null references public.clinica_guia_itens(id) on delete cascade,
  assinatura text not null check (assinatura ~ '^[0-9a-f]{64}$'),
  consultado_em timestamptz not null,
  referencia numeric(16,2) check (referencia >= 0 and referencia < 100000000000000),
  primary key (tenant_id,autor_id,competencia,item_id)
);
alter table public.clinica_preco_conferencia_pessoal enable row level security;
revoke all on public.clinica_preco_conferencia_pessoal from public,anon,authenticated;
grant select,insert,update on public.clinica_preco_conferencia_pessoal to authenticated;
create index clinica_preco_conferencia_pessoal_item_idx on public.clinica_preco_conferencia_pessoal(item_id);
-- As leituras da guia e item também respeitam suas políticas existentes.
-- A política pessoal restringe novamente tenant, autor ativo e unidade.
create policy conferencia_pessoal on public.clinica_preco_conferencia_pessoal
  for all to authenticated
  using (
    autor_id=(select auth.uid()) and exists (
      select 1 from public.profiles p
      join public.clinica_guia_itens i on i.id=clinica_preco_conferencia_pessoal.item_id and i.tenant_id=p.tenant_id
      join public.clinica_guias_tiss g on g.id=i.guia_id and g.tenant_id=i.tenant_id
      where p.id=(select auth.uid()) and p.tenant_id=clinica_preco_conferencia_pessoal.tenant_id
      and coalesce(p.status,'ativo')='ativo'
      and (p.unidade_id is null or p.unidade_id=g.unidade_id or p.role='admin_grupo' or p.is_tenant_admin is true)
    )
  )
  with check (
    autor_id=(select auth.uid()) and exists (
      select 1 from public.profiles p
      join public.clinica_guia_itens i on i.id=clinica_preco_conferencia_pessoal.item_id and i.tenant_id=p.tenant_id
      join public.clinica_guias_tiss g on g.id=i.guia_id and g.tenant_id=i.tenant_id
      where p.id=(select auth.uid()) and p.tenant_id=clinica_preco_conferencia_pessoal.tenant_id
      and coalesce(p.status,'ativo')='ativo'
      and (p.unidade_id is null or p.unidade_id=g.unidade_id or p.role='admin_grupo' or p.is_tenant_admin is true)
    )
  );
