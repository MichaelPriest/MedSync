-- Materializa glosas já reconhecidas nas guias TISS sem exigir nova importação.
-- Também evita notificações de "nova glosa" quando a linha é apenas uma
-- materialização operacional de informação que já existia no sistema.

create or replace function public.materializar_glosas_existentes_conciliacao(p_conciliacao_id uuid)
returns integer
language plpgsql
security invoker
set search_path = public
as $function$
declare
  v_inseridas integer := 0;
begin
  insert into public.glosas (
    tenant_id,
    conciliacao_id,
    unidade_id,
    convenio_id,
    guia_tiss_id,
    codigo_glosa,
    descricao,
    motivo,
    valor,
    status,
    possui_recurso,
    data_identificacao,
    metadata
  )
  select
    gt.tenant_id,
    gt.conciliacao_id,
    gt.unidade_id,
    gt.convenio_id,
    gt.id,
    nullif(trim(coalesce(gt.codigo_glosa, '')), ''),
    coalesce(
      nullif(trim(coalesce(gt.descricao_glosa, '')), ''),
      'Glosa já registrada na guia TISS ' || coalesce(nullif(trim(gt.numero_guia_prestador), ''), nullif(trim(gt.numero_guia_operadora), ''), gt.id::text)
    ),
    coalesce(
      nullif(trim(coalesce(gt.motivo_glosa, '')), ''),
      'Glosa materializada a partir de dados já importados da guia'
    ),
    greatest(0, coalesce(gt.valor_glosa_guia, 0)),
    'pendente',
    false,
    coalesce(gt.created_at::date, current_date),
    jsonb_strip_nulls(jsonb_build_object(
      'origem', 'materializacao_guia_existente',
      'guia_tiss_id', gt.id,
      'numero_guia', nullif(trim(gt.numero_guia_prestador), ''),
      'numero_guia_operadora', nullif(trim(gt.numero_guia_operadora), ''),
      'codigo_ans', nullif(trim(coalesce(gt.codigo_glosa, '')), ''),
      'valor_glosa_original_guia', coalesce(gt.valor_glosa_original, 0),
      'materializada_em', now()
    ))
  from public.guias_tiss gt
  where gt.conciliacao_id = p_conciliacao_id
    and coalesce(gt.valor_glosa_guia, 0) > 0
    and not exists (
      select 1
      from public.glosas g
      where g.conciliacao_id = gt.conciliacao_id
        and (
          g.guia_tiss_id = gt.id
          or (
            g.guia_tiss_id is null
            and (
              nullif(g.metadata->>'numero_guia', '') = nullif(gt.numero_guia_prestador, '')
              or nullif(g.metadata->>'numero_guia_operadora', '') = nullif(gt.numero_guia_operadora, '')
            )
          )
        )
    )
    and not exists (
      select 1
      from public.recursos r
      where r.guia_tiss_id = gt.id
    );

  get diagnostics v_inseridas = row_count;
  return v_inseridas;
end;
$function$;

create or replace function public.notificar_glosa_nova()
returns trigger
language plpgsql
security definer
set search_path to 'pg_catalog', 'public'
as $function$
begin
  if coalesce(new.metadata->>'origem', '') = 'materializacao_guia_existente' then
    return new;
  end if;

  insert into public.notificacoes (
    tenant_id, user_id, unidade_id, tipo, titulo, mensagem, link, metadata
  )
  select
    new.tenant_id,
    p.id,
    new.unidade_id,
    'glosa',
    '📋 Nova Glosa no Sistema',
    'Glosa registrada: R$ ' || new.valor::text || ' - ' || coalesce(new.descricao, 'Sem descrição'),
    '/conciliacao/glosas/' || new.conciliacao_id,
    jsonb_build_object(
      'glosa_id', new.id,
      'conciliacao_id', new.conciliacao_id,
      'valor', new.valor,
      'status', new.status
    )
  from public.profiles p
  where p.tenant_id = new.tenant_id
    and p.status = 'ativo'
    and p.role in ('admin_tenant', 'admin_grupo', 'financeiro');

  return new;
end;
$function$;

create or replace function public.notificar_glosa_registrada()
returns trigger
language plpgsql
security definer
set search_path to 'pg_catalog', 'public'
as $function$
begin
  if coalesce(new.metadata->>'origem', '') = 'materializacao_guia_existente' then
    return new;
  end if;

  insert into public.notificacoes (
    tenant_id, user_id, unidade_id, tipo, titulo, mensagem, link, metadata
  )
  select
    new.tenant_id,
    p.id,
    new.unidade_id,
    'warning',
    '💰 Glosa Identificada',
    'Uma glosa foi registrada para a conciliação. Valor: R$ ' || new.valor::text,
    '/conciliacao/detalhes/' || new.conciliacao_id,
    jsonb_build_object(
      'glosa_id', new.id,
      'conciliacao_id', new.conciliacao_id,
      'valor', new.valor
    )
  from public.profiles p
  where p.tenant_id = new.tenant_id
    and p.status = 'ativo'
    and p.role in ('admin_tenant', 'admin_grupo', 'financeiro');

  return new;
end;
$function$;

create or replace function public.criar_notificacao()
returns trigger
language plpgsql
security definer
set search_path to 'pg_catalog', 'public'
as $function$
begin
  if coalesce(new.metadata->>'origem', '') = 'materializacao_guia_existente' then
    return new;
  end if;

  insert into public.notificacoes (
    tenant_id, user_id, unidade_id, tipo, titulo, mensagem, link, metadata
  )
  select
    new.tenant_id,
    p.id,
    new.unidade_id,
    'glosa',
    '📋 Nova Glosa no Sistema',
    'Glosa registrada: R$ ' || new.valor::text || ' - ' || coalesce(new.descricao, 'Sem descrição'),
    '/conciliacao/glosas/' || new.conciliacao_id,
    jsonb_build_object(
      'glosa_id', new.id,
      'conciliacao_id', new.conciliacao_id,
      'valor', new.valor,
      'status', new.status
    )
  from public.profiles p
  where p.tenant_id = new.tenant_id
    and p.status = 'ativo'
    and p.role in ('admin_tenant', 'admin_grupo', 'financeiro');

  return new;
end;
$function$;
