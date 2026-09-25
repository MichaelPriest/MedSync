-- Persistência atômica do resultado de elegibilidade da Clínica.
-- RPC interna, executada somente pela service_role da Edge Function.

create or replace function public.clinica_registrar_resultado_elegibilidade(
  p_tenant_id uuid,
  p_beneficiario_id uuid,
  p_unidade_id uuid,
  p_elegivel boolean,
  p_resposta text,
  p_motivo_negativa text,
  p_codigo_glosa text,
  p_validade_carteira date,
  p_http_status integer,
  p_protocolo text,
  p_dados_operacionais jsonb,
  p_consultado_por uuid
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_catalog
as $elig$
declare
  v_beneficiario public.clinica_beneficiarios%rowtype;
  v_historico public.clinica_elegibilidade_historico%rowtype;
  v_status text;
  v_agora timestamptz := now();
begin
  select *
    into v_beneficiario
    from public.clinica_beneficiarios
   where tenant_id = p_tenant_id
     and id = p_beneficiario_id
   for update;

  if not found then
    raise exception 'BENEFICIARIO_NAO_LOCALIZADO' using errcode='P0002';
  end if;

  if p_unidade_id is not null
     and not exists (
       select 1
       from public.unidades u
       where u.id = p_unidade_id
         and u.tenant_id = p_tenant_id
     ) then
    raise exception 'UNIDADE_FORA_DO_TENANT' using errcode='23514';
  end if;

  v_status := case
    when p_elegivel is true then 'ativa'
    when p_elegivel is false then 'inativa'
    else 'erro'
  end;

  insert into public.clinica_elegibilidade_historico (
    tenant_id,
    beneficiario_id,
    paciente_id,
    convenio_id,
    unidade_id,
    numero_carteira_snapshot,
    elegivel,
    status_resultado,
    resposta,
    motivo_negativa,
    codigo_glosa,
    validade_carteira,
    http_status,
    dados_operacionais,
    consultado_por,
    consultado_em
  ) values (
    p_tenant_id,
    v_beneficiario.id,
    v_beneficiario.paciente_id,
    v_beneficiario.convenio_id,
    coalesce(p_unidade_id, v_beneficiario.unidade_id),
    v_beneficiario.numero_carteira,
    p_elegivel,
    v_status,
    nullif(btrim(coalesce(p_resposta, '')), ''),
    nullif(btrim(coalesce(p_motivo_negativa, '')), ''),
    nullif(btrim(coalesce(p_codigo_glosa, '')), ''),
    p_validade_carteira,
    p_http_status,
    coalesce(p_dados_operacionais, '{}'::jsonb),
    p_consultado_por,
    v_agora
  )
  returning * into v_historico;

  update public.clinica_beneficiarios
     set elegibilidade_status = v_status,
         elegibilidade_verificada_em = v_agora,
         elegibilidade_protocolo = nullif(btrim(coalesce(p_protocolo, '')), ''),
         elegibilidade_mensagem = coalesce(
           nullif(btrim(coalesce(p_motivo_negativa, '')), ''),
           nullif(btrim(coalesce(p_resposta, '')), '')
         ),
         validade_carteira = coalesce(p_validade_carteira, validade_carteira),
         updated_at = v_agora
   where tenant_id = p_tenant_id
     and id = v_beneficiario.id;

  return jsonb_build_object(
    'historico_id', v_historico.id,
    'beneficiario_id', v_beneficiario.id,
    'status', v_status,
    'elegivel', p_elegivel,
    'consultado_em', v_agora,
    'protocolo', nullif(btrim(coalesce(p_protocolo, '')), '')
  );
end
$elig$;

revoke all on function public.clinica_registrar_resultado_elegibilidade(
  uuid, uuid, uuid, boolean, text, text, text, date, integer, text, jsonb, uuid
) from public, anon, authenticated;

grant execute on function public.clinica_registrar_resultado_elegibilidade(
  uuid, uuid, uuid, boolean, text, text, text, date, integer, text, jsonb, uuid
) to service_role;

comment on function public.clinica_registrar_resultado_elegibilidade(
  uuid, uuid, uuid, boolean, text, text, text, date, integer, text, jsonb, uuid
) is
  'RPC interna que grava histórico e atualiza o estado atual da elegibilidade do beneficiário em uma única transação.';
