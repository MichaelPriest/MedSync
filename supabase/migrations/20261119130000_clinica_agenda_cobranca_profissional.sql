-- Clínica: código de cobrança por profissional, agendas de múltiplas datas
-- e lançamento idempotente após sessão efetivamente concluída.
-- Os valores não são definidos aqui: permanecem no motor de precificação/convênios.

create table if not exists public.clinica_profissional_codigos_cobranca (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  profissional_id uuid not null references public.clinica_profissionais(id) on delete cascade,
  convenio_id uuid references public.convenios(id) on delete cascade,
  unidade_id uuid references public.unidades(id) on delete cascade,
  tipo_agendamento text not null check (tipo_agendamento in ('consulta','retorno','terapia','exame','procedimento')),
  codigo_tabela text not null default '22' check (codigo_tabela='22'),
  codigo_tuss text not null check (codigo_tuss ~ '^[0-9]{8}$'),
  descricao text not null check (length(btrim(descricao))>0),
  codigo_cobranca_operadora text,
  ativo boolean not null default true,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists clinica_profissional_codigo_ativo_uk
on public.clinica_profissional_codigos_cobranca (
 tenant_id, profissional_id, tipo_agendamento,
 coalesce(convenio_id,'00000000-0000-0000-0000-000000000000'::uuid),
 coalesce(unidade_id,'00000000-0000-0000-0000-000000000000'::uuid)
) where ativo=true;

create index if not exists clinica_profissional_codigo_lookup_idx
on public.clinica_profissional_codigos_cobranca
(tenant_id,profissional_id,tipo_agendamento,ativo,convenio_id,unidade_id);

create or replace function private.clinica_validar_vinculo_cobranca()
returns trigger language plpgsql security invoker set search_path=''
as $func$
begin
 if not exists (select 1 from public.clinica_profissionais p
     where p.id=new.profissional_id and p.tenant_id=new.tenant_id) then
   raise exception 'PROFISSIONAL_COBRANCA_FORA_DO_TENANT' using errcode='23514';
 end if;
 if new.convenio_id is not null and not exists (
     select 1 from public.convenios c where c.id=new.convenio_id and c.tenant_id=new.tenant_id) then
   raise exception 'CONVENIO_COBRANCA_FORA_DO_TENANT' using errcode='23514';
 end if;
 if new.unidade_id is not null and not exists (
     select 1 from public.unidades u where u.id=new.unidade_id and u.tenant_id=new.tenant_id) then
   raise exception 'UNIDADE_COBRANCA_FORA_DO_TENANT' using errcode='23514';
 end if;
 new.updated_at := now();
 return new;
end
$func$;

drop trigger if exists trg_clinica_validar_vinculo_cobranca on public.clinica_profissional_codigos_cobranca;
create trigger trg_clinica_validar_vinculo_cobranca
before insert or update on public.clinica_profissional_codigos_cobranca
for each row execute function private.clinica_validar_vinculo_cobranca();

alter table public.clinica_profissional_codigos_cobranca enable row level security;
create policy clinica_profissional_codigo_select on public.clinica_profissional_codigos_cobranca
for select to authenticated
using (exists (select 1 from public.profiles p
 where p.id=(select auth.uid()) and p.tenant_id=clinica_profissional_codigos_cobranca.tenant_id
 and coalesce(p.status,'ativo')='ativo'));
create policy clinica_profissional_codigo_insert on public.clinica_profissional_codigos_cobranca
for insert to authenticated
with check (exists (select 1 from public.profiles p
 where p.id=(select auth.uid()) and p.tenant_id=clinica_profissional_codigos_cobranca.tenant_id
 and coalesce(p.status,'ativo')='ativo'));
create policy clinica_profissional_codigo_update on public.clinica_profissional_codigos_cobranca
for update to authenticated
using (exists (select 1 from public.profiles p
 where p.id=(select auth.uid()) and p.tenant_id=clinica_profissional_codigos_cobranca.tenant_id
 and coalesce(p.status,'ativo')='ativo'))
with check (exists (select 1 from public.profiles p
 where p.id=(select auth.uid()) and p.tenant_id=clinica_profissional_codigos_cobranca.tenant_id
 and coalesce(p.status,'ativo')='ativo'));
create policy clinica_profissional_codigo_delete on public.clinica_profissional_codigos_cobranca
for delete to authenticated
using (exists (select 1 from public.profiles p
 where p.id=(select auth.uid()) and p.tenant_id=clinica_profissional_codigos_cobranca.tenant_id
 and coalesce(p.status,'ativo')='ativo'));
revoke all on public.clinica_profissional_codigos_cobranca from anon;
grant select,insert,update,delete on public.clinica_profissional_codigos_cobranca to authenticated;

alter table public.clinica_agenda
  add column if not exists serie_id uuid,
  add column if not exists codigo_cobranca_vinculo_id uuid references public.clinica_profissional_codigos_cobranca(id) on delete set null,
  add column if not exists codigo_tuss_previsto text,
  add column if not exists codigo_tabela_previsto text,
  add column if not exists descricao_procedimento_previsto text,
  add column if not exists procedimento_executado_id uuid references public.clinica_procedimentos_executados(id) on delete set null;

create index if not exists clinica_agenda_serie_idx on public.clinica_agenda(tenant_id,serie_id,inicio)
where serie_id is not null;

create or replace function private.clinica_codigo_agenda()
returns trigger language plpgsql security invoker set search_path=''
as $func$
declare
 v public.clinica_profissional_codigos_cobranca%rowtype;
begin
 new.codigo_cobranca_vinculo_id:=null;
 new.codigo_tuss_previsto:=null;
 new.codigo_tabela_previsto:=null;
 new.descricao_procedimento_previsto:=null;
 if new.profissional_id is null then return new; end if;
 select m.* into v
 from public.clinica_profissional_codigos_cobranca m
 where m.tenant_id=new.tenant_id and m.profissional_id=new.profissional_id
   and m.tipo_agendamento=new.tipo and m.ativo=true
   and (m.convenio_id is null or m.convenio_id=new.convenio_id)
   and (m.unidade_id is null or m.unidade_id=new.unidade_id)
 order by (m.convenio_id is not null) desc,(m.unidade_id is not null) desc, m.updated_at desc
 limit 1;
 if found then
   new.codigo_cobranca_vinculo_id:=v.id;
   new.codigo_tuss_previsto:=v.codigo_tuss;
   new.codigo_tabela_previsto:=v.codigo_tabela;
   new.descricao_procedimento_previsto:=v.descricao;
 end if;
 return new;
end
$func$;

drop trigger if exists trg_clinica_codigo_agenda on public.clinica_agenda;
create trigger trg_clinica_codigo_agenda
before insert or update of profissional_id,convenio_id,unidade_id,tipo
on public.clinica_agenda
for each row execute function private.clinica_codigo_agenda();

create unique index if not exists clinica_procedimento_agenda_automatica_uk
on public.clinica_procedimentos_executados (tenant_id, ((metadata->>'agenda_id')))
where metadata->>'origem'='agenda_automatica';

create or replace function private.clinica_gerar_procedimento_ao_concluir_agenda()
returns trigger language plpgsql security invoker set search_path=''
as $func$
declare
 v_atendimento public.clinica_atendimentos%rowtype;
 v_mapeamento public.clinica_profissional_codigos_cobranca%rowtype;
 v_codigo text:=new.codigo_tuss_previsto;
 v_descricao text:=new.descricao_procedimento_previsto;
 v_vinculo uuid:=new.codigo_cobranca_vinculo_id;
 v_item_id uuid;
begin
 if new.status is distinct from 'atendido'
   or old.status is not distinct from 'atendido' then
   return new;
 end if;
 if new.procedimento_executado_id is not null then return new; end if;
 if new.profissional_id is null then return new; end if;

 -- Permite vincular um código depois de criar a agenda e antes da execução.
 if v_codigo is null then
   select m.* into v_mapeamento
   from public.clinica_profissional_codigos_cobranca m
   where m.tenant_id=new.tenant_id and m.profissional_id=new.profissional_id
     and m.tipo_agendamento=new.tipo and m.ativo=true
     and (m.convenio_id is null or m.convenio_id=new.convenio_id)
     and (m.unidade_id is null or m.unidade_id=new.unidade_id)
   order by (m.convenio_id is not null) desc,(m.unidade_id is not null) desc,m.updated_at desc
   limit 1;
   if not found then return new; end if;
   v_codigo:=v_mapeamento.codigo_tuss;
   v_descricao:=v_mapeamento.descricao;
   v_vinculo:=v_mapeamento.id;
   update public.clinica_agenda
      set codigo_cobranca_vinculo_id=v_vinculo,
          codigo_tuss_previsto=v_codigo,
          codigo_tabela_previsto='22',
          descricao_procedimento_previsto=v_descricao
    where id=new.id and tenant_id=new.tenant_id;
 end if;

 select a.* into v_atendimento
 from public.clinica_atendimentos a
 where a.tenant_id=new.tenant_id and a.agenda_id=new.id
 limit 1 for update;

 if not found then
   raise exception 'REALIZE_CHECKIN_ANTES_DE_CONCLUIR'
     using errcode='23514';
 end if;
 if v_atendimento.status in ('cancelado','encerrado','pronto_faturar') then
   raise exception 'ATENDIMENTO_JA_FECHADO_REVISAR_FATURAMENTO'
     using errcode='23514';
 end if;

 -- Se já existe lançamento manual igual, não replicar a cobrança.
 select p.id into v_item_id
 from public.clinica_procedimentos_executados p
 where p.tenant_id=new.tenant_id and p.atendimento_id=v_atendimento.id
   and p.codigo_tuss=v_codigo and p.status='executado'
 order by p.created_at limit 1;

 if v_item_id is null then
   insert into public.clinica_procedimentos_executados
   (tenant_id,atendimento_id,paciente_id,profissional_id,codigo_tabela,
    codigo_tuss,descricao,executado_em,quantidade,status,created_by,metadata)
   values (new.tenant_id,v_atendimento.id,new.paciente_id,new.profissional_id,'22',
     v_codigo,v_descricao,coalesce(new.atendido_em,now()),1,'executado',auth.uid(),
     jsonb_build_object('origem','agenda_automatica','agenda_id',new.id,
       'vinculo_cobranca_id',v_vinculo,'serie_id',new.serie_id))
   on conflict do nothing
   returning id into v_item_id;

   if v_item_id is null then
     select p.id into v_item_id from public.clinica_procedimentos_executados p
     where p.tenant_id=new.tenant_id
       and p.metadata->>'origem'='agenda_automatica'
       and p.metadata->>'agenda_id'=new.id::text
     limit 1;
   end if;
 end if;
 if v_item_id is not null then
   update public.clinica_agenda
      set procedimento_executado_id=v_item_id,updated_at=now()
    where id=new.id and tenant_id=new.tenant_id;
 end if;
 return new;
end
$func$;

drop trigger if exists trg_clinica_gerar_procedimento_ao_concluir on public.clinica_agenda;
create trigger trg_clinica_gerar_procedimento_ao_concluir
after update of status on public.clinica_agenda
for each row execute function private.clinica_gerar_procedimento_ao_concluir_agenda();

-- Várias datas independentes do mesmo mês, na mesma operação transacional.
create or replace function public.clinica_criar_agendamentos_multiplas_datas(
 p_tenant_id uuid,
 p_unidade_id uuid,
 p_paciente_id uuid,
 p_beneficiario_id uuid,
 p_profissional_id uuid,
 p_convenio_id uuid,
 p_datas jsonb,
 p_duracao_minutos integer,
 p_tipo text,
 p_observacao text,
 p_sala_id uuid default null
)
returns jsonb language plpgsql security invoker set search_path=''
as $func$
declare
 v_item text;
 v_inicio timestamptz;
 v_fim timestamptz;
 v_data_local date;
 v_mes text;
 v_timezone text:='America/Sao_Paulo';
 v_count int;
 v_serie uuid:=gen_random_uuid();
 v_row public.clinica_agenda%rowtype;
 v_rows jsonb:='[]'::jsonb;
 v_previas date[]:='{}';
begin
 if auth.uid() is null then
   raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501';
 end if;
 if jsonb_typeof(p_datas) <> 'array' then
   raise exception 'DATAS_AGENDA_INVALIDAS' using errcode='22023';
 end if;
 v_count:=jsonb_array_length(p_datas);
 if v_count < 2 or v_count > 31 then
   raise exception 'QUANTIDADE_DATAS_AGENDA_INVALIDA' using errcode='22023';
 end if;
 if p_duracao_minutos is null or p_duracao_minutos<5 or p_duracao_minutos>480 then
   raise exception 'DURACAO_AGENDA_INVALIDA' using errcode='22023';
 end if;
 select c.timezone into v_timezone
 from public.clinica_configuracoes c
 where c.tenant_id=p_tenant_id
   and (c.unidade_id=p_unidade_id or c.unidade_id is null)
 order by (c.unidade_id is not null) desc,c.updated_at desc
 limit 1;
 if v_timezone is null or not exists(
   select 1 from pg_catalog.pg_timezone_names t where t.name=v_timezone
 ) then v_timezone:='America/Sao_Paulo'; end if;

 for v_item in select value from jsonb_array_elements_text(p_datas) order by value loop
   begin
     v_inicio:=v_item::timestamptz;
   exception when others then
     raise exception 'DATA_AGENDAMENTO_INVALIDA' using errcode='22023';
   end;
   v_data_local:=(v_inicio at time zone v_timezone)::date;
   if v_mes is null then
     v_mes:=to_char(v_data_local,'YYYY-MM');
   elsif to_char(v_data_local,'YYYY-MM')<>v_mes then
     raise exception 'DATAS_DEVEM_SER_DO_MESMO_MES' using errcode='22023';
   end if;
   if v_data_local=any(v_previas) then
     raise exception 'DATA_AGENDAMENTO_DUPLICADA' using errcode='22023';
   end if;
   v_previas:=array_append(v_previas,v_data_local);
   v_fim:=v_inicio+make_interval(mins=>p_duracao_minutos);
   if p_sala_id is null then
     v_row:=public.clinica_criar_agendamento(
       p_tenant_id,p_unidade_id,p_paciente_id,p_beneficiario_id,
       p_profissional_id,p_convenio_id,v_inicio,v_fim,p_tipo,p_observacao);
   else
     v_row:=public.clinica_criar_agendamento_com_sala(
       p_tenant_id,p_unidade_id,p_paciente_id,p_beneficiario_id,
       p_profissional_id,p_convenio_id,v_inicio,v_fim,p_tipo,p_observacao,p_sala_id);
   end if;
   update public.clinica_agenda a set serie_id=v_serie
     where a.id=v_row.id and a.tenant_id=p_tenant_id returning a.* into v_row;
   v_rows:=v_rows||jsonb_build_array(to_jsonb(v_row));
 end loop;
 return jsonb_build_object('quantidade',v_count,'serie_id',v_serie,
   'mes',v_mes,'agendamentos',v_rows);
end
$func$;

revoke all on function public.clinica_criar_agendamentos_multiplas_datas(
 uuid,uuid,uuid,uuid,uuid,uuid,jsonb,integer,text,text,uuid) from public,anon;
grant execute on function public.clinica_criar_agendamentos_multiplas_datas(
 uuid,uuid,uuid,uuid,uuid,uuid,jsonb,integer,text,text,uuid) to authenticated;

comment on table public.clinica_profissional_codigos_cobranca is
 'Código TUSS de cobrança por profissional, tipo de agenda, convênio e unidade, sem associar CBO a procedimento por suposição.';
comment on column public.clinica_agenda.codigo_tuss_previsto is
 'Procedimento previsto; só é registrado como executado quando a sessão da agenda é concluída.';
