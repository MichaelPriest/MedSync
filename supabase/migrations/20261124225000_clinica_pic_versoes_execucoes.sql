-- PIC por paciente/unidade, com versões imutáveis e registros de execução independentes do faturamento.
create table public.clinica_pic_versoes (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null,
 paciente_id uuid not null references public.clinica_pacientes(id) on delete restrict,
 unidade_id uuid not null references public.unidades(id) on delete restrict,
 plano_id uuid not null,
 versao integer not null check(versao>0),
 anterior_id uuid references public.clinica_pic_versoes(id) on delete restrict unique,
 status text not null check(status in ('rascunho','ativo','encerrado')),
 titulo text not null check(length(btrim(titulo)) between 1 and 200),
 objetivos text not null default '' check(length(objetivos)<=10000),
 estrategias text not null default '' check(length(estrategias)<=10000),
 revisao_prevista date,
 metas jsonb not null default '[]'::jsonb check(jsonb_typeof(metas)='array' and jsonb_array_length(metas)<=50 and octet_length(metas::text)<=65536),
 profissional_validacao_id uuid references public.clinica_profissionais(id) on delete restrict,
 created_by uuid not null default auth.uid(),
 created_at timestamptz not null default now(),
 unique(tenant_id,plano_id,versao)
);
create index clinica_pic_versoes_escopo_idx on public.clinica_pic_versoes(tenant_id,paciente_id,unidade_id,plano_id,versao desc);
create table public.clinica_pic_execucoes(
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null,
 paciente_id uuid not null references public.clinica_pacientes(id) on delete restrict,
 unidade_id uuid not null references public.unidades(id) on delete restrict,
 plano_id uuid not null,
 versao_id uuid not null references public.clinica_pic_versoes(id) on delete restrict,
 meta_id uuid not null,
 atendimento_id uuid not null references public.clinica_atendimentos(id) on delete restrict,
 profissional_id uuid not null references public.clinica_profissionais(id) on delete restrict,
 tentativas integer not null check(tentativas between 1 and 10000),
 acertos integer not null check(acertos between 0 and tentativas),
 observacoes text not null default '' check(length(observacoes)<=6000),
 created_by uuid not null default auth.uid(),
 created_at timestamptz not null default now(),
 unique(tenant_id,plano_id,meta_id,atendimento_id)
);
create index clinica_pic_execucoes_escopo_idx on public.clinica_pic_execucoes(tenant_id,paciente_id,unidade_id,created_at desc);
create or replace function private.clinica_pic_acesso(p_tenant uuid,p_paciente uuid,p_unidade uuid)
returns boolean language sql stable security invoker set search_path='' as $fn$
 select exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.tenant_id=p_tenant and coalesce(p.status,'ativo')='ativo' and (
 p.role='admin_grupo' or p.is_tenant_admin is true or exists(
 select 1 from public.clinica_profissionais f join public.clinica_atendimentos a on a.tenant_id=f.tenant_id and a.profissional_id=f.id
 where f.tenant_id=p_tenant and f.auth_user_id=p.id and f.ativo and a.paciente_id=p_paciente and a.unidade_id=p_unidade and a.status<>'cancelado')))
