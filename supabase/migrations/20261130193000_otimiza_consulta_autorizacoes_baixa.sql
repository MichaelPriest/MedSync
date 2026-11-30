-- Otimiza a consulta de autorizações TISS para baixa em lote.
-- Agrega consumo e reservas uma única vez por item, sem consultar cada sessão isoladamente.
create index if not exists clinica_agenda_reserva_autorizacao_idx
on public.clinica_agenda (tenant_id, autorizacao_item_compartilhado_id)
where autorizacao_item_compartilhado_id is not null
  and status in ('agendado','confirmado','presente','atendido');

create index if not exists clinica_guia_itens_autorizacao_consumo_idx
on public.clinica_guia_itens (tenant_id, (metadata->>'autorizacao_item_id'))
where metadata->>'autorizacao_status'='autorizado';

CREATE OR REPLACE FUNCTION public.clinica_opcoes_autorizacao_baixa(p_tenant_id uuid, p_agenda_ids uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare
  v_count integer;
  v_result jsonb;
begin
  if not exists (
    select 1 from public.profiles p
    where p.id=auth.uid() and p.tenant_id=p_tenant_id
      and coalesce(p.status,'ativo')='ativo'
      and (p.role='admin_grupo' or p.is_tenant_admin)
  ) then
    raise exception 'ACESSO_RESTRITO_BAIXA' using errcode='42501';
  end if;

  if coalesce(cardinality(p_agenda_ids),0) not between 1 and 100
     or (select count(distinct x) from unnest(p_agenda_ids) x)<>cardinality(p_agenda_ids) then
    return '[]'::jsonb;
  end if;

  select count(*) into v_count
  from public.clinica_agenda a
  where a.tenant_id=p_tenant_id and a.id=any(p_agenda_ids)
    and a.tipo='terapia'
    and a.status in ('agendado','confirmado','presente','atendido')
    and a.fim<=now();

  if v_count<>cardinality(p_agenda_ids) then return '[]'::jsonb; end if;

  with sessoes as materialized (
    select a.*
    from public.clinica_agenda a
    where a.tenant_id=p_tenant_id and a.id=any(p_agenda_ids)
  ),
  itens_candidatos as materialized (
    select distinct ai.id item_id, ai.autorizacao_id, ai.atendimento_id,
           ai.tenant_id, ai.quantidade_autorizada, ai.quantidade_utilizada,
           ai.codigo_tabela, ai.codigo_procedimento, ai.descricao, ai.validade_ate,
           g.id guia_id, g.created_at, g.numero_guia_prestador,
           au.numero_guia_operadora, au.validade_senha, au.cobertura_inicio,
           au.cobertura_fim, au.status status_autorizacao
    from sessoes s
    join public.clinica_guias_tiss g
      on g.tenant_id=s.tenant_id and g.paciente_id=s.paciente_id
     and g.beneficiario_id=s.beneficiario_id and g.convenio_id=s.convenio_id
     and g.unidade_id=s.unidade_id
    join public.clinica_atendimentos atd
      on atd.tenant_id=g.tenant_id and atd.id=g.atendimento_id
    join public.clinica_autorizacoes_tiss au
      on au.tenant_id=g.tenant_id and au.id=g.autorizacao_id
     and au.atendimento_id=g.atendimento_id
    join public.clinica_autorizacao_itens ai
      on ai.tenant_id=au.tenant_id and ai.autorizacao_id=au.id
     and ai.atendimento_id=au.atendimento_id
    where g.tipo_guia='SP_SADT' and g.status in ('rascunho','pendencia')
      and g.numero_lote is null and g.protocolo is null
      and g.xml_enviado is null and g.guia_conciliacao_id is null
      and not exists (
        select 1 from public.clinica_lote_guias lg
        where lg.tenant_id=g.tenant_id and lg.guia_id=g.id
      )
      and date_trunc('month',atd.data_entrada at time zone 'America/Sao_Paulo')
          =date_trunc('month',s.inicio at time zone 'America/Sao_Paulo')
      and atd.agenda_id is distinct from s.id
      and g.campos_tiss->>'tipoAtendimento'=s.tiss_tipo_atendimento
      and g.campos_tiss->>'regimeAtendimento'=s.tiss_regime_atendimento
      and g.campos_tiss->>'indicadorAcidente'=s.tiss_indicador_acidente
      and au.status in ('autorizada','parcial')
      and nullif(btrim(au.numero_guia_operadora),'') is not null
      and nullif(btrim(au.senha_autorizacao),'') is not null
      and private.clinica_data_autorizacao_sessao(au)
          <=(s.inicio at time zone 'America/Sao_Paulo')::date
      and (au.validade_senha is null or au.validade_senha >= (s.inicio at time zone 'America/Sao_Paulo')::date)
      and private.clinica_data_na_cobertura(au.cobertura_inicio,au.cobertura_fim,
          (s.inicio at time zone 'America/Sao_Paulo')::date)
      and (ai.validade_ate is null or ai.validade_ate >= (s.inicio at time zone 'America/Sao_Paulo')::date)
      and ai.status in ('autorizado','parcial')
      and ai.codigo_tabela=s.codigo_tabela_previsto
      and ai.codigo_procedimento=s.codigo_tuss_previsto
      and not exists (
        select 1 from public.clinica_autorizacao_itens x
        where x.tenant_id=ai.tenant_id and x.autorizacao_id=ai.autorizacao_id
          and x.id<>ai.id and x.codigo_tabela=ai.codigo_tabela
          and x.codigo_procedimento=ai.codigo_procedimento
          and x.status in ('autorizado','parcial')
      )
      and not exists (
        select 1 from public.clinica_guias_tiss gg
        join public.clinica_autorizacoes_tiss aa
          on aa.id=gg.autorizacao_id and aa.tenant_id=gg.tenant_id
        where gg.tenant_id=g.tenant_id and gg.paciente_id=g.paciente_id
          and gg.beneficiario_id=g.beneficiario_id and gg.unidade_id=g.unidade_id
          and gg.convenio_id=g.convenio_id and gg.status<>'cancelada'
          and aa.id<>au.id and aa.numero_guia_operadora=au.numero_guia_operadora
          and aa.senha_autorizacao=au.senha_autorizacao
      )
  ),
  ids_itens as (
    select distinct item_id, tenant_id from itens_candidatos
  ),
  consumo as (
    select i.tenant_id, (i.metadata->>'autorizacao_item_id')::uuid item_id,
           sum(i.quantidade) quantidade
    from public.clinica_guia_itens i
    join ids_itens ids on ids.tenant_id=i.tenant_id
      and ids.item_id=(i.metadata->>'autorizacao_item_id')::uuid
    join public.clinica_guias_tiss gg
      on gg.tenant_id=i.tenant_id and gg.id=i.guia_id
    where i.metadata->>'autorizacao_status'='autorizado'
      and gg.status<>'cancelada'
    group by i.tenant_id,(i.metadata->>'autorizacao_item_id')::uuid
  ),
  reservas as (
    select a.tenant_id,a.autorizacao_item_compartilhado_id item_id,count(*) quantidade
    from public.clinica_agenda a
    join ids_itens ids on ids.tenant_id=a.tenant_id
      and ids.item_id=a.autorizacao_item_compartilhado_id
    where a.status in ('agendado','confirmado','presente','atendido')
      and not exists (
        select 1 from public.clinica_procedimentos_executados pe
        join public.clinica_atendimentos atd
          on atd.id=pe.atendimento_id and atd.tenant_id=pe.tenant_id
        where atd.agenda_id=a.id and pe.tenant_id=a.tenant_id
          and pe.guia_id=a.autorizacao_guia_compartilhada_id
          and pe.guia_item_id is not null
      )
    group by a.tenant_id,a.autorizacao_item_compartilhado_id
  ),
  candidatos as (
    select s.id agenda_id,s.autorizacao_item_compartilhado_id,
           c.guia_id,c.item_id,c.created_at,c.numero_guia_prestador,
           c.numero_guia_operadora,c.validade_senha,c.cobertura_inicio,c.cobertura_fim,
           c.codigo_tabela,c.codigo_procedimento,c.descricao,c.quantidade_autorizada,
           c.quantidade_utilizada,
           coalesce(r.quantidade,0) reservas,
           coalesce(cons.quantidade,0) consumo_confirmado
    from sessoes s
    join itens_candidatos c
      on c.codigo_tabela=s.codigo_tabela_previsto
     and c.codigo_procedimento=s.codigo_tuss_previsto
    left join reservas r on r.tenant_id=p_tenant_id and r.item_id=c.item_id
    left join consumo cons on cons.tenant_id=p_tenant_id and cons.item_id=c.item_id
    where (
      (s.autorizacao_item_compartilhado_id is null and s.status in ('agendado','confirmado') and s.checkin_em is null)
      or s.autorizacao_item_compartilhado_id=c.item_id
    )
      and c.quantidade_utilizada=coalesce(cons.quantidade,0)
  ),
  grupos as (
    select guia_id,item_id,min(created_at) created_at,
           min(numero_guia_prestador) numero_guia_prestador,
           min(numero_guia_operadora) numero_guia_operadora,
           min(validade_senha) validade_senha,
           min(cobertura_inicio) cobertura_inicio,min(cobertura_fim) cobertura_fim,
           min(codigo_tabela) codigo_tabela,min(codigo_procedimento) codigo_procedimento,
           min(descricao) descricao,min(quantidade_autorizada) autorizadas,
           min(quantidade_utilizada) utilizadas,min(reservas) reservas,
           count(distinct agenda_id) sessoes,
           count(*) filter(where autorizacao_item_compartilhado_id is null) novas,
           min(quantidade_autorizada-quantidade_utilizada-reservas
               -case when autorizacao_item_compartilhado_id is not null then 1 else 0 end) saldo_livre
    from candidatos
    group by guia_id,item_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'guia_id',g.guia_id,'item_id',g.item_id,
    'numero_guia_prestador',g.numero_guia_prestador,
    'numero_guia_operadora',g.numero_guia_operadora,
    'data_autorizacao',private.clinica_data_autorizacao_sessao(au),
    'validade_ate',least(i.validade_ate,au.validade_senha),
    'cobertura_inicio',g.cobertura_inicio,'cobertura_fim',g.cobertura_fim,
    'codigo_tabela',g.codigo_tabela,'codigo',g.codigo_procedimento,
    'descricao',g.descricao,'autorizadas',g.autorizadas,
    'utilizadas',g.utilizadas,'reservadas',g.reservas,
    'saldo',g.saldo_livre,'novas',g.novas
  ) order by g.created_at,g.item_id),'[]'::jsonb)
  into v_result
  from grupos g
  join public.clinica_autorizacao_itens i on i.tenant_id=p_tenant_id and i.id=g.item_id
  join public.clinica_guias_tiss guia on guia.tenant_id=p_tenant_id and guia.id=g.guia_id
  join public.clinica_autorizacoes_tiss au on au.tenant_id=p_tenant_id and au.id=guia.autorizacao_id
  where g.sessoes=v_count and g.saldo_livre>=g.novas;

  return v_result;
end
$function$


revoke all on function public.clinica_opcoes_autorizacao_baixa(uuid,uuid[]) from public,anon;
grant execute on function public.clinica_opcoes_autorizacao_baixa(uuid,uuid[]) to authenticated;
