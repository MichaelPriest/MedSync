-- Permite que o processamento interno TISS recalcule valores aceitos de glosa
-- sem exigir auth.uid(), mantendo isolamento de tenant para usuários autenticados.

create or replace function public.recalcular_valor_aceito_glosas(p_conciliacao_id uuid)
returns void
language plpgsql
security definer
set search_path to 'pg_catalog', 'public'
as $function$
declare
  v_tenant_id uuid;
  v_role text := coalesce(auth.role(), '');
begin
  select c.tenant_id
    into v_tenant_id
    from public.conciliacoes c
   where c.id = p_conciliacao_id;

  if v_tenant_id is null then
    raise exception 'Conciliação não encontrada' using errcode = 'P0002';
  end if;

  if auth.uid() is null then
    if v_role <> 'service_role' then
      raise exception 'Autenticação obrigatória' using errcode = '42501';
    end if;
  elsif v_tenant_id is distinct from public.get_current_tenant_id() then
    raise exception 'Conciliação fora da organização atual' using errcode = '42501';
  end if;

  update public.guias_tiss guia
     set valor_glosa_aceito = coalesce((
       select sum(public.valor_aceito_glosa_numerico(glosa.valor_aceito))
         from public.glosas glosa
        where glosa.guia_tiss_id = guia.id
          and glosa.tenant_id = v_tenant_id
          and glosa.status in ('aceito', 'aceita', 'deferida')
     ), 0)
   where guia.conciliacao_id = p_conciliacao_id
     and guia.tenant_id = v_tenant_id;

  update public.conciliacoes conciliacao
     set valor_glosa_aceito = coalesce((
       select sum(public.valor_aceito_glosa_numerico(glosa.valor_aceito))
         from public.glosas glosa
        where glosa.conciliacao_id = conciliacao.id
          and glosa.tenant_id = v_tenant_id
          and glosa.status in ('aceito', 'aceita', 'deferida')
     ), 0)
   where conciliacao.id = p_conciliacao_id
     and conciliacao.tenant_id = v_tenant_id;
end;
$function$;

comment on function public.recalcular_valor_aceito_glosas(uuid) is
  'Recalcula glosa aceita por conciliação. Usuários autenticados permanecem limitados ao tenant atual; service_role é permitido para processamento TISS interno.';
