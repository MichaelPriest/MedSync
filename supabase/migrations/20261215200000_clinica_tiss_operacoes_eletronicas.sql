-- Opt-in per tenant, operator and unit. No row enabled by default.
create table if not exists public.clinica_tiss_servicos_liberados (
  tenant_id uuid not null references public.tenants(id),
  convenio_id uuid not null references public.convenios(id),
  unidade_id uuid not null references public.unidades(id),
  servico text not null check (servico in ('envio_documentos','cancelamento_guia')),
  ambiente text not null check (ambiente in ('HOMOLOG','PRODUCTION')),
  habilitado boolean not null default false,
  hash_endpoint text check (hash_endpoint ~ '^[0-9a-f]{64}
  atualizado_por uuid not null references auth.users(id),
  updated_at timestamptz not null default now(),
  primary key (tenant_id,convenio_id,unidade_id,servico,ambiente)
);
create table if not exists public.clinica_tiss_operacoes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id),
  convenio_id uuid not null references public.convenios(id),
  unidade_id uuid not null references public.unidades(id),
  guia_id uuid not null references public.clinica_guias_tiss(id),
  servico text not null check (servico in ('envio_documentos','cancelamento_guia')),
  ambiente text not null check (ambiente in ('HOMOLOG','PRODUCTION')),
  chave_operacao text not null check (chave_operacao ~ '^[0-9a-f]{64}$'),
  hash_xml text not null check (hash_xml ~ '^[0-9a-f]{64}$'),
  versao_tiss text not null check (versao_tiss in ('4.01.00','4.02.00','4.03.00')),
  codigo_prestador text not null,
  referencia jsonb not null,
  estado text not null default 'resultado_incerto'
    check (estado in ('resultado_incerto','recebido','confirmado','pendente','nao_cancelado')),
  recibo jsonb,
  mensagem_id uuid references public.tiss_mensagens_recebidas(id),
  iniciado_por uuid not null references auth.users(id),
  iniciado_em timestamptz not null default now(),
  confirmado_em timestamptz,
  confirmado_por uuid references auth.users(id),
  unique (tenant_id,guia_id,servico,ambiente,chave_operacao)
);
create index if not exists clinica_tiss_operacoes_guia_idx on public.clinica_tiss_operacoes(tenant_id,guia_id,iniciado_em desc);
alter table public.clinica_tiss_servicos_liberados enable row level security;
alter table public.clinica_tiss_operacoes enable row level security;
revoke all on public.clinica_tiss_servicos_liberados,public.clinica_tiss_operacoes from public,anon,authenticated;
grant select,insert,update on public.clinica_tiss_servicos_liberados,public.clinica_tiss_operacoes to service_role;

