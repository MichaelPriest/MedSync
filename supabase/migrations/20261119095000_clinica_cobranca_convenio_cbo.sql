-- Regra única de cobrança por CONVÊNIO + CBO + tipo de atendimento.
-- A identidade profissional continua na agenda, mas o código não é definido por pessoa.
-- O código da operadora é opcional; apenas o TUSS 22 correto entra na guia.
create table if not exists public.clinica_convenio_cbo_codigos (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null references public.tenants(id) on delete cascade,
 convenio_id uuid not null references public.convenios(id) on delete cascade,
 cbo text not null check (cbo ~ '^[0-9]{6}$'),
 tipo_agendamento text not null check (tipo_agendamento in ('consulta','retorno','terapia','exame','procedimento')),
 codigo_tabela text not null default '22' check (codigo_tabela='22'),
 codigo_tuss text not null check (codigo_tuss ~ '^[0-9]{8}$'),
 descricao text not null check (length(btrim(descricao))>0),
 codigo_cobranca_operadora text,
 ativo boolean not null default true,
 created_by uuid references auth.users(id) on delete set null default auth.uid(),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create unique index if not exists clinica_convenio_cbo_ativo_uk
 on public.clinica_convenio_cbo_codigos(tenant_id,convenio_id,cbo,tipo_agendamento)
 where ativo=true;
create index if not exists clinica_convenio_cbo_lookup_idx
 on public.clinica_convenio_cbo_codigos(tenant_id,convenio_id,cbo,tipo_agendamento,ativo);

create or replace function private.clinica_validar_convenio_cbo()
returns trigger language plpgsql security invoker set search_path=''
as $body$
begin
 if not exists (
  select 1 from public.convenios c
  where c.id=new.convenio_id and c.tenant_id=new.tenant_id
 ) then
  raise exception 'CONVENIO_CBO_TENANT_INVALIDO' using errcode='23514';
 end if;
 if not exists (
  select 1 from public.ans_fhir_dominios_ativos d
  where d.tabela=24 and d.codigo=new.cbo
 ) then
  raise exception 'CBO_NAO_CADASTRADO_TUSS_24' using errcode='23514';
 end if;
 new.updated_at:=now();
 return new;
end
$body$;
drop trigger if exists trg_clinica_validar_convenio_cbo on public.clinica_convenio_cbo_codigos;
create trigger trg_clinica_validar_convenio_cbo
 before insert or update on public.clinica_convenio_cbo_codigos
 for each row execute function private.clinica_validar_convenio_cbo();

alter table public.clinica_convenio_cbo_codigos enable row level security;
drop policy if exists clinica_convenio_cbo_select on public.clinica_convenio_cbo_codigos;
create policy clinica_convenio_cbo_select
on public.clinica_convenio_cbo_codigos for select to authenticated
using (exists (
 select 1 from public.profiles p where p.id=(select auth.uid())
 and p.tenant_id=clinica_convenio_cbo_codigos.tenant_id
 and coalesce(p.status,'ativo')='ativo'
));
drop policy if exists clinica_convenio_cbo_insert on public.clinica_convenio_cbo_codigos;
create policy clinica_convenio_cbo_insert
on public.clinica_convenio_cbo_codigos for insert to authenticated
with check (exists (
 select 1 from public.profiles p where p.id=(select auth.uid())
 and p.tenant_id=clinica_convenio_cbo_codigos.tenant_id
 and coalesce(p.status,'ativo')='ativo' and p.role='admin_grupo'
));
drop policy if exists clinica_convenio_cbo_update on public.clinica_convenio_cbo_codigos;
create policy clinica_convenio_cbo_update
on public.clinica_convenio_cbo_codigos for update to authenticated
using (exists (
 select 1 from public.profiles p where p.id=(select auth.uid())
 and p.tenant_id=clinica_convenio_cbo_codigos.tenant_id
 and coalesce(p.status,'ativo')='ativo' and p.role='admin_grupo'
))
with check (exists (
 select 1 from public.profiles p where p.id=(select auth.uid())
 and p.tenant_id=clinica_convenio_cbo_codigos.tenant_id
 and coalesce(p.status,'ativo')='ativo' and p.role='admin_grupo'
));
drop policy if exists clinica_convenio_cbo_delete on public.clinica_convenio_cbo_codigos;
create policy clinica_convenio_cbo_delete
on public.clinica_convenio_cbo_codigos for delete to authenticated
using (exists (
 select 1 from public.profiles p where p.id=(select auth.uid())
 and p.tenant_id=clinica_convenio_cbo_codigos.tenant_id
 and coalesce(p.status,'ativo')='ativo' and p.role='admin_grupo'
));
revoke all on public.clinica_convenio_cbo_codigos from anon;
grant select,insert,update,delete on public.clinica_convenio_cbo_codigos to authenticated;

alter table public.clinica_agenda
 add column if not exists codigo_convenio_cbo_id uuid references public.clinica_convenio_cbo_codigos(id) on delete set null;

create or replace function private.clinica_codigo_agenda()
returns trigger language plpgsql security invoker set search_path=''
as $body$
declare
 v_mapa public.clinica_convenio_cbo_codigos%rowtype;
 v_cbo text;
begin
 -- Não herdar mapeamento individual (o catálogo antigo permanece intacto para auditoria).
 new.codigo_cobranca_vinculo_id:=null;
 new.codigo_convenio_cbo_id:=null;
 new.codigo_tuss_previsto:=null;
 new.codigo_tabela_previsto:=null;
 new.descricao_procedimento_previsto:=null;
 if new.convenio_id is null or new.profissional_id is null then return new; end if;
 select p.cbo into v_cbo
 from public.clinica_profissionais p
 where p.id=new.profissional_id and p.tenant_id=new.tenant_id and p.ativo=true;
 if v_cbo is null then return new; end if;
 select m.* into v_mapa
 from public.clinica_convenio_cbo_codigos m
 where m.tenant_id=new.tenant_id
   and m.convenio_id=new.convenio_id and m.cbo=v_cbo
   and m.tipo_agendamento=new.tipo and m.ativo=true
 limit 1;
 if found then
  new.codigo_convenio_cbo_id:=v_mapa.id;
  new.codigo_tuss_previsto:=v_mapa.codigo_tuss;
  new.codigo_tabela_previsto:=v_mapa.codigo_tabela;
  new.descricao_procedimento_previsto:=v_mapa.descricao;
 end if;
 return new;
end
$body$;

create or replace function private.clinica_gerar_procedimento_ao_concluir_agenda()
returns trigger language plpgsql security invoker set search_path=''
as $body$
declare
 v_atendimento public.clinica_atendimentos%rowtype;
 v_mapa public.clinica_convenio_cbo_codigos%rowtype;
 v_cbo text;
 v_codigo text:=new.codigo_tuss_previsto;
 v_descricao text:=new.descricao_procedimento_previsto;
 v_vinculo uuid:=new.codigo_convenio_cbo_id;
 v_item_id uuid;
begin
 if new.status is distinct from 'atendido'
    or old.status is not distinct from 'atendido' then return new; end if;
 if new.procedimento_executado_id is not null then return new; end if;
 if new.profissional_id is null or new.convenio_id is null then return new; end if;

 -- Agendamentos antigos também são contemplados caso o convênio+CBO
 -- seja parametrizado depois da criação e antes da conclusão.
 if v_codigo is null then
  select p.cbo into v_cbo from public.clinica_profissionais p
  where p.id=new.profissional_id and p.tenant_id=new.tenant_id and p.ativo=true;
  if v_cbo is null then return new; end if;
  select m.* into v_mapa from public.clinica_convenio_cbo_codigos m
  where m.tenant_id=new.tenant_id and m.convenio_id=new.convenio_id
    and m.cbo=v_cbo and m.tipo_agendamento=new.tipo and m.ativo=true limit 1;
  if not found then return new; end if;
  v_codigo:=v_mapa.codigo_tuss;
  v_descricao:=v_mapa.descricao;
  v_vinculo:=v_mapa.id;
  update public.clinica_agenda a
   set codigo_convenio_cbo_id=v_vinculo,
       codigo_cobranca_vinculo_id=null,
       codigo_tuss_previsto=v_codigo,
       codigo_tabela_previsto='22',
       descricao_procedimento_previsto=v_descricao
   where a.id=new.id and a.tenant_id=new.tenant_id;
 end if;

 select a.* into v_atendimento
 from public.clinica_atendimentos a
 where a.tenant_id=new.tenant_id and a.agenda_id=new.id
 limit 1 for update;
 if not found then
  raise exception 'REALIZE_CHECKIN_ANTES_DE_CONCLUIR' using errcode='23514';
 end if;
 if v_atendimento.status in ('cancelado','encerrado','pronto_faturar') then
  raise exception 'ATENDIMENTO_JA_FECHADO_REVISAR_FATURAMENTO' using errcode='23514';
 end if;

 -- Evitar cobrança duplicada caso o procedimento já tenha sido lançado manualmente.
 select p.id into v_item_id
 from public.clinica_procedimentos_executados p
 where p.tenant_id=new.tenant_id and p.atendimento_id=v_atendimento.id
   and p.codigo_tuss=v_codigo and p.status='executado'
 order by p.created_at limit 1;
 if v_item_id is null then
  insert into public.clinica_procedimentos_executados
    (tenant_id,atendimento_id,paciente_id,profissional_id,codigo_tabela,
     codigo_tuss,descricao,executado_em,quantidade,status,created_by,metadata)
  values
    (new.tenant_id,v_atendimento.id,new.paciente_id,new.profissional_id,'22',
     v_codigo,v_descricao,coalesce(new.atendido_em,now()),1,'executado',auth.uid(),
     jsonb_build_object('origem','agenda_automatica','agenda_id',new.id,
       'convenio_cbo_regra_id',v_vinculo,'serie_id',new.serie_id))
  on conflict do nothing
  returning id into v_item_id;
  if v_item_id is null then
   select p.id into v_item_id from public.clinica_procedimentos_executados p
   where p.tenant_id=new.tenant_id
     and p.metadata->>'origem'='agenda_automatica'
     and p.metadata->>'agenda_id'=new.id::text limit 1;
  end if;
 end if;
 if v_item_id is not null then
  update public.clinica_agenda a
  set procedimento_executado_id=v_item_id,updated_at=now()
  where a.id=new.id and a.tenant_id=new.tenant_id;
 end if;
 return new;
end
$body$;

comment on table public.clinica_convenio_cbo_codigos is
 'Procedimento TUSS por convênio, CBO da ocupação do profissional e tipo de sessão. Cadastro por pessoa não é consultado.';
comment on column public.clinica_agenda.codigo_convenio_cbo_id is
 'Regra do convênio e CBO utilizada como snapshot para cobrança automática após atendimento concluído.';
