-- Gestão segura de autorizações na Central do Paciente.
-- Operações críticas são executadas no banco, com escopo de tenant e guardrails assistenciais/financeiros.

create table if not exists public.clinica_autorizacoes_eventos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  paciente_id uuid not null,
  autorizacao_id uuid not null,
  tipo text not null check (tipo in ('tiss_atualizada','tiss_cancelada','tiss_excluida','previa_excluida')),
  justificativa text not null default '',
  dados_antes jsonb not null default '{}'::jsonb,
  dados_depois jsonb not null default '{}'::jsonb,
  actor_id uuid not null,
  created_at timestamptz not null default now()
);
create index if not exists clinica_aut_eventos_scope
  on public.clinica_autorizacoes_eventos(tenant_id,paciente_id,created_at desc);
alter table public.clinica_autorizacoes_eventos enable row level security;
revoke all on public.clinica_autorizacoes_eventos from public, anon, authenticated;
grant select on public.clinica_autorizacoes_eventos to authenticated;
create policy clinica_aut_eventos_select on public.clinica_autorizacoes_eventos
for select to authenticated using (
  exists(select 1 from public.profiles p where p.id=(select auth.uid())
    and p.tenant_id=clinica_autorizacoes_eventos.tenant_id
    and coalesce(p.status,'ativo')='ativo'
    and (p.role='admin_grupo' or p.is_tenant_admin is true))
);

