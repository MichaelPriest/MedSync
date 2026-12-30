-- Consulta indexável do histórico: chave JSON literal, não parâmetro PostgREST.
create or replace function public.listar_retornos_xml_lote_clinica(
  p_tenant_id uuid,
  p_lote_id uuid
)
returns table (
  id uuid,
  tipo_mensagem text,
  versao_tiss text,
  status_processamento text,
  storage_path text,
  hash_sha256 text,
  created_at timestamptz,
  metadata jsonb
)
language sql
stable
security invoker
set search_path = pg_catalog, public
as $$
  select m.id, m.tipo_mensagem, m.versao_tiss, m.status_processamento,
         m.storage_path, m.hash_sha256, m.created_at, m.metadata
  from public.tiss_mensagens_recebidas m
  where m.tenant_id = p_tenant_id
    and m.metadata ->> 'clinica_lote_id' = p_lote_id::text
    and m.storage_path is not null
    and (select public.check_tenant_access(p_tenant_id))
    and exists (
      select 1
      from public.clinica_lotes_tiss l
      where l.id = p_lote_id and l.tenant_id = p_tenant_id
        and public.usuario_tem_acesso_unidade(l.unidade_id)
    )
  order by m.created_at desc, m.id desc
$$;

revoke all on function public.listar_retornos_xml_lote_clinica(uuid, uuid) from public, anon, service_role;
grant execute on function public.listar_retornos_xml_lote_clinica(uuid, uuid) to authenticated;
comment on function public.listar_retornos_xml_lote_clinica(uuid, uuid) is
  'Consulta somente leitura com RLS e escopo por unidade; usa índice de metadata clinica_lote_id.';
notify pgrst, 'reload schema';
