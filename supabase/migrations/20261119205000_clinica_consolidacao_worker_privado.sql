-- Worker privilegiado no schema privado; RPC publico permanece invoker.
create or replace function private.clinica_consolidar_guias_sadt_autorizacao_impl(
 p_tenant_id uuid,
 p_guia_ids uuid[],
 p_data_autorizacao date
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
 v_ids uuid[];
 v_count integer;
 v_root public.clinica_guias_tiss%rowtype;
 v_auth public.clinica_autorizacoes_tiss%rowtype;
 v_date date;
 v_total_antes numeric(14,2);
 v_total_depois numeric(14,2);
 v_item_count integer;
 v_max_seq integer;
 v_inserted integer;
 v_cancelled integer;
 v_bad integer;
begin
 if (select auth.uid()) is null
    or not exists (
      select 1 from public.profiles p
      where p.id=(select auth.uid()) and p.tenant_id=p_tenant_id
        and coalesce(p.status,'ativo')='ativo'
    ) then
   raise exception 'USUARIO_SEM_ORGANIZACAO_ATIVA' using errcode='42501';
 end if;
 if p_data_autorizacao is null or p_data_autorizacao>current_date then
   raise exception 'DATA_AUTORIZACAO_INVALIDA' using errcode='22023';
 end if;

 v_ids:=array(
   select distinct id
   from unnest(coalesce(p_guia_ids, array[]::uuid[])) as u(id)
   where id is not null
   order by id
 );
 v_count:=cardinality(v_ids);
 if v_count<2 or v_count>100 then
   raise exception 'SELECIONE_DE_2_A_100_GUIAS_SP_SADT'
     using errcode='22023';
 end if;

 -- Todos os cabeçalhos e atendimentos ficam bloqueados até o fim da transação.
 perform 1 from public.clinica_guias_tiss g
 where g.tenant_id=p_tenant_id and g.id=any(v_ids)
 order by g.id for update;
 if (select count(*) from public.clinica_guias_tiss g
     where g.tenant_id=p_tenant_id and g.id=any(v_ids)
       and g.tipo_guia='SP_SADT'
       and g.status in ('rascunho','pendencia')
       and g.protocolo is null and g.numero_lote is null
       and g.xml_enviado is null and g.guia_conciliacao_id is null
       and g.autorizacao_id is not null
       and g.beneficiario_id is not null
       and g.unidade_id is not null
       and g.convenio_id is not null
       and g.versao_tiss in ('4.01.00','4.02.00','4.03.00')
     )<>v_count then
   raise exception 'GUIA_INELEGIVEL_PARA_CONSOLIDACAO_TISS'
     using errcode='23514';
 end if;

 if exists(
   select 1 from public.clinica_lote_guias lg
   join public.clinica_lotes_tiss l
       on l.id=lg.lote_id and l.tenant_id=lg.tenant_id
   where lg.tenant_id=p_tenant_id and lg.guia_id=any(v_ids)
     and l.status not in ('cancelado','rejeitado')
 ) or exists (
   select 1 from public.clinica_financeiro_titulos f
   where f.tenant_id=p_tenant_id and f.guia_id=any(v_ids)
 ) or exists (
   select 1 from medsync_core.clinica_conciliacao_bridge b
   where b.clinica_guia_id=any(v_ids)
 ) then
   raise exception 'GUIA_EM_LOTE_FINANCEIRO_OU_CONCILIADA'
     using errcode='23514';
 end if;

 select g.* into v_root
 from public.clinica_guias_tiss g
 join public.clinica_atendimentos a
   on a.id=g.atendimento_id and a.tenant_id=g.tenant_id
 where g.tenant_id=p_tenant_id and g.id=any(v_ids)
 order by a.data_entrada,g.created_at,g.id
 limit 1;
 if v_root.id is null then raise exception 'GUIA_PRINCIPAL_NAO_LOCALIZADA'; end if;

 select * into v_auth from public.clinica_autorizacoes_tiss a
 where a.tenant_id=p_tenant_id and a.id=v_root.autorizacao_id;
 if v_auth.id is null
    or v_auth.status<>'autorizada'
    or nullif(btrim(coalesce(v_auth.senha_autorizacao,'')),'') is null
    or nullif(btrim(coalesce(v_auth.numero_guia_operadora,'')),'') is null
 then
   raise exception 'AUTORIZACAO_NAO_CONFIRMADA_NA_GUIA_PRINCIPAL'
     using errcode='23514';
 end if;

 -- A autorizacao informada precisa concordar com o registro interno, se existir.
 if coalesce(v_auth.resposta->>'data_autorizacao_informada',p_data_autorizacao::text)
     <>p_data_autorizacao::text
 then raise exception 'DATA_AUTORIZACAO_DIVERGENTE' using errcode='23514'; end if;

 select count(*) into v_bad from public.clinica_guias_tiss g
 join public.clinica_autorizacoes_tiss a
   on a.id=g.autorizacao_id and a.tenant_id=g.tenant_id
 join public.clinica_atendimentos at
   on at.id=g.atendimento_id and at.tenant_id=g.tenant_id
 where g.tenant_id=p_tenant_id and g.id=any(v_ids)
 and (
   g.paciente_id is distinct from v_root.paciente_id
   or g.beneficiario_id is distinct from v_root.beneficiario_id
   or g.convenio_id is distinct from v_root.convenio_id
   or g.unidade_id is distinct from v_root.unidade_id
   or g.versao_tiss is distinct from v_root.versao_tiss
   or g.tipo_guia is distinct from v_root.tipo_guia
   or g.campos_tiss->>'tipoAtendimento' is distinct from v_root.campos_tiss->>'tipoAtendimento'
   or g.campos_tiss->>'caraterAtendimento' is distinct from v_root.campos_tiss->>'caraterAtendimento'
   or g.campos_tiss->>'regimeAtendimento' is distinct from v_root.campos_tiss->>'regimeAtendimento'
   or g.campos_tiss->>'indicadorAcidente' is distinct from v_root.campos_tiss->>'indicadorAcidente'
   or g.campos_tiss->>'atendimentoRN' is distinct from v_root.campos_tiss->>'atendimentoRN'
   or a.status<>'autorizada'
   or a.senha_autorizacao is distinct from v_auth.senha_autorizacao
   or a.numero_guia_operadora is distinct from v_auth.numero_guia_operadora
   or a.convenio_id is distinct from v_auth.convenio_id
   or at.paciente_id is distinct from v_root.paciente_id
   or at.beneficiario_id is distinct from v_root.beneficiario_id
   or at.convenio_id is distinct from v_root.convenio_id
   or at.unidade_id is distinct from v_root.unidade_id
   or coalesce(a.resposta->>'data_autorizacao_informada',p_data_autorizacao::text)
       <>p_data_autorizacao::text
 );
 if v_bad>0 then
   raise exception 'AUTORIZACAO_BENEFICIARIO_OU_CABECALHO_TISS_DIVERGENTES'
     using errcode='23514';
 end if;

 -- Exigir data de execução individual e coberta, sem consolidar sessões
 -- anteriores à data de autorização sem confirmação de cobertura retroativa.
 select count(*) into v_item_count from public.clinica_guia_itens gi
 where gi.tenant_id=p_tenant_id and gi.guia_id=any(v_ids);

 if v_item_count<v_count or v_item_count>9999 then
   raise exception 'QUANTIDADE_DE_ITENS_INCOMPATIVEL_COM_XSD'
     using errcode='23514';
 end if;
 if exists(
  select 1 from public.clinica_guia_itens gi
  where gi.tenant_id=p_tenant_id and gi.guia_id=any(v_ids)
    and (gi.data_execucao is null
      or (gi.data_execucao at time zone 'America/Sao_Paulo')::date < p_data_autorizacao
      or gi.data_execucao::date > current_date
      or coalesce(gi.metadata->>'autorizacao_status','')<>'autorizado'
      or gi.metadata->>'origem_item_guia_id' is not null
      or gi.profissional_id is null)
 ) then
   raise exception 'ITEM_FORA_VIGENCIA_PENDENTE_OU_SEM_PROFISSIONAL_TISS'
     using errcode='23514';
 end if;
 if exists(
  select 1 from public.clinica_guias_tiss g
  join public.clinica_atendimentos a
    on a.id=g.atendimento_id and a.tenant_id=g.tenant_id
  where g.id=any(v_ids) and g.tenant_id=p_tenant_id
    and (a.data_entrada at time zone 'America/Sao_Paulo')::date < p_data_autorizacao
 ) then raise exception 'ATENDIMENTO_ANTERIOR_A_AUTORIZACAO_REQUER_CONFERENCIA'
   using errcode='23514'; end if;

 -- Requisitos do bloco equipeSadt por procedimento conforme o XSD:
 -- identificador, nome, conselho, UF e CBO de cada profissional.
 if exists (
  select 1 from public.clinica_guia_itens gi
  left join public.clinica_profissionais pr
   on pr.id=gi.profissional_id and pr.tenant_id=gi.tenant_id
  where gi.guia_id=any(v_ids) and gi.tenant_id=p_tenant_id
   and (pr.id is null
    or nullif(btrim(coalesce(pr.nome,'')),'') is null
    or nullif(btrim(coalesce(pr.codigo_conselho_ans,'')),'') is null
    or nullif(btrim(coalesce(pr.numero_conselho,'')),'') is null
    or nullif(btrim(coalesce(pr.uf_conselho,'')),'') is null
    or nullif(btrim(coalesce(pr.cbo,'')),'') is null
    or (nullif(btrim(coalesce(pr.codigo_prestador,'')),'') is null
       and nullif(btrim(coalesce(pr.cpf,'')),'') is null))
 ) then
   raise exception 'PROFISSIONAL_SEM_IDENTIFICACAO_EQUIPESADT'
     using errcode='23514';
 end if;

 -- Adotar chave de prestador e data declarada, sem sobrescrever o
 -- evento real da autorização. O XSD usa data de autorização declarada.
 update public.clinica_autorizacoes_tiss a
    set resposta=coalesce(a.resposta,'{}'::jsonb)
       ||jsonb_build_object('data_autorizacao_informada',p_data_autorizacao::text,
           'consolidacao_tiss',true),
       updated_at=clock_timestamp()
 where a.tenant_id=p_tenant_id and a.id=v_auth.id;

 perform 1 from public.clinica_guia_itens gi
 where gi.tenant_id=p_tenant_id and gi.guia_id=any(v_ids)
 order by gi.id;

 select coalesce(sum(gi.valor_total),0) into v_total_antes
 from public.clinica_guia_itens gi
 where gi.tenant_id=p_tenant_id and gi.guia_id=any(v_ids);
 select coalesce(max(sequencia),0) into v_max_seq
 from public.clinica_guia_itens where guia_id=v_root.id and tenant_id=p_tenant_id;

 -- Copia lançamentos para a guia principal mantendo intactos os originais,
 -- que passam a integrar o histórico cancelado.
 insert into public.clinica_guia_itens(
    tenant_id,guia_id,sequencia,codigo_tabela,codigo_procedimento,descricao,
    data_execucao,quantidade,valor_unitario,valor_total,profissional_id,cbo,
    via_acesso,tecnica_utilizada,reducao_acrescimo,metadata,
    tipo_lancamento,tipo_despesa,codigo_despesa,unidade_medida,catalogo_item_id
 )
 select gi.tenant_id,v_root.id,v_max_seq+
      row_number() over(order by gi.data_execucao,g.id,gi.sequencia,gi.id),
    gi.codigo_tabela,gi.codigo_procedimento,gi.descricao,
    gi.data_execucao,gi.quantidade,gi.valor_unitario,gi.valor_total,
    gi.profissional_id,gi.cbo,gi.via_acesso,gi.tecnica_utilizada,
    gi.reducao_acrescimo,
    coalesce(gi.metadata,'{}'::jsonb)
      || jsonb_build_object(
        'consolidacao_tiss',true,
        'origem_item_guia_id',gi.id::text,
        'origem_guia_id',g.id::text,
        'origem_atendimento_id',g.atendimento_id::text,
        'origem_autorizacao_id',g.autorizacao_id::text
      ),
    gi.tipo_lancamento,gi.tipo_despesa,gi.codigo_despesa,
    gi.unidade_medida,gi.catalogo_item_id
 from public.clinica_guia_itens gi
 join public.clinica_guias_tiss g
   on g.id=gi.guia_id and g.tenant_id=gi.tenant_id
 where gi.tenant_id=p_tenant_id and gi.guia_id=any(v_ids)
   and g.id<>v_root.id;
 get diagnostics v_inserted=row_count;

 if v_inserted=0 or
   (select count(*) from public.clinica_guia_itens
    where guia_id=v_root.id and tenant_id=p_tenant_id)<>v_item_count then
   raise exception 'CONSOLIDACAO_ITENS_INCOMPLETA' using errcode='23514';
 end if;

 select coalesce(sum(valor_total),0) into v_total_depois
 from public.clinica_guia_itens where guia_id=v_root.id and tenant_id=p_tenant_id;
 if v_total_depois<>v_total_antes then
   raise exception 'DIVERGENCIA_VALOR_CONSOLIDADO_TISS'
     using errcode='23514';
 end if;

 -- Armazena vínculo de cada atendimento e versão na própria guia.
 update public.clinica_guias_tiss g
 set campos_tiss=coalesce(g.campos_tiss,'{}'::jsonb)
      || jsonb_build_object(
        'consolidacaoAutorizacao',
        jsonb_build_object(
          'mesmoBeneficiario',true,
          'tipoGuia','SP_SADT',
          'versaoXsd',g.versao_tiss,
          'numeroGuiaOperadora',v_auth.numero_guia_operadora,
          'senhaAutorizacao',v_auth.senha_autorizacao,
          'dataAutorizacaoInformada',p_data_autorizacao::text,
          'quantidadeAtendimentos',v_count,
          'guiasOrigem',to_jsonb(v_ids),
          'consolidadoEm',clock_timestamp(),
          'consolidadoPor',(select auth.uid())
        )
      ),
     updated_at=clock_timestamp()
 where g.tenant_id=p_tenant_id and g.id=v_root.id;

 update public.clinica_guias_tiss g
 set status='cancelada',
     campos_tiss=coalesce(g.campos_tiss,'{}'::jsonb)
       ||jsonb_build_object(
         'consolidadaNaGuiaId',v_root.id::text,
         'consolidadaNaGuiaNumero',v_root.numero_guia_prestador,
         'motivoCancelamento','Itens faturados na guia SP/SADT consolidada; historico preservado'
       ),
     updated_at=clock_timestamp()
 where g.tenant_id=p_tenant_id and g.id=any(v_ids) and g.id<>v_root.id;
 get diagnostics v_cancelled=row_count;

 if v_cancelled<>v_count-1
 or (select count(*) from public.clinica_guias_tiss
     where id=any(v_ids) and tenant_id=p_tenant_id and status='cancelada')<>v_count-1
 or (select count(*) from public.clinica_guia_itens
     where guia_id=v_root.id and tenant_id=p_tenant_id)<>v_item_count
 then raise exception 'NAO_CONSOLIDOU_TODAS_GUIAS' using errcode='23514'; end if;

 return jsonb_build_object(
   'guia_id',v_root.id,
   'numero_guia_prestador',v_root.numero_guia_prestador,
   'guias_origem',v_count,
   'guias_arquivadas',v_cancelled,
   'itens_total',v_item_count,
   'valor_total',v_total_depois,
   'versao_tiss',v_root.versao_tiss,
   'data_autorizacao_informada',p_data_autorizacao,
   'status','rascunho'
 );
end
$function$;


create or replace function public.clinica_consolidar_guias_sadt_autorizacao(
 p_tenant_id uuid, p_guia_ids uuid[], p_data_autorizacao date
) returns jsonb language sql security invoker set search_path=''
as $wrapper$
 select private.clinica_consolidar_guias_sadt_autorizacao_impl($1,$2,$3);
$wrapper$;

revoke all on function private.clinica_consolidar_guias_sadt_autorizacao_impl(uuid,uuid[],date)
 from public,anon;
grant execute on function private.clinica_consolidar_guias_sadt_autorizacao_impl(uuid,uuid[],date)
 to authenticated;
revoke all on function public.clinica_consolidar_guias_sadt_autorizacao(uuid,uuid[],date)
 from public,anon;
grant execute on function public.clinica_consolidar_guias_sadt_autorizacao(uuid,uuid[],date)
 to authenticated;

comment on function private.clinica_consolidar_guias_sadt_autorizacao_impl(uuid,uuid[],date)
 is 'Operacao transacional restrita; valida auth.uid, tenant, seguranca de cobranca, beneficiario, autorizacao, versao TISS e itens antes de consolidar.';