create or replace function public.clinica_iniciar_operacao_tiss(
  p_tenant_id uuid,p_convenio_id uuid,p_unidade_id uuid,p_guia_id uuid,p_guia_updated_at timestamptz,
  p_servico text,p_ambiente text,p_chave text,p_hash text,p_endpoint_hash text,p_versao text,p_codigo text,p_referencia jsonb,p_user_id uuid
) returns uuid language plpgsql security invoker set search_path=''
as $$
declare v_guide public.clinica_guias_tiss%rowtype; v_id uuid;
begin
  if current_user<>'service_role' then raise exception 'ACESSO_RESTRITO' using errcode='42501'; end if;
  perform 1 from public.clinica_tiss_servicos_liberados
    where tenant_id=p_tenant_id and convenio_id=p_convenio_id and unidade_id=p_unidade_id
      and servico=p_servico and ambiente=p_ambiente and habilitado and hash_endpoint=p_endpoint_hash for share;
  if not found then raise exception 'SERVICO_TISS_NAO_LIBERADO' using errcode='42501'; end if;
  select * into v_guide from public.clinica_guias_tiss
    where id=p_guia_id and tenant_id=p_tenant_id and convenio_id=p_convenio_id and unidade_id=p_unidade_id for update;
  if not found then raise exception 'GUIA_NAO_ENCONTRADA' using errcode='P0002'; end if;
  if v_guide.updated_at is distinct from p_guia_updated_at or v_guide.status='cancelada'
    or v_guide.versao_tiss is distinct from p_versao
    or v_guide.numero_guia_prestador is distinct from p_referencia->>'numero_guia_prestador'
    or nullif(btrim(p_codigo),'') is null or p_user_id is null
    or (p_referencia->>'natureza'='2' and (v_guide.status not in ('enviada','protocolada','processada') or nullif(btrim(v_guide.protocolo),'') is null))
    or (p_referencia->>'natureza'='1' and nullif(btrim(v_guide.numero_guia_operadora),'') is null)
    or coalesce(p_referencia->>'natureza','') not in ('1','2')
  then raise exception 'GUIA_TISS_ALTERADA_OU_INCOMPATIVEL' using errcode='23514'; end if;
  if not exists(select 1 from public.clinica_atendimentos a where a.id=v_guide.atendimento_id and a.tenant_id=p_tenant_id
    and coalesce(a.metadata->>'simulacao_teste','false')<>'true'
    and coalesce(a.metadata->>'nao_enviar_a_operadora','false')<>'true')
  then raise exception 'ATENDIMENTO_INDISPONIVEL_OU_SIMULACAO' using errcode='23514'; end if;
  if exists(select 1 from public.clinica_tiss_operacoes o where o.tenant_id=p_tenant_id and o.guia_id=p_guia_id
    and o.ambiente=p_ambiente and o.servico='cancelamento_guia'
    and o.estado in ('resultado_incerto','pendente','confirmado') and o.referencia->>'natureza'=p_referencia->>'natureza')
  then raise exception 'CANCELAMENTO_TISS_JA_REGISTRADO' using errcode='23505'; end if;
  insert into public.clinica_tiss_operacoes(tenant_id,convenio_id,unidade_id,guia_id,servico,ambiente,chave_operacao,hash_xml,versao_tiss,codigo_prestador,referencia,iniciado_por)
    values(p_tenant_id,p_convenio_id,p_unidade_id,p_guia_id,p_servico,p_ambiente,p_chave,p_hash,p_versao,p_codigo,p_referencia,p_user_id)
    on conflict(tenant_id,guia_id,servico,ambiente,chave_operacao) do nothing returning id into v_id;
  if v_id is null then raise exception 'OPERACAO_TISS_JA_REGISTRADA' using errcode='23505'; end if;
  return v_id;
end;
$$;
revoke all on function public.clinica_iniciar_operacao_tiss(uuid,uuid,uuid,uuid,timestamptz,text,text,text,text,text,text,text,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.clinica_iniciar_operacao_tiss(uuid,uuid,uuid,uuid,timestamptz,text,text,text,text,text,text,text,jsonb,uuid) to service_role;
),
  check (not habilitado or hash_endpoint is not null),
  atualizado_por uuid not null references auth.users(id),
  updated_at timestamptz not null default now(),
  primary key (tenant_id,convenio_id,unidade_id,servico,ambiente)
);
create table if not exists public.clinica_tiss_operacoes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id),
  convenio_id uuid not null references public.convenios(id),
  unidade_id uuid not null references public.unidades(id),
  guia_id uuid not null references public.clinica_guias_tiss(id),
  servico text not null check (servico in ('envio_documentos','cancelamento_guia')),
  ambiente text not null check (ambiente in ('HOMOLOG','PRODUCTION')),
  chave_operacao text not null check (chave_operacao ~ '^[0-9a-f]{64}$'),
  hash_xml text not null check (hash_xml ~ '^[0-9a-f]{64}$'),
  versao_tiss text not null check (versao_tiss in ('4.01.00','4.02.00','4.03.00')),
  codigo_prestador text not null,
  referencia jsonb not null,
  estado text not null default 'resultado_incerto'
    check (estado in ('resultado_incerto','recebido','confirmado','pendente','nao_cancelado')),
  recibo jsonb,
  mensagem_id uuid references public.tiss_mensagens_recebidas(id),
  iniciado_por uuid not null references auth.users(id),
  iniciado_em timestamptz not null default now(),
  confirmado_em timestamptz,
  confirmado_por uuid references auth.users(id),
  unique (tenant_id,guia_id,servico,ambiente,chave_operacao)
);
create index if not exists clinica_tiss_operacoes_guia_idx on public.clinica_tiss_operacoes(tenant_id,guia_id,iniciado_em desc);
alter table public.clinica_tiss_servicos_liberados enable row level security;
alter table public.clinica_tiss_operacoes enable row level security;
revoke all on public.clinica_tiss_servicos_liberados,public.clinica_tiss_operacoes from public,anon,authenticated;
grant select,insert,update on public.clinica_tiss_servicos_liberados,public.clinica_tiss_operacoes to service_role;

