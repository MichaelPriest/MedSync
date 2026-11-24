-- Período explícito de cobertura, independente da validade da senha e da concessão.
alter table public.clinica_autorizacoes_previas add column if not exists cobertura_inicio date,add column if not exists cobertura_fim date;
alter table public.clinica_autorizacoes_tiss add column if not exists cobertura_inicio date,add column if not exists cobertura_fim date;
alter table public.clinica_autorizacoes_previas add constraint clinica_previa_periodo_cobertura_check check ((cobertura_inicio is null and cobertura_fim is null) or (cobertura_inicio is not null and cobertura_fim is not null and cobertura_inicio<=cobertura_fim));
alter table public.clinica_autorizacoes_tiss add constraint clinica_tiss_periodo_cobertura_check check ((cobertura_inicio is null and cobertura_fim is null) or (cobertura_inicio is not null and cobertura_fim is not null and cobertura_inicio<=cobertura_fim));
create or replace function private.clinica_data_na_cobertura(p_inicio date,p_fim date,p_data date) returns boolean language sql immutable security invoker set search_path='' as $$ select (p_inicio is null and p_fim is null) or (p_data is not null and p_inicio is not null and p_fim is not null and p_data between p_inicio and p_fim) $$;
revoke all on function private.clinica_data_na_cobertura(date,date,date) from public,anon;
grant execute on function private.clinica_data_na_cobertura(date,date,date) to authenticated;
CREATE OR REPLACE FUNCTION public.clinica_baixa_sequencial_previa(p_tenant_id uuid, p_agenda_ids uuid[], p_previa_id uuid, p_confirmou_realizacao boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare r public.clinica_autorizacoes_previas%rowtype; a public.clinica_agenda%rowtype; g public.clinica_guias_tiss%rowtype; gi public.clinica_guia_itens%rowtype; v_auth uuid; v_item uuid; v_first jsonb; v_rest jsonb; v_seq int:=0; m jsonb; v_ids uuid[]; v_n int; v_res jsonb; v_qty numeric;
begin
 if not exists(select 1 from public.profiles p where p.id=auth.uid() and p.tenant_id=p_tenant_id and coalesce(p.status,'ativo')='ativo' and (p.role='admin_grupo' or p.is_tenant_admin)) then raise exception 'ACESSO_RESTRITO_BAIXA' using errcode='42501';end if;
 if p_confirmou_realizacao is distinct from true then raise exception 'CONFIRME_REALIZACAO_EFETIVA';end if;
 if coalesce(cardinality(p_agenda_ids),0) not between 1 and 100 or (select count(distinct id) from unnest(p_agenda_ids) id)<>cardinality(p_agenda_ids) then raise exception 'SELECIONE_1_A_100_SESSOES_DISTINTAS';end if;
 select * into r from public.clinica_autorizacoes_previas where tenant_id=p_tenant_id and id=p_previa_id;
 if not found then raise exception 'AUTORIZACAO_PREVIA_NAO_LOCALIZADA';end if;
 -- O mesmo lock do versionamento impede dupla ativação.
 perform pg_advisory_xact_lock(hashtextextended(r.tenant_id::text||':'||r.beneficiario_id::text,0));
 perform 1 from public.clinica_agenda where tenant_id=p_tenant_id and id=any(p_agenda_ids) order by id for update;
 get diagnostics v_n=row_count;
 if v_n<>cardinality(p_agenda_ids) or not exists(select 1 from jsonb_array_elements(public.clinica_opcoes_previas_baixa(p_tenant_id,p_agenda_ids)) c where c->>'previa_id'=r.id::text) then raise exception 'AUTORIZACAO_PREVIA_INCOMPATIVEL_VENCIDA_JA_VINCULADA_OU_SEM_SALDO';end if;
 select * into a from public.clinica_agenda where tenant_id=p_tenant_id and id=any(p_agenda_ids) order by inicio,id limit 1;
 -- O primeiro atendimento real forma a guia principal; nunca criar atendimento fictício.
 v_first:=public.clinica_baixa_sequencial_integrada(p_tenant_id,array[a.id],null,null,true);
 select * into g from public.clinica_guias_tiss where tenant_id=p_tenant_id and id=(v_first#>>'{guias,0,guiaId}')::uuid for update;
 if not found or g.autorizacao_id is not null or g.tipo_guia<>'SP_SADT' or g.status not in ('rascunho','pendencia') or g.numero_lote is not null or g.protocolo is not null or g.xml_enviado is not null or g.guia_conciliacao_id is not null or exists(select 1 from public.clinica_lote_guias lg where lg.tenant_id=p_tenant_id and lg.guia_id=g.id) then raise exception 'GUIA_PRINCIPAL_NAO_EDITAVEL_OU_JA_AUTORIZADA';end if;
 if (select count(*) from public.clinica_guia_itens i where i.tenant_id=p_tenant_id and i.guia_id=g.id)<>1 then raise exception 'GUIA_PRINCIPAL_COM_OUTROS_ITENS_CONFERIR';end if;
 select * into gi from public.clinica_guia_itens where tenant_id=p_tenant_id and guia_id=g.id;
 if gi.codigo_tabela is distinct from a.codigo_tabela_previsto or gi.codigo_procedimento is distinct from a.codigo_tuss_previsto or gi.quantidade<>1 or gi.metadata->>'autorizacao_status'='autorizado' then raise exception 'ITEM_PRINCIPAL_DIVERGENTE';end if;
 insert into public.clinica_autorizacoes_tiss(tenant_id,atendimento_id,convenio_id,numero_guia_operadora,senha_autorizacao,validade_senha,cobertura_inicio,cobertura_fim,status,solicitacao,resposta,solicitado_em,respondido_em)
 values(p_tenant_id,g.atendimento_id,r.convenio_id,r.numero_guia_operadora,r.senha_autorizacao,r.validade_ate,r.cobertura_inicio,r.cobertura_fim,case when exists(select 1 from jsonb_array_elements(r.itens) i where (i->>'concedida')::numeric<(i->>'solicitada')::numeric) then 'parcial' else 'autorizada' end,jsonb_build_object('origem','autorizacao_previa','previa_id',r.id,'solicitacao_id',r.solicitacao_id),jsonb_build_object('origem','manual','origem_registro','autorizacao_previa','previa_id',r.id,'data_autorizacao_informada',r.retorno_em,'protocolo',r.protocolo,'registrado_por',auth.uid(),'registrado_em',clock_timestamp()),r.solicitado_em::timestamp at time zone 'America/Sao_Paulo',r.retorno_em::timestamp at time zone 'America/Sao_Paulo') returning id into v_auth;
 update public.clinica_guias_tiss set autorizacao_id=v_auth,numero_guia_operadora=r.numero_guia_operadora,updated_at=clock_timestamp() where tenant_id=p_tenant_id and id=g.id;
 for m in select value from jsonb_array_elements(r.itens) loop
  v_seq:=v_seq+1;
  insert into public.clinica_autorizacao_itens(tenant_id,autorizacao_id,atendimento_id,sequencia,codigo_tabela,codigo_procedimento,descricao,quantidade_solicitada,quantidade_autorizada,quantidade_utilizada,status,validade_ate,created_by,metadata)
  values(p_tenant_id,v_auth,g.atendimento_id,v_seq,m->>'tabela',m->>'codigo',m->>'descricao',(m->>'solicitada')::numeric,(m->>'concedida')::numeric,0,case when (m->>'concedida')::numeric>0 then 'autorizado' else 'negado' end,r.validade_ate,auth.uid(),jsonb_build_object('origem','autorizacao_previa','previa_id',r.id));
 end loop;
 select i.id,i.quantidade_autorizada into v_item,v_qty from public.clinica_autorizacao_itens i where i.tenant_id=p_tenant_id and i.autorizacao_id=v_auth and i.codigo_tabela=gi.codigo_tabela and i.codigo_procedimento=gi.codigo_procedimento;
 v_res:=public.clinica_regularizar_item_guia_autorizacao(p_tenant_id,v_auth,gi.id,v_qty,'autorizado',r.validade_ate);
 if v_res->>'status'<>'autorizado' or (v_res->>'consumido_agora')::numeric<>1 or v_res#>>'{item_autorizacao,id}'<>v_item::text then raise exception 'PRIMEIRO_CONSUMO_NAO_CONFIRMADO';end if;
 insert into public.clinica_autorizacoes_previas(tenant_id,paciente_id,unidade_id,beneficiario_id,convenio_id,solicitacao_id,versao,anterior_id,renovacao_de_id,status,numero_guia_operadora,senha_autorizacao,protocolo,solicitado_em,retorno_em,validade_ate,cobertura_inicio,cobertura_fim,itens,observacoes,autorizacao_tiss_id,created_by)
 values(r.tenant_id,r.paciente_id,r.unidade_id,r.beneficiario_id,r.convenio_id,r.solicitacao_id,r.versao+1,r.id,r.renovacao_de_id,'vinculada',r.numero_guia_operadora,r.senha_autorizacao,r.protocolo,r.solicitado_em,r.retorno_em,r.validade_ate,r.cobertura_inicio,r.cobertura_fim,r.itens,r.observacoes,v_auth,auth.uid());
 v_ids:=array(select id from unnest(p_agenda_ids) id where id<>a.id);
 if cardinality(v_ids)>0 then v_rest:=public.clinica_baixa_sequencial_integrada(p_tenant_id,v_ids,g.id,v_item,true);else v_rest:=jsonb_build_object('guias','[]'::jsonb);end if;
 return jsonb_build_object('total',cardinality(p_agenda_ids),'processadas',cardinality(p_agenda_ids),'pendentesCobertura',0,'guias',jsonb_build_array(jsonb_build_object('id',a.id,'guiaId',g.id,'precisaConferencia',false,'compartilhada',true))||(v_rest->'guias'),'falhas','[]'::jsonb,'consolidacao',null,'consolidacaoErro',null,'autorizacaoAtivada',v_auth,'guiaPrincipal',g.numero_guia_prestador);
end $function$;

CREATE OR REPLACE FUNCTION public.clinica_lancar_item_guia_com_autorizacao(p_tenant_id uuid, p_guia_id uuid, p_codigo_tabela text, p_codigo_procedimento text, p_descricao text, p_data_execucao timestamp with time zone, p_quantidade numeric, p_profissional_id uuid, p_cbo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_guia public.clinica_guias_tiss%rowtype;
  v_auth public.clinica_autorizacao_itens%rowtype;
  v_item public.clinica_guia_itens%rowtype;
  v_quantidade numeric := coalesce(p_quantidade, 0);
  v_execucao timestamptz := coalesce(p_data_execucao, now());
  v_sequencia integer;
  v_saldo numeric;
  v_auth_valida boolean := false;
  v_metadata jsonb := '{}'::jsonb;
  v_precificacao jsonb;
  v_snapshot jsonb;
  v_valor_unitario numeric;
  v_tabela_tuss integer;
  v_descricao text;
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode = '42501';
  end if;

  if not exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.tenant_id = p_tenant_id
      and coalesce(p.status, 'ativo') = 'ativo'
  ) then
    raise exception 'USUARIO_SEM_ACESSO_A_ORGANIZACAO' using errcode = '42501';
  end if;

  if nullif(btrim(coalesce(p_codigo_procedimento, '')), '') is null then
    raise exception 'CODIGO_PROCEDIMENTO_OBRIGATORIO' using errcode = '22023';
  end if;

  if v_quantidade <= 0 then
    raise exception 'QUANTIDADE_PROCEDIMENTO_INVALIDA' using errcode = '22023';
  end if;

  if btrim(coalesce(p_codigo_tabela,'')) !~ '^[0-9]{2}$' then
    raise exception 'CODIGO_TABELA_TISS_INVALIDO' using errcode = '22023';
  end if;

  v_tabela_tuss := p_codigo_tabela::integer;

  select *
    into v_guia
    from public.clinica_guias_tiss
   where tenant_id = p_tenant_id
     and id = p_guia_id
   for update;

  if not found then
    raise exception 'GUIA_NAO_LOCALIZADA' using errcode = '22023';
  end if;

  if v_guia.convenio_id is null then
    raise exception 'GUIA_SEM_CONVENIO_PARA_PRECIFICACAO' using errcode = '22023';
  end if;

  begin
    v_precificacao := public.clinica_calcular_valor_procedimento(
      p_tenant_id,
      v_guia.convenio_id,
      v_guia.unidade_id,
      v_execucao,
      v_tabela_tuss,
      btrim(p_codigo_procedimento),
      v_quantidade,
      jsonb_build_object(
        'origem', 'lancamento_guia',
        'tipo_lancamento', 'procedimento'
      )
    );
  exception
    when others then
      if sqlerrm like '%CONTRATO_PRECIFICACAO_NAO_LOCALIZADO%'
         or sqlerrm like '%DEPARA_TUSS_PRECIFICACAO_NAO_LOCALIZADO%'
         or sqlerrm like '%VALOR_BASE_NAO_CONFIGURADO%'
         or sqlerrm like '%VALOR_REFERENCIAL_NAO_CONFIGURADO%'
         or sqlerrm like '%REFERENCIA_%_NAO_CONFIGURADA%'
         or sqlerrm like '%VALOR_%_NAO_CONFIGURADO%' then
        raise exception 'SEM_PRECO_CONTRATADO_VIGENTE: configure o código % da tabela TISS % no contrato vigente do convênio antes de lançar.',
          btrim(p_codigo_procedimento),p_codigo_tabela
          using errcode = '22023';
      end if;
      raise;
  end;

  v_valor_unitario := nullif(v_precificacao->>'valor_unitario','')::numeric;
  if v_valor_unitario is null or v_valor_unitario <= 0 then
    raise exception 'SEM_PRECO_CONTRATADO_VIGENTE: o código % da tabela TISS % não possui preço contratual positivo vigente.',
      btrim(p_codigo_procedimento),p_codigo_tabela
      using errcode = '22023';
  end if;

  v_descricao := coalesce(
    nullif(v_precificacao #>> '{item,descricao}', ''),
    nullif(btrim(coalesce(p_descricao,'')), '')
  );

  v_snapshot := jsonb_build_object(
    'contrato', v_precificacao->'contrato',
    'tabela', v_precificacao->'tabela',
    'item_origem', v_precificacao->'item',
    'tuss', jsonb_build_object(
      'tabela', p_codigo_tabela,
      'codigo', btrim(p_codigo_procedimento)
    ),
    'quantidade', v_quantidade,
    'valor_unitario_calculado', v_valor_unitario,
    'valor_total_calculado', nullif(v_precificacao->>'valor_total','')::numeric,
    'componentes', v_precificacao->'componentes_unitarios',
    'regras_aplicadas', coalesce(v_precificacao->'regras_aplicadas', '[]'::jsonb),
    'precificado_em', clock_timestamp()
  );

  select coalesce(max(sequencia), 0) + 1
    into v_sequencia
    from public.clinica_guia_itens
   where tenant_id = p_tenant_id
     and guia_id = p_guia_id;

  select ai.*
    into v_auth
    from public.clinica_autorizacao_itens ai
   where ai.tenant_id = p_tenant_id
     and ai.atendimento_id = v_guia.atendimento_id
     and ai.codigo_procedimento = btrim(p_codigo_procedimento)
     and ai.codigo_tabela = p_codigo_tabela
     and ai.autorizacao_id = v_guia.autorizacao_id
     and ai.status in ('autorizado','parcial')
   order by ai.updated_at desc, ai.created_at desc
   limit 1
   for update;

  if found then
    if (v_auth.validade_ate is null or v_auth.validade_ate >= (v_execucao at time zone 'America/Sao_Paulo')::date) and exists(select 1 from public.clinica_autorizacoes_tiss au where au.tenant_id=p_tenant_id and au.id=v_auth.autorizacao_id and au.status in ('autorizada','parcial') and private.clinica_data_na_cobertura(au.cobertura_inicio,au.cobertura_fim,(v_execucao at time zone 'America/Sao_Paulo')::date)) then
      v_auth_valida := true;
      v_saldo := v_auth.quantidade_autorizada - v_auth.quantidade_utilizada;

      if v_quantidade > v_saldo then
        raise exception 'QUANTIDADE_EXCEDE_SALDO_AUTORIZADO: saldo disponível %', v_saldo
          using errcode = '23514';
      end if;

      v_metadata := jsonb_build_object(
        'autorizacao_status', 'autorizado',
        'autorizacao_id', v_auth.autorizacao_id,
        'autorizacao_item_id', v_auth.id,
        'saldo_autorizado_antes', v_saldo,
        'saldo_autorizado_depois', v_saldo - v_quantidade
      );
    else
      v_metadata := jsonb_build_object(
        'autorizacao_status', 'pendente',
        'autorizacao_item_id', v_auth.id,
        'autorizacao_mensagem', 'Autorização encontrada, porém fora da validade na data de execução.'
      );
    end if;
  else
    v_metadata := jsonb_build_object(
      'autorizacao_status', 'pendente',
      'autorizacao_mensagem', 'Procedimento sem autorização registrada; validar antes do faturamento.'
    );
  end if;

  v_metadata := v_metadata || jsonb_build_object(
    'valor_origem', 'tabela_contratada',
    'tipo_lancamento', 'procedimento',
    'precificacao_snapshot', v_snapshot,
    'precificacao', v_precificacao
  );

  insert into public.clinica_guia_itens (
    tenant_id,
    guia_id,
    sequencia,
    codigo_tabela,
    codigo_procedimento,
    descricao,
    data_execucao,
    quantidade,
    valor_unitario,
    profissional_id,
    cbo,
    tipo_lancamento,
    tipo_despesa,
    metadata
  ) values (
    p_tenant_id,
    p_guia_id,
    v_sequencia,
    p_codigo_tabela,
    btrim(p_codigo_procedimento),
    v_descricao,
    v_execucao,
    v_quantidade,
    v_valor_unitario,
    p_profissional_id,
    nullif(btrim(coalesce(p_cbo, '')), ''),
    'procedimento',
    null,
    v_metadata
  )
  returning * into v_item;

  if v_auth_valida then
    update public.clinica_autorizacao_itens
       set quantidade_utilizada = quantidade_utilizada + v_quantidade,
           guia_item_id = coalesce(guia_item_id, v_item.id),
           updated_at = now()
     where tenant_id = p_tenant_id
       and id = v_auth.id;
  end if;

  return jsonb_build_object(
    'item', to_jsonb(v_item),
    'precificacao', v_precificacao,
    'autorizacao', jsonb_build_object(
      'status', coalesce(v_metadata->>'autorizacao_status', 'nao_aplicavel'),
      'item_id', v_auth.id,
      'saldo_antes', v_metadata->'saldo_autorizado_antes',
      'saldo_depois', v_metadata->'saldo_autorizado_depois',
      'mensagem', v_metadata->>'autorizacao_mensagem'
    )
  );
end
$function$;

CREATE OR REPLACE FUNCTION public.clinica_listar_autorizacoes_sessao(p_tenant_id uuid, p_agenda_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select coalesce(jsonb_agg(jsonb_build_object('guia_id',g.id,'item_id',ai.id,'numero_guia_prestador',g.numero_guia_prestador,'numero_guia_operadora',au.numero_guia_operadora,'codigo_tabela',ai.codigo_tabela,'codigo',ai.codigo_procedimento,'autorizadas',ai.quantidade_autorizada,'utilizadas',ai.quantidade_utilizada,'reservadas',private.clinica_reservas_autorizacao_sessao(a.tenant_id,ai.id,a.id),'saldo',ai.quantidade_autorizada-ai.quantidade_utilizada-private.clinica_reservas_autorizacao_sessao(a.tenant_id,ai.id,a.id),'validade_ate',least(ai.validade_ate,au.validade_senha),'cobertura_inicio',au.cobertura_inicio,'cobertura_fim',au.cobertura_fim) order by g.created_at,ai.id),'[]'::jsonb)
 from public.clinica_agenda a
 join public.clinica_guias_tiss g on g.tenant_id=a.tenant_id and g.paciente_id=a.paciente_id and g.beneficiario_id=a.beneficiario_id and g.convenio_id=a.convenio_id and g.unidade_id=a.unidade_id
 join public.clinica_atendimentos atd on atd.tenant_id=g.tenant_id and atd.id=g.atendimento_id
 join public.clinica_autorizacoes_tiss au on au.tenant_id=g.tenant_id and au.id=g.autorizacao_id and au.atendimento_id=g.atendimento_id
 join public.clinica_autorizacao_itens ai on ai.tenant_id=au.tenant_id and ai.autorizacao_id=au.id and ai.atendimento_id=au.atendimento_id
 where auth.uid() is not null and a.tenant_id=p_tenant_id and a.id=p_agenda_id and a.tipo='terapia'
 and g.tipo_guia='SP_SADT' and g.status in ('rascunho','pendencia') and g.numero_lote is null and g.protocolo is null and g.xml_enviado is null and g.guia_conciliacao_id is null
 and not exists(select 1 from public.clinica_lote_guias lg where lg.tenant_id=g.tenant_id and lg.guia_id=g.id)
 and date_trunc('month',atd.data_entrada at time zone 'America/Sao_Paulo')=date_trunc('month',a.inicio at time zone 'America/Sao_Paulo')
 and atd.agenda_id is distinct from a.id
 and g.campos_tiss->>'tipoAtendimento'=a.tiss_tipo_atendimento and g.campos_tiss->>'regimeAtendimento'=a.tiss_regime_atendimento and g.campos_tiss->>'indicadorAcidente'=a.tiss_indicador_acidente
 and au.status in ('autorizada','parcial') and nullif(btrim(au.numero_guia_operadora),'') is not null and nullif(btrim(au.senha_autorizacao),'') is not null
 and private.clinica_data_autorizacao_sessao(au) <= (a.inicio at time zone 'America/Sao_Paulo')::date
 and (au.validade_senha is null or au.validade_senha >= (a.inicio at time zone 'America/Sao_Paulo')::date)
 and private.clinica_data_na_cobertura(au.cobertura_inicio,au.cobertura_fim,(a.inicio at time zone 'America/Sao_Paulo')::date)
 and (ai.validade_ate is null or ai.validade_ate >= (a.inicio at time zone 'America/Sao_Paulo')::date)
 and ai.status in ('autorizado','parcial') and ai.codigo_tabela=a.codigo_tabela_previsto and ai.codigo_procedimento=a.codigo_tuss_previsto
 and ai.quantidade_autorizada-ai.quantidade_utilizada-private.clinica_reservas_autorizacao_sessao(a.tenant_id,ai.id,a.id)>=1
 and ai.quantidade_utilizada=(select coalesce(sum(i.quantidade),0) from public.clinica_guia_itens i join public.clinica_guias_tiss gg on gg.id=i.guia_id and gg.tenant_id=i.tenant_id where i.tenant_id=a.tenant_id and gg.status<>'cancelada' and i.metadata->>'autorizacao_status'='autorizado' and i.metadata->>'autorizacao_item_id'=ai.id::text)
 and not exists(select 1 from public.clinica_autorizacao_itens x where x.tenant_id=ai.tenant_id and x.autorizacao_id=ai.autorizacao_id and x.id<>ai.id and x.codigo_tabela=ai.codigo_tabela and x.codigo_procedimento=ai.codigo_procedimento and x.status in ('autorizado','parcial'))
 and not exists(select 1 from public.clinica_guias_tiss gg join public.clinica_autorizacoes_tiss aa on aa.id=gg.autorizacao_id and aa.tenant_id=gg.tenant_id where gg.tenant_id=g.tenant_id and gg.paciente_id=g.paciente_id and gg.beneficiario_id=g.beneficiario_id and gg.unidade_id=g.unidade_id and gg.convenio_id=g.convenio_id and gg.status<>'cancelada' and aa.id<>au.id and aa.numero_guia_operadora=au.numero_guia_operadora and aa.senha_autorizacao=au.senha_autorizacao)
$function$;

CREATE OR REPLACE FUNCTION private.clinica_materializar_sessao_compartilhada(p_tenant_id uuid, p_atendimento_id uuid)
 RETURNS clinica_guias_tiss
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 v_at public.clinica_atendimentos%rowtype; v_ag public.clinica_agenda%rowtype; v_guia public.clinica_guias_tiss%rowtype;
 v_ai public.clinica_autorizacao_itens%rowtype; v_au public.clinica_autorizacoes_tiss%rowtype; v_proc public.clinica_procedimentos_executados%rowtype;
 v_prof public.clinica_profissionais%rowtype; v_item public.clinica_guia_itens%rowtype;
 v_prec jsonb; v_snapshot jsonb; v_meta jsonb; v_valor numeric; v_seq integer; v_data date; v_cbo text; v_espec jsonb;
begin
 if auth.uid() is null or not exists(select 1 from public.profiles p where p.id=auth.uid() and p.tenant_id=p_tenant_id and coalesce(p.status,'ativo')='ativo') then raise exception 'USUARIO_SEM_ACESSO_A_ORGANIZACAO' using errcode='42501'; end if;
 select * into v_at from public.clinica_atendimentos where tenant_id=p_tenant_id and id=p_atendimento_id;
 select * into v_ag from public.clinica_agenda where tenant_id=p_tenant_id and id=v_at.agenda_id;
 if v_at.id is null or v_ag.id is null or v_ag.paciente_id is distinct from v_at.paciente_id or v_ag.beneficiario_id is distinct from v_at.beneficiario_id or v_ag.unidade_id is distinct from v_at.unidade_id or v_ag.convenio_id is distinct from v_at.convenio_id or v_ag.autorizacao_guia_compartilhada_id is null or v_ag.status<>'atendido' then raise exception 'SESSAO_COMPARTILHADA_NAO_CONCLUIDA'; end if;
 select * into v_guia from public.clinica_guias_tiss where tenant_id=p_tenant_id and id=v_ag.autorizacao_guia_compartilhada_id for update;
 if not found or v_guia.paciente_id is distinct from v_at.paciente_id or v_guia.beneficiario_id is distinct from v_at.beneficiario_id or v_guia.unidade_id is distinct from v_at.unidade_id or v_guia.convenio_id is distinct from v_at.convenio_id or v_at.tipo_guia_tiss<>'SP_SADT' then raise exception 'GUIA_COMPARTILHADA_INCOMPATIVEL'; end if;
 if exists(select 1 from public.clinica_guias_tiss where tenant_id=p_tenant_id and atendimento_id=p_atendimento_id and status<>'cancelada') then raise exception 'ATENDIMENTO_JA_POSSUI_GUIA_INDIVIDUAL_CONFERIR'; end if;
 select * into v_proc from public.clinica_procedimentos_executados where tenant_id=p_tenant_id and id=v_ag.procedimento_executado_id and atendimento_id=p_atendimento_id for update;
 if not found or v_proc.paciente_id is distinct from v_at.paciente_id or v_proc.status<>'executado' then raise exception 'SESSAO_SEM_PROCEDIMENTO_EXECUTADO'; end if;
 if exists(select 1 from public.clinica_procedimentos_executados where tenant_id=p_tenant_id and atendimento_id=p_atendimento_id and id<>v_proc.id and status='executado' and guia_item_id is null) then raise exception 'PROCEDIMENTOS_ADICIONAIS_EXIGEM_CONFERENCIA'; end if;
 if v_proc.guia_item_id is not null then
  if v_proc.guia_id=v_guia.id then return v_guia; end if;
  raise exception 'PROCEDIMENTO_JA_FATURADO_EM_OUTRA_GUIA';
 end if;
 if v_guia.status not in ('rascunho','pendencia') or v_guia.numero_lote is not null or v_guia.protocolo is not null or v_guia.xml_enviado is not null or v_guia.guia_conciliacao_id is not null or exists(select 1 from public.clinica_lote_guias where tenant_id=p_tenant_id and guia_id=v_guia.id) then raise exception 'GUIA_COMPARTILHADA_JA_FECHADA'; end if;
 select * into v_au from public.clinica_autorizacoes_tiss where tenant_id=p_tenant_id and id=v_guia.autorizacao_id for update;
 select * into v_ai from public.clinica_autorizacao_itens where tenant_id=p_tenant_id and id=v_ag.autorizacao_item_compartilhado_id and autorizacao_id=v_au.id for update;
 v_data:=(v_proc.executado_em at time zone 'America/Sao_Paulo')::date;
 if v_au.id is null or v_au.status not in ('autorizada','parcial') or v_ai.id is null or v_ai.status not in ('autorizado','parcial') or v_ai.atendimento_id is distinct from v_guia.atendimento_id or v_ai.codigo_tabela is distinct from v_proc.codigo_tabela or v_ai.codigo_procedimento is distinct from v_proc.codigo_tuss or v_proc.quantidade<>1 or v_data is null or v_data>(now() at time zone 'America/Sao_Paulo')::date or v_data is distinct from (v_ag.inicio at time zone 'America/Sao_Paulo')::date or private.clinica_data_autorizacao_sessao(v_au) is null or v_data<private.clinica_data_autorizacao_sessao(v_au) or (v_ai.validade_ate is not null and v_data>v_ai.validade_ate) or (v_au.validade_senha is not null and v_data>v_au.validade_senha) or not private.clinica_data_na_cobertura(v_au.cobertura_inicio,v_au.cobertura_fim,v_data) or v_ai.quantidade_utilizada+1>v_ai.quantidade_autorizada then raise exception 'AUTORIZACAO_SESSAO_DIVERGENTE_OU_SEM_SALDO'; end if;
 if v_guia.campos_tiss->>'tipoAtendimento' is distinct from v_at.tiss_tipo_atendimento or v_guia.campos_tiss->>'regimeAtendimento' is distinct from v_at.tiss_regime_atendimento or v_guia.campos_tiss->>'indicadorAcidente' is distinct from v_at.tiss_indicador_acidente or v_guia.campos_tiss->>'caraterAtendimento' is distinct from v_at.carater_atendimento or v_guia.campos_tiss->>'atendimentoRN' is distinct from (case when v_at.atendimento_rn then 'S' else 'N' end) then raise exception 'CABECALHO_TISS_SESSAO_DIVERGENTE'; end if;
 if (public.clinica_resolver_versao_tiss(p_tenant_id,v_at.convenio_id,v_data)->>'versao_tiss') is distinct from v_guia.versao_tiss then raise exception 'VERSAO_TISS_SESSAO_DIVERGENTE'; end if;
 select * into v_prof from public.clinica_profissionais where tenant_id=p_tenant_id and id=v_proc.profissional_id;
 v_espec:=coalesce(v_proc.metadata->'especialidade_execucao','{}'::jsonb);
 v_cbo:=coalesce(nullif(v_proc.metadata->>'cbo_execucao',''),v_prof.cbo);
 if v_prof.id is null or nullif(btrim(v_prof.nome),'') is null or nullif(btrim(coalesce(v_espec->>'codigo_conselho_ans',v_prof.codigo_conselho_ans)),'') is null or nullif(btrim(coalesce(v_espec->>'numero_conselho',v_prof.numero_conselho)),'') is null or nullif(btrim(coalesce(v_espec->>'uf_conselho',v_prof.uf_conselho)),'') is null or nullif(btrim(v_cbo),'') is null or (nullif(btrim(v_prof.codigo_prestador),'') is null and length(regexp_replace(coalesce(v_prof.cpf,''),'[^0-9]','','g'))<>11) then raise exception 'PROFISSIONAL_SEM_IDENTIFICACAO_EQUIPESADT'; end if;
 v_prec:=public.clinica_calcular_valor_procedimento(p_tenant_id,v_guia.convenio_id,v_guia.unidade_id,v_proc.executado_em,v_proc.codigo_tabela::int,v_proc.codigo_tuss,1,jsonb_build_object('origem','lancamento_guia','tipo_lancamento','procedimento'));
 v_valor:=nullif(v_prec->>'valor_unitario','')::numeric;
 if v_valor is null or v_valor<=0 then raise exception 'SEM_PRECO_CONTRATADO_VIGENTE'; end if;
 v_snapshot:=jsonb_build_object('contrato',v_prec->'contrato','tabela',v_prec->'tabela','item_origem',v_prec->'item','tuss',jsonb_build_object('tabela',v_proc.codigo_tabela,'codigo',v_proc.codigo_tuss),'quantidade',1,'valor_unitario_calculado',v_valor,'valor_total_calculado',v_prec->'valor_total','componentes',v_prec->'componentes_unitarios','regras_aplicadas',coalesce(v_prec->'regras_aplicadas','[]'::jsonb),'precificado_em',clock_timestamp());
 v_meta:=jsonb_build_object('autorizacao_status','autorizado','autorizacao_id',v_au.id,'autorizacao_item_id',v_ai.id,'quantidade_autorizada',v_ai.quantidade_autorizada,'quantidade_utilizada',v_ai.quantidade_utilizada+1,'saldo_autorizado',v_ai.quantidade_autorizada-v_ai.quantidade_utilizada-1,'valor_origem','tabela_contratada','tipo_lancamento','procedimento','precificacao_snapshot',v_snapshot,'precificacao',v_prec,'origem_atendimento_id',v_at.id,'origem_agenda_id',v_ag.id,'sessao_autorizacao_compartilhada',true,'especialidade_execucao',v_espec,'hora_final',case when v_proc.fim_em is not null then to_char(v_proc.fim_em at time zone 'America/Sao_Paulo','HH24:MI') end,'grau_participacao',v_proc.grau_participacao);
 select coalesce(max(sequencia),0)+1 into v_seq from public.clinica_guia_itens where tenant_id=p_tenant_id and guia_id=v_guia.id;
 if v_seq>9999 then raise exception 'LIMITE_ITENS_GUIA_TISS'; end if;
 insert into public.clinica_guia_itens(tenant_id,guia_id,sequencia,codigo_tabela,codigo_procedimento,descricao,data_execucao,quantidade,valor_unitario,profissional_id,cbo,via_acesso,tecnica_utilizada,reducao_acrescimo,tipo_lancamento,metadata)
 values(p_tenant_id,v_guia.id,v_seq,v_proc.codigo_tabela,v_proc.codigo_tuss,coalesce(nullif(v_prec#>>'{item,descricao}',''),v_proc.descricao),v_proc.executado_em,1,v_valor,v_proc.profissional_id,v_cbo,v_proc.via_acesso,v_proc.tecnica_utilizada,coalesce(v_proc.reducao_acrescimo,1),'procedimento',v_meta) returning * into v_item;
 -- A reserva deixa de existir somente após a vinculação do procedimento à linha faturável.
 update public.clinica_procedimentos_executados set guia_id=v_guia.id,guia_item_id=v_item.id,materializado_em=now(),ultima_tentativa_materializacao_em=now(),materializacao_erro=null,metadata=coalesce(metadata,'{}'::jsonb)||jsonb_build_object('precificacao',v_prec,'autorizacao',jsonb_build_object('status','autorizado','item_id',v_ai.id)),updated_at=now() where tenant_id=p_tenant_id and id=v_proc.id;
 update public.clinica_autorizacao_itens set quantidade_utilizada=quantidade_utilizada+1,updated_at=now() where tenant_id=p_tenant_id and id=v_ai.id;
 -- O XML existente usa esta marcação para emitir equipeSadt de cada item.
 update public.clinica_guias_tiss set campos_tiss=coalesce(campos_tiss,'{}'::jsonb)||jsonb_build_object('consolidacaoAutorizacao',coalesce(campos_tiss->'consolidacaoAutorizacao','{}'::jsonb)||jsonb_build_object('modo','sessoes_vinculadas','dataAutorizacaoInformada',private.clinica_data_autorizacao_sessao(v_au),'numeroGuiaOperadora',v_au.numero_guia_operadora,'atualizadoEm',clock_timestamp())),updated_at=now() where tenant_id=p_tenant_id and id=v_guia.id returning * into v_guia;
 return v_guia;
end
$function$;

CREATE OR REPLACE FUNCTION public.clinica_opcoes_autorizacao_baixa(p_tenant_id uuid, p_agenda_ids uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare v_count int; v_result jsonb;
begin
 if not exists(select 1 from public.profiles p where p.id=auth.uid() and p.tenant_id=p_tenant_id and coalesce(p.status,'ativo')='ativo' and (p.role='admin_grupo' or p.is_tenant_admin)) then raise exception 'ACESSO_RESTRITO_BAIXA' using errcode='42501';end if;
 if coalesce(cardinality(p_agenda_ids),0) not between 1 and 100 then return '[]'::jsonb; end if;
 select count(*) into v_count from public.clinica_agenda a where a.tenant_id=p_tenant_id and a.id=any(p_agenda_ids) and a.tipo='terapia' and a.status in ('agendado','confirmado','presente','atendido') and a.fim<=now();
 if v_count<>cardinality(p_agenda_ids) then return '[]'::jsonb;end if;
 with candidatos as (
 select a.id,a.autorizacao_item_compartilhado_id,c.value as item
 from public.clinica_agenda a cross join lateral jsonb_array_elements(public.clinica_listar_autorizacoes_sessao(p_tenant_id,a.id)) c(value)
 where a.tenant_id=p_tenant_id and a.id=any(p_agenda_ids)
 and ((a.autorizacao_item_compartilhado_id is null and a.status in ('agendado','confirmado') and a.checkin_em is null)
 or a.autorizacao_item_compartilhado_id::text=c.value->>'item_id')
 ), grupos as (
 select (item->>'guia_id')::uuid guia_id,(item->>'item_id')::uuid item_id,
 min((item->>'saldo')::numeric-case when autorizacao_item_compartilhado_id is not null then 1 else 0 end) saldo_livre,
 count(distinct id) sessoes,count(*) filter(where autorizacao_item_compartilhado_id is null) novas
 from candidatos group by 1,2
 )
 select coalesce(jsonb_agg(jsonb_build_object('guia_id',g.id,'item_id',i.id,'numero_guia_prestador',g.numero_guia_prestador,'numero_guia_operadora',au.numero_guia_operadora,'data_autorizacao',private.clinica_data_autorizacao_sessao(au),'validade_ate',least(i.validade_ate,au.validade_senha),'cobertura_inicio',au.cobertura_inicio,'cobertura_fim',au.cobertura_fim,'codigo_tabela',i.codigo_tabela,'codigo',i.codigo_procedimento,'descricao',i.descricao,'autorizadas',i.quantidade_autorizada,'utilizadas',i.quantidade_utilizada,'reservadas',private.clinica_reservas_autorizacao_sessao(p_tenant_id,i.id,null),'saldo',x.saldo_livre,'novas',x.novas) order by g.created_at,i.id),'[]'::jsonb)
 into v_result from grupos x join public.clinica_guias_tiss g on g.id=x.guia_id and g.tenant_id=p_tenant_id join public.clinica_autorizacao_itens i on i.id=x.item_id and i.tenant_id=p_tenant_id join public.clinica_autorizacoes_tiss au on au.id=g.autorizacao_id and au.tenant_id=p_tenant_id
 where x.sessoes=v_count and x.saldo_livre>=x.novas;
 return v_result;
end $function$;

CREATE OR REPLACE FUNCTION public.clinica_opcoes_previas_baixa(p_tenant_id uuid, p_agenda_ids uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare base public.clinica_agenda%rowtype; v_first uuid; v_count int; v_result jsonb;
begin
 if not exists(select 1 from public.profiles p where p.id=auth.uid() and p.tenant_id=p_tenant_id and coalesce(p.status,'ativo')='ativo' and (p.role='admin_grupo' or p.is_tenant_admin)) then raise exception 'ACESSO_RESTRITO_BAIXA' using errcode='42501';end if;
 if coalesce(cardinality(p_agenda_ids),0) not between 1 and 100 then return '[]'::jsonb;end if;
 select a.* into base from public.clinica_agenda a where a.tenant_id=p_tenant_id and a.id=any(p_agenda_ids) order by a.inicio,a.id limit 1;
 if base.id is null or base.serie_id is null or base.beneficiario_id is null or base.codigo_tuss_previsto is null or base.codigo_tabela_previsto is null then return '[]'::jsonb;end if;
 v_first:=base.id;
 select count(*) into v_count from public.clinica_agenda a where a.tenant_id=p_tenant_id and a.id=any(p_agenda_ids)
 and (a.serie_id,a.paciente_id,a.beneficiario_id,a.convenio_id,a.unidade_id,a.codigo_tabela_previsto,a.codigo_tuss_previsto) is not distinct from (base.serie_id,base.paciente_id,base.beneficiario_id,base.convenio_id,base.unidade_id,base.codigo_tabela_previsto,base.codigo_tuss_previsto)
 and a.tipo='terapia' and a.fim>a.inicio and a.fim<=now() and a.autorizacao_guia_compartilhada_id is null
 and date_trunc('month',a.inicio at time zone 'America/Sao_Paulo')=date_trunc('month',base.inicio at time zone 'America/Sao_Paulo')
 and ((a.id=v_first and a.status in ('agendado','confirmado','presente','atendido')) or (a.status in ('agendado','confirmado') and a.checkin_em is null and not exists(select 1 from public.clinica_atendimentos x where x.tenant_id=a.tenant_id and x.agenda_id=a.id)));
 if v_count<>cardinality(p_agenda_ids) then return '[]'::jsonb;end if;
 if exists(select 1 from public.clinica_atendimentos a join public.clinica_guias_tiss g on g.atendimento_id=a.id and g.tenant_id=a.tenant_id where a.tenant_id=p_tenant_id and a.agenda_id=v_first and (g.autorizacao_id is not null or g.status not in ('rascunho','pendencia') or g.numero_lote is not null or g.protocolo is not null or g.xml_enviado is not null or g.guia_conciliacao_id is not null)) then return '[]'::jsonb;end if;
 select coalesce(jsonb_agg(jsonb_build_object('previa_id',r.id,'numero_guia_operadora',r.numero_guia_operadora,'data_autorizacao',r.retorno_em,'validade_ate',r.validade_ate,'cobertura_inicio',r.cobertura_inicio,'cobertura_fim',r.cobertura_fim,'codigo_tabela',item->>'tabela','codigo',item->>'codigo','descricao',item->>'descricao','autorizadas',(item->>'concedida')::numeric,'utilizadas',0,'reservadas',0,'saldo',(item->>'concedida')::numeric,'novas',v_count) order by r.validade_ate,r.id),'[]'::jsonb)
 into v_result
 from public.clinica_autorizacoes_previas r cross join lateral jsonb_array_elements(r.itens) item
 where r.tenant_id=p_tenant_id and r.paciente_id=base.paciente_id and r.beneficiario_id=base.beneficiario_id and r.unidade_id=base.unidade_id and r.convenio_id=base.convenio_id and r.status='retorno_registrado' and r.autorizacao_tiss_id is null
 and nullif(btrim(r.senha_autorizacao),'') is not null and r.retorno_em is not null and r.validade_ate is not null
 and exists(select 1 from public.clinica_beneficiarios b where b.tenant_id=r.tenant_id and b.id=r.beneficiario_id and b.ativo)
 and not exists(select 1 from public.clinica_autorizacoes_previas next where next.anterior_id=r.id)
 and item->>'tabela'=base.codigo_tabela_previsto and item->>'codigo'=base.codigo_tuss_previsto and (item->>'concedida')::numeric>=v_count
 and not exists(select 1 from public.clinica_agenda a where a.tenant_id=p_tenant_id and a.id=any(p_agenda_ids) and ((a.inicio at time zone 'America/Sao_Paulo')::date<r.retorno_em or (a.inicio at time zone 'America/Sao_Paulo')::date>r.validade_ate or not private.clinica_data_na_cobertura(r.cobertura_inicio,r.cobertura_fim,(a.inicio at time zone 'America/Sao_Paulo')::date)))
 and not exists(select 1 from public.clinica_autorizacoes_tiss au join public.clinica_atendimentos atd on atd.id=au.atendimento_id and atd.tenant_id=au.tenant_id where au.tenant_id=r.tenant_id and atd.paciente_id=r.paciente_id and atd.beneficiario_id=r.beneficiario_id and atd.unidade_id=r.unidade_id and au.convenio_id=r.convenio_id and au.numero_guia_operadora=r.numero_guia_operadora and au.status<>'cancelada');
 return v_result;
end $function$;

CREATE OR REPLACE FUNCTION public.clinica_regularizar_item_guia_autorizacao_impl(p_tenant_id uuid, p_autorizacao_id uuid, p_guia_item_id uuid, p_quantidade_autorizada numeric, p_status text DEFAULT 'autorizado'::text, p_validade_ate date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_autorizacao public.clinica_autorizacoes_tiss%rowtype;
  v_guia public.clinica_guias_tiss%rowtype;
  v_guia_item public.clinica_guia_itens%rowtype;
  v_auth_item public.clinica_autorizacao_itens%rowtype;
  v_quantidade_autorizada numeric := coalesce(p_quantidade_autorizada, 0);
  v_quantidade_solicitada numeric;
  v_saldo_antes numeric := 0;
  v_saldo_depois numeric := 0;
  v_consumir numeric := 0;
  v_ja_consumido boolean := false;
  v_status text := lower(btrim(coalesce(p_status, 'autorizado')));
  v_status_efetivo text;
  v_mensagem text := '';
  v_metadata jsonb;
  v_sequencia integer;
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode = '42501';
  end if;

  if v_status not in ('pendente','autorizado','parcial','negado','cancelado') then
    raise exception 'STATUS_AUTORIZACAO_ITEM_INVALIDO';
  end if;

  if v_quantidade_autorizada < 0 then
    raise exception 'QUANTIDADE_AUTORIZADA_INVALIDA';
  end if;

  select *
    into v_autorizacao
    from public.clinica_autorizacoes_tiss
   where tenant_id = p_tenant_id
     and id = p_autorizacao_id
   for update;

  if not found then
    raise exception 'AUTORIZACAO_NAO_LOCALIZADA';
  end if;

  select gi.*
    into v_guia_item
    from public.clinica_guia_itens gi
   where gi.tenant_id = p_tenant_id
     and gi.id = p_guia_item_id
   for update;

  if not found then
    raise exception 'ITEM_GUIA_NAO_LOCALIZADO';
  end if;

  select *
    into v_guia
    from public.clinica_guias_tiss
   where tenant_id = p_tenant_id
     and id = v_guia_item.guia_id
   for update;

  if not found then
    raise exception 'GUIA_NAO_LOCALIZADA';
  end if;

  if v_guia.atendimento_id is distinct from v_autorizacao.atendimento_id then
    raise exception 'AUTORIZACAO_FORA_DO_ATENDIMENTO_DA_GUIA' using errcode = '23514';
  end if;

  if v_status in ('autorizado','parcial') and not private.clinica_data_na_cobertura(v_autorizacao.cobertura_inicio,v_autorizacao.cobertura_fim,(v_guia_item.data_execucao at time zone 'America/Sao_Paulo')::date) then raise exception 'PROCEDIMENTO_FORA_PERIODO_AUTORIZADO';end if;
  v_quantidade_solicitada := coalesce(v_guia_item.quantidade, 0);
  if v_quantidade_solicitada <= 0 then
    raise exception 'QUANTIDADE_ITEM_GUIA_INVALIDA';
  end if;

  -- Prefere o item de autorizacao ja vinculado a esta guia; caso contrario,
  -- reutiliza o item do mesmo procedimento dentro da mesma autorizacao.
  select ai.*
    into v_auth_item
    from public.clinica_autorizacao_itens ai
   where ai.tenant_id = p_tenant_id
     and ai.autorizacao_id = p_autorizacao_id
     and (
       ai.guia_item_id = p_guia_item_id
       or (
         ai.codigo_procedimento = v_guia_item.codigo_procedimento
         and ai.codigo_tabela = v_guia_item.codigo_tabela
       )
     )
   order by
     case when ai.guia_item_id = p_guia_item_id then 0 else 1 end,
     ai.updated_at desc,
     ai.created_at desc
   limit 1
   for update;

  if not found then
    select coalesce(max(sequencia), 0) + 1
      into v_sequencia
      from public.clinica_autorizacao_itens
     where tenant_id = p_tenant_id
       and autorizacao_id = p_autorizacao_id;

    insert into public.clinica_autorizacao_itens (
      tenant_id,
      autorizacao_id,
      atendimento_id,
      guia_item_id,
      sequencia,
      codigo_tabela,
      codigo_procedimento,
      descricao,
      quantidade_solicitada,
      quantidade_autorizada,
      quantidade_utilizada,
      valor_unitario,
      status,
      validade_ate
    ) values (
      p_tenant_id,
      p_autorizacao_id,
      v_guia.atendimento_id,
      p_guia_item_id,
      v_sequencia,
      v_guia_item.codigo_tabela,
      v_guia_item.codigo_procedimento,
      v_guia_item.descricao,
      v_quantidade_solicitada,
      v_quantidade_autorizada,
      0,
      v_guia_item.valor_unitario,
      v_status,
      p_validade_ate
    )
    returning * into v_auth_item;
  else
    if v_quantidade_autorizada < coalesce(v_auth_item.quantidade_utilizada, 0) then
      raise exception 'QUANTIDADE_AUTORIZADA_MENOR_QUE_UTILIZADA' using errcode = '23514';
    end if;

    update public.clinica_autorizacao_itens
       set guia_item_id = coalesce(guia_item_id, p_guia_item_id),
           quantidade_solicitada = greatest(quantidade_solicitada, v_quantidade_solicitada),
           quantidade_autorizada = v_quantidade_autorizada,
           descricao = coalesce(nullif(btrim(coalesce(v_guia_item.descricao, '')), ''), descricao),
           valor_unitario = coalesce(v_guia_item.valor_unitario, valor_unitario),
           status = v_status,
           validade_ate = p_validade_ate,
           updated_at = now()
     where tenant_id = p_tenant_id
       and id = v_auth_item.id
    returning * into v_auth_item;
  end if;

  v_ja_consumido :=
    coalesce(v_guia_item.metadata->>'autorizacao_status', '') = 'autorizado'
    and coalesce(v_guia_item.metadata->>'autorizacao_item_id', '') = v_auth_item.id::text;

  v_saldo_antes := greatest(
    coalesce(v_auth_item.quantidade_autorizada, 0) - coalesce(v_auth_item.quantidade_utilizada, 0),
    0
  );

  if v_status in ('negado','cancelado','pendente') then
    v_status_efetivo := v_status;
    v_mensagem := case v_status
      when 'negado' then 'Procedimento negado pela operadora; não liberar para faturamento.'
      when 'cancelado' then 'Autorização cancelada; não liberar para faturamento.'
      else 'Autorização ainda pendente.'
    end;
  elsif p_validade_ate is not null
        and coalesce(v_guia_item.data_execucao, now())::date > p_validade_ate then
    v_status_efetivo := 'pendente';
    v_mensagem := 'A autorização não cobre a data de execução do procedimento.';
  elsif v_ja_consumido then
    v_status_efetivo := 'autorizado';
    v_mensagem := '';
  elsif v_saldo_antes >= v_quantidade_solicitada then
    v_consumir := v_quantidade_solicitada;
    v_status_efetivo := 'autorizado';

    update public.clinica_autorizacao_itens
       set quantidade_utilizada = quantidade_utilizada + v_consumir,
           status = 'autorizado',
           updated_at = now()
     where tenant_id = p_tenant_id
       and id = v_auth_item.id
    returning * into v_auth_item;
  else
    v_status_efetivo := 'pendente';
    v_mensagem := format(
      'Quantidade executada (%s) excede o saldo autorizado (%s). Ajuste a autorização ou o lançamento antes do faturamento.',
      v_quantidade_solicitada,
      v_saldo_antes
    );

    update public.clinica_autorizacao_itens
       set status = case
             when v_quantidade_autorizada > 0 then 'parcial'
             else v_status
           end,
           updated_at = now()
     where tenant_id = p_tenant_id
       and id = v_auth_item.id
    returning * into v_auth_item;
  end if;

  v_saldo_depois := greatest(
    coalesce(v_auth_item.quantidade_autorizada, 0) - coalesce(v_auth_item.quantidade_utilizada, 0),
    0
  );

  v_metadata := coalesce(v_guia_item.metadata, '{}'::jsonb)
    || jsonb_build_object(
      'autorizacao_status', v_status_efetivo,
      'autorizacao_id', p_autorizacao_id,
      'autorizacao_item_id', v_auth_item.id,
      'quantidade_autorizada', v_auth_item.quantidade_autorizada,
      'quantidade_utilizada', v_auth_item.quantidade_utilizada,
      'saldo_autorizado', v_saldo_depois,
      'autorizacao_mensagem', nullif(v_mensagem, '')
    );

  update public.clinica_guia_itens
     set metadata = v_metadata
   where tenant_id = p_tenant_id
     and id = p_guia_item_id;

  return jsonb_build_object(
    'item_autorizacao', to_jsonb(v_auth_item),
    'guia_item_id', p_guia_item_id,
    'status', v_status_efetivo,
    'mensagem', nullif(v_mensagem, ''),
    'saldo_antes', v_saldo_antes,
    'saldo_depois', v_saldo_depois,
    'consumido_agora', v_consumir,
    'ja_consumido', v_ja_consumido
  );
end
$function$;

CREATE OR REPLACE FUNCTION private.clinica_validar_autorizacao_previa()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare ant public.clinica_autorizacoes_previas%rowtype; m jsonb; n int;
begin
 if auth.uid() is null or new.created_by is distinct from auth.uid() then raise exception 'AUTOR_INVALIDO' using errcode='42501';end if;
 if not exists(select 1 from public.clinica_beneficiarios b join public.clinica_pacientes c on c.id=b.paciente_id and c.tenant_id=b.tenant_id join public.unidades u on u.id=new.unidade_id and u.tenant_id=b.tenant_id join public.convenios cv on cv.id=b.convenio_id and cv.tenant_id=b.tenant_id where b.id=new.beneficiario_id and b.tenant_id=new.tenant_id and b.paciente_id=new.paciente_id and b.convenio_id=new.convenio_id and (b.unidade_id is null or b.unidade_id=new.unidade_id)) then raise exception 'BENEFICIARIO_FORA_DO_ESCOPO';end if;
 perform pg_advisory_xact_lock(hashtextextended(new.tenant_id::text||':'||new.beneficiario_id::text,0));
 select * into ant from public.clinica_autorizacoes_previas where tenant_id=new.tenant_id and solicitacao_id=new.solicitacao_id order by versao desc limit 1;
 new.senha_autorizacao:=nullif(btrim(new.senha_autorizacao),'');
 if ant.id is null then
  if new.versao<>1 or new.anterior_id is not null or new.status not in ('rascunho','retorno_registrado') then raise exception 'INICIE_COM_RASCUNHO_OU_AUTORIZACAO_CONCEDIDA';end if;
  if new.status='retorno_registrado' and new.senha_autorizacao is null then raise exception 'INFORME_SENHA_DA_AUTORIZACAO';end if;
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
  if ant.id is null or (new.numero_guia_operadora,new.senha_autorizacao,new.solicitado_em,new.retorno_em,new.validade_ate,new.cobertura_inicio,new.cobertura_fim,new.itens) is distinct from (ant.numero_guia_operadora,ant.senha_autorizacao,ant.solicitado_em,ant.retorno_em,ant.validade_ate,ant.cobertura_inicio,ant.cobertura_fim,ant.itens) then raise exception 'REGISTRE_CORRECOES_ANTES_DE_VINCULAR';end if;
  if new.autorizacao_tiss_id is null or not exists(select 1 from public.clinica_autorizacoes_tiss au join public.clinica_atendimentos a on a.id=au.atendimento_id and a.tenant_id=au.tenant_id where au.id=new.autorizacao_tiss_id and au.tenant_id=new.tenant_id and au.convenio_id=new.convenio_id and a.paciente_id=new.paciente_id and a.beneficiario_id=new.beneficiario_id and a.unidade_id=new.unidade_id and au.numero_guia_operadora=new.numero_guia_operadora and (new.senha_autorizacao is null or au.senha_autorizacao=new.senha_autorizacao) and au.status in ('autorizada','parcial') and au.validade_senha is not distinct from new.validade_ate and (au.cobertura_inicio,au.cobertura_fim) is not distinct from (new.cobertura_inicio,new.cobertura_fim)) then raise exception 'AUTORIZACAO_TISS_DIVERGENTE';end if;
  if exists(select 1 from jsonb_array_elements(new.itens) i where (i->>'concedida')::int>0 and (select coalesce(sum(ai.quantidade_autorizada),0) from public.clinica_autorizacao_itens ai where ai.tenant_id=new.tenant_id and ai.autorizacao_id=new.autorizacao_tiss_id and ai.codigo_tabela=i->>'tabela' and ai.codigo_procedimento=i->>'codigo' and ai.status in ('autorizado','parcial'))<>(i->>'concedida')::int) then raise exception 'QUANTIDADES_TISS_DIVERGENTES';end if;
  if exists(select 1 from public.clinica_autorizacao_itens ai where ai.tenant_id=new.tenant_id and ai.autorizacao_id=new.autorizacao_tiss_id and ai.quantidade_autorizada>0 and ai.status in ('autorizado','parcial') and not exists(select 1 from jsonb_array_elements(new.itens) i where i->>'tabela'=ai.codigo_tabela and i->>'codigo'=ai.codigo_procedimento and (i->>'concedida')::int>0)) then raise exception 'ITENS_TISS_DIVERGENTES';end if;
 else new.autorizacao_tiss_id:=null;end if;
 new.created_at:=clock_timestamp();
 return new;
end
$function$;
-- O intervalo não pode ser ampliado ou removido após vinculação de uma prévia,
-- nem pode excluir execuções já autorizadas ou sessões reservadas.
create or replace function private.clinica_proteger_periodo_autorizacao() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if (new.cobertura_inicio,new.cobertura_fim) is not distinct from (old.cobertura_inicio,old.cobertura_fim) then return new;end if;
 if not exists(select 1 from public.profiles p where p.id=auth.uid() and p.tenant_id=old.tenant_id and coalesce(p.status,'ativo')='ativo' and (p.role='admin_grupo' or p.is_tenant_admin)) then raise exception 'ACESSO_RESTRITO_PERIODO' using errcode='42501';end if;
 if exists(select 1 from public.clinica_autorizacoes_previas r where r.tenant_id=old.tenant_id and r.autorizacao_tiss_id=old.id and r.status='vinculada') then raise exception 'PERIODO_ORIGINADO_DE_AUTORIZACAO_PREVIA_IMUTAVEL';end if;
 if exists(select 1 from public.clinica_guias_tiss g where g.tenant_id=old.tenant_id and g.autorizacao_id=old.id and (g.status not in ('rascunho','pendencia') or g.numero_lote is not null or g.protocolo is not null or g.xml_enviado is not null or g.guia_conciliacao_id is not null or exists(select 1 from public.clinica_lote_guias l where l.tenant_id=g.tenant_id and l.guia_id=g.id))) then raise exception 'GUIA_FECHADA_NAO_PERMITE_ALTERAR_PERIODO';end if;
 if exists(select 1 from public.clinica_guia_itens i where i.tenant_id=old.tenant_id and i.metadata->>'autorizacao_id'=old.id::text and i.metadata->>'autorizacao_status'='autorizado' and not private.clinica_data_na_cobertura(new.cobertura_inicio,new.cobertura_fim,(i.data_execucao at time zone 'America/Sao_Paulo')::date)) then raise exception 'PERIODO_EXCLUI_PROCEDIMENTO_JA_AUTORIZADO';end if;
 if exists(select 1 from public.clinica_agenda a join public.clinica_autorizacao_itens i on i.id=a.autorizacao_item_compartilhado_id and i.tenant_id=a.tenant_id where a.tenant_id=old.tenant_id and i.autorizacao_id=old.id and a.status in ('agendado','confirmado','presente','atendido') and not private.clinica_data_na_cobertura(new.cobertura_inicio,new.cobertura_fim,(a.inicio at time zone 'America/Sao_Paulo')::date)) then raise exception 'PERIODO_EXCLUI_SESSAO_RESERVADA';end if;
 return new;
end $$;
revoke all on function private.clinica_proteger_periodo_autorizacao() from public,anon;
drop trigger if exists trg_clinica_proteger_periodo_autorizacao on public.clinica_autorizacoes_tiss;
create trigger trg_clinica_proteger_periodo_autorizacao before update of cobertura_inicio,cobertura_fim on public.clinica_autorizacoes_tiss for each row execute function private.clinica_proteger_periodo_autorizacao();

create or replace function public.clinica_definir_periodo_autorizacao(p_tenant_id uuid,p_guia_id uuid,p_cobertura_inicio date,p_cobertura_fim date)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare g public.clinica_guias_tiss%rowtype; a public.clinica_autorizacoes_tiss%rowtype;
begin
 if not exists(select 1 from public.profiles p where p.id=auth.uid() and p.tenant_id=p_tenant_id and coalesce(p.status,'ativo')='ativo' and (p.role='admin_grupo' or p.is_tenant_admin)) then raise exception 'ACESSO_RESTRITO_PERIODO' using errcode='42501';end if;
 select * into g from public.clinica_guias_tiss where tenant_id=p_tenant_id and id=p_guia_id for update;
 if not found or g.autorizacao_id is null then raise exception 'CADASTRE_A_AUTORIZACAO_PRIMEIRO';end if;
 if (p_cobertura_inicio is null)<>(p_cobertura_fim is null) or p_cobertura_inicio>p_cobertura_fim then raise exception 'PERIODO_INVALIDO';end if;
 update public.clinica_autorizacoes_tiss set cobertura_inicio=p_cobertura_inicio,cobertura_fim=p_cobertura_fim,updated_at=clock_timestamp(),resposta=coalesce(resposta,'{}'::jsonb)||jsonb_build_object('periodo_registrado_por',auth.uid(),'periodo_registrado_em',clock_timestamp()) where tenant_id=p_tenant_id and id=g.autorizacao_id and atendimento_id=g.atendimento_id returning * into a;
 if not found then raise exception 'AUTORIZACAO_NAO_LOCALIZADA';end if;
 return to_jsonb(a);
end $$;
revoke all on function public.clinica_definir_periodo_autorizacao(uuid,uuid,date,date) from public,anon;
grant execute on function public.clinica_definir_periodo_autorizacao(uuid,uuid,date,date) to authenticated;
