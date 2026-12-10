-- Supervisão de estagiários na Clínica e resolução regulatória TISS.
alter table public.clinica_profissionais add column if not exists supervisor_id uuid;
do $$ begin
 if not exists(select 1 from pg_constraint where conname='clinica_profissionais_supervisor_fk' and conrelid='public.clinica_profissionais'::regclass) then
  alter table public.clinica_profissionais add constraint clinica_profissionais_supervisor_fk foreign key(supervisor_id) references public.clinica_profissionais(id) on delete restrict;
 end if;
end $$;
create index if not exists clinica_profissionais_supervisor_idx on public.clinica_profissionais(tenant_id,supervisor_id) where supervisor_id is not null;

create or replace function public.clinica_profissional_tiss_efetivo(p_tenant_id uuid,p_profissional_id uuid,p_cbo text default null)
returns public.clinica_profissionais language plpgsql stable security invoker set search_path='' as $$
declare v_executor public.clinica_profissionais%rowtype; v_supervisor public.clinica_profissionais%rowtype; v_especialidade jsonb; v_cbo text;
begin
 if p_profissional_id is null then return null; end if;
 select * into v_executor from public.clinica_profissionais where id=p_profissional_id and tenant_id=p_tenant_id;
 if not found then return null; end if;
 if v_executor.supervisor_id is null then return v_executor; end if;
 select * into v_supervisor from public.clinica_profissionais where id=v_executor.supervisor_id and tenant_id=p_tenant_id and ativo=true and supervisor_id is null and habilitado_tiss=true;
 if not found or nullif(btrim(coalesce(v_supervisor.codigo_conselho_ans,'')),'') is null or nullif(btrim(coalesce(v_supervisor.numero_conselho,'')),'') is null or nullif(btrim(coalesce(v_supervisor.uf_conselho,'')),'') is null or (nullif(btrim(coalesce(v_supervisor.codigo_prestador,'')),'') is null and length(regexp_replace(coalesce(v_supervisor.cpf,''),'[^0-9]','','g'))<>11) then
  raise exception 'ESTAGIARIO_SEM_SUPERVISOR_TISS' using errcode='23514',hint='Vincule um supervisor ativo, não estagiário e habilitado para TISS.';
 end if;
 v_cbo:=coalesce(nullif(btrim(p_cbo),''),nullif(btrim(v_executor.cbo),''),nullif(btrim(v_supervisor.cbo),''));
 if v_supervisor.cbo is distinct from v_cbo then
  select e into v_especialidade from jsonb_array_elements(coalesce(v_supervisor.especialidades_adicionais,'[]'::jsonb)) e where e->>'cbo'=v_cbo limit 1;
  if v_especialidade is null then raise exception 'SUPERVISOR_SEM_CBO_COMPATIVEL' using errcode='23514',hint='O supervisor precisa ter a mesma CBO do atendimento cadastrada como principal ou adicional.'; end if;
  v_supervisor.cbo:=v_especialidade->>'cbo';
  v_supervisor.especialidade:=coalesce(v_especialidade->>'especialidade',v_supervisor.especialidade);
  v_supervisor.conselho:=v_especialidade->>'conselho';
  v_supervisor.codigo_conselho_ans:=v_especialidade->>'codigo_conselho_ans';
  v_supervisor.numero_conselho:=v_especialidade->>'numero_conselho';
  v_supervisor.uf_conselho:=v_especialidade->>'uf_conselho';
 end if;
 if nullif(btrim(coalesce(v_supervisor.codigo_conselho_ans,'')),'') is null or nullif(btrim(coalesce(v_supervisor.numero_conselho,'')),'') is null or nullif(btrim(coalesce(v_supervisor.uf_conselho,'')),'') is null or nullif(btrim(coalesce(v_supervisor.cbo,'')),'') is null then
  raise exception 'SUPERVISOR_SEM_REGISTRO_PARA_CBO' using errcode='23514';
 end if;
 return v_supervisor;
end $$;
revoke all on function public.clinica_profissional_tiss_efetivo(uuid,uuid,text) from public,anon;
grant execute on function public.clinica_profissional_tiss_efetivo(uuid,uuid,text) to authenticated,service_role;