create or replace function public.clinica_iniciar_operacao_tiss(
  p_tenant_id uuid,p_convenio_id uuid,p_unidade_id uuid,p_guia_id uuid,p_guia_updated_at timestamptz,
  p_servico text,p_ambiente text,p_chave text,p_hash text,p_versao text,p_codigo text,p_referencia jsonb,p_user_id uuid
) returns uuid language plpgsql security invoker set search_path=''
as $$
declare v_guide public.clinica_guias_tiss%rowtype; v_id uuid;
begin
  if current_user<>'service_role' then raise exception 'ACESSO_RESTRITO' using errcode='42501'; end if;
  perform 1 from public.clinica_tiss_servicos_liberados
    where tenant_id=p_tenant_id and convenio_id=p_convenio_id and unidade_id=p_unidade_id
      and servico=p_servico and ambiente=p_ambiente and habilitado for share;
  if not found then raise exception 'SERVICO_TISS_NAO_LIBERADO' using errcode='42501'; end if;
  select * into v_guide from public.clinica_guias_tiss
    where id=p_guia_id and tenant_id=p_tenant_id and convenio_id=p_convenio_id and unidade_id=p_unidade_id for update;
  if not found then raise exception 'GUIA_NAO_ENCONTRADA' using errcode='P0002'; end if;
  if v_guide.updated_at is distinct from p_guia_updated_at or v_guide.status='cancelada'
    or v_guide.versao_tiss is distinct from p_versao
    or v_guide.numero_guia_prestador is distinct from p_referencia->>'numero_guia_prestador'
    or nullif(btrim(p_codigo),'') is null or p_user_id is null
    or (p_referencia->>'natureza'='2' and (v_guide.status not in ('enviada','protocolada','processada') or nullif(btrim(v_guide.protocolo),'') is null))
    or (p_referencia->>'natureza'='1' and nullif(btrim(v_guide.numero_guia_operadora),'') is null)
    or coalesce(p_referencia->>'natureza','') not in ('1','2')
  then raise exception 'GUIA_TISS_ALTERADA_OU_INCOMPATIVEL' using errcode='23514'; end if;
  if not exists(select 1 from public.clinica_atendimentos a where a.id=v_guide.atendimento_id and a.tenant_id=p_tenant_id
    and coalesce(a.metadata->>'simulacao_teste','false')<>'true'
    and coalesce(a.metadata->>'nao_enviar_a_operadora','false')<>'true')
  then raise exception 'ATENDIMENTO_INDISPONIVEL_OU_SIMULACAO' using errcode='23514'; end if;
  if exists(select 1 from public.clinica_tiss_operacoes o where o.tenant_id=p_tenant_id and o.guia_id=p_guia_id
    and o.ambiente=p_ambiente and o.servico='cancelamento_guia'
    and o.estado in ('resultado_incerto','pendente','confirmado') and o.referencia->>'natureza'=p_referencia->>'natureza')
  then raise exception 'CANCELAMENTO_TISS_JA_REGISTRADO' using errcode='23505'; end if;
  insert into public.clinica_tiss_operacoes(tenant_id,convenio_id,unidade_id,guia_id,servico,ambiente,chave_operacao,hash_xml,versao_tiss,codigo_prestador,referencia,iniciado_por)
    values(p_tenant_id,p_convenio_id,p_unidade_id,p_guia_id,p_servico,p_ambiente,p_chave,p_hash,p_versao,p_codigo,p_referencia,p_user_id)
    on conflict(tenant_id,guia_id,servico,ambiente,chave_operacao) do nothing returning id into v_id;
  if v_id is null then raise exception 'OPERACAO_TISS_JA_REGISTRADA' using errcode='23505'; end if;
  return v_id;
end;
$$;
revoke all on function public.clinica_iniciar_operacao_tiss(uuid,uuid,uuid,uuid,timestamptz,text,text,text,text,text,text,text,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.clinica_iniciar_operacao_tiss(uuid,uuid,uuid,uuid,timestamptz,text,text,text,text,text,text,text,jsonb,uuid) to service_role;
