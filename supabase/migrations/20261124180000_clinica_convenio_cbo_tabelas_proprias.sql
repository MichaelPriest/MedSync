-- Cobrança por convênio, unidade opcional, CBO e procedimento; sem suposição de TISS 22.
alter table public.clinica_convenio_cbo_codigos
 add column if not exists unidade_id uuid references public.unidades(id) on delete cascade;

alter table public.clinica_convenio_cbo_codigos
 drop constraint if exists clinica_convenio_cbo_codigos_codigo_tabela_check;
alter table public.clinica_convenio_cbo_codigos
 add constraint clinica_convenio_cbo_codigos_codigo_tabela_check
 check (codigo_tabela ~ '^[0-9]{2}$');

alter table public.clinica_procedimentos_executados
 drop constraint if exists clinica_procedimentos_executados_codigo_tabela_check;
alter table public.clinica_procedimentos_executados
 add constraint clinica_procedimentos_executados_codigo_tabela_check
 check (codigo_tabela ~ '^[0-9]{2}$');

drop index if exists public.clinica_convenio_cbo_ativo_uk;
create unique index clinica_convenio_cbo_ativo_uk
 on public.clinica_convenio_cbo_codigos
 (tenant_id,convenio_id,coalesce(unidade_id,'00000000-0000-0000-0000-000000000000'::uuid),
  cbo,tipo_agendamento,codigo_tabela,codigo_tuss) where ativo=true;
create index if not exists clinica_convenio_cbo_por_unidade_idx
 on public.clinica_convenio_cbo_codigos(tenant_id,convenio_id,unidade_id,cbo,tipo_agendamento,ativo);

create or replace function private.clinica_validar_convenio_cbo()
returns trigger language plpgsql security invoker set search_path=''
as $body$
begin
 if not exists (select 1 from public.convenios c
  where c.id=new.convenio_id and c.tenant_id=new.tenant_id) then
  raise exception 'CONVENIO_CBO_TENANT_INVALIDO' using errcode='23514';
 end if;
 if new.unidade_id is not null and not exists
  (select 1 from public.unidades u where u.id=new.unidade_id and u.tenant_id=new.tenant_id) then
  raise exception 'UNIDADE_CBO_TENANT_INVALIDA' using errcode='23514';
 end if;
 if not exists (select 1 from public.ans_fhir_dominios_ativos d
  where d.tabela=24 and d.codigo=new.cbo) then
  raise exception 'CBO_NAO_CADASTRADO_TUSS_24' using errcode='23514';
 end if;
 new.updated_at:=now();
 return new;
end
$body$;
create or replace function private.clinica_codigo_agenda()
returns trigger language plpgsql security invoker set search_path=''
as $body$
declare
 v_mapa public.clinica_convenio_cbo_codigos%rowtype;
 v_cbo text;
 v_selecionado uuid:=new.codigo_convenio_cbo_id;
 v_quantidade integer;
begin
 new.codigo_cobranca_vinculo_id:=null;
 new.codigo_convenio_cbo_id:=null;
 new.codigo_tuss_previsto:=null;
 new.codigo_tabela_previsto:=null;
 new.descricao_procedimento_previsto:=null;
 if new.convenio_id is null or new.profissional_id is null then return new; end if;
 select p.cbo into v_cbo from public.clinica_profissionais p
 where p.id=new.profissional_id and p.tenant_id=new.tenant_id and p.ativo=true;
 if v_cbo is null then return new; end if;

 if v_selecionado is not null then
   select m.* into v_mapa from public.clinica_convenio_cbo_codigos m
   where m.id=v_selecionado and m.tenant_id=new.tenant_id and m.convenio_id=new.convenio_id
     and m.cbo=v_cbo and m.tipo_agendamento=new.tipo and m.ativo=true
     and (m.unidade_id is null or m.unidade_id=new.unidade_id);
   if not found then
     raise exception 'REGRA_CBO_NAO_COMPATIVEL_COM_CONVENIO_UNIDADE_PROFISSIONAL'
       using errcode='22023';
   end if;
 else
   select count(*) into v_quantidade from public.clinica_convenio_cbo_codigos m
   where m.tenant_id=new.tenant_id and m.convenio_id=new.convenio_id and m.cbo=v_cbo
     and m.tipo_agendamento=new.tipo and m.ativo=true
     and (m.unidade_id is null or m.unidade_id=new.unidade_id);
   if v_quantidade=1 then
     select m.* into v_mapa from public.clinica_convenio_cbo_codigos m
     where m.tenant_id=new.tenant_id and m.convenio_id=new.convenio_id and m.cbo=v_cbo
       and m.tipo_agendamento=new.tipo and m.ativo=true
       and (m.unidade_id is null or m.unidade_id=new.unidade_id) limit 1;
   else
     return new;
   end if;
 end if;
 new.codigo_convenio_cbo_id:=v_mapa.id;
 new.codigo_tuss_previsto:=v_mapa.codigo_tuss;
 new.codigo_tabela_previsto:=v_mapa.codigo_tabela;
 new.descricao_procedimento_previsto:=v_mapa.descricao;
 return new;
