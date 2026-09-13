create or replace function public.register_bank_import(
  p_tenant_id uuid,
  p_arquivo_nome text,
  p_formato text,
  p_hash_arquivo text,
  p_movimentos jsonb,
  p_metadata jsonb default '{}'::jsonb
)
returns public.bank_imports
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_import public.bank_imports;
  v_mov jsonb;
  v_total integer := 0;
  v_total_creditos numeric(14,2) := 0;
begin
  if p_formato not in ('csv','ofx','cnab240','cnab400') then
    raise exception 'Formato bancário inválido';
  end if;

  if jsonb_typeof(coalesce(p_movimentos, '[]'::jsonb)) <> 'array' then
    raise exception 'Movimentos bancários devem ser um array';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and coalesce(p.status, 'ativo') = 'ativo'
      and p.tenant_id = p_tenant_id
  ) then
    raise exception 'Tenant bancário não autorizado';
  end if;

  select count(*), coalesce(sum((m->>'valor')::numeric), 0)
    into v_total, v_total_creditos
  from jsonb_array_elements(coalesce(p_movimentos, '[]'::jsonb)) m
  where coalesce((m->>'valor')::numeric, 0) > 0;

  insert into public.bank_imports (
    tenant_id, arquivo_nome, formato, hash_arquivo, total_movimentos,
    total_creditos, metadata, created_by
  ) values (
    p_tenant_id, p_arquivo_nome, p_formato, nullif(p_hash_arquivo, ''),
    v_total, v_total_creditos, coalesce(p_metadata, '{}'::jsonb), auth.uid()
  )
  returning * into v_import;

  for v_mov in select value from jsonb_array_elements(coalesce(p_movimentos, '[]'::jsonb))
  loop
    if coalesce((v_mov->>'valor')::numeric, 0) <= 0 then
      continue;
    end if;

    insert into public.bank_movements (
      tenant_id, import_id, external_id, data_movimento, valor,
      descricao, documento, tipo, raw_payload
    ) values (
      p_tenant_id,
      v_import.id,
      nullif(v_mov->>'external_id', ''),
      (v_mov->>'data_movimento')::date,
      (v_mov->>'valor')::numeric,
      nullif(v_mov->>'descricao', ''),
      nullif(v_mov->>'documento', ''),
      'credito',
      coalesce(v_mov->'raw_payload', v_mov)
    );
  end loop;

  return v_import;
end;
$$;

grant execute on function public.register_bank_import(uuid,text,text,text,jsonb,jsonb) to authenticated;

comment on function public.register_bank_import is
  'Registra lote e créditos bancários em uma única transação. Não altera conciliações nem confirma pagamento.';
