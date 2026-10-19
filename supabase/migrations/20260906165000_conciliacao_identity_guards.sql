-- Guardas de identidade para impedir criação duplicada da mesma conciliação.
-- Escopo: tenant + operadora + unidade + lote/pré-nota normalizado.
-- Importante: o protocolo não é único por si só; há protocolos históricos que abrangem mais de um lote.

create or replace function public.medsync_normalize_conciliacao_lote(p_value text)
returns text
language plpgsql
immutable
as $$
declare
  v text;
  rest text;
begin
  if p_value is null then return null; end if;

  v := upper(translate(trim(p_value),
    'ÁÀÃÂÄÉÈÊËÍÌÎÏÓÒÕÔÖÚÙÛÜÇ',
    'AAAAAEEEEIIIIOOOOOUUUUC'));
  v := regexp_replace(v, '[^A-Z0-9]', '', 'g');
  if v = '' then return null; end if;

  if v ~ '^PRONTOSOCORRO.+' then
    rest := substr(v, length('PRONTOSOCORRO') + 1);
    if rest ~ '^[0-9]+$' then rest := coalesce(nullif(ltrim(rest, '0'), ''), '0'); end if;
    return 'PS:' || rest;
  elsif v ~ '^PS.+' then
    rest := substr(v, 3);
    if rest ~ '^[0-9]+$' then rest := coalesce(nullif(ltrim(rest, '0'), ''), '0'); end if;
    return 'PS:' || rest;
  elsif v ~ '^INTERNACAO.+' then
    rest := substr(v, length('INTERNACAO') + 1);
    if rest ~ '^[0-9]+$' then rest := coalesce(nullif(ltrim(rest, '0'), ''), '0'); end if;
    return 'INT:' || rest;
  elsif v ~ '^INT.+' then
    rest := substr(v, 4);
    if rest ~ '^[0-9]+$' then rest := coalesce(nullif(ltrim(rest, '0'), ''), '0'); end if;
    return 'INT:' || rest;
  elsif v ~ '^AMBULATORIAL.+' then
    rest := substr(v, length('AMBULATORIAL') + 1);
    if rest ~ '^[0-9]+$' then rest := coalesce(nullif(ltrim(rest, '0'), ''), '0'); end if;
    return 'AMB:' || rest;
  elsif v ~ '^AMB.+' then
    rest := substr(v, 4);
    if rest ~ '^[0-9]+$' then rest := coalesce(nullif(ltrim(rest, '0'), ''), '0'); end if;
    return 'AMB:' || rest;
  elsif v ~ '^EXAMES.+' then
    rest := substr(v, length('EXAMES') + 1);
    if rest ~ '^[0-9]+$' then rest := coalesce(nullif(ltrim(rest, '0'), ''), '0'); end if;
    return 'EXA:' || rest;
  elsif v ~ '^EXAME.+' then
    rest := substr(v, length('EXAME') + 1);
    if rest ~ '^[0-9]+$' then rest := coalesce(nullif(ltrim(rest, '0'), ''), '0'); end if;
    return 'EXA:' || rest;
  elsif v ~ '^EXA.+' then
    rest := substr(v, 4);
    if rest ~ '^[0-9]+$' then rest := coalesce(nullif(ltrim(rest, '0'), ''), '0'); end if;
    return 'EXA:' || rest;
  end if;

  if v ~ '^[0-9]+$' then
    v := coalesce(nullif(ltrim(v, '0'), ''), '0');
  end if;
  return 'REF:' || v;
end;
$$;

comment on function public.medsync_normalize_conciliacao_lote(text) is
  'Normaliza lote/pré-nota preservando as categorias PS, INT, AMB e EXA; não converte SP/SADT em uma categoria por aproximação.';

create unique index if not exists uq_conciliacoes_lote_identidade
  on public.conciliacoes (
    tenant_id,
    convenio_id,
    unidade_id,
    public.medsync_normalize_conciliacao_lote(numero_lote)
  )
  where nullif(trim(numero_lote), '') is not null;

create index if not exists idx_conciliacoes_protocolo_operadora
  on public.conciliacoes (tenant_id, convenio_id, protocolo)
  where nullif(trim(protocolo), '') is not null;

create or replace function public.find_conciliacao_duplicate(
  p_tenant_id uuid,
  p_convenio_id uuid,
  p_unidade_id uuid,
  p_numero_lote text,
  p_exclude_id uuid default null
)
returns table (
  id uuid,
  numero_lote text,
  protocolo text,
  status text
)
language sql
stable
security invoker
set search_path = public
as $$
  select c.id, c.numero_lote, c.protocolo, c.status
  from public.conciliacoes c
  where c.tenant_id = p_tenant_id
    and c.convenio_id = p_convenio_id
    and c.unidade_id = p_unidade_id
    and public.medsync_normalize_conciliacao_lote(c.numero_lote)
        = public.medsync_normalize_conciliacao_lote(p_numero_lote)
    and (p_exclude_id is null or c.id <> p_exclude_id)
  order by c.created_at desc
  limit 10;
$$;

comment on function public.find_conciliacao_duplicate(uuid, uuid, uuid, text, uuid) is
  'Pré-validação amigável de duplicidade; a proteção definitiva permanece no índice único de identidade do lote.';
