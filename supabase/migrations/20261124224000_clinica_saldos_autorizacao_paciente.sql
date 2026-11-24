-- Consulta de saldo com reservas, restrita ao paciente e à unidade.
create or replace function public.clinica_saldos_autorizacao_paciente(p_tenant_id uuid,p_paciente_id uuid,p_unidade_id uuid default null)
returns jsonb language sql stable security invoker set search_path='' as $fn$
 select coalesce(jsonb_agg(jsonb_build_object(
 'id',coalesce(ai.id,au.id),'autorizacao_id',au.id,'numero',au.numero_guia_operadora,'headerStatus',au.status,
 'status',ai.status,'codigo_tabela',ai.codigo_tabela,'codigo_procedimento',ai.codigo_procedimento,'descricao',ai.descricao,
 'quantidade_autorizada',ai.quantidade_autorizada,'quantidade_utilizada',ai.quantidade_utilizada,'reservadas',case when ai.id is null then null else r.qtd end,
 'saldo',case when ai.id is null then null else ai.quantidade_autorizada-ai.quantidade_utilizada-r.qtd end,
 'validade_ate',least(ai.validade_ate,au.validade_senha)
 ) order by au.created_at desc,ai.sequencia),'[]'::jsonb)
 from public.clinica_atendimentos atd
 join public.clinica_autorizacoes_tiss au on au.tenant_id=atd.tenant_id and au.atendimento_id=atd.id
 left join public.clinica_autorizacao_itens ai on ai.tenant_id=au.tenant_id and ai.autorizacao_id=au.id and ai.atendimento_id=atd.id
 left join lateral (select private.clinica_reservas_autorizacao_sessao(atd.tenant_id,ai.id) as qtd) r on true
 where atd.tenant_id=p_tenant_id and atd.paciente_id=p_paciente_id and (p_unidade_id is null or atd.unidade_id=p_unidade_id)
 and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.tenant_id=p_tenant_id and coalesce(p.status,'ativo')='ativo' and (p.role='admin_grupo' or p.is_tenant_admin is true))
$fn$;
revoke all on function public.clinica_saldos_autorizacao_paciente(uuid,uuid,uuid) from public,anon;
grant execute on function public.clinica_saldos_autorizacao_paciente(uuid,uuid,uuid) to authenticated;