create or replace function public.validar_supervisor_estagiario_clinica() returns trigger language plpgsql security definer set search_path='' as $$
declare v_supervisor public.clinica_profissionais%rowtype; v_tem_cbo boolean;
begin
 if tg_op='UPDATE'
    and (new.tenant_id is distinct from old.tenant_id or new.ativo is distinct from old.ativo or new.habilitado_tiss is distinct from old.habilitado_tiss)
    and exists(select 1 from public.clinica_profissionais e where e.tenant_id=old.tenant_id and e.supervisor_id=old.id)
    and (new.tenant_id is distinct from old.tenant_id or new.ativo=false or new.habilitado_tiss=false) then
  raise exception 'SUPERVISOR_VINCULADO_A_ESTAGIARIOS' using errcode='23514',hint='Reatribua os estagiários antes de inativar, desabilitar TISS ou transferir o supervisor.';
 end if;
 if new.supervisor_id is not null and exists(select 1 from public.clinica_profissionais e where e.tenant_id=new.tenant_id and e.supervisor_id=new.id) then raise exception 'SUPERVISOR_COM_ESTAGIARIOS_NAO_PODE_SER_ESTAGIARIO' using errcode='23514'; end if;
 if new.supervisor_id is null then return new; end if;
 if new.supervisor_id=new.id then raise exception 'ESTAGIARIO_NAO_PODE_SER_PROPRIO_SUPERVISOR' using errcode='23514'; end if;
 select * into v_supervisor from public.clinica_profissionais where id=new.supervisor_id and tenant_id=new.tenant_id and ativo=true and supervisor_id is null and habilitado_tiss=true;
 if not found or nullif(btrim(coalesce(v_supervisor.codigo_conselho_ans,'')),'') is null or nullif(btrim(coalesce(v_supervisor.numero_conselho,'')),'') is null or nullif(btrim(coalesce(v_supervisor.uf_conselho,'')),'') is null or (nullif(btrim(coalesce(v_supervisor.codigo_prestador,'')),'') is null and length(regexp_replace(coalesce(v_supervisor.cpf,''),'[^0-9]','','g'))<>11) then raise exception 'SUPERVISOR_INVALIDO_OU_SEM_HABILITACAO_TISS' using errcode='23514'; end if;
 if nullif(btrim(coalesce(new.cbo,'')),'') is not null then
  v_tem_cbo:=v_supervisor.cbo=new.cbo or exists(select 1 from jsonb_array_elements(coalesce(v_supervisor.especialidades_adicionais,'[]'::jsonb)) e where e->>'cbo'=new.cbo and nullif(btrim(coalesce(e->>'codigo_conselho_ans','')),'') is not null and nullif(btrim(coalesce(e->>'numero_conselho','')),'') is not null and nullif(btrim(coalesce(e->>'uf_conselho','')),'') is not null);
  if not coalesce(v_tem_cbo,false) then raise exception 'SUPERVISOR_SEM_CBO_COMPATIVEL' using errcode='23514',hint='Cadastre no supervisor a CBO e o conselho correspondentes ao atendimento do estagiário.'; end if;
 end if;
 return new;
end $$;
revoke all on function public.validar_supervisor_estagiario_clinica() from public,anon,authenticated;
drop trigger if exists trg_clinica_profissional_supervisor_estagiario on public.clinica_profissionais;
create trigger trg_clinica_profissional_supervisor_estagiario before insert or update of tenant_id,supervisor_id,cbo,ativo,habilitado_tiss on public.clinica_profissionais for each row execute function public.validar_supervisor_estagiario_clinica();

do $$ declare v_def text; v_old text; v_new text;
begin
 v_old:=$old$select * into v_profissional
      from public.clinica_profissionais
     where id = v_atendimento.profissional_id
       and tenant_id = p_tenant_id;$old$;
 v_new:=$new$select * into v_profissional
      from public.clinica_profissional_tiss_efetivo(p_tenant_id,v_atendimento.profissional_id,coalesce(nullif(v_atendimento.metadata #>> '{especialidade_atendimento,cbo}',''),nullif(v_atendimento.metadata->>'cbo_atendimento','')));$new$;
 v_def:=pg_get_functiondef('public.clinica_prontidao_antiglosa_ambulatorial(uuid,uuid)'::regprocedure);
 if position(v_old in v_def)>0 then execute replace(v_def,v_old,v_new); elsif position('clinica_profissional_tiss_efetivo' in v_def)=0 then raise exception 'Não foi possível atualizar a resolução de supervisor na prontidão TISS.'; end if;
 v_old:=$old$select * into v_profissional
      from public.clinica_profissionais
     where id = new.profissional_id and tenant_id = new.tenant_id;$old$;
 v_new:=$new$select * into v_profissional
      from public.clinica_profissional_tiss_efetivo(new.tenant_id,new.profissional_id,coalesce(nullif(v_atendimento.metadata #>> '{especialidade_atendimento,cbo}',''),nullif(v_atendimento.metadata->>'cbo_atendimento','')));$new$;
 v_def:=pg_get_functiondef('public.clinica_capturar_snapshot_regulatorio_guia()'::regprocedure);
 if position(v_old in v_def)>0 then execute replace(v_def,v_old,v_new); elsif position('clinica_profissional_tiss_efetivo' in v_def)=0 then raise exception 'Não foi possível atualizar o snapshot regulatório do supervisor.'; end if;
end $$;

do $$ declare v_def text;
begin
 v_def:=pg_get_viewdef('public.clinica_tiss_prontidao_cadastros'::regclass,true);
 if position('clinica_profissional_tiss_efetivo' in v_def)=0 then
  v_def:=replace(v_def,'p.habilitado_tiss','coalesce(ep.habilitado_tiss,p.habilitado_tiss)');
  v_def:=replace(v_def,'p.cbo','coalesce(ep.cbo,p.cbo)');
  v_def:=replace(v_def,'p.codigo_conselho_ans','coalesce(ep.codigo_conselho_ans,p.codigo_conselho_ans)');
  v_def:=replace(v_def,'p.numero_conselho','coalesce(ep.numero_conselho,p.numero_conselho)');
  v_def:=replace(v_def,'p.uf_conselho','coalesce(ep.uf_conselho,p.uf_conselho)');
  v_def:=replace(v_def,'FROM clinica_profissionais p;','FROM clinica_profissionais p LEFT JOIN LATERAL (SELECT (public.clinica_profissional_tiss_efetivo(p.tenant_id,p.id,p.cbo)).*) ep ON true;');
  if position('clinica_profissional_tiss_efetivo' in v_def)=0 then raise exception 'Não foi possível atualizar a visão de prontidão TISS.'; end if;
  execute 'create or replace view public.clinica_tiss_prontidao_cadastros as '||v_def;
 end if;
end $$;

comment on column public.clinica_profissionais.supervisor_id is 'Supervisor profissional habilitado vinculado ao cadastro de estagiário. O executor permanece identificado nos registros clínicos; o supervisor fornece a identificação regulatória TISS.';