$fn$;
alter table public.clinica_pic_versoes enable row level security;
alter table public.clinica_pic_execucoes enable row level security;
revoke all on public.clinica_pic_versoes,public.clinica_pic_execucoes from public,anon,authenticated;
grant select,insert on public.clinica_pic_versoes,public.clinica_pic_execucoes to authenticated;
create policy pic_versoes_select on public.clinica_pic_versoes for select to authenticated using(private.clinica_pic_acesso(tenant_id,paciente_id,unidade_id));
create policy pic_versoes_insert on public.clinica_pic_versoes for insert to authenticated with check(created_by=(select auth.uid()) and private.clinica_pic_acesso(tenant_id,paciente_id,unidade_id));
create policy pic_execucoes_select on public.clinica_pic_execucoes for select to authenticated using(private.clinica_pic_acesso(tenant_id,paciente_id,unidade_id));
create policy pic_execucoes_insert on public.clinica_pic_execucoes for insert to authenticated with check(created_by=(select auth.uid()) and private.clinica_pic_acesso(tenant_id,paciente_id,unidade_id));
create or replace function private.clinica_pic_validar_versao()
returns trigger language plpgsql security invoker set search_path='' as $fn$
declare ant public.clinica_pic_versoes%rowtype; m jsonb; n int;
begin
 if auth.uid() is null or new.created_by is distinct from auth.uid() or not private.clinica_pic_acesso(new.tenant_id,new.paciente_id,new.unidade_id) then raise exception 'PIC_ACESSO_NEGADO' using errcode='42501'; end if;
 if not exists(select 1 from public.clinica_pacientes p where p.id=new.paciente_id and p.tenant_id=new.tenant_id) or not exists(select 1 from public.unidades u where u.id=new.unidade_id and u.tenant_id=new.tenant_id) then raise exception 'PIC_ESCOPO_INVALIDO';end if;
 perform pg_advisory_xact_lock(hashtextextended(new.tenant_id::text||':'||new.plano_id::text,0));
 select * into ant from public.clinica_pic_versoes where tenant_id=new.tenant_id and plano_id=new.plano_id order by versao desc limit 1;
 if ant.id is null then
  if new.versao<>1 or new.anterior_id is not null or new.status<>'rascunho' then raise exception 'PIC_INICIE_COM_RASCUNHO';end if;
 else
  if ant.paciente_id<>new.paciente_id or ant.unidade_id<>new.unidade_id or new.versao<>ant.versao+1 or new.anterior_id is distinct from ant.id or ant.status='encerrado' then raise exception 'PIC_VERSAO_DESATUALIZADA_OU_ENCERRADA';end if;
  if new.status='ativo' and ant.status<>'rascunho' or new.status='encerrado' and ant.status<>'ativo' then raise exception 'PIC_TRANSICAO_INVALIDA';end if;
  if new.status in ('ativo','encerrado') and (new.titulo,new.objetivos,new.estrategias,new.revisao_prevista,new.metas) is distinct from (ant.titulo,ant.objetivos,ant.estrategias,ant.revisao_prevista,ant.metas) then raise exception 'PIC_SALVE_RASCUNHO_ANTES_DE_VALIDAR';end if;
 end if;
 if jsonb_typeof(new.metas)<>'array' or jsonb_array_length(new.metas)>50 then raise exception 'PIC_METAS_INVALIDAS';end if;
 for m in select value from jsonb_array_elements(new.metas) loop
  if jsonb_typeof(m)<>'object' or coalesce(m->>'id','') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' or length(btrim(coalesce(m->>'titulo',''))) not between 1 and 200 or length(coalesce(m->>'criterio',''))>3000 or coalesce(m->>'alvo','') !~ '^(100|[0-9]{1,2})$' then raise exception 'PIC_META_INVALIDA';end if;
 end loop;
 select count(distinct (value->>'id')::uuid) into n from jsonb_array_elements(new.metas);
 if n<>jsonb_array_length(new.metas) then raise exception 'PIC_META_DUPLICADA';end if;
 if new.status in ('ativo','encerrado') then
  if new.status='ativo' and (n=0 or btrim(new.objetivos)='') then raise exception 'PIC_OBJETIVOS_E_METAS_OBRIGATORIOS';end if;
  if not exists(select 1 from public.clinica_profissionais f join public.clinica_atendimentos a on a.tenant_id=f.tenant_id and a.profissional_id=f.id where f.id=new.profissional_validacao_id and f.tenant_id=new.tenant_id and f.auth_user_id=auth.uid() and f.ativo and nullif(btrim(f.numero_conselho),'') is not null and a.paciente_id=new.paciente_id and a.unidade_id=new.unidade_id and a.status<>'cancelado') then raise exception 'PIC_VALIDACAO_EXIGE_PROFISSIONAL_VINCULADO_COM_REGISTRO' using errcode='42501';end if;
 else new.profissional_validacao_id:=null;end if;
 new.created_at:=clock_timestamp();
 return new;
end
$fn$;
create trigger clinica_pic_validar_versao before insert on public.clinica_pic_versoes for each row execute function private.clinica_pic_validar_versao();
create or replace function private.clinica_pic_validar_execucao()
returns trigger language plpgsql security invoker set search_path='' as $fn$
declare v public.clinica_pic_versoes%rowtype;
begin
 if auth.uid() is null or new.created_by is distinct from auth.uid() or not private.clinica_pic_acesso(new.tenant_id,new.paciente_id,new.unidade_id) then raise exception 'PIC_ACESSO_NEGADO' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(new.tenant_id::text||':'||new.plano_id::text,0));
 select * into v from public.clinica_pic_versoes where tenant_id=new.tenant_id and plano_id=new.plano_id order by versao desc limit 1;
 if v.id is distinct from new.versao_id or v.status<>'ativo' or v.paciente_id<>new.paciente_id or v.unidade_id<>new.unidade_id or not exists(select 1 from jsonb_array_elements(v.metas) m where (m->>'id')::uuid=new.meta_id) then raise exception 'PIC_META_OU_VERSAO_INATIVA';end if;
 if not exists(select 1 from public.clinica_atendimentos a join public.clinica_profissionais f on f.id=a.profissional_id and f.tenant_id=a.tenant_id left join public.clinica_agenda ag on ag.id=a.agenda_id and ag.tenant_id=a.tenant_id where a.id=new.atendimento_id and a.tenant_id=new.tenant_id and a.paciente_id=new.paciente_id and a.unidade_id=new.unidade_id and a.profissional_id=new.profissional_id and f.auth_user_id=auth.uid() and f.ativo and a.status in ('em_atendimento','pronto_faturar','encerrado') and a.data_entrada<=now() and (a.agenda_id is null or ag.status in ('presente','atendido'))) then raise exception 'PIC_EXECUCAO_EXIGE_ATENDIMENTO_DO_PROFISSIONAL' using errcode='42501';end if;
 new.created_at:=clock_timestamp();return new;
end
$fn$;
create trigger clinica_pic_validar_execucao before insert on public.clinica_pic_execucoes for each row execute function private.clinica_pic_validar_execucao();
revoke all on function private.clinica_pic_acesso(uuid,uuid,uuid) from public,anon;
grant execute on function private.clinica_pic_acesso(uuid,uuid,uuid) to authenticated;
