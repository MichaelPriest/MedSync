-- Acompanhamento operacional em trilha de eventos existente. Não altera
-- guias, autorização, valores, lotes, permissões de transmissão ou RLS.
create index if not exists clinica_guia_eventos_auditoria_tratamento_idx
 on public.clinica_guia_eventos(tenant_id,guia_id,created_at desc,id desc)
 where tipo='auditoria_pre_faturamento';

-- Resumo limitado aos IDs recebidos, em blocos de até 100. RLS existente.
create or replace function public.clinica_auditoria_tratamentos_resumo(p_tenant_id uuid,p_guia_ids uuid[])
returns table(guia_id uuid,evento_id uuid,situacao text,responsavel_id uuid,responsavel_nome text,created_at timestamptz)
language plpgsql stable security invoker set search_path='' as $$
begin
 if coalesce(cardinality(p_guia_ids),0) not between 1 and 100 then raise exception 'ESCOPO_AUDITORIA_INVALIDO'; end if;
 if not exists(select 1 from public.profiles p where p.id=auth.uid() and p.tenant_id=p_tenant_id and coalesce(p.status,'ativo')='ativo') then
   raise exception 'ACESSO_AUDITORIA_NEGADO' using errcode='42501';
 end if;
 return query select distinct on (e.guia_id) e.guia_id,e.id,e.dados->>'situacao',(e.dados->>'responsavel_id')::uuid,e.dados->>'responsavel_nome',e.created_at
 from public.clinica_guia_eventos e
 where e.tenant_id=p_tenant_id and e.guia_id=any(p_guia_ids) and e.tipo='auditoria_pre_faturamento'
 order by e.guia_id,e.created_at desc,e.id desc;
end$$;

-- Usa o mesmo escopo de leitura da trilha existente. Administrador do tenant
-- atribui; responsável ativo da unidade (ou perfil geral) trata a própria guia.
create or replace function public.clinica_auditoria_tratamento_contexto(p_tenant_id uuid,p_guia_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_actor public.profiles%rowtype; v_guia public.clinica_guias_tiss%rowtype;
 v_ultimo public.clinica_guia_eventos%rowtype; v_admin boolean; v_aberta boolean; v_candidatos jsonb; v_historico jsonb;
begin
 select * into v_actor from public.profiles p where p.id=auth.uid() and p.tenant_id=p_tenant_id and coalesce(p.status,'ativo')='ativo';
 if not found then raise exception 'ACESSO_AUDITORIA_NEGADO' using errcode='42501'; end if;
 select * into v_guia from public.clinica_guias_tiss g where g.tenant_id=p_tenant_id and g.id=p_guia_id;
 if not found then raise exception 'GUIA_AUDITORIA_NAO_LOCALIZADA' using errcode='42501'; end if;
 v_admin:=coalesce(v_actor.role='admin_grupo',false) or coalesce(v_actor.is_tenant_admin,false);
 v_aberta:=coalesce(v_guia.status in ('rascunho','pendencia','pronta_envio'),false);
 select * into v_ultimo from public.clinica_guia_eventos e where e.tenant_id=p_tenant_id and e.guia_id=p_guia_id and e.tipo='auditoria_pre_faturamento' order by e.created_at desc,e.id desc limit 1;
 select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'dados',r.dados,'created_at',r.created_at) order by r.created_at desc,r.id desc),'[]'::jsonb) into v_historico
 from (select e.id,e.dados,e.created_at from public.clinica_guia_eventos e where e.tenant_id=p_tenant_id and e.guia_id=p_guia_id and e.tipo='auditoria_pre_faturamento' order by e.created_at desc,e.id desc limit 50) r;
 v_candidatos:='[]'::jsonb;
 if v_admin and v_aberta then
   select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'nome',coalesce(nullif(btrim(p.nome_completo),''),'Usuário sem nome')) order by p.nome_completo,p.id),'[]'::jsonb) into v_candidatos
   from public.profiles p where p.tenant_id=p_tenant_id and coalesce(p.status,'ativo')='ativo'
    and (p.unidade_id is null or p.unidade_id=v_guia.unidade_id or p.role='admin_grupo' or p.is_tenant_admin is true);
 end if;
 return jsonb_build_object('pode_atribuir',v_admin and v_aberta,'pode_editar',v_aberta and (v_admin or
    (coalesce(v_ultimo.dados->>'responsavel_id'=v_actor.id::text,false) and (v_actor.unidade_id is null or v_actor.unidade_id=v_guia.unidade_id))),
    'atual',case when v_ultimo.id is null then null else jsonb_build_object('id',v_ultimo.id,'dados',v_ultimo.dados,'created_at',v_ultimo.created_at) end,
    'historico',v_historico,'candidatos',v_candidatos);
end$$;

-- Escrita exclusivamente via RPC. Bloqueia a linha da guia para serializar
-- eventos e usa a versão esperada para evitar sobrescrever revisão concorrente.
create or replace function public.clinica_registrar_tratamento_auditoria(
 p_tenant_id uuid,p_guia_id uuid,p_evento_esperado uuid,p_situacao text,p_responsavel_id uuid,p_justificativa text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_actor public.profiles%rowtype; v_guia public.clinica_guias_tiss%rowtype; v_resp public.profiles%rowtype;
 v_ultimo public.clinica_guia_eventos%rowtype; v_admin boolean; v_novo uuid; v_just text;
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
   'autor_nome',coalesce(nullif(btrim(v_actor.nome_completo),''),'Usuário sem nome'),'justificativa',v_just),
   v_actor.id,greatest(clock_timestamp(),v_ultimo.created_at+interval '1 microsecond'))
 returning id into v_novo;
 return v_novo;
end$$;

revoke all on function public.clinica_auditoria_tratamentos_resumo(uuid,uuid[]) from public,anon,authenticated;
revoke all on function public.clinica_auditoria_tratamento_contexto(uuid,uuid) from public,anon,authenticated;
revoke all on function public.clinica_registrar_tratamento_auditoria(uuid,uuid,uuid,text,uuid,text) from public,anon,authenticated;
grant execute on function public.clinica_auditoria_tratamentos_resumo(uuid,uuid[]) to authenticated;
grant execute on function public.clinica_auditoria_tratamento_contexto(uuid,uuid) to authenticated;
grant execute on function public.clinica_registrar_tratamento_auditoria(uuid,uuid,uuid,text,uuid,text) to authenticated;