create or replace function public.clinica_gerenciar_autorizacao_tiss(
  p_tenant_id uuid,
  p_autorizacao_id uuid,
  p_acao text,
  p_dados jsonb default '{}'::jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_auth public.clinica_autorizacoes_tiss%rowtype;
  v_before jsonb;
  v_after jsonb;
  v_item jsonb;
  v_id uuid;
  v_count integer := 0;
  v_reason text := nullif(btrim(coalesce(p_dados->>'justificativa','')),'');
  v_paciente_id uuid;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles p
    where p.id=auth.uid() and p.tenant_id=p_tenant_id
      and coalesce(p.status,'ativo')='ativo'
      and (p.role='admin_grupo' or p.is_tenant_admin is true)
  ) then
    raise exception 'ACESSO_RESTRITO_GESTAO_AUTORIZACAO' using errcode='42501';
  end if;

  select a.* into v_auth
  from public.clinica_autorizacoes_tiss a
  where a.id=p_autorizacao_id and a.tenant_id=p_tenant_id
  for update;
  if not found then raise exception 'AUTORIZACAO_NAO_LOCALIZADA'; end if;

  if not exists (
    select 1 from public.clinica_atendimentos atd
    where atd.id=v_auth.atendimento_id and atd.tenant_id=p_tenant_id
  ) then raise exception 'ATENDIMENTO_FORA_DO_TENANT' using errcode='42501'; end if;

  select atd.paciente_id into v_paciente_id from public.clinica_atendimentos atd where atd.id=v_auth.atendimento_id and atd.tenant_id=p_tenant_id;
  v_before:=to_jsonb(v_auth);

  if p_acao='atualizar' then
    if v_auth.status not in ('autorizada','parcial') then
      raise exception 'AUTORIZACAO_ENCERRADA_NAO_PERMITE_EDICAO';
    end if;
    update public.clinica_autorizacoes_tiss
    set numero_guia_operadora=case when p_dados ? 'numero_guia_operadora' then nullif(btrim(p_dados->>'numero_guia_operadora'),'') else numero_guia_operadora end,
        senha_autorizacao=case when p_dados ? 'senha_autorizacao' then nullif(btrim(p_dados->>'senha_autorizacao'),'') else senha_autorizacao end,
        validade_senha=case when p_dados ? 'validade_senha' then nullif(p_dados->>'validade_senha','')::date else validade_senha end,
        cobertura_inicio=case when p_dados ? 'cobertura_inicio' then nullif(p_dados->>'cobertura_inicio','')::date else cobertura_inicio end,
        cobertura_fim=case when p_dados ? 'cobertura_fim' then nullif(p_dados->>'cobertura_fim','')::date else cobertura_fim end,
        updated_at=now()
    where id=p_autorizacao_id and tenant_id=p_tenant_id
    returning * into v_auth;

    if v_auth.cobertura_inicio is not null and v_auth.cobertura_fim is not null
       and v_auth.cobertura_inicio>v_auth.cobertura_fim then
      raise exception 'PERIODO_COBERTURA_INVALIDO';
    end if;

    if jsonb_typeof(p_dados->'itens')='array' then
      for v_item in select value from jsonb_array_elements(p_dados->'itens') loop
        v_id:=nullif(v_item->>'id','')::uuid;
        if v_id is null then raise exception 'ITEM_AUTORIZACAO_INVALIDO'; end if;
        if v_item ? 'status' and v_item->>'status' not in ('pendente','autorizado','parcial','negado','cancelado') then raise exception 'STATUS_ITEM_AUTORIZACAO_INVALIDO'; end if;
        if v_item ? 'quantidade_autorizada' and (v_item->>'quantidade_autorizada')::numeric < 0 then raise exception 'QUANTIDADE_AUTORIZADA_INVALIDA'; end if;
        update public.clinica_autorizacao_itens ai
        set quantidade_autorizada=case when v_item ? 'quantidade_autorizada' then (v_item->>'quantidade_autorizada')::numeric else ai.quantidade_autorizada end,
            validade_ate=case when v_item ? 'validade_ate' then nullif(v_item->>'validade_ate','')::date else ai.validade_ate end,
            status=case when v_item ? 'status' then v_item->>'status' else ai.status end,
            descricao=case when v_item ? 'descricao' then left(btrim(v_item->>'descricao'),500) else ai.descricao end,
            updated_at=now()
        where ai.id=v_id and ai.tenant_id=p_tenant_id and ai.autorizacao_id=p_autorizacao_id;
        get diagnostics v_count=row_count;
        if v_count<>1 then raise exception 'ITEM_NAO_PERTENCE_A_AUTORIZACAO'; end if;
        if exists(select 1 from public.clinica_autorizacao_itens ai where ai.id=v_id and ai.quantidade_autorizada<ai.quantidade_utilizada) then raise exception 'QUANTIDADE_AUTORIZADA_MENOR_QUE_UTILIZADA'; end if;
        if exists(select 1 from public.clinica_autorizacao_itens ai where ai.id=v_id and ai.quantidade_utilizada>0 and ai.status not in ('autorizado','parcial')) then raise exception 'ITEM_COM_CONSUMO_NAO_PODE_PERDER_STATUS_AUTORIZADO'; end if;
      end loop;
    end if;
    select to_jsonb(a) into v_after from public.clinica_autorizacoes_tiss a where a.id=p_autorizacao_id and a.tenant_id=p_tenant_id;
    insert into public.clinica_autorizacoes_eventos(tenant_id,paciente_id,autorizacao_id,tipo,justificativa,dados_antes,dados_depois,actor_id)
    values(p_tenant_id,v_paciente_id,p_autorizacao_id,'tiss_atualizada',coalesce(v_reason,''),v_before,v_after,auth.uid());
    return jsonb_build_object('ok',true,'acao',p_acao,'autorizacao',v_after);

  elsif p_acao='cancelar' then
    if v_reason is null then raise exception 'JUSTIFICATIVA_OBRIGATORIA'; end if;
    if v_auth.status not in ('autorizada','parcial') then raise exception 'AUTORIZACAO_JA_ENCERRADA'; end if;
    if exists(select 1 from public.clinica_autorizacao_itens ai where ai.tenant_id=p_tenant_id and ai.autorizacao_id=p_autorizacao_id and ai.quantidade_utilizada>0)
      or exists(select 1 from public.clinica_autorizacao_itens ai where ai.tenant_id=p_tenant_id and ai.autorizacao_id=p_autorizacao_id and private.clinica_reservas_autorizacao_sessao(p_tenant_id,ai.id)>0)
      or exists(select 1 from public.clinica_guias_tiss g where g.tenant_id=p_tenant_id and g.autorizacao_id=p_autorizacao_id)
      or exists(select 1 from public.clinica_autorizacoes_previas p where p.tenant_id=p_tenant_id and p.autorizacao_tiss_id=p_autorizacao_id and p.status='vinculada') then
      raise exception 'AUTORIZACAO_COM_MOVIMENTACAO_NAO_PODE_CANCELAR' using errcode='23514';
    end if;
    update public.clinica_autorizacoes_tiss set status='cancelada',updated_at=now()
    where id=p_autorizacao_id and tenant_id=p_tenant_id returning * into v_auth;
    update public.clinica_autorizacao_itens set status='cancelado',updated_at=now()
    where tenant_id=p_tenant_id and autorizacao_id=p_autorizacao_id and quantidade_utilizada=0;
    insert into public.clinica_autorizacoes_eventos(tenant_id,paciente_id,autorizacao_id,tipo,justificativa,dados_antes,dados_depois,actor_id)
    values(p_tenant_id,v_paciente_id,p_autorizacao_id,'tiss_cancelada',v_reason,v_before,to_jsonb(v_auth),auth.uid());
    return jsonb_build_object('ok',true,'acao',p_acao);

  elsif p_acao='excluir' then
    if v_reason is null then raise exception 'JUSTIFICATIVA_OBRIGATORIA'; end if;
    if exists(select 1 from public.clinica_autorizacao_itens ai where ai.tenant_id=p_tenant_id and ai.autorizacao_id=p_autorizacao_id)
      or exists(select 1 from public.clinica_guias_tiss g where g.tenant_id=p_tenant_id and g.autorizacao_id=p_autorizacao_id)
      or exists(select 1 from public.clinica_autorizacoes_previas p where p.tenant_id=p_tenant_id and p.autorizacao_tiss_id=p_autorizacao_id)
      or exists(select 1 from public.clinica_agenda ag join public.clinica_autorizacao_itens ai on ai.id=ag.autorizacao_item_compartilhado_id and ai.tenant_id=ag.tenant_id where ai.autorizacao_id=p_autorizacao_id and ag.tenant_id=p_tenant_id)
      or exists(select 1 from public.clinica_financeiro_titulos f where f.tenant_id=p_tenant_id and f.guia_id in (select g.id from public.clinica_guias_tiss g where g.tenant_id=p_tenant_id and g.autorizacao_id=p_autorizacao_id)) then
      raise exception 'AUTORIZACAO_POSSUI_VINCULOS_NAO_PODE_EXCLUIR' using errcode='23514';
    end if;
    insert into public.clinica_autorizacoes_eventos(tenant_id,paciente_id,autorizacao_id,tipo,justificativa,dados_antes,dados_depois,actor_id)
    values(p_tenant_id,v_paciente_id,p_autorizacao_id,'tiss_excluida',v_reason,v_before,'{}'::jsonb,auth.uid());
    delete from public.clinica_autorizacoes_tiss where id=p_autorizacao_id and tenant_id=p_tenant_id;
    return jsonb_build_object('ok',true,'acao',p_acao);
  else
    raise exception 'ACAO_AUTORIZACAO_INVALIDA';
  end if;
