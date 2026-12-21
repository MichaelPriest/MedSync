-- Data-alvo interna, opcional, na trilha append-only já existente.
-- Escrita privilegiada confinada a esquema não exposto; os dois RPCs
-- preservam as verificações de identidade, responsável e concorrência.
create schema clinica_auditoria_privado;
revoke all on schema clinica_auditoria_privado from public,anon,authenticated;
grant usage on schema clinica_auditoria_privado to authenticated;
create function clinica_auditoria_privado.registrar_tratamento(
 p_tenant_id uuid,p_guia_id uuid,p_evento_esperado uuid,p_situacao text,p_responsavel_id uuid,p_justificativa text,p_prazo_ate date,p_preservar_prazo boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_actor public.profiles%rowtype; v_guia public.clinica_guias_tiss%rowtype; v_resp public.profiles%rowtype;
 v_ultimo public.clinica_guia_eventos%rowtype; v_admin boolean; v_novo uuid; v_just text; v_prazo_anterior date; v_prazo date;
begin
 select * into v_actor from public.profiles p where p.id=auth.uid() and p.tenant_id=p_tenant_id and coalesce(p.status,'ativo')='ativo';
 if not found then raise exception 'ACESSO_AUDITORIA_NEGADO' using errcode='42501'; end if;
 select * into v_guia from public.clinica_guias_tiss g where g.tenant_id=p_tenant_id and g.id=p_guia_id for update;
 if not found then raise exception 'GUIA_AUDITORIA_NAO_LOCALIZADA' using errcode='42501'; end if;
 if v_guia.status is null or v_guia.status not in ('rascunho','pendencia','pronta_envio') then raise exception 'GUIA_AUDITORIA_FECHADA'; end if;
 select * into v_ultimo from public.clinica_guia_eventos e where e.tenant_id=p_tenant_id and e.guia_id=p_guia_id and e.tipo='auditoria_pre_faturamento' order by e.created_at desc,e.id desc limit 1;
 v_admin:=coalesce(v_actor.role='admin_grupo',false) or coalesce(v_actor.is_tenant_admin,false);
 if not v_admin and (v_ultimo.dados->>'responsavel_id' is distinct from v_actor.id::text or p_responsavel_id is distinct from v_actor.id or
    (v_actor.unidade_id is not null and v_actor.unidade_id is distinct from v_guia.unidade_id)) then
   raise exception 'ACESSO_AUDITORIA_NEGADO' using errcode='42501';
 end if;
 if p_evento_esperado is distinct from v_ultimo.id then raise exception 'AUDITORIA_CONFLITO_ATUALIZE' using errcode='40001'; end if;
 v_prazo_anterior:=nullif(v_ultimo.dados->>'prazo_ate','')::date;
 v_prazo:=case when p_preservar_prazo is true then v_prazo_anterior else p_prazo_ate end;
 if not v_admin and v_prazo is distinct from v_prazo_anterior then
   raise exception 'PRAZO_AUDITORIA_REQUER_ADMIN' using errcode='42501';
 end if;
 if v_prazo is not null and (v_prazo<date '2000-01-01' or v_prazo>date '2100-12-31') then
   raise exception 'PRAZO_AUDITORIA_INVALIDO';
 end if;
 if p_situacao is null or p_situacao not in ('pendente','em_tratamento','aguardando','revisado') then raise exception 'SITUACAO_AUDITORIA_INVALIDA'; end if;
 v_just:=btrim(coalesce(p_justificativa,''));
 if char_length(v_just) not between 3 and 500 then raise exception 'JUSTIFICATIVA_AUDITORIA_INVALIDA'; end if;
 if p_responsavel_id is not null then
   select * into v_resp from public.profiles p where p.id=p_responsavel_id and p.tenant_id=p_tenant_id and coalesce(p.status,'ativo')='ativo'
    and (p.unidade_id is null or p.unidade_id=v_guia.unidade_id or p.role='admin_grupo' or p.is_tenant_admin is true);
   if not found then raise exception 'RESPONSAVEL_AUDITORIA_INVALIDO'; end if;
 elsif p_situacao<>'pendente' then raise exception 'RESPONSAVEL_AUDITORIA_OBRIGATORIO';
 end if;
 insert into public.clinica_guia_eventos(tenant_id,guia_id,atendimento_id,tipo,descricao,dados,created_by,created_at)
 values(p_tenant_id,p_guia_id,v_guia.atendimento_id,'auditoria_pre_faturamento','Tratamento de auditoria registrado',
   jsonb_build_object('situacao',p_situacao,'situacao_anterior',v_ultimo.dados->>'situacao','responsavel_id',p_responsavel_id,
   'responsavel_nome',case when p_responsavel_id is null then null else coalesce(nullif(btrim(v_resp.nome_completo),''),'Usuário sem nome') end,
   'autor_nome',coalesce(nullif(btrim(v_actor.nome_completo),''),'Usuário sem nome'),'justificativa',v_just,'prazo_ate',v_prazo,'prazo_anterior',v_prazo_anterior),
   v_actor.id,greatest(clock_timestamp(),v_ultimo.created_at+interval '1 microsecond'))
 returning id into v_novo;
 return v_novo;
end$$;

-- Clientes publicados antes desta migração preservam a data existente.
create or replace function public.clinica_registrar_tratamento_auditoria(
 p_tenant_id uuid,p_guia_id uuid,p_evento_esperado uuid,p_situacao text,p_responsavel_id uuid,p_justificativa text)
returns uuid language sql security invoker set search_path='' as $$
 select clinica_auditoria_privado.registrar_tratamento(p_tenant_id,p_guia_id,p_evento_esperado,p_situacao,p_responsavel_id,p_justificativa,null,true)
$$;
create function public.clinica_registrar_tratamento_auditoria_v2(
 p_tenant_id uuid,p_guia_id uuid,p_evento_esperado uuid,p_situacao text,p_responsavel_id uuid,p_justificativa text,p_prazo_ate date)
returns uuid language sql security invoker set search_path='' as $$
 select clinica_auditoria_privado.registrar_tratamento(p_tenant_id,p_guia_id,p_evento_esperado,p_situacao,p_responsavel_id,p_justificativa,p_prazo_ate,false)
$$;
-- A consulta anterior continua disponível. Reutiliza sua validação e RLS.
create function public.clinica_auditoria_tratamentos_resumo_v2(p_tenant_id uuid,p_guia_ids uuid[])
returns table(guia_id uuid,evento_id uuid,situacao text,responsavel_id uuid,responsavel_nome text,created_at timestamptz,prazo_ate text)
language sql stable security invoker set search_path='' as $$
 select r.guia_id,r.evento_id,r.situacao,r.responsavel_id,r.responsavel_nome,r.created_at,e.dados->>'prazo_ate'
 from public.clinica_auditoria_tratamentos_resumo(p_tenant_id,p_guia_ids) r
 join public.clinica_guia_eventos e on e.id=r.evento_id and e.tenant_id=p_tenant_id and e.guia_id=r.guia_id and e.tipo='auditoria_pre_faturamento'
$$;
revoke all on function clinica_auditoria_privado.registrar_tratamento(uuid,uuid,uuid,text,uuid,text,date,boolean) from public,anon,authenticated;
grant execute on function clinica_auditoria_privado.registrar_tratamento(uuid,uuid,uuid,text,uuid,text,date,boolean) to authenticated;
revoke all on function public.clinica_registrar_tratamento_auditoria_v2(uuid,uuid,uuid,text,uuid,text,date),public.clinica_auditoria_tratamentos_resumo_v2(uuid,uuid[]) from public,anon,authenticated;
grant execute on function public.clinica_registrar_tratamento_auditoria_v2(uuid,uuid,uuid,text,uuid,text,date),public.clinica_auditoria_tratamentos_resumo_v2(uuid,uuid[]) to authenticated;