end
$body$;
-- Seleção explícita de procedimento validada no próprio banco.
drop trigger if exists trg_clinica_codigo_agenda on public.clinica_agenda;
create trigger trg_clinica_codigo_agenda
 before insert or update of profissional_id,convenio_id,unidade_id,tipo,codigo_convenio_cbo_id
 on public.clinica_agenda for each row execute function private.clinica_codigo_agenda();
CREATE OR REPLACE FUNCTION private.clinica_gerar_procedimento_ao_concluir_agenda()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 v_atendimento public.clinica_atendimentos%rowtype;
 v_mapa public.clinica_convenio_cbo_codigos%rowtype;
 v_cbo text;
 v_codigo text:=new.codigo_tuss_previsto;
 v_descricao text:=new.descricao_procedimento_previsto;
 v_vinculo uuid:=new.codigo_convenio_cbo_id;
 v_item_id uuid;
 v_tabela text:=coalesce(new.codigo_tabela_previsto,'22');
 v_candidatos integer;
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
  select count(*) into v_candidatos from public.clinica_convenio_cbo_codigos m
  where m.tenant_id=new.tenant_id and m.convenio_id=new.convenio_id
    and m.cbo=v_cbo and m.tipo_agendamento=new.tipo and m.ativo=true
    and (m.unidade_id=new.unidade_id or m.unidade_id is null);
  if v_candidatos > 1 then
    raise exception 'PROCEDIMENTO_CBO_AMBIGUO_SELECAO_OBRIGATORIA' using errcode='22023';
  end if;
  if v_candidatos = 0 then return new; end if;
  select m.* into v_mapa from public.clinica_convenio_cbo_codigos m
  where m.tenant_id=new.tenant_id and m.convenio_id=new.convenio_id
    and m.cbo=v_cbo and m.tipo_agendamento=new.tipo and m.ativo=true
    and (m.unidade_id=new.unidade_id or m.unidade_id is null) limit 1;
  v_codigo:=v_mapa.codigo_tuss;
  v_descricao:=v_mapa.descricao;
  v_vinculo:=v_mapa.id;
  v_tabela:=v_mapa.codigo_tabela;
  update public.clinica_agenda a
   set codigo_convenio_cbo_id=v_vinculo,
       codigo_cobranca_vinculo_id=null,
       codigo_tuss_previsto=v_codigo,
       codigo_tabela_previsto=v_tabela,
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
   and p.codigo_tabela=v_tabela and p.codigo_tuss=v_codigo and p.status='executado'
 order by p.created_at limit 1;
 if v_item_id is null then
  -- A execução faturável usa exclusivamente a janela agendada, não a hora
  -- de conclusão/check-in nem o relógio do servidor.
  if new.fim is null or new.fim <= new.inicio then
    raise exception 'AGENDAMENTO_SEM_HORARIO_FINAL_VALIDO_PARA_LANCAMENTO'
      using errcode='22023';
  end if;
  insert into public.clinica_procedimentos_executados
    (tenant_id,atendimento_id,paciente_id,profissional_id,codigo_tabela,
     codigo_tuss,descricao,executado_em,fim_em,quantidade,status,created_by,metadata)
  values
    (new.tenant_id,v_atendimento.id,new.paciente_id,new.profissional_id,v_tabela,
     v_codigo,v_descricao,new.inicio,new.fim,1,'executado',auth.uid(),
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
$function$;
