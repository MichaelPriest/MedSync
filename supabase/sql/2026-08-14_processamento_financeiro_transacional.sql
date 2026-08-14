-- Processamento financeiro central, idempotente e transacional para respostas
-- de recurso. A funcao e SECURITY INVOKER: as politicas RLS existentes nas
-- tabelas de negocio continuam sendo aplicadas ao usuario autenticado.

alter table if exists public.recursos
  add column if not exists valor_indeferido numeric(15, 2) not null default 0;

alter table if exists public.guias_tiss
  add column if not exists valor_pago_sem_recurso numeric(15, 2) not null default 0,
  add column if not exists valor_glosa_original numeric(15, 2) not null default 0,
  add column if not exists valor_recurso_em_aberto numeric(15, 2) not null default 0;

alter table if exists public.conciliacoes
  add column if not exists valor_pago_sem_recurso numeric(15, 2) not null default 0,
  add column if not exists valor_glosa_original numeric(15, 2) not null default 0,
  add column if not exists valor_recurso_em_aberto numeric(15, 2) not null default 0;

update public.recursos
   set valor_indeferido = greatest(0, valor_solicitado - coalesce(valor_deferido, 0))
 where status = 'indeferido' and valor_indeferido = 0;

update public.guias_tiss
   set valor_pago_sem_recurso = greatest(0, coalesce(valor_pago_guia, 0) - coalesce(valor_recurso_deferido, 0)),
       valor_glosa_original = greatest(coalesce(valor_glosa_guia, 0), coalesce(valor_glosa_guia, 0) + coalesce(valor_recurso_deferido, 0))
 where valor_pago_sem_recurso = 0 and valor_glosa_original = 0;

update public.conciliacoes
   set valor_pago_sem_recurso = greatest(0, coalesce(valor_pago, 0) - coalesce(valor_recurso_deferido, 0)),
       valor_glosa_original = greatest(coalesce(valor_glosa, 0), coalesce(valor_glosa, 0) + coalesce(valor_recurso_deferido, 0))
 where valor_pago_sem_recurso = 0 and valor_glosa_original = 0;

create table if not exists public.importacoes_xml (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  conciliacao_id uuid null references public.conciliacoes(id) on delete cascade,
  tipo varchar(80) not null,
  hash_arquivo varchar(64) not null,
  nome_arquivo text null,
  protocolo varchar(100) null,
  status varchar(30) not null default 'processando',
  resultado jsonb not null default '{}'::jsonb,
  created_by uuid null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  processed_at timestamptz null,
  constraint importacoes_xml_hash_unique unique (tenant_id, tipo, hash_arquivo),
  constraint importacoes_xml_status_check check (status in ('processando', 'concluida', 'erro'))
);

create index if not exists idx_importacoes_xml_conciliacao
  on public.importacoes_xml(conciliacao_id, created_at desc);

alter table public.importacoes_xml enable row level security;

drop policy if exists importacoes_xml_select on public.importacoes_xml;
create policy importacoes_xml_select on public.importacoes_xml for select
using (exists (
  select 1 from public.conciliacoes c
   where c.id = importacoes_xml.conciliacao_id
     and c.tenant_id = importacoes_xml.tenant_id
));

drop policy if exists importacoes_xml_insert on public.importacoes_xml;
create policy importacoes_xml_insert on public.importacoes_xml for insert
with check (exists (
  select 1 from public.conciliacoes c
   where c.id = importacoes_xml.conciliacao_id
     and c.tenant_id = importacoes_xml.tenant_id
));

drop policy if exists importacoes_xml_update on public.importacoes_xml;
create policy importacoes_xml_update on public.importacoes_xml for update
using (exists (
  select 1 from public.conciliacoes c
   where c.id = importacoes_xml.conciliacao_id
     and c.tenant_id = importacoes_xml.tenant_id
))
with check (exists (
  select 1 from public.conciliacoes c
   where c.id = importacoes_xml.conciliacao_id
     and c.tenant_id = importacoes_xml.tenant_id
));