end;
$$;

revoke all on function public.clinica_gerenciar_autorizacao_tiss(uuid,uuid,text,jsonb) from public,anon;
grant execute on function public.clinica_gerenciar_autorizacao_tiss(uuid,uuid,text,jsonb) to authenticated;

create or replace function public.clinica_excluir_rascunho_autorizacao_previa(
  p_tenant_id uuid,
  p_autorizacao_previa_id uuid,
  p_justificativa text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v public.clinica_autorizacoes_previas%rowtype;
begin
  if auth.uid() is null or not exists(
    select 1 from public.profiles p where p.id=auth.uid() and p.tenant_id=p_tenant_id
      and coalesce(p.status,'ativo')='ativo' and (p.role='admin_grupo' or p.is_tenant_admin is true)
  ) then raise exception 'ACESSO_RESTRITO_GESTAO_AUTORIZACAO' using errcode='42501'; end if;
  select * into v from public.clinica_autorizacoes_previas
  where id=p_autorizacao_previa_id and tenant_id=p_tenant_id for update;
  if not found then raise exception 'AUTORIZACAO_PREVIA_NAO_LOCALIZADA'; end if;
  if v.status<>'rascunho' or exists(select 1 from public.clinica_autorizacoes_previas z where z.anterior_id=v.id)
    or exists(select 1 from public.clinica_autorizacoes_previas z where z.renovacao_de_id=v.id)
    or v.autorizacao_tiss_id is not null then
    raise exception 'SOMENTE_RASCUNHO_SEM_VINCULOS_PODE_SER_EXCLUIDO' using errcode='23514';
  end if;
  if nullif(btrim(coalesce(p_justificativa,'')),'') is null then raise exception 'JUSTIFICATIVA_OBRIGATORIA'; end if;
  insert into public.clinica_autorizacoes_eventos(tenant_id,paciente_id,autorizacao_id,tipo,justificativa,dados_antes,dados_depois,actor_id)
  values(p_tenant_id,v.paciente_id,v.id,'previa_excluida',btrim(p_justificativa),to_jsonb(v),'{}'::jsonb,auth.uid());
  delete from public.clinica_autorizacoes_previas where id=v.id and tenant_id=p_tenant_id;
  return jsonb_build_object('ok',true);
end;
$$;
revoke all on function public.clinica_excluir_rascunho_autorizacao_previa(uuid,uuid,text) from public,anon;
grant execute on function public.clinica_excluir_rascunho_autorizacao_previa(uuid,uuid,text) to authenticated;
