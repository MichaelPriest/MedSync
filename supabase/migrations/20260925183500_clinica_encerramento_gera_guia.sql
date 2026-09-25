-- MedSync Clínica — encerramento ambulatorial deve materializar a guia TISS.
-- Corrige atendimentos em pronto_faturar que ficaram invisíveis no Faturamento
-- porque o RPC de encerramento não criava clinica_guias_tiss.

create or replace function public.clinica_garantir_guia_faturamento(
  p_tenant_id uuid,
  p_atendimento_id uuid
)
returns public.clinica_guias_tiss
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
declare
  v_atendimento public.clinica_atendimentos%rowtype;
  v_guia public.clinica_guias_tiss%rowtype;
  v_resolucao jsonb;
  v_versao_tiss text;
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

  select *
    into v_atendimento
    from public.clinica_atendimentos a
   where a.id = p_atendimento_id
     and a.tenant_id = p_tenant_id;

  if not found then
    raise exception 'ATENDIMENTO_NAO_LOCALIZADO' using errcode = 'P0002';
  end if;

  if v_atendimento.convenio_id is null then
    raise exception 'ATENDIMENTO_SEM_CONVENIO'
      using errcode = '23514',
            hint = 'Vincule um convênio ao atendimento antes de encaminhá-lo ao faturamento.';
  end if;

  select *
    into v_guia
    from public.clinica_guias_tiss g
   where g.tenant_id = p_tenant_id
     and g.atendimento_id = p_atendimento_id
     and g.tipo_guia = v_atendimento.tipo_guia_tiss
   order by g.created_at desc
   limit 1;

  if found then
    return v_guia;
  end if;

  v_resolucao := public.clinica_resolver_versao_tiss(
    p_tenant_id,
    v_atendimento.convenio_id,
    coalesce(v_atendimento.data_entrada::date, current_date)
  );
  v_versao_tiss := nullif(btrim(coalesce(v_resolucao->>'versao_tiss', '')), '');

  if v_versao_tiss is null then
    raise exception 'CONVENIO_SEM_VERSAO_TISS_VIGENTE'
      using errcode = '23514',
            hint = 'Configure a versão TISS vigente do convênio para a data do atendimento.';
  end if;

  insert into public.clinica_guias_tiss (
    tenant_id,
    unidade_id,
    atendimento_id,
    paciente_id,
    beneficiario_id,
    convenio_id,
    profissional_id,
    tipo_guia,
    versao_tiss,
    status,
    campos_tiss
  ) values (
    p_tenant_id,
    v_atendimento.unidade_id,
    v_atendimento.id,
    v_atendimento.paciente_id,
    v_atendimento.beneficiario_id,
    v_atendimento.convenio_id,
    v_atendimento.profissional_id,
    v_atendimento.tipo_guia_tiss,
    v_versao_tiss,
    'rascunho',
    jsonb_build_object(
      'caraterAtendimento', v_atendimento.carater_atendimento,
      'indicacaoClinica', v_atendimento.indicacao_clinica,
      'tipoAtendimento', v_atendimento.tiss_tipo_atendimento,
      'indicadorAcidente', v_atendimento.tiss_indicador_acidente,
      'tipoConsulta', v_atendimento.tiss_tipo_consulta,
      'motivoEncerramento', v_atendimento.tiss_motivo_encerramento,
      'coberturaEspecial', v_atendimento.tiss_cobertura_especial,
      'regimeAtendimento', v_atendimento.tiss_regime_atendimento,
      'saudeOcupacional', v_atendimento.tiss_saude_ocupacional,
      'atendimentoRN', case when v_atendimento.atendimento_rn then 'S' else 'N' end
    )
  )
  returning * into v_guia;

  return v_guia;
end;
$$;

revoke all on function public.clinica_garantir_guia_faturamento(uuid, uuid) from public, anon;
grant execute on function public.clinica_garantir_guia_faturamento(uuid, uuid) to authenticated;