create or replace function public.recalcular_financeiro_conciliacao(p_conciliacao_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_resultado jsonb;
begin
  if not exists (select 1 from public.conciliacoes where id = p_conciliacao_id) then
    raise exception 'Conciliação não encontrada ou sem permissão de acesso.';
  end if;

  with totais_recurso as (
    select coalesce(r.guia_tiss_id, g.guia_tiss_id) as guia_id,
           sum(coalesce(r.valor_solicitado, 0)) as solicitado,
           sum(coalesce(r.valor_deferido, 0)) as deferido,
           sum(coalesce(r.valor_indeferido, 0)) as indeferido
      from public.recursos r
      left join public.glosas g on g.id = r.glosa_id
     where r.conciliacao_id = p_conciliacao_id
     group by coalesce(r.guia_tiss_id, g.guia_tiss_id)
  )
  update public.guias_tiss guia
     set valor_recurso_deferido = coalesce(t.deferido, 0),
         valor_recurso_indeferido = coalesce(t.indeferido, 0),
         valor_recurso_em_aberto = greatest(0, coalesce(t.solicitado, 0) - coalesce(t.deferido, 0) - coalesce(t.indeferido, 0)),
         valor_pago_guia = least(coalesce(guia.valor_informado_guia, 0), coalesce(guia.valor_pago_sem_recurso, 0) + coalesce(t.deferido, 0)),
         valor_glosa_guia = greatest(0, coalesce(guia.valor_glosa_original, 0) - coalesce(t.deferido, 0)),
         status_conciliacao = case
           when greatest(0, coalesce(t.solicitado, 0) - coalesce(t.deferido, 0) - coalesce(t.indeferido, 0)) > 0 then 'em_recurso'
           when greatest(0, coalesce(guia.valor_glosa_original, 0) - coalesce(t.deferido, 0)) = 0 then 'conciliada'
           when coalesce(t.indeferido, 0) > 0 then 'glosa_mantida'
           else guia.status_conciliacao
         end,
         updated_at = now()
    from totais_recurso t
   where guia.id = t.guia_id
     and guia.conciliacao_id = p_conciliacao_id;

  -- Zera os consolidados de guias que deixaram de possuir recursos.
  update public.guias_tiss guia
     set valor_recurso_deferido = 0,
         valor_recurso_indeferido = 0,
         valor_recurso_em_aberto = 0,
         valor_pago_guia = coalesce(guia.valor_pago_sem_recurso, 0),
         valor_glosa_guia = coalesce(guia.valor_glosa_original, 0),
         updated_at = now()
   where guia.conciliacao_id = p_conciliacao_id
     and not exists (
       select 1
         from public.recursos r
         left join public.glosas g on g.id = r.glosa_id
        where r.conciliacao_id = p_conciliacao_id
          and coalesce(r.guia_tiss_id, g.guia_tiss_id) = guia.id
     );

  update public.conciliacoes c
     set valor_cobrado = totais.cobrado,
         valor_pago = totais.pago,
         valor_pago_sem_recurso = totais.pago_sem_recurso,
         valor_glosa = totais.glosa,
         valor_glosa_original = totais.glosa_original,
         valor_recurso_deferido = totais.recurso_deferido,
         valor_recurso_indeferido = totais.recurso_indeferido,
         valor_recurso_em_aberto = totais.recurso_em_aberto,
         valor_recurso = totais.recurso_deferido + totais.recurso_indeferido + totais.recurso_em_aberto,
         status = case
           when totais.recurso_em_aberto > 0 then 'em_recurso'
           when totais.glosa > 0 then 'processada'
           when totais.cobrado > 0 and totais.pago >= totais.cobrado then 'conciliada'
           else 'pendente'
         end,
         updated_at = now()
    from (
      select coalesce(sum(valor_informado_guia), 0) as cobrado,
             coalesce(sum(valor_pago_guia), 0) as pago,
             coalesce(sum(valor_pago_sem_recurso), 0) as pago_sem_recurso,
             coalesce(sum(valor_glosa_guia), 0) as glosa,
             coalesce(sum(valor_glosa_original), 0) as glosa_original,
             coalesce(sum(valor_recurso_deferido), 0) as recurso_deferido,
             coalesce(sum(valor_recurso_indeferido), 0) as recurso_indeferido,
             coalesce(sum(valor_recurso_em_aberto), 0) as recurso_em_aberto
        from public.guias_tiss
       where conciliacao_id = p_conciliacao_id
    ) totais
   where c.id = p_conciliacao_id;

  select jsonb_build_object(
    'conciliacao_id', id,
    'valor_cobrado', valor_cobrado,
    'valor_pago', valor_pago,
    'valor_glosa', valor_glosa,
    'valor_recurso_deferido', valor_recurso_deferido,
    'valor_recurso_indeferido', valor_recurso_indeferido,
    'valor_recurso_em_aberto', valor_recurso_em_aberto,
    'status', status
  ) into v_resultado
  from public.conciliacoes where id = p_conciliacao_id;

  return v_resultado;
end;
$$;

create or replace function public.processar_resposta_recurso(
  p_conciliacao_id uuid,
  p_hash_arquivo varchar,
  p_nome_arquivo text,
  p_protocolo varchar,
  p_data_resposta date,
  p_itens jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_tenant_id uuid;
  v_importacao_id uuid;
  v_item jsonb;
  v_recurso public.recursos%rowtype;
  v_processados integer := 0;
  v_guias uuid[] := array[]::uuid[];
  v_resultado jsonb;
begin
  select tenant_id into v_tenant_id
    from public.conciliacoes where id = p_conciliacao_id;
  if v_tenant_id is null then
    raise exception 'Conciliação não encontrada ou sem permissão de acesso.';
  end if;
  if jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) = 0 then
    raise exception 'Nenhum item válido foi informado para processamento.';
  end if;

  insert into public.importacoes_xml (
    tenant_id, conciliacao_id, tipo, hash_arquivo, nome_arquivo, protocolo
  ) values (
    v_tenant_id, p_conciliacao_id, 'RESPOSTA_RECURSO_GLOSA', p_hash_arquivo, p_nome_arquivo, p_protocolo
  ) on conflict (tenant_id, tipo, hash_arquivo) do nothing
  returning id into v_importacao_id;

  if v_importacao_id is null then
    select resultado into v_resultado from public.importacoes_xml
     where tenant_id = v_tenant_id
       and tipo = 'RESPOSTA_RECURSO_GLOSA'
       and hash_arquivo = p_hash_arquivo;
    return jsonb_build_object('duplicado', true, 'resultado', coalesce(v_resultado, '{}'::jsonb));
  end if;

  for v_item in select value from jsonb_array_elements(p_itens) loop
    select * into v_recurso
      from public.recursos
     where id = (v_item->>'recurso_id')::uuid
       and conciliacao_id = p_conciliacao_id
     for update;
    if not found then
      raise exception 'Recurso % não encontrado nesta conciliação.', v_item->>'recurso_id';
    end if;
    if not exists (
      select 1 from public.guias_tiss
       where id = (v_item->>'guia_id')::uuid and conciliacao_id = p_conciliacao_id
    ) then
      raise exception 'Guia % não encontrada nesta conciliação.', v_item->>'guia_id';
    end if;

    update public.recursos
       set guia_tiss_id = (v_item->>'guia_id')::uuid,
           valor_deferido = least(valor_solicitado, greatest(0, (v_item->>'valor_acatado')::numeric)),
           valor_indeferido = greatest(0, least(valor_solicitado, (v_item->>'valor_recursado')::numeric) - greatest(0, (v_item->>'valor_acatado')::numeric)),
           status = case
             when greatest(0, (v_item->>'valor_acatado')::numeric) >= least(valor_solicitado, (v_item->>'valor_recursado')::numeric) then 'deferido'
             when greatest(0, (v_item->>'valor_acatado')::numeric) > 0 then 'parcialmente_deferido'
             else 'indeferido'
           end,
           data_resposta = p_data_resposta,
           parecer = nullif(v_item->>'justificativa_operadora', ''),
           metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
             'protocolo_resposta_recurso', p_protocolo,
             'justificativa_operadora', coalesce(v_item->>'justificativa_operadora', ''),
             'valor_indeferido', greatest(0, least(valor_solicitado, (v_item->>'valor_recursado')::numeric) - greatest(0, (v_item->>'valor_acatado')::numeric)),
             'origem_resposta', 'XML_RESPOSTA_RECURSO_GLOSA',
             'importacao_xml_id', v_importacao_id
           ),
           updated_at = now()
     where id = v_recurso.id;

    update public.guias_tiss
       set protocolo_recebimento = p_protocolo,
           data_protocolo_recebimento = p_data_resposta,
           tipo_protocolo_recebimento = 'resposta_recurso',
           updated_at = now()
     where id = (v_item->>'guia_id')::uuid;

    v_processados := v_processados + 1;
    if not ((v_item->>'guia_id')::uuid = any(v_guias)) then
      v_guias := array_append(v_guias, (v_item->>'guia_id')::uuid);
    end if;
  end loop;

  v_resultado := public.recalcular_financeiro_conciliacao(p_conciliacao_id)
    || jsonb_build_object('itens_processados', v_processados, 'guias_atualizadas', cardinality(v_guias));

  update public.importacoes_xml
     set status = 'concluida', resultado = v_resultado, processed_at = now()
   where id = v_importacao_id;

  return jsonb_build_object('duplicado', false, 'resultado', v_resultado);
end;
$$;

grant execute on function public.recalcular_financeiro_conciliacao(uuid) to authenticated;
grant execute on function public.processar_resposta_recurso(uuid, varchar, text, varchar, date, jsonb) to authenticated;

comment on function public.processar_resposta_recurso is
  'Processa uma resposta TISS de recurso de forma atomica e idempotente pelo hash do arquivo.';
