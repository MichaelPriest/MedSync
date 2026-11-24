-- Solicitações prévias: fila administrativa, não cria saldo TISS nem atendimento fictício.
create table public.clinica_autorizacoes_previas (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null,
 paciente_id uuid not null references public.clinica_pacientes(id) on delete restrict,
 unidade_id uuid not null references public.unidades(id) on delete restrict,
 beneficiario_id uuid not null references public.clinica_beneficiarios(id) on delete restrict,
 convenio_id uuid not null references public.convenios(id) on delete restrict,
 solicitacao_id uuid not null,
 versao integer not null check(versao>0),
 anterior_id uuid unique references public.clinica_autorizacoes_previas(id) on delete restrict,
 renovacao_de_id uuid references public.clinica_autorizacoes_previas(id) on delete restrict,
 status text not null check(status in ('rascunho','solicitada','retorno_registrado','negada','cancelada','vinculada')),
 numero_guia_operadora text check(length(numero_guia_operadora)<=100),
 protocolo text check(length(protocolo)<=200),
 solicitado_em date,
 retorno_em date,
 validade_ate date,
 itens jsonb not null check(jsonb_typeof(itens)='array' and jsonb_array_length(itens) between 1 and 50 and octet_length(itens::text)<=32768),
 observacoes text not null default '' check(length(observacoes)<=6000),
 autorizacao_tiss_id uuid references public.clinica_autorizacoes_tiss(id) on delete restrict,
 created_by uuid not null default auth.uid(),
 created_at timestamptz not null default now(),
 unique(tenant_id,solicitacao_id,versao)
);
create index clinica_aut_prev_escopo on public.clinica_autorizacoes_previas(tenant_id,paciente_id,unidade_id,solicitacao_id,versao desc);
create unique index clinica_aut_prev_vinculo_unico on public.clinica_autorizacoes_previas(autorizacao_tiss_id) where autorizacao_tiss_id is not null;
alter table public.clinica_autorizacoes_previas enable row level security;
revoke all on public.clinica_autorizacoes_previas from public,anon,authenticated;
grant select,insert on public.clinica_autorizacoes_previas to authenticated;
create policy clinica_aut_prev_select on public.clinica_autorizacoes_previas for select to authenticated using(exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.tenant_id=clinica_autorizacoes_previas.tenant_id and coalesce(p.status,'ativo')='ativo' and (p.role='admin_grupo' or p.is_tenant_admin is true)));
create policy clinica_aut_prev_insert on public.clinica_autorizacoes_previas for insert to authenticated with check(created_by=(select auth.uid()) and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.tenant_id=clinica_autorizacoes_previas.tenant_id and coalesce(p.status,'ativo')='ativo' and (p.role='admin_grupo' or p.is_tenant_admin is true)));
create or replace function private.clinica_validar_autorizacao_previa()
returns trigger language plpgsql security invoker set search_path='' as $fn$
declare ant public.clinica_autorizacoes_previas%rowtype; m jsonb; n int;
begin
 if auth.uid() is null or new.created_by is distinct from auth.uid() then raise exception 'AUTOR_INVALIDO' using errcode='42501';end if;
 if not exists(select 1 from public.clinica_beneficiarios b join public.clinica_pacientes c on c.id=b.paciente_id and c.tenant_id=b.tenant_id join public.unidades u on u.id=new.unidade_id and u.tenant_id=b.tenant_id join public.convenios cv on cv.id=b.convenio_id and cv.tenant_id=b.tenant_id where b.id=new.beneficiario_id and b.tenant_id=new.tenant_id and b.paciente_id=new.paciente_id and b.convenio_id=new.convenio_id and (b.unidade_id is null or b.unidade_id=new.unidade_id)) then raise exception 'BENEFICIARIO_FORA_DO_ESCOPO';end if;
 perform pg_advisory_xact_lock(hashtextextended(new.tenant_id::text||':'||new.beneficiario_id::text,0));
 select * into ant from public.clinica_autorizacoes_previas where tenant_id=new.tenant_id and solicitacao_id=new.solicitacao_id order by versao desc limit 1;
 if ant.id is null then
  if new.versao<>1 or new.anterior_id is not null or new.status<>'rascunho' then raise exception 'INICIE_COM_RASCUNHO';end if;
  if not exists(select 1 from public.clinica_beneficiarios where id=new.beneficiario_id and tenant_id=new.tenant_id and ativo) then raise exception 'BENEFICIARIO_INATIVO';end if;
  if new.renovacao_de_id is not null and not exists(select 1 from public.clinica_autorizacoes_previas a where a.id=new.renovacao_de_id and a.tenant_id=new.tenant_id and a.paciente_id=new.paciente_id and a.unidade_id=new.unidade_id and a.beneficiario_id=new.beneficiario_id and a.status in ('retorno_registrado','vinculada') and not exists(select 1 from public.clinica_autorizacoes_previas z where z.anterior_id=a.id)) then raise exception 'RENOVACAO_INVALIDA';end if;
 else
  if (new.paciente_id,new.unidade_id,new.beneficiario_id,new.convenio_id,new.renovacao_de_id) is distinct from (ant.paciente_id,ant.unidade_id,ant.beneficiario_id,ant.convenio_id,ant.renovacao_de_id) or new.versao<>ant.versao+1 or new.anterior_id is distinct from ant.id or ant.status in ('vinculada','cancelada') then raise exception 'VERSAO_DESATUALIZADA_OU_ENCERRADA';end if;
  if not ((ant.status='rascunho' and new.status in ('rascunho','solicitada','cancelada')) or (ant.status='solicitada' and new.status in ('solicitada','retorno_registrado','negada','cancelada')) or (ant.status='retorno_registrado' and new.status in ('retorno_registrado','vinculada','cancelada')) or (ant.status='negada' and new.status='cancelada')) then raise exception 'TRANSICAO_INVALIDA';end if;
 end if;
 for m in select value from jsonb_array_elements(new.itens) loop
  if coalesce(m->>'tabela','') !~ '^[0-9]{2}$' or coalesce(m->>'codigo','') !~ '^[0-9A-Za-z.-]{1,30}$' or length(btrim(coalesce(m->>'descricao',''))) not between 1 and 500 or coalesce(m->>'solicitada','') !~ '^[1-9][0-9]{0,4}$' or coalesce(m->>'concedida','0') !~ '^(0|[1-9][0-9]{0,4})$' then raise exception 'ITEM_INVALIDO';end if;
  if (m->>'concedida')::integer>(m->>'solicitada')::integer then raise exception 'CONCEDIDA_SUPERIOR_A_SOLICITADA';end if;
  if new.status in ('rascunho','solicitada','negada') and coalesce((m->>'concedida')::integer,0)<>0 then raise exception 'QUANTIDADE_CONCEDIDA_SEM_RETORNO';end if;
 end loop;
 select count(distinct (value->>'tabela',value->>'codigo')) into n from jsonb_array_elements(new.itens);
 if n<>jsonb_array_length(new.itens) then raise exception 'PROCEDIMENTO_DUPLICADO';end if;
 if new.status in ('solicitada','retorno_registrado','negada','vinculada') and (new.solicitado_em is null or new.solicitado_em>(now() at time zone 'America/Sao_Paulo')::date) then raise exception 'DATA_SOLICITACAO_INVALIDA';end if;
 if new.status in ('retorno_registrado','negada','vinculada') and (new.retorno_em is null or new.retorno_em<new.solicitado_em or new.retorno_em>(now() at time zone 'America/Sao_Paulo')::date) then raise exception 'DATA_RETORNO_INVALIDA';end if;
 if new.status in ('retorno_registrado','vinculada') then
  if nullif(btrim(new.numero_guia_operadora),'') is null or new.validade_ate is null or new.validade_ate<new.retorno_em or not exists(select 1 from jsonb_array_elements(new.itens) i where (i->>'concedida')::int>0) then raise exception 'INFORME_RETORNO_REAL_DA_OPERADORA';end if;
  if exists(select 1 from public.clinica_autorizacoes_previas a where a.tenant_id=new.tenant_id and a.beneficiario_id=new.beneficiario_id and a.solicitacao_id<>new.solicitacao_id and a.numero_guia_operadora=new.numero_guia_operadora and a.status in ('retorno_registrado','vinculada') and not exists(select 1 from public.clinica_autorizacoes_previas z where z.anterior_id=a.id)) then raise exception 'NUMERO_JA_REGISTRADO_CONFERIR';end if;
 end if;
 if new.status='vinculada' then
  if new.autorizacao_tiss_id is null or not exists(select 1 from public.clinica_autorizacoes_tiss au join public.clinica_atendimentos a on a.id=au.atendimento_id and a.tenant_id=au.tenant_id where au.id=new.autorizacao_tiss_id and au.tenant_id=new.tenant_id and au.convenio_id=new.convenio_id and a.paciente_id=new.paciente_id and a.beneficiario_id=new.beneficiario_id and a.unidade_id=new.unidade_id and au.numero_guia_operadora=new.numero_guia_operadora and au.status in ('autorizada','parcial') and au.validade_senha is not distinct from new.validade_ate) then raise exception 'AUTORIZACAO_TISS_DIVERGENTE';end if;
  if exists(select 1 from jsonb_array_elements(new.itens) i where (i->>'concedida')::int>0 and (select coalesce(sum(ai.quantidade_autorizada),0) from public.clinica_autorizacao_itens ai where ai.tenant_id=new.tenant_id and ai.autorizacao_id=new.autorizacao_tiss_id and ai.codigo_tabela=i->>'tabela' and ai.codigo_procedimento=i->>'codigo' and ai.status in ('autorizado','parcial'))<>(i->>'concedida')::int) then raise exception 'QUANTIDADES_TISS_DIVERGENTES';end if;
  if exists(select 1 from public.clinica_autorizacao_itens ai where ai.tenant_id=new.tenant_id and ai.autorizacao_id=new.autorizacao_tiss_id and ai.quantidade_autorizada>0 and ai.status in ('autorizado','parcial') and not exists(select 1 from jsonb_array_elements(new.itens) i where i->>'tabela'=ai.codigo_tabela and i->>'codigo'=ai.codigo_procedimento and (i->>'concedida')::int>0)) then raise exception 'ITENS_TISS_DIVERGENTES';end if;
 else new.autorizacao_tiss_id:=null;end if;
 new.created_at:=clock_timestamp();
 return new;
end
$fn$;
create trigger clinica_validar_autorizacao_previa before insert on public.clinica_autorizacoes_previas for each row execute function private.clinica_validar_autorizacao_previa();
