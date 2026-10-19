-- Catálogo clínico CID-10 + CIAP-2 sincronizado de CodeSystems FHIR em pt-BR.
-- Fonte computável:
-- https://fhir.saude.go.gov.br/r4/reds-go/CodeSystem-BRCID10.json
-- https://fhir.saude.go.gov.br/r4/reds-go/CodeSystem-BRCIAP2.json

create schema if not exists extensions;
create extension if not exists http with schema extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;

create table if not exists public.clinica_catalogo_diagnosticos (
  sistema text not null check (sistema in ('CID10','CIAP2')),
  codigo text not null,
  descricao text not null,
  busca text not null,
  versao_fonte text,
  url_fonte text not null,
  atualizado_fonte_em timestamptz,
  sincronizado_em timestamptz not null default now(),
  primary key (sistema,codigo)
);

alter table public.clinica_catalogo_diagnosticos enable row level security;

drop policy if exists clinica_catalogo_diagnosticos_select_authenticated
  on public.clinica_catalogo_diagnosticos;
create policy clinica_catalogo_diagnosticos_select_authenticated
on public.clinica_catalogo_diagnosticos
for select to authenticated
using (true);

revoke all on public.clinica_catalogo_diagnosticos from public,anon,authenticated;
grant select on public.clinica_catalogo_diagnosticos to authenticated;

create index if not exists clinica_catalogo_diagnosticos_codigo_idx
  on public.clinica_catalogo_diagnosticos (sistema,codigo);
create index if not exists clinica_catalogo_diagnosticos_busca_trgm_idx
  on public.clinica_catalogo_diagnosticos
  using gin (busca extensions.gin_trgm_ops);

create or replace function private.clinica_sincronizar_catalogo_diagnosticos()
returns jsonb
language plpgsql
security definer
set search_path=''
as $fn$
declare
  v_cid jsonb;
  v_ciap jsonb;
  v_status integer;
  v_total_cid integer;
  v_total_ciap integer;
