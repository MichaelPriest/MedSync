-- A RPC de importação em massa também valida os valores do lado do banco.
-- O payload da UI nunca é considerado fonte final para o total apresentado.

create or replace function public.medsync_import_xml_tiss_conciliacao(
  p_conciliacao jsonb,
  p_guias jsonb
)
returns table (
  conciliacao_id uuid,
  guias_importadas integer
)
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_user_id uuid := auth.uid();
  v_tenant_id uuid;
  v_convenio_id uuid;
  v_unidade_id uuid;
  v_numero_lote text;
  v_protocolo text;
  v_data_competencia date;
  v_data_processamento date;
  v_data_pagamento date;
  v_valor_cobrado numeric(14,2);
  v_conciliacao_id uuid;
  v_expected integer := 0;
  v_confirmed integer := 0;
  v_guias_total numeric(14,2) := 0;
  v_inserted integer := 0;
begin
  if v_user_id is null then
    raise exception 'Sessão inválida ou expirada.' using errcode = '42501';
  end if;

  if jsonb_typeof(p_conciliacao) is distinct from 'object' then
    raise exception 'Os dados da conciliação são inválidos.' using errcode = '22023';
  end if;
  if jsonb_typeof(p_conciliacao->'metadata') is distinct from 'object' then
    raise exception 'Os metadados da conciliação devem ser um objeto JSON.' using errcode = '22023';
  end if;
  if jsonb_typeof(p_guias) is distinct from 'array' then
    raise exception 'A lista de guias do XML é inválida.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_guias) < 1 or jsonb_array_length(p_guias) > 2000 then
    raise exception 'A importação deve conter entre 1 e 2.000 guias por XML.' using errcode = '22023';
  end if;

  select coalesce(p.current_tenant_id, p.tenant_id)
    into v_tenant_id
  from public.profiles p
  where p.id = v_user_id
    and (p.status is null or p.status = 'ativo');

  if v_tenant_id is null then
    raise exception 'Perfil ativo sem organização vinculada.' using errcode = '42501';
  end if;

  v_convenio_id := nullif(btrim(p_conciliacao->>'convenio_id'), '')::uuid;
  v_unidade_id := nullif(btrim(p_conciliacao->>'unidade_id'), '')::uuid;
  v_numero_lote := nullif(btrim(p_conciliacao->>'numero_lote'), '');
  v_protocolo := nullif(btrim(p_conciliacao->>'protocolo'), '');
  v_data_processamento := nullif(btrim(p_conciliacao->>'data_processamento'), '')::date;
  v_data_competencia := coalesce(
    nullif(btrim(p_conciliacao->>'data_competencia'), '')::date,
    v_data_processamento,
    current_date
  );
  v_data_pagamento := nullif(btrim(p_conciliacao->>'data_pagamento'), '')::date;
  v_valor_cobrado := coalesce(nullif(p_conciliacao->>'valor_cobrado', '')::numeric, 0);

  if v_convenio_id is null or v_unidade_id is null or v_numero_lote is null then
    raise exception 'Convênio, unidade e número do lote são obrigatórios.' using errcode = '22023';
  end if;
  if v_valor_cobrado <= 0 then
    raise exception 'O valor apresentado do XML deve ser maior que zero.' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.convenios c
    where c.id = v_convenio_id and c.tenant_id = v_tenant_id
  ) then
    raise exception 'O convênio não pertence à organização ativa.' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.unidades u
    where u.id = v_unidade_id and u.tenant_id = v_tenant_id
  ) then
    raise exception 'A unidade não pertence à organização ativa.' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.convenios_unidades cu
    where cu.tenant_id = v_tenant_id
      and cu.convenio_id = v_convenio_id
      and cu.unidade_id = v_unidade_id
  ) then
    raise exception 'A unidade não está vinculada ao convênio selecionado.' using errcode = '23514';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_guias) as g(
      numero_guia_prestador text,
      numero_guia_operadora text
    )
    where nullif(btrim(g.numero_guia_prestador), '') is null
      and nullif(btrim(g.numero_guia_operadora), '') is null
  ) then
    raise exception 'Há guia sem número do prestador e sem número da operadora.' using errcode = '22023';
  end if;

  select count(distinct
    coalesce(nullif(btrim(g.numero_guia_prestador), ''), '') || chr(31) ||
    coalesce(nullif(btrim(g.numero_guia_operadora), ''), '')
  )::integer
  into v_expected
  from jsonb_to_recordset(p_guias) as g(
    numero_guia_prestador text,
    numero_guia_operadora text
  );

  if v_expected <> jsonb_array_length(p_guias) then
    raise exception 'O XML contém números de guia repetidos; revise o arquivo antes de importar.' using errcode = '23505';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_guias) as g(valor_informado_guia numeric)
    where g.valor_informado_guia is null or g.valor_informado_guia < 0
  ) then
    raise exception 'Há guia com valor ausente ou negativo no XML.' using errcode = '22023';
  end if;

  select coalesce(sum(g.valor_informado_guia), 0)::numeric(14,2)
    into v_guias_total
  from jsonb_to_recordset(p_guias) as g(valor_informado_guia numeric);

  if abs(v_guias_total - v_valor_cobrado) > 0.02 then
    raise exception 'O valor da conciliação (%) não confere com a soma das guias (%).',
      v_valor_cobrado, v_guias_total using errcode = '22023';
  end if;


  -- Serializa importações concorrentes para a mesma identidade de lote.
  perform pg_advisory_xact_lock(hashtextextended(
    v_tenant_id::text || ':' || v_convenio_id::text || ':' || v_unidade_id::text || ':' ||
    public.medsync_normalize_conciliacao_lote(v_numero_lote),
    0
  ));

  if exists (
    select 1
    from public.conciliacoes c
    where c.tenant_id = v_tenant_id
      and c.convenio_id = v_convenio_id
      and c.unidade_id = v_unidade_id
      and public.medsync_normalize_conciliacao_lote(c.numero_lote::text) =
          public.medsync_normalize_conciliacao_lote(v_numero_lote)
  ) then
    raise exception 'Este lote já possui conciliação cadastrada para o convênio e unidade selecionados.' using errcode = '23505';
  end if;

  insert into public.conciliacoes (
    tenant_id,
    unidade_id,
    convenio_id,
    numero_lote,
    protocolo,
    codigo_prestador_operadora,
    data_competencia,
    data_processamento,
    data_pagamento,
    valor_cobrado,
    valor_pago,
    valor_glosa,
    valor_recurso,
    status,
    observacoes,
    metadata,
    created_by
  ) values (
    v_tenant_id,
    v_unidade_id,
    v_convenio_id,
    v_numero_lote,
    v_protocolo,
    nullif(btrim(p_conciliacao->>'codigo_prestador_operadora'), ''),
    v_data_competencia,
    v_data_processamento,
    v_data_pagamento,
    v_valor_cobrado,
    0,
    0,
    0,
    'pendente',
    nullif(p_conciliacao->>'observacoes', ''),
    p_conciliacao->'metadata',
    v_user_id
  )
  returning id into v_conciliacao_id;

  insert into public.guias_tiss (
    tenant_id,
    conciliacao_id,
    unidade_id,
    convenio_id,
    registro_ans,
    numero_guia_prestador,
    numero_guia_operadora,
    senha,
    numero_carteira,
    atendimento_rn,
    data_autorizacao,
    carater_atendimento,
    tipo_internacao,
    regime_internacao,
    diagnostico,
    data_inicio_fat,
    data_final_fat,
    data_solicitacao,
    tipo_atendimento,
    nome_solicitante,
    procedimentos,
    valor_procedimentos,
    valor_informado_guia,
    valor_pago_guia,
    valor_glosa_guia,
    status_conciliacao
  )
  select
    v_tenant_id,
    v_conciliacao_id,
    v_unidade_id,
    v_convenio_id,
    nullif(btrim(g.registro_ans), ''),
    nullif(btrim(g.numero_guia_prestador), ''),
    nullif(btrim(g.numero_guia_operadora), ''),
    nullif(btrim(g.senha), ''),
    nullif(btrim(g.numero_carteira), ''),
    nullif(btrim(g.atendimento_rn), ''),
    nullif(btrim(g.data_autorizacao), '')::date,
    nullif(btrim(g.carater_atendimento), ''),
    nullif(btrim(g.tipo_internacao), ''),
    nullif(btrim(g.regime_internacao), ''),
    nullif(btrim(g.diagnostico), ''),
    nullif(btrim(g.data_inicio_fat), '')::date,
    nullif(btrim(g.data_final_fat), '')::date,
    nullif(btrim(g.data_solicitacao), '')::date,
    nullif(btrim(g.tipo_atendimento), ''),
    nullif(btrim(g.nome_solicitante), ''),
    coalesce(g.procedimentos, '[]'::jsonb),
    coalesce(g.valor_procedimentos, 0),
    coalesce(g.valor_informado_guia, 0),
    0,
    0,
    'pendente'
  from jsonb_to_recordset(p_guias) as g(
    registro_ans text,
    numero_guia_prestador text,
    numero_guia_operadora text,
    senha text,
    numero_carteira text,
    atendimento_rn text,
    data_autorizacao text,
    carater_atendimento text,
    tipo_internacao text,
    regime_internacao text,
    diagnostico text,
    data_inicio_fat text,
    data_final_fat text,
    data_solicitacao text,
    tipo_atendimento text,
    nome_solicitante text,
    procedimentos jsonb,
    valor_procedimentos numeric,
    valor_informado_guia numeric
  )
  ;

  get diagnostics v_inserted = row_count;

  -- Confirma que cada identidade do XML está vinculada ao lote antes do commit.
  select count(*)::integer
    into v_confirmed
  from public.guias_tiss saved
  where saved.conciliacao_id = v_conciliacao_id
    and exists (
      select 1
      from jsonb_to_recordset(p_guias) as g(
        numero_guia_prestador text,
        numero_guia_operadora text
      )
      where coalesce(btrim(saved.numero_guia_prestador), '') =
            coalesce(btrim(g.numero_guia_prestador), '')
        and coalesce(btrim(saved.numero_guia_operadora), '') =
            coalesce(btrim(g.numero_guia_operadora), '')
    );

  if v_confirmed <> v_expected then
    raise exception 'Persistência incompleta: % de % guias foram vinculadas à conciliação.', v_confirmed, v_expected
      using errcode = 'P0001';
  end if;

  return query select v_conciliacao_id, v_confirmed;
end;
$function$;


revoke all on function public.medsync_import_xml_tiss_conciliacao(jsonb, jsonb) from public, anon;
grant execute on function public.medsync_import_xml_tiss_conciliacao(jsonb, jsonb) to authenticated;
