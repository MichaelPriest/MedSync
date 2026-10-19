-- Corrige o fluxo de regularização de autorização de item sem reabrir
-- INSERT/UPDATE direto em clinica_guia_itens para o frontend.
--
-- A implementação original permanece security invoker, mas passa a ser interna.
-- O wrapper público valida autenticação/tenant e executa como definer.

alter function public.clinica_regularizar_item_guia_autorizacao(
  uuid, uuid, uuid, numeric, text, date
) rename to clinica_regularizar_item_guia_autorizacao_impl;

revoke all on function public.clinica_regularizar_item_guia_autorizacao_impl(
  uuid, uuid, uuid, numeric, text, date
) from public, anon, authenticated;

create or replace function public.clinica_regularizar_item_guia_autorizacao(
  p_tenant_id uuid,
  p_autorizacao_id uuid,
  p_guia_item_id uuid,
  p_quantidade_autorizada numeric,
  p_status text default 'autorizado',
  p_validade_ate date default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode = '42501';
  end if;

  if not exists (
    select 1
      from public.profiles p
     where p.id = (select auth.uid())
       and p.tenant_id = p_tenant_id
       and coalesce(p.status, 'ativo') = 'ativo'
  ) then
    raise exception 'USUARIO_SEM_ACESSO_A_ORGANIZACAO' using errcode = '42501';
  end if;

  return public.clinica_regularizar_item_guia_autorizacao_impl(
    p_tenant_id,
    p_autorizacao_id,
    p_guia_item_id,
    p_quantidade_autorizada,
    p_status,
    p_validade_ate
  );
end
$$;

revoke all on function public.clinica_regularizar_item_guia_autorizacao(
  uuid, uuid, uuid, numeric, text, date
) from public, anon;

grant execute on function public.clinica_regularizar_item_guia_autorizacao(
  uuid, uuid, uuid, numeric, text, date
) to authenticated;

-- Mantém a proteção criada pelo motor de precificação: o cliente não pode
-- manipular valor_unitario, valor_total ou reducao_acrescimo diretamente.
revoke insert, update on table public.clinica_guia_itens from authenticated;

comment on function public.clinica_regularizar_item_guia_autorizacao(
  uuid, uuid, uuid, numeric, text, date
) is
  'Wrapper seguro para regularizar autorização de item de guia: valida tenant e executa a implementação interna sem liberar UPDATE direto em clinica_guia_itens.';
