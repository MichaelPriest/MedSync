-- Somente administradores da organização podem cadastrar/alterar os códigos
-- que serão usados no faturamento automático. A consulta permanece tenant-scoped.
drop policy if exists clinica_profissional_codigo_insert on public.clinica_profissional_codigos_cobranca;
create policy clinica_profissional_codigo_insert
on public.clinica_profissional_codigos_cobranca for insert to authenticated
with check (exists (
 select 1 from public.profiles p where p.id=(select auth.uid())
 and p.tenant_id=clinica_profissional_codigos_cobranca.tenant_id
 and coalesce(p.status,'ativo')='ativo' and p.role='admin_grupo'
));

drop policy if exists clinica_profissional_codigo_update on public.clinica_profissional_codigos_cobranca;
create policy clinica_profissional_codigo_update
on public.clinica_profissional_codigos_cobranca for update to authenticated
using (exists (
 select 1 from public.profiles p where p.id=(select auth.uid())
 and p.tenant_id=clinica_profissional_codigos_cobranca.tenant_id
 and coalesce(p.status,'ativo')='ativo' and p.role='admin_grupo'
))
with check (exists (
 select 1 from public.profiles p where p.id=(select auth.uid())
 and p.tenant_id=clinica_profissional_codigos_cobranca.tenant_id
 and coalesce(p.status,'ativo')='ativo' and p.role='admin_grupo'
));

drop policy if exists clinica_profissional_codigo_delete on public.clinica_profissional_codigos_cobranca;
create policy clinica_profissional_codigo_delete
on public.clinica_profissional_codigos_cobranca for delete to authenticated
using (exists (
 select 1 from public.profiles p where p.id=(select auth.uid())
 and p.tenant_id=clinica_profissional_codigos_cobranca.tenant_id
 and coalesce(p.status,'ativo')='ativo' and p.role='admin_grupo'
));
