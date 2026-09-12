-- Importação assistida de guias retornadas pelo demonstrativo de análise.
-- O estágio é criado apenas quando o usuário clica em "Usar dados do WebService".
-- Nenhum valor de pagamento/glosa é materializado: somente a identidade da guia e
-- o valor informado são persistidos em colunas; valores de análise ficam em metadata.

create table if not exists public.tiss_prefill_guias (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  user_id uuid not null,
  convenio_id uuid not null,
  unidade_id uuid not null,
  lote_normalizado text not null,
  numero_lote text not null,
  protocolo text not null,
  guia_key text not null,
  numero_guia_prestador text,
  numero_guia_operadora text,
  numero_carteira text,
  numero_demonstrativo text,
  registro_ans text,
  codigo_prestador_operadora text,
  valor_informado numeric(14,2) not null default 0,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '2 hours'),
  constraint tiss_prefill_guias_identity_unique unique (
    tenant_id, user_id, convenio_id, unidade_id, lote_normalizado, protocolo, guia_key
  )
);

create index if not exists idx_tiss_prefill_guias_match
  on public.tiss_prefill_guias (tenant_id, convenio_id, unidade_id, lote_normalizado, protocolo, user_id);
create index if not exists idx_tiss_prefill_guias_expires
  on public.tiss_prefill_guias (expires_at);

alter table public.tiss_prefill_guias enable row level security;
revoke all on table public.tiss_prefill_guias from anon, authenticated;

