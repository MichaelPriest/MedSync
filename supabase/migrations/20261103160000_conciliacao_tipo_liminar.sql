-- Inclui LIMINAR na identidade canônica de pré-notas de fechamento liminar.
-- Mantém a semântica anterior de PS, INT, AMB e EXA.
-- Se um lote já cadastrado passar a colidir após a normalização, o REINDEX
-- falhará para proteger a unicidade e a migração deverá ser revisada.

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
  elsif v ~ '^FECHAMENTOLIMINAR.+' then
    rest := substr(v, length('FECHAMENTOLIMINAR') + 1);
    if rest ~ '^[0-9]+
    v := coalesce(nullif(ltrim(v, '0'), ''), '0');
  end if;
  return 'REF:' || v;
end;
$$; then rest := coalesce(nullif(ltrim(rest, '0'), ''), '0'); end if;
    return 'LIMINAR:' || rest;
  elsif v ~ '^LIMINAR.+' then
    rest := substr(v, length('LIMINAR') + 1);
    if rest ~ '^[0-9]+
    v := coalesce(nullif(ltrim(v, '0'), ''), '0');
  end if;
  return 'REF:' || v;
end;
$$; then rest := coalesce(nullif(ltrim(rest, '0'), ''), '0'); end if;
    return 'LIMINAR:' || rest;
  end if;

  if v ~ '^[0-9]+
    v := coalesce(nullif(ltrim(v, '0'), ''), '0');
  end if;
  return 'REF:' || v;
end;
$$; then
    v := coalesce(nullif(ltrim(v, '0'), ''), '0');
  end if;
  return 'REF:' || v;
end;
$$;

comment on function public.medsync_normalize_conciliacao_lote(text) is
  'Normaliza lote/pré-nota preservando PS, INT, AMB, EXA e LIMINAR; não infere categoria pela estrutura SP/SADT.';

-- O índice existente usa a função imutável; precisa ser reconstruído quando
-- a implementação muda para persistir a nova identidade.
reindex index public.uq_conciliacoes_lote_identidade;
