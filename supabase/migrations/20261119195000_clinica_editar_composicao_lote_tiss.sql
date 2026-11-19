-- Permite revisar guias em lotes TISS ainda nao enviados.
-- Lotes cancelados, enviados e protocolados sao historicos imutaveis;
-- use um novo lote para refazer sua composicao.
create or replace function public.clinica_atualizar_guias_lote_tiss(
  p_lote_id uuid,
  p_guia_ids uuid[],
  p_descricao text default null
)
returns public.clinica_lotes_tiss
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_tenant uuid;
  v_lote public.clinica_lotes_tiss%rowtype;
  v_ids uuid[];
  v_antigas uuid[];
  v_todas uuid[];
  v_count integer;
  v_valor numeric(14,2);
  v_simulacao boolean;
  v_descricao text;
begin
  select p.tenant_id into v_tenant
    from public.profiles p
   where p.id = (select auth.uid())
     and coalesce(p.status,'ativo') = 'ativo'
   limit 1;
  if v_tenant is null then
    raise exception 'USUARIO_SEM_ORGANIZACAO_ATIVA' using errcode='42501';
  end if;

  select * into v_lote
    from public.clinica_lotes_tiss l
   where l.id=p_lote_id and l.tenant_id=v_tenant
   for update;
  if not found then raise exception 'LOTE_TISS_NAO_ENCONTRADO' using errcode='P0002'; end if;

  if v_lote.status not in ('rascunho','pronto_envio')
     or v_lote.protocolo is not null
     or v_lote.data_envio is not null
     or v_lote.portal_enviado_em is not null
     or v_lote.portal_protocolo_registrado_em is not null
  then
    raise exception 'LOTE_NAO_EDITAVEL: utilize Refazer lote para historicos cancelados e enviados.'
      using errcode='23514';
  end if;

  v_ids := array(
    select distinct u.guia_id
    from unnest(coalesce(p_guia_ids, array[]::uuid[])) as u(guia_id)
    where u.guia_id is not null order by u.guia_id
  );
  v_count := coalesce(cardinality(v_ids),0);
  if v_count not between 1 and 100 then
    raise exception 'Informe de 1 a 100 guias para editar o lote.'
      using errcode='22023';
  end if;

  select array_agg(lg.guia_id order by lg.guia_id)
    into v_antigas
    from public.clinica_lote_guias lg
   where lg.lote_id=v_lote.id and lg.tenant_id=v_tenant;

  v_todas := array(
    select distinct x from unnest(coalesce(v_antigas,array[]::uuid[]) || v_ids) as t(x)
    order by x
  );
  -- Lock deterministico de todas as guias envolvidas.
  perform 1 from public.clinica_guias_tiss g
   where g.tenant_id=v_tenant and g.id=any(v_todas)
   order by g.id for update;

  if (select count(*) from public.clinica_guias_tiss g
        where g.tenant_id=v_tenant and g.id=any(v_ids)
          and g.convenio_id=v_lote.convenio_id
          and g.unidade_id is not distinct from v_lote.unidade_id
          and g.versao_tiss=v_lote.versao_tiss
          and g.tipo_guia=(
            select gi.tipo_guia from public.clinica_lote_guias gi
            where gi.tenant_id=v_tenant and gi.lote_id=v_lote.id limit 1
          )
          and (
            (g.id=any(coalesce(v_antigas,array[]::uuid[]))
             and g.status='em_lote' and g.numero_lote=v_lote.numero_lote)
            or
            (not g.id=any(coalesce(v_antigas,array[]::uuid[]))
             and g.status='pronta_envio' and g.numero_lote is null)
          )
     ) <> v_count
  then
    raise exception 'GUIAS_INCOMPATIVEIS: selecione guias prontas do mesmo tipo, convenio, unidade e versao TISS.'
      using errcode='23514';
  end if;

  if exists (
    select 1
      from public.clinica_lote_guias lg
      join public.clinica_lotes_tiss l
        on l.id=lg.lote_id and l.tenant_id=lg.tenant_id
     where lg.tenant_id=v_tenant and lg.guia_id=any(v_ids)
       and lg.lote_id<>v_lote.id
       and l.status not in ('cancelado','rejeitado')
  ) then
    raise exception 'Uma ou mais guias ja pertencem a outro lote ativo.'
      using errcode='23505';
  end if;

  v_descricao:=nullif(btrim(coalesce(p_descricao,'')),'');
  if length(coalesce(v_descricao,''))>500 then
    raise exception 'A descricao do lote deve ter no maximo 500 caracteres.'
      using errcode='22023';
  end if;

  -- As guias retiradas voltam para a fila. Guias mantidas voltam
  -- temporariamente a pronta_envio, dentro da mesma transacao.
  update public.clinica_guias_tiss g
     set status='pronta_envio',numero_lote=null,updated_at=now()
   where g.tenant_id=v_tenant and g.id=any(coalesce(v_antigas,array[]::uuid[]))
     and g.status='em_lote' and g.numero_lote=v_lote.numero_lote;

  -- Exclusao somente pelo RPC auditado; RLS de DELETE continua fechado.
  delete from public.clinica_lote_guias lg
   where lg.tenant_id=v_tenant and lg.lote_id=v_lote.id;

  insert into public.clinica_lote_guias
      (tenant_id,lote_id,guia_id,valor_guia,versao_tiss,tipo_guia)
  select v_tenant,v_lote.id,g.id,g.valor_total,g.versao_tiss,g.tipo_guia
    from public.clinica_guias_tiss g
   where g.tenant_id=v_tenant and g.id=any(v_ids);

  update public.clinica_guias_tiss g
     set status='em_lote',numero_lote=v_lote.numero_lote,updated_at=now()
   where g.tenant_id=v_tenant and g.id=any(v_ids) and g.status='pronta_envio';

  select count(*),coalesce(sum(g.valor_total),0)
    into v_count,v_valor
    from public.clinica_guias_tiss g
   where g.tenant_id=v_tenant and g.id=any(v_ids)
     and g.status='em_lote' and g.numero_lote=v_lote.numero_lote;
  if v_count<>cardinality(v_ids) then
    raise exception 'LOTE_TISS_INCONSISTENTE_APOS_EDICAO' using errcode='23514';
  end if;

  select exists (
    select 1 from public.clinica_guias_tiss g
    join public.clinica_atendimentos at
      on at.id=g.atendimento_id and at.tenant_id=g.tenant_id
    where g.tenant_id=v_tenant and g.id=any(v_ids)
      and (at.metadata->>'simulacao_teste'='true'
        or at.metadata->>'nao_enviar_a_operadora'='true')
  ) into v_simulacao;

  update public.clinica_lotes_tiss l
     set descricao=v_descricao,
         quantidade_guias=v_count,
         valor_total=v_valor,
         xml_enviado=null,
         xml_gerado_em=null,
         -- Apos alterar a composicao, o XML anterior nunca mais e valido.
         metadata=(coalesce(l.metadata,'{}'::jsonb)
            - 'xml_tiss' - 'simulacao_teste' - 'nao_enviar_a_operadora'
            - 'descricao_simulacao')
            || case when v_simulacao then jsonb_build_object(
                'simulacao_teste',true,
                'nao_enviar_a_operadora',true,
                'descricao_simulacao','XML de simulacao; nao transmitir a operadora'
              ) else '{}'::jsonb end,
         updated_at=now()
   where l.id=v_lote.id and l.tenant_id=v_tenant
   returning * into v_lote;

  return v_lote;
end;
$function$;

revoke all on function public.clinica_atualizar_guias_lote_tiss(uuid,uuid[],text)
  from public,anon;
grant execute on function public.clinica_atualizar_guias_lote_tiss(uuid,uuid[],text)
  to authenticated;

comment on function public.clinica_atualizar_guias_lote_tiss(uuid,uuid[],text)
  is 'Edicao atomica de guias de lote TISS ainda nao enviado, com isolamento por tenant, recomputo de totais e invalidacao do XML.';
