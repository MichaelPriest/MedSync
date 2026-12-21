-- Registro administrativo fiscal. Não bloqueia nem modifica guias, lotes ou
-- conciliação. Esquema exclusivo, não exposto pelo Data API.
create schema clinica_fechamento_privado;
revoke all on schema clinica_fechamento_privado from public,anon,authenticated;
grant usage on schema clinica_fechamento_privado to authenticated;

create table clinica_fechamento_privado.eventos (
  tenant_id uuid not null,
  unidade_id uuid not null,
  convenio_id uuid not null,
  competencia text not null check (competencia ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  revisao integer not null check (revisao>0),
  acao text not null check (acao in ('fechado','reaberto')),
  justificativa text not null check (char_length(btrim(justificativa)) between 3 and 500),
  autor_id uuid not null,
  autor_nome text not null,
  registrado_em timestamptz not null default clock_timestamp(),
  fotografia jsonb not null check (jsonb_typeof(fotografia)='object'),
  primary key(tenant_id,unidade_id,convenio_id,competencia,revisao)
);
alter table clinica_fechamento_privado.eventos enable row level security;
revoke all on table clinica_fechamento_privado.eventos from public,anon,authenticated;

-- A identidade e a competência são verificadas pelo servidor, não pelo cliente.
create function clinica_fechamento_privado.ator(p_tenant uuid,p_competencia text)
returns public.profiles language plpgsql stable security invoker set search_path='' as $$
declare a public.profiles%rowtype;
begin
 if p_competencia is null or p_competencia !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' then raise exception 'COMPETENCIA_FECHAMENTO_INVALIDA';end if;
 select * into a from public.profiles p where p.id=auth.uid() and p.tenant_id=p_tenant and coalesce(p.status,'ativo')='ativo';
 if not found then raise exception 'ACESSO_FECHAMENTO_NEGADO' using errcode='42501';end if;
 return a;
end$$;
create function clinica_fechamento_privado.admin(a public.profiles)
returns boolean language sql immutable security invoker set search_path='' as $$
 select coalesce(($1).role='admin_grupo',false) or coalesce(($1).is_tenant_admin,false)
$$;

-- Fotografia numérica da composição registrada, não validação de XML, itens
-- assistenciais ou recebimento. A impressão digital detecta mudanças de
-- composição que preservem os totais; não é assinatura criptográfica.
create function clinica_fechamento_privado.fotografia(p_tenant uuid,p_unidade uuid,p_convenio uuid,p_competencia text)
returns jsonb language sql stable security invoker set search_path='' as $$
 with lotes as materialized (
   select l.id,l.status,l.quantidade_guias,l.valor_total
   from public.clinica_lotes_tiss l
   where l.tenant_id=p_tenant and l.unidade_id=p_unidade and l.convenio_id=p_convenio and l.competencia=p_competencia
 ), ativos as materialized (
   select * from lotes where status in ('rascunho','pronto_envio','enviado','protocolado','processado')
 ), vinculos as materialized (
   select v.id,v.lote_id,v.guia_id,v.valor_guia from public.clinica_lote_guias v
   join ativos a on a.id=v.lote_id where v.tenant_id=p_tenant
 ), por_lote as (
   select a.*, count(v.id) as qtd_vinculos, coalesce(sum(v.valor_guia),0) as valor_vinculos,
     count(v.id) filter(where v.valor_guia is null) as valores_ausentes
   from ativos a left join vinculos v on v.lote_id=a.id
   group by a.id,a.status,a.quantidade_guias,a.valor_total
 )
 select jsonb_build_object(
   'lotes_ativos',count(*),
   'lotes_abertos',count(*) filter(where status in ('rascunho','pronto_envio')),
   'lotes_envio_registrado',count(*) filter(where status in ('enviado','protocolado','processado')),
   'lotes_historicos',(select count(*) from lotes where status in ('cancelado','rejeitado')),
   'lotes_rejeitados',(select count(*) from lotes where status='rejeitado'),
   'guias_declaradas',coalesce(sum(quantidade_guias),0),
   'vinculos',coalesce(sum(qtd_vinculos),0),
   'valor_declarado',coalesce(sum(valor_total),0),
   'valor_vinculos',coalesce(sum(valor_vinculos),0),
   'lotes_divergentes',count(*) filter(where quantidade_guias is distinct from qtd_vinculos or valor_total is distinct from valor_vinculos or qtd_vinculos=0 or valores_ausentes>0),
   'guias_repetidas',(select count(*) from (select guia_id from vinculos group by guia_id having count(*)>1) d),
   'composicao',md5(coalesce((select string_agg(jsonb_build_array(id,status,quantidade_guias,valor_total)::text,'|' order by id) from lotes),'') || ':' ||
      coalesce((select string_agg(jsonb_build_array(id,lote_id,guia_id,valor_guia)::text,'|' order by id) from vinculos),''))
 ) from por_lote
$$;

create function clinica_fechamento_privado.listar(p_tenant uuid,p_competencia text,p_unidade uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a public.profiles%rowtype; v jsonb;
begin
 a:=clinica_fechamento_privado.ator(p_tenant,p_competencia);
 if not clinica_fechamento_privado.admin(a) and a.unidade_id is not null and p_unidade is not null and a.unidade_id<>p_unidade then
   raise exception 'ACESSO_FECHAMENTO_NEGADO' using errcode='42501';
 end if;
 with escopos as (
   select l.unidade_id,l.convenio_id from public.clinica_lotes_tiss l where l.tenant_id=p_tenant and l.competencia=p_competencia
   union
   select e.unidade_id,e.convenio_id from clinica_fechamento_privado.eventos e where e.tenant_id=p_tenant and e.competencia=p_competencia
 )
 select coalesce(jsonb_agg(jsonb_build_object('unidade_id',s.unidade_id,'convenio_id',s.convenio_id,'unidade',u.nome,'convenio',c.nome,
   'situacao',coalesce(e.acao,'sem_registro')) order by u.nome,c.nome,s.unidade_id,s.convenio_id),'[]'::jsonb) into v
 from escopos s
 join public.unidades u on u.id=s.unidade_id and u.tenant_id=p_tenant
 join public.convenios c on c.id=s.convenio_id and c.tenant_id=p_tenant
 left join lateral (select h.acao from clinica_fechamento_privado.eventos h where h.tenant_id=p_tenant and h.unidade_id=s.unidade_id and h.convenio_id=s.convenio_id and h.competencia=p_competencia order by h.revisao desc limit 1) e on true
 where (p_unidade is null or p_unidade=s.unidade_id)
   and (clinica_fechamento_privado.admin(a) or a.unidade_id is null or a.unidade_id=s.unidade_id);
 return v;
end$$;

create function clinica_fechamento_privado.contexto(p_tenant uuid,p_competencia text,p_unidade uuid,p_convenio uuid,p_antes integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a public.profiles%rowtype; ultimo clinica_fechamento_privado.eventos%rowtype; hist jsonb; foto jsonb;
begin
 a:=clinica_fechamento_privado.ator(p_tenant,p_competencia);
 if not exists(select 1 from public.unidades u where u.id=p_unidade and u.tenant_id=p_tenant)
 or not exists(select 1 from public.convenios c where c.id=p_convenio and c.tenant_id=p_tenant)
 or (not clinica_fechamento_privado.admin(a) and a.unidade_id is not null and a.unidade_id is distinct from p_unidade) then
   raise exception 'ACESSO_FECHAMENTO_NEGADO' using errcode='42501';
 end if;
 select * into ultimo from clinica_fechamento_privado.eventos e where e.tenant_id=p_tenant and e.unidade_id=p_unidade and e.convenio_id=p_convenio and e.competencia=p_competencia order by e.revisao desc limit 1;
 select coalesce(jsonb_agg(jsonb_build_object('revisao',e.revisao,'acao',e.acao,'autor_nome',e.autor_nome,'registrado_em',e.registrado_em,'justificativa',e.justificativa,'fotografia',e.fotografia) order by e.revisao desc),'[]'::jsonb) into hist
 from (select * from clinica_fechamento_privado.eventos h where h.tenant_id=p_tenant and h.unidade_id=p_unidade and h.convenio_id=p_convenio and h.competencia=p_competencia and (p_antes is null or h.revisao<p_antes) order by h.revisao desc limit 50) e;
 foto:=clinica_fechamento_privado.fotografia(p_tenant,p_unidade,p_convenio,p_competencia);
 return jsonb_build_object('pode_registrar',clinica_fechamento_privado.admin(a),'revisao',coalesce(ultimo.revisao,0),
 'situacao',coalesce(ultimo.acao,'sem_registro'),'fotografia',foto,'fotografia_registrada',ultimo.fotografia,'historico',hist);
end$$;

create function clinica_fechamento_privado.registrar(p_tenant uuid,p_competencia text,p_unidade uuid,p_convenio uuid,p_revisao integer,p_acao text,p_justificativa text,p_fotografia jsonb,p_ciente boolean)
returns integer language plpgsql security definer set search_path='' as $$
declare a public.profiles%rowtype; atual jsonb; foto jsonb; rev integer;
begin
 a:=clinica_fechamento_privado.ator(p_tenant,p_competencia);
 if not clinica_fechamento_privado.admin(a) then raise exception 'ACESSO_FECHAMENTO_NEGADO' using errcode='42501';end if;
 if p_unidade is null or p_convenio is null or p_revisao is null then raise exception 'ESCOPO_FECHAMENTO_INVALIDO';end if;
 if p_acao is null or p_acao not in ('fechado','reaberto') then raise exception 'ACAO_FECHAMENTO_INVALIDA';end if;
 if char_length(btrim(coalesce(p_justificativa,''))) not between 3 and 500 then raise exception 'JUSTIFICATIVA_FECHAMENTO_INVALIDA';end if;
 if p_ciente is distinct from true then raise exception 'CIENCIA_FECHAMENTO_OBRIGATORIA';end if;
 -- Serializa somente registros concorrentes deste escopo, sem bloquear lotes.
 perform pg_advisory_xact_lock(hashtextextended(p_tenant::text||':'||p_unidade::text||':'||p_convenio::text||':'||p_competencia,0));
 atual:=clinica_fechamento_privado.contexto(p_tenant,p_competencia,p_unidade,p_convenio,null);
 rev:=(atual->>'revisao')::integer;
 if rev<>p_revisao then raise exception 'REVISAO_FECHAMENTO_DESATUALIZADA' using errcode='40001';end if;
 if (p_acao='fechado' and atual->>'situacao'='fechado') or (p_acao='reaberto' and atual->>'situacao'<>'fechado') then
   raise exception 'TRANSICAO_FECHAMENTO_INVALIDA';
 end if;
 foto:=atual->'fotografia';
 if foto is distinct from p_fotografia then raise exception 'COMPOSICAO_FECHAMENTO_DESATUALIZADA' using errcode='40001';end if;
 if p_acao='fechado' and (foto->>'lotes_ativos')::integer=0 then raise exception 'SEM_LOTES_ATIVOS_FECHAMENTO';end if;
 insert into clinica_fechamento_privado.eventos(tenant_id,unidade_id,convenio_id,competencia,revisao,acao,justificativa,autor_id,autor_nome,fotografia)
 values(p_tenant,p_unidade,p_convenio,p_competencia,rev+1,p_acao,btrim(p_justificativa),a.id,coalesce(nullif(btrim(a.nome_completo),''),'Usuário sem nome'),foto);
 return rev+1;
end$$;

-- Fachadas PostgREST sem execução privilegiada; o código privilegiado fica
-- em esquema dedicado e cada entrada verifica a identidade do solicitante.
create function public.clinica_listar_fechamentos(p_tenant uuid,p_competencia text,p_unidade uuid default null)
returns jsonb language sql stable security invoker set search_path='' as $$
 select clinica_fechamento_privado.listar(p_tenant,p_competencia,p_unidade)
$$;
create function public.clinica_contexto_fechamento(p_tenant uuid,p_competencia text,p_unidade uuid,p_convenio uuid,p_antes integer default null)
returns jsonb language sql stable security invoker set search_path='' as $$
 select clinica_fechamento_privado.contexto(p_tenant,p_competencia,p_unidade,p_convenio,p_antes)
$$;
create function public.clinica_registrar_fechamento(p_tenant uuid,p_competencia text,p_unidade uuid,p_convenio uuid,p_revisao integer,p_acao text,p_justificativa text,p_fotografia jsonb,p_ciente boolean)
returns integer language sql security invoker set search_path='' as $$
 select clinica_fechamento_privado.registrar(p_tenant,p_competencia,p_unidade,p_convenio,p_revisao,p_acao,p_justificativa,p_fotografia,p_ciente)
$$;

revoke all on all functions in schema clinica_fechamento_privado from public,anon,authenticated;
grant execute on function clinica_fechamento_privado.listar(uuid,text,uuid),clinica_fechamento_privado.contexto(uuid,text,uuid,uuid,integer),clinica_fechamento_privado.registrar(uuid,text,uuid,uuid,integer,text,text,jsonb,boolean) to authenticated;
revoke all on function public.clinica_listar_fechamentos(uuid,text,uuid),public.clinica_contexto_fechamento(uuid,text,uuid,uuid,integer),public.clinica_registrar_fechamento(uuid,text,uuid,uuid,integer,text,text,jsonb,boolean) from public,anon,authenticated;
grant execute on function public.clinica_listar_fechamentos(uuid,text,uuid),public.clinica_contexto_fechamento(uuid,text,uuid,uuid,integer),public.clinica_registrar_fechamento(uuid,text,uuid,uuid,integer,text,text,jsonb,boolean) to authenticated;
