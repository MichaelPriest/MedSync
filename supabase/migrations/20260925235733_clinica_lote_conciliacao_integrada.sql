-- Integração transacional MedSync Clínica -> MedSync Conciliação.
-- Ao enviar/protocolar/processar um lote clínico, materializa a conciliação e
-- as guias no motor existente da Conciliação, mantendo a Clínica como origem.

create schema if not exists medsync_core;
revoke all on schema medsync_core from public, anon, authenticated;

create table if not exists medsync_core.clinica_conciliacao_bridge (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  clinica_guia_id uuid not null references public.clinica_guias_tiss(id) on delete cascade,
  conciliacao_guia_id uuid not null references public.guias_tiss(id) on delete cascade,
  conciliacao_id uuid not null references public.conciliacoes(id) on delete cascade,
  vinculo_por text not null default 'lote_clinica'
    check (vinculo_por in ('lote_clinica','numero_guia_prestador','manual','protocolo')),
  status text not null default 'vinculado'
    check (status in ('vinculado','conciliado','desvinculado')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint clinica_conciliacao_bridge_clinica_unique unique (clinica_guia_id),
  constraint clinica_conciliacao_bridge_conciliacao_unique unique (conciliacao_guia_id)
);

create index if not exists clinica_conciliacao_bridge_tenant_idx
  on medsync_core.clinica_conciliacao_bridge (tenant_id, conciliacao_id, created_at desc);

alter table medsync_core.clinica_conciliacao_bridge enable row level security;
revoke all on table medsync_core.clinica_conciliacao_bridge from public, anon, authenticated;

create or replace function private.sync_clinica_lote_to_conciliacao(p_lote_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v_lote public.clinica_lotes_tiss%rowtype;
  v_conciliacao_id uuid;
  v_unidade_id uuid;
  v_competencia date;
  v_status_conciliacao text;
  v_guia_conciliacao_id uuid;
  v_procedimentos jsonb;
  v_unidades integer;
  v_carater varchar(1);
  r record;
begin
  select l.* into v_lote
  from public.clinica_lotes_tiss l
  where l.id = p_lote_id;

  if not found then
    raise exception 'Lote TISS da Clínica não encontrado: %', p_lote_id using errcode = 'P0002';
  end if;

  if v_lote.status not in ('enviado','protocolado','processado') then
    return null;
  end if;

  if v_lote.competencia is null or btrim(v_lote.competencia) !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' then
    raise exception 'Competência inválida no lote TISS %. Use AAAA-MM.', v_lote.numero_lote using errcode = '22007';
  end if;
  v_competencia := to_date(v_lote.competencia || '-01', 'YYYY-MM-DD');

  v_unidade_id := v_lote.unidade_id;
  if v_unidade_id is null then
    select count(distinct g.unidade_id), max(g.unidade_id::text)::uuid
      into v_unidades, v_unidade_id
    from public.clinica_lote_guias lg
    join public.clinica_guias_tiss g on g.id = lg.guia_id
    where lg.tenant_id = v_lote.tenant_id
      and lg.lote_id = v_lote.id
      and g.unidade_id is not null;

    if coalesce(v_unidades, 0) <> 1 then
      raise exception 'O lote TISS % precisa de uma unidade única para integrar com a Conciliação.', v_lote.numero_lote
        using errcode = '23514';
    end if;
  end if;

  v_status_conciliacao := case
    when nullif(btrim(coalesce(v_lote.protocolo, '')), '') is not null then 'aguardando_processamento'
    else 'pendente'
  end;

  select c.id into v_conciliacao_id
  from public.conciliacoes c
  where c.tenant_id = v_lote.tenant_id
    and c.convenio_id = v_lote.convenio_id
    and c.unidade_id = v_unidade_id
    and public.medsync_normalize_conciliacao_lote(c.numero_lote::text)
        = public.medsync_normalize_conciliacao_lote(v_lote.numero_lote::text)
  order by c.created_at desc
  limit 1
  for update;

  if v_conciliacao_id is null then
    insert into public.conciliacoes (
      tenant_id, unidade_id, convenio_id, numero_lote, data_competencia,
      valor_cobrado, status, observacoes, metadata, created_by, protocolo, data_protocolo
    ) values (
      v_lote.tenant_id, v_unidade_id, v_lote.convenio_id, v_lote.numero_lote, v_competencia,
      coalesce(v_lote.valor_total, 0), v_status_conciliacao,
      'Gerado automaticamente a partir de lote enviado pelo MedSync Clínica.',
      jsonb_build_object(
        'origem', 'medsync_clinica',
        'clinica_lote_id', v_lote.id,
        'clinica_numero_lote', v_lote.numero_lote,
        'versao_tiss', v_lote.versao_tiss,
        'fluxo_integrado', true
      ),
      v_lote.created_by,
      nullif(btrim(coalesce(v_lote.protocolo, '')), ''),
      case when nullif(btrim(coalesce(v_lote.protocolo, '')), '') is not null
        then coalesce(v_lote.data_envio::date, current_date)
        else null
      end
    )
    returning id into v_conciliacao_id;
  else
    update public.conciliacoes c
    set valor_cobrado = coalesce(v_lote.valor_total, c.valor_cobrado, 0),
        protocolo = coalesce(nullif(btrim(coalesce(v_lote.protocolo, '')), ''), c.protocolo),
        data_protocolo = case
          when nullif(btrim(coalesce(v_lote.protocolo, '')), '') is not null
            then coalesce(c.data_protocolo, v_lote.data_envio::date, current_date)
          else c.data_protocolo
        end,
        status = case
          when coalesce(c.status, '') in ('', 'pendente', 'aguardando_processamento')
            then v_status_conciliacao
          else c.status
        end,
        metadata = coalesce(c.metadata, '{}'::jsonb) || jsonb_build_object(
          'origem', 'medsync_clinica',
          'clinica_lote_id', v_lote.id,
          'clinica_numero_lote', v_lote.numero_lote,
          'versao_tiss', v_lote.versao_tiss,
          'fluxo_integrado', true
        ),
        updated_at = now()
    where c.id = v_conciliacao_id;
  end if;

  for r in
    select
      g.id as clinica_guia_id,
      g.guia_conciliacao_id,
      g.numero_guia_prestador,
      g.numero_guia_operadora,
      g.protocolo,
      g.valor_total,
      g.tipo_guia,
      g.versao_tiss,
      g.atendimento_id,
      a.data_entrada,
      a.carater_atendimento,
      a.tiss_tipo_atendimento,
      a.tiss_indicador_acidente,
      a.tiss_tipo_consulta,
      a.tiss_regime_atendimento,
      b.numero_carteira,
      b.atendimento_rn,
      p.nome as nome_beneficiario
    from public.clinica_lote_guias lg
    join public.clinica_guias_tiss g
      on g.id = lg.guia_id and g.tenant_id = lg.tenant_id
    left join public.clinica_atendimentos a
      on a.id = g.atendimento_id and a.tenant_id = g.tenant_id
    left join public.clinica_beneficiarios b
      on b.id = g.beneficiario_id and b.tenant_id = g.tenant_id
    left join public.clinica_pacientes p
      on p.id = g.paciente_id and p.tenant_id = g.tenant_id
    where lg.tenant_id = v_lote.tenant_id
      and lg.lote_id = v_lote.id
    order by lg.created_at
  loop
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'sequencia', i.sequencia,
          'tipo_lancamento', i.tipo_lancamento,
          'tipo_despesa', i.tipo_despesa,
          'codigo_despesa', i.codigo_despesa,
          'codigo_tabela', i.codigo_tabela,
          'codigo_procedimento', i.codigo_procedimento,
          'descricao', i.descricao,
          'data_execucao', i.data_execucao,
          'quantidade', i.quantidade,
          'valor_unitario', i.valor_unitario,
          'valor_total', i.valor_total,
          'unidade_medida', i.unidade_medida
        ) order by i.sequencia
      ),
      '[]'::jsonb
    )
    into v_procedimentos
    from public.clinica_guia_itens i
    where i.tenant_id = v_lote.tenant_id
      and i.guia_id = r.clinica_guia_id;

    v_carater := case
      when upper(btrim(coalesce(r.carater_atendimento, ''))) = '1'
        or upper(btrim(coalesce(r.carater_atendimento, ''))) like 'ELET%' then '1'
      when upper(btrim(coalesce(r.carater_atendimento, ''))) = '2'
        or upper(btrim(coalesce(r.carater_atendimento, ''))) like 'URG%'
        or upper(btrim(coalesce(r.carater_atendimento, ''))) like 'EMERG%' then '2'
      else null
    end;

    v_guia_conciliacao_id := r.guia_conciliacao_id;

    if v_guia_conciliacao_id is not null and not exists (
      select 1 from public.guias_tiss x
      where x.id = v_guia_conciliacao_id
        and x.tenant_id = v_lote.tenant_id
    ) then
      v_guia_conciliacao_id := null;
    end if;

    if v_guia_conciliacao_id is null then
      select x.id into v_guia_conciliacao_id
      from public.guias_tiss x
      where x.tenant_id = v_lote.tenant_id
        and x.conciliacao_id = v_conciliacao_id
        and btrim(coalesce(x.numero_guia_prestador, '')) = btrim(coalesce(r.numero_guia_prestador, ''))
      order by x.created_at desc
      limit 1;
    end if;

    if v_guia_conciliacao_id is null then
      insert into public.guias_tiss (
        tenant_id, conciliacao_id, unidade_id, convenio_id,
        numero_protocolo, data_protocolo, numero_guia_prestador, numero_guia_operadora,
        numero_carteira, data_inicio_fat, valor_informado_guia, status_conciliacao,
        numero_lote, atendimento_rn, tipo_atendimento, indicacao_acidente,
        tipo_consulta, regime_atendimento, carater_atendimento, nome_beneficiario,
        procedimentos, versao_padrao, protocolo, numero_lote_prestador, metadata
      ) values (
        v_lote.tenant_id, v_conciliacao_id, v_unidade_id, v_lote.convenio_id,
        coalesce(nullif(btrim(coalesce(r.protocolo, '')), ''), nullif(btrim(coalesce(v_lote.protocolo, '')), '')),
        case when coalesce(nullif(btrim(coalesce(r.protocolo, '')), ''), nullif(btrim(coalesce(v_lote.protocolo, '')), '')) is not null
          then coalesce(v_lote.data_envio::date, current_date)
          else null
        end,
        r.numero_guia_prestador, r.numero_guia_operadora, r.numero_carteira, r.data_entrada::date,
        coalesce(r.valor_total, 0), 'pendente', v_lote.numero_lote,
        case when coalesce(r.atendimento_rn, false) then 'S' else 'N' end,
        nullif(left(btrim(coalesce(r.tiss_tipo_atendimento, '')), 2), ''),
        nullif(left(btrim(coalesce(r.tiss_indicador_acidente, '')), 1), ''),
        nullif(left(btrim(coalesce(r.tiss_tipo_consulta, '')), 1), ''),
        nullif(left(btrim(coalesce(r.tiss_regime_atendimento, '')), 2), ''),
        v_carater, r.nome_beneficiario, v_procedimentos, r.versao_tiss,
        coalesce(nullif(btrim(coalesce(r.protocolo, '')), ''), nullif(btrim(coalesce(v_lote.protocolo, '')), '')),
        v_lote.numero_lote,
        jsonb_build_object(
          'origem', 'medsync_clinica',
          'clinica_guia_id', r.clinica_guia_id,
          'clinica_lote_id', v_lote.id,
          'tipo_guia_clinica', r.tipo_guia,
          'atendimento_id', r.atendimento_id,
          'fluxo_integrado', true
        )
      )
      returning id into v_guia_conciliacao_id;
    else
      update public.guias_tiss x
      set conciliacao_id = v_conciliacao_id,
          unidade_id = v_unidade_id,
          convenio_id = v_lote.convenio_id,
          numero_protocolo = coalesce(nullif(btrim(coalesce(r.protocolo, '')), ''), nullif(btrim(coalesce(v_lote.protocolo, '')), ''), x.numero_protocolo),
          data_protocolo = case
            when coalesce(nullif(btrim(coalesce(r.protocolo, '')), ''), nullif(btrim(coalesce(v_lote.protocolo, '')), '')) is not null
              then coalesce(x.data_protocolo, v_lote.data_envio::date, current_date)
            else x.data_protocolo
          end,
          numero_guia_operadora = coalesce(nullif(btrim(coalesce(r.numero_guia_operadora, '')), ''), x.numero_guia_operadora),
          numero_carteira = coalesce(nullif(btrim(coalesce(r.numero_carteira, '')), ''), x.numero_carteira),
          valor_informado_guia = case
            when coalesce(x.status_conciliacao, 'pendente') = 'pendente' then coalesce(r.valor_total, x.valor_informado_guia, 0)
            else x.valor_informado_guia
          end,
          numero_lote = v_lote.numero_lote,
          protocolo = coalesce(nullif(btrim(coalesce(r.protocolo, '')), ''), nullif(btrim(coalesce(v_lote.protocolo, '')), ''), x.protocolo),
          numero_lote_prestador = v_lote.numero_lote,
          procedimentos = case
            when coalesce(x.status_conciliacao, 'pendente') = 'pendente' then v_procedimentos
            else x.procedimentos
          end,
          versao_padrao = coalesce(r.versao_tiss, x.versao_padrao),
          metadata = coalesce(x.metadata, '{}'::jsonb) || jsonb_build_object(
            'origem', 'medsync_clinica',
            'clinica_guia_id', r.clinica_guia_id,
            'clinica_lote_id', v_lote.id,
            'tipo_guia_clinica', r.tipo_guia,
            'atendimento_id', r.atendimento_id,
            'fluxo_integrado', true
          ),
          updated_at = now()
      where x.id = v_guia_conciliacao_id
        and x.tenant_id = v_lote.tenant_id;
    end if;

    update public.clinica_guias_tiss g
    set guia_conciliacao_id = v_guia_conciliacao_id,
        updated_at = now()
    where g.id = r.clinica_guia_id
      and g.tenant_id = v_lote.tenant_id
      and (g.guia_conciliacao_id is null or g.guia_conciliacao_id = v_guia_conciliacao_id);

    insert into medsync_core.clinica_conciliacao_bridge (
      tenant_id, clinica_guia_id, conciliacao_guia_id, conciliacao_id,
      vinculo_por, status, metadata
    ) values (
      v_lote.tenant_id, r.clinica_guia_id, v_guia_conciliacao_id, v_conciliacao_id,
      'lote_clinica', 'vinculado',
      jsonb_build_object(
        'clinica_lote_id', v_lote.id,
        'numero_lote', v_lote.numero_lote,
        'protocolo', v_lote.protocolo
      )
    )
    on conflict (clinica_guia_id) do update
    set conciliacao_guia_id = excluded.conciliacao_guia_id,
        conciliacao_id = excluded.conciliacao_id,
        vinculo_por = 'lote_clinica',
        status = 'vinculado',
        metadata = medsync_core.clinica_conciliacao_bridge.metadata || excluded.metadata,
        updated_at = now();
  end loop;

  return v_conciliacao_id;
end
$fn$;

revoke all on function private.sync_clinica_lote_to_conciliacao(uuid)
  from public, anon, authenticated;

create or replace function private.trg_sync_clinica_lote_to_conciliacao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $fn$
begin
  if new.status in ('enviado','protocolado','processado') then
    perform private.sync_clinica_lote_to_conciliacao(new.id);
  end if;
  return new;
end
$fn$;

revoke all on function private.trg_sync_clinica_lote_to_conciliacao()
  from public, anon, authenticated;

drop trigger if exists trg_sync_clinica_lote_to_conciliacao on public.clinica_lotes_tiss;
create trigger trg_sync_clinica_lote_to_conciliacao
after insert or update of status, protocolo, valor_total, data_envio, unidade_id, competencia
on public.clinica_lotes_tiss
for each row execute function private.trg_sync_clinica_lote_to_conciliacao();

do $backfill$
declare
  r record;
begin
  for r in
    select id from public.clinica_lotes_tiss
    where status in ('enviado','protocolado','processado')
  loop
    perform private.sync_clinica_lote_to_conciliacao(r.id);
  end loop;
end
$backfill$;
