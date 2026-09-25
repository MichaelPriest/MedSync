-- Corrige a sincronização do lote TISS com o Financeiro.
-- clinica_lotes_tiss.competencia é armazenada como AAAA-MM (varchar),
-- enquanto clinica_financeiro_titulos.competencia é date.

create or replace function private.clinica_financeiro_sync_lote_tiss()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $fn$
declare
  v_prazo integer;
  v_vencimento date;
  v_competencia date;
begin
  if new.status not in ('enviado','protocolado','processado') then
    return new;
  end if;

  if new.competencia is null or btrim(new.competencia) = '' then
    v_competencia := null;
  elsif new.competencia ~ '^[0-9]{4}-(0[1-9]|1[0-2])$' then
    v_competencia := to_date(new.competencia || '-01', 'YYYY-MM-DD');
  else
    raise exception 'Competência inválida no lote TISS: %. Use AAAA-MM.', new.competencia
      using errcode = '22007';
  end if;

  select coalesce(cc.prazo_pagamento_dias, 30)
    into v_prazo
    from public.clinica_convenio_configuracoes cc
   where cc.tenant_id = new.tenant_id
     and cc.convenio_id = new.convenio_id
   limit 1;

  v_prazo := coalesce(v_prazo, 30);
  v_vencimento := coalesce(new.data_envio::date, current_date) + v_prazo;

  insert into public.clinica_financeiro_titulos (
    tenant_id,
    unidade_id,
    tipo,
    natureza,
    origem,
    origem_id,
    convenio_id,
    descricao,
    numero_documento,
    competencia,
    emitido_em,
    vencimento_em,
    valor_original,
    status,
    metadata
  ) values (
    new.tenant_id,
    new.unidade_id,
    'receber',
    'faturamento_convenio',
    'lote_tiss',
    new.id,
    new.convenio_id,
    concat('Lote TISS ', new.numero_lote),
    new.numero_lote,
    v_competencia,
    coalesce(new.data_envio::date, current_date),
    v_vencimento,
    new.valor_total,
    case when new.status = 'processado' then 'aberto' else 'previsto' end,
    jsonb_build_object(
      'protocolo', new.protocolo,
      'versao_tiss', new.versao_tiss,
      'modo_envio', new.modo_envio
    )
  )
  on conflict (tenant_id, origem, origem_id, tipo, natureza)
    where origem_id is not null and status <> 'cancelado'
  do update set
    valor_original = excluded.valor_original,
    numero_documento = excluded.numero_documento,
    competencia = excluded.competencia,
    vencimento_em = excluded.vencimento_em,
    convenio_id = excluded.convenio_id,
    unidade_id = excluded.unidade_id,
    metadata = public.clinica_financeiro_titulos.metadata || excluded.metadata,
    updated_at = now();

  return new;
end
$fn$;

revoke all on function private.clinica_financeiro_sync_lote_tiss()
  from public, anon, authenticated;