create or replace function public.medsync_attach_tiss_prefill_guides(
  p_conciliacao_id uuid,
  p_user_id uuid default null
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_conc public.conciliacoes%rowtype;
  v_lote_normalizado text;
  v_importadas integer := 0;
begin
  if p_user_id is null then
    return 0;
  end if;

  select * into v_conc
  from public.conciliacoes
  where id = p_conciliacao_id;

  if not found then
    return 0;
  end if;

  v_lote_normalizado := public.medsync_normalize_conciliacao_lote(v_conc.numero_lote);

  with staged as (
    select s.*
    from public.tiss_prefill_guias s
    where s.tenant_id = v_conc.tenant_id
      and s.convenio_id = v_conc.convenio_id
      and s.unidade_id = v_conc.unidade_id
      and s.lote_normalizado = v_lote_normalizado
      and btrim(s.protocolo) = btrim(coalesce(v_conc.protocolo, ''))
      and s.expires_at > now()
      and s.user_id = p_user_id
  ), inserted as (
    insert into public.guias_tiss (
      tenant_id,
      conciliacao_id,
      unidade_id,
      convenio_id,
      numero_demonstrativo,
      registro_ans,
      numero_protocolo,
      protocolo,
      numero_lote,
      numero_lote_prestador,
      numero_guia_prestador,
      numero_guia_operadora,
      numero_carteira,
      codigo_prestador_operadora,
      valor_informado_guia,
      status_conciliacao,
      metadata
    )
    select
      s.tenant_id,
      v_conc.id,
      s.unidade_id,
      s.convenio_id,
      s.numero_demonstrativo,
      s.registro_ans,
      s.protocolo,
      s.protocolo,
      s.numero_lote,
      s.numero_lote,
      s.numero_guia_prestador,
      s.numero_guia_operadora,
      s.numero_carteira,
      s.codigo_prestador_operadora,
      s.valor_informado,
      'pendente',
      s.metadata
    from staged s
    where not exists (
      select 1
      from public.guias_tiss g
      where g.conciliacao_id = v_conc.id
        and coalesce(btrim(g.numero_guia_prestador), '') = coalesce(btrim(s.numero_guia_prestador), '')
        and coalesce(btrim(g.numero_guia_operadora), '') = coalesce(btrim(s.numero_guia_operadora), '')
    )
    returning id
  )
  select count(*)::integer into v_importadas from inserted;

  delete from public.tiss_prefill_guias s
  where s.tenant_id = v_conc.tenant_id
    and s.convenio_id = v_conc.convenio_id
    and s.unidade_id = v_conc.unidade_id
    and s.lote_normalizado = v_lote_normalizado
    and btrim(s.protocolo) = btrim(coalesce(v_conc.protocolo, ''))
    and s.user_id = p_user_id;

  return v_importadas;
end;
$$;

revoke all on function public.medsync_attach_tiss_prefill_guides(uuid, uuid) from public, anon, authenticated;

create or replace function public.stage_tiss_prefill_guides(
  p_convenio_id uuid,
  p_unidade_id uuid,
  p_numero_lote text,
  p_protocolo text,
  p_guias jsonb,
  p_numero_demonstrativo text default null,
  p_registro_ans text default null,
  p_codigo_prestador_operadora text default null
)
returns table(staged integer, imported integer, conciliacao_id uuid)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_tenant_id uuid;
  v_lote_normalizado text;
  v_guia jsonb;
  v_numero_prestador text;
  v_numero_operadora text;
  v_carteira text;
  v_guia_key text;
  v_valor_text text;
  v_valor_informado numeric(14,2);
  v_staged integer := 0;
  v_imported integer := 0;
  v_conciliacao_id uuid;
  v_processado numeric(14,2);
  v_liberado numeric(14,2);
  v_glosa numeric(14,2);
begin
  if v_user_id is null then
    raise exception 'Sessão inválida ou expirada.' using errcode = '42501';
  end if;

  select p.tenant_id into v_tenant_id
  from public.profiles p
  where p.id = v_user_id
    and (p.status is null or p.status = 'ativo');

  if v_tenant_id is null then
    raise exception 'Perfil ativo sem organização vinculada.' using errcode = '42501';
  end if;

  if not exists (select 1 from public.convenios c where c.id = p_convenio_id and c.tenant_id = v_tenant_id) then
    raise exception 'Convênio não pertence à organização ativa.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.unidades u where u.id = p_unidade_id and u.tenant_id = v_tenant_id) then
    raise exception 'Unidade não pertence à organização ativa.' using errcode = '42501';
  end if;

  if coalesce(btrim(p_numero_lote), '') = '' or coalesce(btrim(p_protocolo), '') = '' then
    raise exception 'Lote e protocolo são obrigatórios para preparar as guias.' using errcode = '22023';
  end if;
  if jsonb_typeof(p_guias) <> 'array' then
    raise exception 'A lista de guias retornadas é inválida.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_guias) > 200 then
    raise exception 'A consulta assistida aceita no máximo 200 guias por aplicação.' using errcode = '22023';
  end if;

  v_lote_normalizado := public.medsync_normalize_conciliacao_lote(p_numero_lote);

  delete from public.tiss_prefill_guias
  where user_id = v_user_id and expires_at <= now();

  for v_guia in select value from jsonb_array_elements(p_guias)
  loop
    v_numero_prestador := nullif(btrim(v_guia->>'numero_guia_prestador'), '');
    v_numero_operadora := nullif(btrim(v_guia->>'numero_guia_operadora'), '');
    v_carteira := nullif(btrim(v_guia->>'numero_carteira'), '');

    if v_numero_prestador is null and v_numero_operadora is null then
      continue;
    end if;

    v_guia_key := coalesce(v_numero_prestador, '') || '|' || coalesce(v_numero_operadora, '');

    v_valor_text := replace(coalesce(v_guia->>'valor_informado', '0'), ',', '.');
    v_valor_informado := case when v_valor_text ~ '^\d+(\.\d+)?$' then greatest(0, v_valor_text::numeric) else 0 end;

    v_valor_text := replace(coalesce(v_guia->>'valor_processado', '0'), ',', '.');
    v_processado := case when v_valor_text ~ '^\d+(\.\d+)?$' then greatest(0, v_valor_text::numeric) else 0 end;
    v_valor_text := replace(coalesce(v_guia->>'valor_liberado', '0'), ',', '.');
    v_liberado := case when v_valor_text ~ '^\d+(\.\d+)?$' then greatest(0, v_valor_text::numeric) else 0 end;
    v_valor_text := replace(coalesce(v_guia->>'valor_glosa', '0'), ',', '.');
    v_glosa := case when v_valor_text ~ '^\d+(\.\d+)?$' then greatest(0, v_valor_text::numeric) else 0 end;

    insert into public.tiss_prefill_guias (
      tenant_id, user_id, convenio_id, unidade_id, lote_normalizado, numero_lote, protocolo,
      guia_key, numero_guia_prestador, numero_guia_operadora, numero_carteira,
      numero_demonstrativo, registro_ans, codigo_prestador_operadora, valor_informado, metadata, expires_at
    ) values (
      v_tenant_id, v_user_id, p_convenio_id, p_unidade_id, v_lote_normalizado, btrim(p_numero_lote), btrim(p_protocolo),
      v_guia_key, v_numero_prestador, v_numero_operadora, v_carteira,
      nullif(btrim(p_numero_demonstrativo), ''), nullif(btrim(p_registro_ans), ''), nullif(btrim(p_codigo_prestador_operadora), ''),
      v_valor_informado,
      jsonb_build_object(
        'origem', 'PRE_CADASTRO_WEBSERVICE',
        'somente_identificacao', true,
        'analise_webservice', jsonb_build_object(
          'valor_processado', v_processado,
          'valor_liberado', v_liberado,
          'valor_glosa', v_glosa
        ),
        'aviso_financeiro', 'Valores de análise preservados apenas como referência; não comprovam pagamento e não foram materializados em valor pago/glosa.'
      ),
      now() + interval '2 hours'
    )
    on conflict (tenant_id, user_id, convenio_id, unidade_id, lote_normalizado, protocolo, guia_key)
    do update set
      numero_guia_prestador = excluded.numero_guia_prestador,
      numero_guia_operadora = excluded.numero_guia_operadora,
      numero_carteira = excluded.numero_carteira,
      numero_demonstrativo = excluded.numero_demonstrativo,
      registro_ans = excluded.registro_ans,
      codigo_prestador_operadora = excluded.codigo_prestador_operadora,
      valor_informado = excluded.valor_informado,
      metadata = excluded.metadata,
      created_at = now(),
      expires_at = excluded.expires_at;

    v_staged := v_staged + 1;
  end loop;

  select c.id into v_conciliacao_id
  from public.conciliacoes c
  where c.tenant_id = v_tenant_id
    and c.convenio_id = p_convenio_id
    and c.unidade_id = p_unidade_id
    and public.medsync_normalize_conciliacao_lote(c.numero_lote) = v_lote_normalizado
    and btrim(coalesce(c.protocolo, '')) = btrim(p_protocolo)
  order by c.created_at desc
  limit 1;

  if v_conciliacao_id is not null and v_staged > 0 then
    v_imported := public.medsync_attach_tiss_prefill_guides(v_conciliacao_id, v_user_id);
  end if;

  return query select v_staged, v_imported, v_conciliacao_id;
end;
$$;

revoke all on function public.stage_tiss_prefill_guides(uuid, uuid, text, text, jsonb, text, text, text) from public, anon;
grant execute on function public.stage_tiss_prefill_guides(uuid, uuid, text, text, jsonb, text, text, text) to authenticated;

create or replace function public.trg_attach_tiss_prefill_guides()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.created_by is not null then
    perform public.medsync_attach_tiss_prefill_guides(new.id, new.created_by);
  end if;
  return new;
end;
$$;

revoke all on function public.trg_attach_tiss_prefill_guides() from public, anon, authenticated;

drop trigger if exists trg_attach_tiss_prefill_guides_after_insert on public.conciliacoes;
create trigger trg_attach_tiss_prefill_guides_after_insert
after insert on public.conciliacoes
for each row
execute function public.trg_attach_tiss_prefill_guides();