begin
  select h.status,h.content::jsonb
    into v_status,v_cid
    from extensions.http_get(
      'https://fhir.saude.go.gov.br/r4/reds-go/CodeSystem-BRCID10.json'
    ) h;

  if v_status<>200 or coalesce(v_cid->>'resourceType','')<>'CodeSystem' then
    raise exception 'FALHA_SINCRONIZAR_CID10_STATUS_%',v_status;
  end if;

  select h.status,h.content::jsonb
    into v_status,v_ciap
    from extensions.http_get(
      'https://fhir.saude.go.gov.br/r4/reds-go/CodeSystem-BRCIAP2.json'
    ) h;

  if v_status<>200 or coalesce(v_ciap->>'resourceType','')<>'CodeSystem' then
    raise exception 'FALHA_SINCRONIZAR_CIAP2_STATUS_%',v_status;
  end if;

  delete from public.clinica_catalogo_diagnosticos
   where sistema in ('CID10','CIAP2');

  insert into public.clinica_catalogo_diagnosticos (
    sistema,codigo,descricao,busca,versao_fonte,url_fonte,
    atualizado_fonte_em,sincronizado_em
  )
  select
    'CID10',
    btrim(concept->>'code'),
    btrim(concept->>'display'),
    lower(extensions.unaccent(
      btrim(concept->>'code') || ' ' || btrim(concept->>'display')
    )),
    nullif(v_cid->>'version',''),
    'https://fhir.saude.go.gov.br/r4/reds-go/CodeSystem-BRCID10.json',
    nullif(v_cid #>> '{meta,lastUpdated}','')::timestamptz,
    now()
  from jsonb_array_elements(v_cid->'concept') concept
  where nullif(btrim(concept->>'code'),'') is not null
    and nullif(btrim(concept->>'display'),'') is not null;

  get diagnostics v_total_cid=row_count;

  insert into public.clinica_catalogo_diagnosticos (
    sistema,codigo,descricao,busca,versao_fonte,url_fonte,
    atualizado_fonte_em,sincronizado_em
  )
  select
    'CIAP2',
    btrim(concept->>'code'),
    btrim(concept->>'display'),
    lower(extensions.unaccent(
      btrim(concept->>'code') || ' ' || btrim(concept->>'display')
    )),
    nullif(v_ciap->>'version',''),
    'https://fhir.saude.go.gov.br/r4/reds-go/CodeSystem-BRCIAP2.json',
    nullif(v_ciap #>> '{meta,lastUpdated}','')::timestamptz,
    now()
  from jsonb_array_elements(v_ciap->'concept') concept
  where nullif(btrim(concept->>'code'),'') is not null
    and nullif(btrim(concept->>'display'),'') is not null;

  get diagnostics v_total_ciap=row_count;

  return jsonb_build_object(
    'cid10',v_total_cid,
    'ciap2',v_total_ciap,
    'total',v_total_cid+v_total_ciap,
    'cid10_versao',v_cid->>'version',
    'ciap2_versao',v_ciap->>'version',
    'sincronizado_em',now()
  );
end
$fn$;

revoke all on function private.clinica_sincronizar_catalogo_diagnosticos()
  from public,anon,authenticated;

create or replace function public.clinica_buscar_catalogo_diagnosticos(
  p_sistema text,
  p_busca text,
  p_limite integer default 30
)
returns table (
  sistema text,
  codigo text,
  descricao text,
  versao_fonte text,
  url_fonte text
)
language sql
stable
security invoker
set search_path=public,extensions,pg_catalog
as $fn$
  select
    c.sistema,
    c.codigo,
    c.descricao,
    c.versao_fonte,
    c.url_fonte
  from public.clinica_catalogo_diagnosticos c
  where c.sistema=upper(btrim(p_sistema))
    and (
      nullif(btrim(coalesce(p_busca,'')),'') is null
      or c.codigo ilike btrim(p_busca) || '%'
      or c.busca like '%' || lower(extensions.unaccent(btrim(p_busca))) || '%'
    )
  order by
    case when upper(c.codigo)=upper(btrim(coalesce(p_busca,''))) then 0 else 1 end,
    case when c.codigo ilike btrim(coalesce(p_busca,'')) || '%' then 0 else 1 end,
    c.codigo
  limit greatest(1,least(coalesce(p_limite,30),100));
$fn$;

revoke all on function public.clinica_buscar_catalogo_diagnosticos(text,text,integer)
  from public,anon;
grant execute on function public.clinica_buscar_catalogo_diagnosticos(text,text,integer)
  to authenticated;

create or replace function public.clinica_normalizar_diagnostico_catalogado()
returns trigger
language plpgsql
set search_path=public,pg_temp
as $fn$
declare
  v_descricao text;
begin
  new.sistema_codigo:=upper(btrim(coalesce(new.sistema_codigo,'CID10')));

  if new.sistema_codigo in ('CID10','CIAP2') then
    if nullif(btrim(coalesce(new.codigo,'')),'') is null then
      raise exception 'DIAGNOSTICO_CATALOGO_OBRIGATORIO' using errcode='22023';
    end if;

    select c.descricao
      into v_descricao
      from public.clinica_catalogo_diagnosticos c
     where c.sistema=new.sistema_codigo
       and upper(c.codigo)=upper(btrim(new.codigo))
     limit 1;

    if not found then
      raise exception 'CODIGO_DIAGNOSTICO_NAO_LOCALIZADO_NO_CATALOGO'
        using errcode='22023';
    end if;

    new.codigo:=upper(btrim(new.codigo));
    new.descricao:=v_descricao;
    new.metadata:=coalesce(new.metadata,'{}'::jsonb)
      || jsonb_build_object('catalogo_validado',true);
  end if;

  return new;
end
$fn$;

drop trigger if exists trg_clinica_normalizar_diagnostico_catalogado
  on public.clinica_diagnosticos;
create trigger trg_clinica_normalizar_diagnostico_catalogado
before insert or update of sistema_codigo,codigo,descricao
on public.clinica_diagnosticos
for each row execute function public.clinica_normalizar_diagnostico_catalogado();

revoke all on function public.clinica_normalizar_diagnostico_catalogado()
  from public,anon,authenticated;

select private.clinica_sincronizar_catalogo_diagnosticos();
