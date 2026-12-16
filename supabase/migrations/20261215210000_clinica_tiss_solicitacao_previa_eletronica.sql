-- No authorisation balance or attendance is created by this electronic workflow.
create table public.clinica_tiss_autorizacao_endpoints (
 tenant_id uuid not null references public.tenants(id),
 convenio_id uuid not null references public.convenios(id),
 unidade_id uuid not null references public.unidades(id),
 ambiente text not null check(ambiente in ('HOMOLOG','PRODUCTION')),
 versao_tiss text not null check(versao_tiss in ('4.01.00','4.02.00','4.03.00')),
 endpoint text not null check(length(endpoint)<=1000 and endpoint like 'https://%'),
 habilitado boolean not null default false,
 atualizado_por uuid not null references auth.users(id),
 updated_at timestamptz not null default now(),
 primary key(tenant_id,convenio_id,unidade_id,ambiente,versao_tiss)
);
create table public.clinica_tiss_autorizacao_envios (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null references public.tenants(id),
 convenio_id uuid not null references public.convenios(id),
 unidade_id uuid not null references public.unidades(id),
 previa_id uuid not null references public.clinica_autorizacoes_previas(id) on delete restrict,
 solicitacao_id uuid not null,
 beneficiario_id uuid not null references public.clinica_beneficiarios(id),
 profissional_id uuid not null references public.clinica_profissionais(id),
 ambiente text not null check(ambiente in ('HOMOLOG','PRODUCTION')),
 versao_tiss text not null check(versao_tiss in ('4.01.00','4.02.00','4.03.00')),
 numero_guia_prestador text not null check(length(numero_guia_prestador) between 1 and 20),
 codigo_prestador text not null,
 hash_xml text not null check(hash_xml ~ '^[0-9a-f]{64}$'),
 referencia jsonb not null,
 estado text not null default 'resultado_incerto' check(estado in ('resultado_incerto','solicitada','autorizada','parcial','negada','cancelada')),
 retorno jsonb,
 mensagem_id uuid references public.tiss_mensagens_recebidas(id),
 iniciado_por uuid not null references auth.users(id),
 iniciado_em timestamptz not null default now(),
 confirmado_em timestamptz,
 unique(tenant_id,solicitacao_id,ambiente),
 unique(tenant_id,convenio_id,ambiente,numero_guia_prestador)
);
alter table public.clinica_tiss_autorizacao_endpoints enable row level security;
alter table public.clinica_tiss_autorizacao_envios enable row level security;
revoke all on public.clinica_tiss_autorizacao_endpoints,public.clinica_tiss_autorizacao_envios from public,anon,authenticated;
grant select,insert,update on public.clinica_tiss_autorizacao_endpoints,public.clinica_tiss_autorizacao_envios to service_role;

create function public.clinica_iniciar_solicitacao_previa_tiss(
 p_tenant uuid,p_convenio uuid,p_unidade uuid,p_previa uuid,p_profissional uuid,
 p_ambiente text,p_versao text,p_endpoint text,p_numero text,p_codigo text,p_hash text,p_ref jsonb,p_actor uuid
) returns uuid language plpgsql security invoker set search_path=''
as $$
declare v_prev public.clinica_autorizacoes_previas%rowtype; v_id uuid;
begin
 if current_user<>'service_role' then raise exception 'ACESSO_RESTRITO' using errcode='42501'; end if;
 perform 1 from public.clinica_tiss_autorizacao_endpoints where tenant_id=p_tenant and convenio_id=p_convenio and unidade_id=p_unidade and ambiente=p_ambiente and versao_tiss=p_versao and endpoint=p_endpoint and habilitado for share;
 if not found then raise exception 'ENDPOINT_NAO_LIBERADO' using errcode='42501'; end if;
 select * into v_prev from public.clinica_autorizacoes_previas where id=p_previa and tenant_id=p_tenant and convenio_id=p_convenio and unidade_id=p_unidade;
 if not found then raise exception 'SOLICITACAO_NAO_ENCONTRADA' using errcode='P0002'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_tenant::text||':'||v_prev.beneficiario_id::text,0));
 select * into v_prev from public.clinica_autorizacoes_previas where id=p_previa and tenant_id=p_tenant for update;
 if not found then raise exception 'SOLICITACAO_NAO_ENCONTRADA' using errcode='P0002'; end if;
 if v_prev.status<>'rascunho' or exists(select 1 from public.clinica_autorizacoes_previas v where v.tenant_id=p_tenant and v.solicitacao_id=v_prev.solicitacao_id and v.versao>v_prev.versao)
 or v_prev.itens is distinct from p_ref->'itens'
 or p_actor is null or nullif(btrim(p_codigo),'') is null
 then raise exception 'RASCUNHO_DESATUALIZADO' using errcode='23514'; end if;
 if not exists(select 1 from public.clinica_beneficiarios b where b.id=v_prev.beneficiario_id and b.tenant_id=p_tenant and b.paciente_id=v_prev.paciente_id and b.convenio_id=p_convenio and (b.unidade_id is null or b.unidade_id=p_unidade) and b.ativo and b.numero_carteira=p_ref->>'carteira')
 then raise exception 'BENEFICIARIO_DIVERGENTE' using errcode='23514'; end if;
 if not exists(select 1 from public.clinica_profissionais p where p.id=p_profissional and p.tenant_id=p_tenant and (p.unidade_id is null or p.unidade_id=p_unidade) and p.ativo and nullif(btrim(p.numero_conselho),'') is not null and nullif(btrim(p.cbo),'') is not null)
 then raise exception 'PROFISSIONAL_DIVERGENTE' using errcode='23514'; end if;
 insert into public.clinica_tiss_autorizacao_envios(tenant_id,convenio_id,unidade_id,previa_id,solicitacao_id,beneficiario_id,profissional_id,ambiente,versao_tiss,numero_guia_prestador,codigo_prestador,hash_xml,referencia,iniciado_por)
 values(p_tenant,p_convenio,p_unidade,p_previa,v_prev.solicitacao_id,v_prev.beneficiario_id,p_profissional,p_ambiente,p_versao,p_numero,p_codigo,p_hash,p_ref,p_actor)
 on conflict(tenant_id,solicitacao_id,ambiente) do nothing returning id into v_id;
 if v_id is null then raise exception 'SOLICITACAO_ELETRONICA_JA_REGISTRADA' using errcode='23505'; end if;
 return v_id;
end;
$$;
revoke all on function public.clinica_iniciar_solicitacao_previa_tiss(uuid,uuid,uuid,uuid,uuid,text,text,text,text,text,text,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.clinica_iniciar_solicitacao_previa_tiss(uuid,uuid,uuid,uuid,uuid,text,text,text,text,text,text,jsonb,uuid) to service_role;