create or replace function public.clinica_encerrar_atendimento_ambulatorial(
  p_tenant_id uuid,
  p_atendimento_id uuid,
  p_desfecho text,
  p_orientacoes text,
  p_retorno_em date default null,
  p_destino_encaminhamento text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
declare
  v_atendimento public.clinica_atendimentos%rowtype;
  v_encerramento public.clinica_atendimento_encerramentos%rowtype;
  v_guia public.clinica_guias_tiss%rowtype;
  v_desfecho text := lower(btrim(coalesce(p_desfecho, '')));
  v_orientacoes text := btrim(coalesce(p_orientacoes, ''));
  v_snapshot jsonb;
  v_pendencias jsonb := '[]'::jsonb;
  v_agora timestamptz := now();
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode = '42501';
  end if;

  if v_desfecho not in ('conclusao','retorno_programado','encaminhamento_externo') then
    raise exception 'DESFECHO_AMBULATORIAL_INVALIDO';
  end if;

  if v_orientacoes = '' then
    raise exception 'ORIENTACOES_OBRIGATORIAS';
  end if;

  if v_desfecho = 'retorno_programado' and p_retorno_em is null then
    raise exception 'DATA_RETORNO_OBRIGATORIA';
  end if;

  if v_desfecho = 'encaminhamento_externo'
     and nullif(btrim(coalesce(p_destino_encaminhamento, '')), '') is null then
    raise exception 'DESTINO_ENCAMINHAMENTO_OBRIGATORIO';
  end if;

  select *
    into v_atendimento
    from public.clinica_atendimentos
   where id = p_atendimento_id
     and tenant_id = p_tenant_id
   for update;

  if not found then
    raise exception 'ATENDIMENTO_NAO_LOCALIZADO';
  end if;

  select *
    into v_encerramento
    from public.clinica_atendimento_encerramentos
   where atendimento_id = p_atendimento_id
     and tenant_id = p_tenant_id;

  if found then
    v_guia := public.clinica_garantir_guia_faturamento(p_tenant_id, p_atendimento_id);
    return jsonb_build_object(
      'atendimento_id', p_atendimento_id,
      'encerramento_id', v_encerramento.id,
      'guia_id', v_guia.id,
      'numero_guia_prestador', v_guia.numero_guia_prestador,
      'status', v_atendimento.status,
      'snapshot_antiglosa', v_encerramento.snapshot_antiglosa,
      'ja_encerrado', true
    );
  end if;

  if v_atendimento.status in ('cancelado','encerrado') then
    raise exception 'ATENDIMENTO_NAO_PODE_SER_ENCERRADO';
  end if;

  if not exists (
    select 1
      from public.clinica_prontuario_evolucoes e
     where e.tenant_id = p_tenant_id
       and e.atendimento_id = p_atendimento_id
       and e.assinado_em is not null
  ) and not exists (
    select 1
      from public.clinica_anamneses a
     where a.tenant_id = p_tenant_id
       and a.atendimento_id = p_atendimento_id
       and a.assinado_em is not null
  ) then
    raise exception 'ATENDIMENTO_SEM_REGISTRO_CLINICO_ASSINADO';
  end if;

  if exists (
    select 1
      from public.clinica_prescricoes p
     where p.tenant_id = p_tenant_id
       and p.atendimento_id = p_atendimento_id
       and p.status = 'rascunho'
  ) then
    raise exception 'PRESCRICOES_EM_RASCUNHO';
  end if;

  if exists (
    select 1
      from public.clinica_documentos_clinicos d
     where d.tenant_id = p_tenant_id
       and d.atendimento_id = p_atendimento_id
       and d.status = 'rascunho'
  ) then
    raise exception 'DOCUMENTOS_CLINICOS_EM_RASCUNHO';
  end if;

  v_snapshot := public.clinica_prontidao_antiglosa_ambulatorial(p_tenant_id, p_atendimento_id);
  v_pendencias := coalesce(v_snapshot->'pendencias', '[]'::jsonb);

  insert into public.clinica_atendimento_encerramentos (
    tenant_id,
    atendimento_id,
    paciente_id,
    profissional_id,
    desfecho,
    orientacoes,
    retorno_em,
    destino_encaminhamento,
    encerrado_em,
    snapshot_antiglosa,
    pendencias_faturamento
  ) values (
    p_tenant_id,
    p_atendimento_id,
    v_atendimento.paciente_id,
    v_atendimento.profissional_id,
    v_desfecho,
    v_orientacoes,
    p_retorno_em,
    nullif(btrim(coalesce(p_destino_encaminhamento, '')), ''),
    v_agora,
    v_snapshot,
    v_pendencias
  )
  returning * into v_encerramento;

  update public.clinica_atendimentos
     set status = 'pronto_faturar',
         data_saida = coalesce(data_saida, v_agora),
         updated_at = v_agora
   where id = p_atendimento_id
     and tenant_id = p_tenant_id
  returning * into v_atendimento;

  v_guia := public.clinica_garantir_guia_faturamento(p_tenant_id, p_atendimento_id);

  return jsonb_build_object(
    'atendimento_id', p_atendimento_id,
    'encerramento_id', v_encerramento.id,
    'guia_id', v_guia.id,
    'numero_guia_prestador', v_guia.numero_guia_prestador,
    'status', 'pronto_faturar',
    'desfecho', v_desfecho,
    'snapshot_antiglosa', v_snapshot,
    'pendencias_faturamento', v_pendencias,
    'ja_encerrado', false
  );
end;
$$;

revoke all on function public.clinica_encerrar_atendimento_ambulatorial(uuid, uuid, text, text, date, text)
  from public, anon;
grant execute on function public.clinica_encerrar_atendimento_ambulatorial(uuid, uuid, text, text, date, text)
  to authenticated;

-- Backfill idempotente para atendimentos já encerrados para faturamento que,
-- pelo defeito anterior, ficaram sem guia. Executado como migration owner,
-- sem depender de auth.uid().
do $$
declare
  v_atendimento public.clinica_atendimentos%rowtype;
  v_resolucao jsonb;
  v_versao_tiss text;
begin
  for v_atendimento in
    select a.*
      from public.clinica_atendimentos a
     where a.status = 'pronto_faturar'
       and a.convenio_id is not null
       and not exists (
         select 1
           from public.clinica_guias_tiss g
          where g.tenant_id = a.tenant_id
            and g.atendimento_id = a.id
            and g.tipo_guia = a.tipo_guia_tiss
       )
  loop
    v_resolucao := public.clinica_resolver_versao_tiss(
      v_atendimento.tenant_id,
      v_atendimento.convenio_id,
      coalesce(v_atendimento.data_entrada::date, current_date)
    );
    v_versao_tiss := nullif(btrim(coalesce(v_resolucao->>'versao_tiss', '')), '');

    if v_versao_tiss is not null then
      insert into public.clinica_guias_tiss (
        tenant_id,
        unidade_id,
        atendimento_id,
        paciente_id,
        beneficiario_id,
        convenio_id,
        profissional_id,
        tipo_guia,
        versao_tiss,
        status,
        campos_tiss
      ) values (
        v_atendimento.tenant_id,
        v_atendimento.unidade_id,
        v_atendimento.id,
        v_atendimento.paciente_id,
        v_atendimento.beneficiario_id,
        v_atendimento.convenio_id,
        v_atendimento.profissional_id,
        v_atendimento.tipo_guia_tiss,
        v_versao_tiss,
        'rascunho',
        jsonb_build_object(
          'caraterAtendimento', v_atendimento.carater_atendimento,
          'indicacaoClinica', v_atendimento.indicacao_clinica,
          'tipoAtendimento', v_atendimento.tiss_tipo_atendimento,
          'indicadorAcidente', v_atendimento.tiss_indicador_acidente,
          'tipoConsulta', v_atendimento.tiss_tipo_consulta,
          'motivoEncerramento', v_atendimento.tiss_motivo_encerramento,
          'coberturaEspecial', v_atendimento.tiss_cobertura_especial,
          'regimeAtendimento', v_atendimento.tiss_regime_atendimento,
          'saudeOcupacional', v_atendimento.tiss_saude_ocupacional,
          'atendimentoRN', case when v_atendimento.atendimento_rn then 'S' else 'N' end
        )
      )
      on conflict (atendimento_id, tipo_guia) do nothing;
    end if;
  end loop;
end
$$;

comment on function public.clinica_garantir_guia_faturamento(uuid, uuid) is
  'Garante de forma idempotente que um atendimento encaminhado ao faturamento possua sua guia TISS na versão vigente do convênio.';
