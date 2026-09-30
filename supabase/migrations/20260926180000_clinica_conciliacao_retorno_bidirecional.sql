-- Sincroniza o resultado da Conciliação de volta para o MedSync Clínica.
-- O motor TISS/Conciliação permanece como autoridade dos retornos; a Clínica
-- recebe apenas snapshots resumidos para acompanhamento sem duplicar valores.

create or replace function private.clinica_sync_retorno_guia_from_conciliacao(
  p_conciliacao_guia_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v_bridge medsync_core.clinica_conciliacao_bridge%rowtype;
  v_guia public.guias_tiss%rowtype;
  v_snapshot jsonb;
  v_tem_retorno boolean;
  v_data_pagamento text;
begin
  select b.*
    into v_bridge
    from medsync_core.clinica_conciliacao_bridge b
   where b.conciliacao_guia_id = p_conciliacao_guia_id
   order by b.updated_at desc
   limit 1;

  if not found then
    return;
  end if;

  select g.*
    into v_guia
    from public.guias_tiss g
   where g.id = p_conciliacao_guia_id
     and g.tenant_id = v_bridge.tenant_id;

  if not found then
    return;
  end if;

  v_tem_retorno :=
       coalesce(v_guia.metadata, '{}'::jsonb) ? 'ultimo_demonstrativo_analise'
    or coalesce(v_guia.metadata, '{}'::jsonb) ? 'ultimo_pagamento_tiss_mensagem_id'
    or coalesce(v_guia.valor_processado_guia, 0) > 0
    or coalesce(v_guia.valor_liberado_guia, 0) > 0
    or coalesce(v_guia.valor_glosa_guia, 0) > 0
    or coalesce(v_guia.valor_pago_guia, 0) > 0
    or coalesce(v_guia.valor_recurso_deferido, 0) > 0
    or coalesce(v_guia.valor_recurso_indeferido, 0) > 0
    or coalesce(v_guia.valor_recurso_em_aberto, 0) > 0
    or coalesce(v_guia.status_conciliacao, '') in (
      'aprovada','parcial','com_glosa','conciliada','conciliada_com_glosa'
    );

  v_data_pagamento := coalesce(
    nullif(btrim(coalesce(v_guia.data_pagamento_realizada, '')), ''),
    v_guia.data_pagamento::text
  );

  v_snapshot := jsonb_strip_nulls(jsonb_build_object(
    'conciliacao_id', v_guia.conciliacao_id,
    'guia_conciliacao_id', v_guia.id,
    'status', v_guia.status_conciliacao,
    'numero_demonstrativo', v_guia.numero_demonstrativo,
    'numero_protocolo', coalesce(v_guia.numero_protocolo, v_guia.protocolo),
    'numero_guia_operadora', v_guia.numero_guia_operadora,
    'valor_informado', coalesce(v_guia.valor_informado_guia, 0),
    'valor_processado', coalesce(v_guia.valor_processado_guia, 0),
    'valor_liberado', coalesce(v_guia.valor_liberado_guia, 0),
    'valor_glosa', coalesce(v_guia.valor_glosa_guia, 0),
    'valor_pago', coalesce(v_guia.valor_pago_guia, 0),
    'data_pagamento', v_data_pagamento,
    'status_recurso', v_guia.status_recurso,
    'valor_recurso_deferido', coalesce(v_guia.valor_recurso_deferido, 0),
    'valor_recurso_indeferido', coalesce(v_guia.valor_recurso_indeferido, 0),
    'valor_recurso_em_aberto', coalesce(v_guia.valor_recurso_em_aberto, 0),
    'codigo_glosa', v_guia.codigo_glosa,
    'descricao_glosa', v_guia.descricao_glosa,
    'origem', 'conciliacao_medsync'
  ));

  update public.clinica_guias_tiss cg
     set status = case
           when v_tem_retorno and cg.status <> 'cancelada' then 'processada'
           else cg.status
         end,
         numero_guia_operadora = coalesce(
           nullif(btrim(coalesce(v_guia.numero_guia_operadora, '')), ''),
           cg.numero_guia_operadora
         ),
         protocolo = coalesce(
           nullif(btrim(coalesce(v_guia.numero_protocolo, '')), ''),
           nullif(btrim(coalesce(v_guia.protocolo, '')), ''),
           cg.protocolo
         ),
         resposta_tiss = coalesce(cg.resposta_tiss, '{}'::jsonb)
           || jsonb_build_object('conciliacao', v_snapshot),
         updated_at = now()
   where cg.id = v_bridge.clinica_guia_id
     and cg.tenant_id = v_bridge.tenant_id
     and (
       cg.status is distinct from case
         when v_tem_retorno and cg.status <> 'cancelada' then 'processada'
         else cg.status
       end
       or cg.numero_guia_operadora is distinct from coalesce(
         nullif(btrim(coalesce(v_guia.numero_guia_operadora, '')), ''),
         cg.numero_guia_operadora
       )
       or cg.protocolo is distinct from coalesce(
         nullif(btrim(coalesce(v_guia.numero_protocolo, '')), ''),
         nullif(btrim(coalesce(v_guia.protocolo, '')), ''),
         cg.protocolo
       )
       or (coalesce(cg.resposta_tiss, '{}'::jsonb)->'conciliacao') is distinct from v_snapshot
     );
end
$fn$;

create or replace function private.clinica_sync_retorno_lote_from_conciliacao(
  p_conciliacao_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v_conc public.conciliacoes%rowtype;
  v_lote_id uuid;
  v_total_guias integer;
  v_guias_processadas integer;
  v_valor_processado numeric;
  v_valor_liberado numeric;
  v_valor_glosa_guias numeric;
  v_valor_pago_guias numeric;
  v_snapshot jsonb;
  v_tem_retorno boolean;
  r record;
begin
  select c.*
    into v_conc
    from public.conciliacoes c
   where c.id = p_conciliacao_id;

  if not found then
    return;
  end if;

  for v_lote_id in
    select distinct l.id
      from public.clinica_lotes_tiss l
     where l.tenant_id = v_conc.tenant_id
       and (
         l.id::text = coalesce(v_conc.metadata->>'clinica_lote_id', '')
         or exists (
           select 1
             from medsync_core.clinica_conciliacao_bridge b
            where b.tenant_id = l.tenant_id
              and b.conciliacao_id = v_conc.id
              and (
                b.metadata->>'clinica_lote_id' = l.id::text
                or exists (
                  select 1
                    from public.clinica_lote_guias lg
                   where lg.tenant_id = l.tenant_id
                     and lg.lote_id = l.id
                     and lg.guia_id = b.clinica_guia_id
                )
              )
         )
       )
  loop
    select
      count(*)::integer,
      count(*) filter (
        where
             coalesce(gt.metadata, '{}'::jsonb) ? 'ultimo_demonstrativo_analise'
          or coalesce(gt.metadata, '{}'::jsonb) ? 'ultimo_pagamento_tiss_mensagem_id'
          or coalesce(gt.valor_processado_guia, 0) > 0
          or coalesce(gt.valor_liberado_guia, 0) > 0
          or coalesce(gt.valor_glosa_guia, 0) > 0
          or coalesce(gt.valor_pago_guia, 0) > 0
          or coalesce(gt.status_conciliacao, '') in (
            'aprovada','parcial','com_glosa','conciliada','conciliada_com_glosa'
          )
      )::integer,
      coalesce(sum(gt.valor_processado_guia), 0),
      coalesce(sum(gt.valor_liberado_guia), 0),
      coalesce(sum(gt.valor_glosa_guia), 0),
      coalesce(sum(gt.valor_pago_guia), 0)
      into
        v_total_guias,
        v_guias_processadas,
        v_valor_processado,
        v_valor_liberado,
        v_valor_glosa_guias,
        v_valor_pago_guias
      from medsync_core.clinica_conciliacao_bridge b
      join public.guias_tiss gt
        on gt.id = b.conciliacao_guia_id
       and gt.tenant_id = b.tenant_id
     where b.tenant_id = v_conc.tenant_id
       and b.conciliacao_id = v_conc.id
       and (
         b.metadata->>'clinica_lote_id' = v_lote_id::text
         or exists (
           select 1
             from public.clinica_lote_guias lg
            where lg.tenant_id = b.tenant_id
              and lg.lote_id = v_lote_id
              and lg.guia_id = b.clinica_guia_id
         )
       );

    v_tem_retorno :=
         coalesce(v_conc.metadata, '{}'::jsonb) ? 'ultimo_retorno_tiss_em'
      or coalesce(v_conc.metadata, '{}'::jsonb) ? 'ultimo_demonstrativo_analise_tiss'
      or coalesce(v_conc.metadata, '{}'::jsonb) ? 'ultimo_demonstrativo_pagamento_tiss'
      or coalesce(v_conc.valor_pago, 0) > 0
      or coalesce(v_conc.valor_glosa, 0) > 0
      or coalesce(v_conc.valor_recurso, 0) > 0
      or coalesce(v_conc.valor_recurso_deferido, 0) > 0
      or coalesce(v_conc.valor_recurso_indeferido, 0) > 0
      or coalesce(v_conc.valor_recurso_em_aberto, 0) > 0
      or coalesce(v_guias_processadas, 0) > 0
      or coalesce(v_conc.status, '') in ('com_glosa','conciliada','conciliada_com_glosa');

    v_snapshot := jsonb_strip_nulls(jsonb_build_object(
      'conciliacao_id', v_conc.id,
      'status', v_conc.status,
      'protocolo', v_conc.protocolo,
      'valor_cobrado', coalesce(v_conc.valor_cobrado, 0),
      'valor_pago', coalesce(v_conc.valor_pago, 0),
      'valor_glosa', coalesce(v_conc.valor_glosa, 0),
      'valor_glosa_original', coalesce(v_conc.valor_glosa_original, 0),
      'valor_recurso', coalesce(v_conc.valor_recurso, 0),
      'valor_recurso_deferido', coalesce(v_conc.valor_recurso_deferido, 0),
      'valor_recurso_indeferido', coalesce(v_conc.valor_recurso_indeferido, 0),
      'valor_recurso_em_aberto', coalesce(v_conc.valor_recurso_em_aberto, 0),
      'data_pagamento', v_conc.data_pagamento_realizada,
      'resumo_analise', v_conc.metadata->'resumo_analise_tiss',
      'ultimo_demonstrativo_analise', v_conc.metadata->'ultimo_demonstrativo_analise_tiss',
      'ultimo_demonstrativo_pagamento', v_conc.metadata->'ultimo_demonstrativo_pagamento_tiss',
      'guias', jsonb_build_object(
        'total', coalesce(v_total_guias, 0),
        'processadas', coalesce(v_guias_processadas, 0),
        'valor_processado', coalesce(v_valor_processado, 0),
        'valor_liberado', coalesce(v_valor_liberado, 0),
        'valor_glosa', coalesce(v_valor_glosa_guias, 0),
        'valor_pago', coalesce(v_valor_pago_guias, 0)
      ),
      'origem', 'conciliacao_medsync'
    ));

    update public.clinica_lotes_tiss l
       set status = case
             when v_tem_retorno and l.status not in ('cancelado','rejeitado') then 'processado'
             else l.status
           end,
           protocolo = coalesce(
             nullif(btrim(coalesce(v_conc.protocolo, '')), ''),
             l.protocolo
           ),
           resposta_tiss = coalesce(l.resposta_tiss, '{}'::jsonb)
             || jsonb_build_object('conciliacao', v_snapshot),
           metadata = coalesce(l.metadata, '{}'::jsonb)
             || jsonb_build_object('conciliacao_id', v_conc.id),
           updated_at = now()
     where l.id = v_lote_id
       and l.tenant_id = v_conc.tenant_id
       and (
         l.status is distinct from case
           when v_tem_retorno and l.status not in ('cancelado','rejeitado') then 'processado'
           else l.status
         end
         or l.protocolo is distinct from coalesce(
           nullif(btrim(coalesce(v_conc.protocolo, '')), ''),
           l.protocolo
         )
         or (coalesce(l.resposta_tiss, '{}'::jsonb)->'conciliacao') is distinct from v_snapshot
         or (coalesce(l.metadata, '{}'::jsonb)->>'conciliacao_id') is distinct from v_conc.id::text
       );

    for r in
      select b.conciliacao_guia_id
        from medsync_core.clinica_conciliacao_bridge b
       where b.tenant_id = v_conc.tenant_id
         and b.conciliacao_id = v_conc.id
         and (
           b.metadata->>'clinica_lote_id' = v_lote_id::text
           or exists (
             select 1
               from public.clinica_lote_guias lg
              where lg.tenant_id = b.tenant_id
                and lg.lote_id = v_lote_id
                and lg.guia_id = b.clinica_guia_id
           )
         )
    loop
      perform private.clinica_sync_retorno_guia_from_conciliacao(r.conciliacao_guia_id);
    end loop;
  end loop;
end
$fn$;

create or replace function private.trg_clinica_sync_retorno_conciliacao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $fn$
begin
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  perform private.clinica_sync_retorno_lote_from_conciliacao(new.id);
  return new;
end
$fn$;

create or replace function private.trg_clinica_sync_retorno_guia()
returns trigger
language plpgsql
security definer
set search_path = ''
as $fn$
begin
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  perform private.clinica_sync_retorno_guia_from_conciliacao(new.id);

  if new.conciliacao_id is not null then
    perform private.clinica_sync_retorno_lote_from_conciliacao(new.conciliacao_id);
  end if;

  return new;
end
$fn$;

drop trigger if exists trg_clinica_sync_retorno_conciliacao
  on public.conciliacoes;

create trigger trg_clinica_sync_retorno_conciliacao
after update of
  status,
  protocolo,
  valor_cobrado,
  valor_pago,
  valor_glosa,
  valor_recurso,
  valor_recurso_deferido,
  valor_recurso_indeferido,
  valor_recurso_em_aberto,
  data_pagamento_realizada,
  metadata,
  historico_pagamentos
on public.conciliacoes
for each row
execute function private.trg_clinica_sync_retorno_conciliacao();

drop trigger if exists trg_clinica_sync_retorno_guia
  on public.guias_tiss;

create trigger trg_clinica_sync_retorno_guia
after update of
  status_conciliacao,
  numero_guia_operadora,
  numero_protocolo,
  protocolo,
  numero_demonstrativo,
  valor_informado_guia,
  valor_processado_guia,
  valor_liberado_guia,
  valor_glosa_guia,
  valor_pago_guia,
  data_pagamento,
  status_recurso,
  valor_recurso_deferido,
  valor_recurso_indeferido,
  valor_recurso_em_aberto,
  metadata
on public.guias_tiss
for each row
execute function private.trg_clinica_sync_retorno_guia();

revoke all on function private.clinica_sync_retorno_guia_from_conciliacao(uuid)
  from public, anon, authenticated;
revoke all on function private.clinica_sync_retorno_lote_from_conciliacao(uuid)
  from public, anon, authenticated;
revoke all on function private.trg_clinica_sync_retorno_conciliacao()
  from public, anon, authenticated;
revoke all on function private.trg_clinica_sync_retorno_guia()
  from public, anon, authenticated;
