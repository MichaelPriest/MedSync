-- Mesma regra de check_tenant_access(tenant_id), avaliada uma vez por consulta.
-- Mantém os papéis e demais políticas intactos.
set local lock_timeout = '3s';
alter policy tiss_mensagens_select_tenant on public.tiss_mensagens_recebidas
using (
  (select auth.uid()) is not null
  and tenant_id is not null
  and tenant_id = (select public.get_current_tenant_id())
);
