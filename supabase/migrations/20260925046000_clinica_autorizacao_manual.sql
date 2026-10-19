-- Autorizações TISS manuais para a Clínica ambulatorial.
-- Mantém o webservice como opção, sem torná-lo pré-requisito operacional.

create or replace function public.clinica_registrar_autorizacao_manual(
  p_tenant_id uuid,
  p_guia_id uuid,
  p_status text,
  p_numero_guia_operadora text default null,
  p_senha_autorizacao text default null,
  p_validade_senha date default null,
  p_protocolo text default null,
  p_observacao text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_catalog
as $manual$
declare
  v_guia public.clinica_guias_tiss%rowtype;
  v_autorizacao public.clinica_autorizacoes_tiss%rowtype;
  v_status text := lower(btrim(coalesce(p_status, '')));
  v_numero_guia_operadora text := nullif(btrim(coalesce(p_numero_guia_operadora, '')), '');
  v_senha text := nullif(btrim(coalesce(p_senha_autorizacao, '')), '');
  v_protocolo text := nullif(btrim(coalesce(p_protocolo, '')), '');
  v_observacao text := nullif(btrim(coalesce(p_observacao, '')), '');
  v_reutilizar_manual boolean := false;
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501';
  end if;

  if v_status not in ('solicitada','autorizada','parcial','negada','cancelada') then
    raise exception 'STATUS_AUTORIZACAO_INVALIDO' using errcode='23514';
  end if;

  select *
    into v_guia
    from public.clinica_guias_tiss
   where tenant_id = p_tenant_id
     and id = p_guia_id
   for update;

  if not found then
    raise exception 'GUIA_NAO_LOCALIZADA';
  end if;

  if v_guia.autorizacao_id is not null then
    select *
      into v_autorizacao
      from public.clinica_autorizacoes_tiss
     where tenant_id = p_tenant_id
       and id = v_guia.autorizacao_id
       and atendimento_id = v_guia.atendimento_id
       and coalesce(resposta->>'origem','') = 'manual'
     for update;

    v_reutilizar_manual := found;
  end if;

  if v_reutilizar_manual then
    update public.clinica_autorizacoes_tiss
       set numero_guia_operadora = v_numero_guia_operadora,
           senha_autorizacao = v_senha,
           validade_senha = p_validade_senha,
           status = v_status,
           resposta = coalesce(resposta, '{}'::jsonb)
             || jsonb_strip_nulls(jsonb_build_object(
                  'origem', 'manual',
                  'observacao', v_observacao,
                  'protocolo', v_protocolo,
                  'registrado_por', (select auth.uid()),
                  'registrado_em', clock_timestamp()
                )),
           respondido_em = clock_timestamp(),
           updated_at = clock_timestamp()
     where tenant_id = p_tenant_id
       and id = v_autorizacao.id
    returning * into v_autorizacao;
  else
    insert into public.clinica_autorizacoes_tiss (
      tenant_id,
      atendimento_id,
      convenio_id,
      numero_guia_operadora,
      senha_autorizacao,
      validade_senha,
      status,
      solicitacao,
      resposta,
      solicitado_em,
      respondido_em
    ) values (
      p_tenant_id,
      v_guia.atendimento_id,
      v_guia.convenio_id,
      v_numero_guia_operadora,
      v_senha,
      p_validade_senha,
      v_status,
      jsonb_strip_nulls(jsonb_build_object(
        'origem', 'manual',
        'guia_id', v_guia.id,
        'numero_guia_prestador', v_guia.numero_guia_prestador
      )),
      jsonb_strip_nulls(jsonb_build_object(
        'origem', 'manual',
        'observacao', v_observacao,
        'protocolo', v_protocolo,
        'registrado_por', (select auth.uid()),
        'registrado_em', clock_timestamp()
      )),
      clock_timestamp(),
      clock_timestamp()
    )
    returning * into v_autorizacao;
  end if;

  if v_guia.status in ('rascunho','pendencia') then
    update public.clinica_guias_tiss
       set autorizacao_id = v_autorizacao.id,
           numero_guia_operadora = coalesce(v_numero_guia_operadora, numero_guia_operadora),
           protocolo = coalesce(v_protocolo, protocolo),
           updated_at = clock_timestamp()
     where tenant_id = p_tenant_id
       and id = p_guia_id;
  else
    update public.clinica_guias_tiss
       set autorizacao_id = v_autorizacao.id,
           protocolo = coalesce(v_protocolo, protocolo),
           updated_at = clock_timestamp()
     where tenant_id = p_tenant_id
       and id = p_guia_id;
  end if;

  return jsonb_build_object(
    'autorizacao', to_jsonb(v_autorizacao),
    'guia_id', p_guia_id,
    'origem', 'manual',
    'atualizada', v_reutilizar_manual
  );
end
$manual$;

revoke all on function public.clinica_registrar_autorizacao_manual(
  uuid, uuid, text, text, text, date, text, text
) from public, anon;

grant execute on function public.clinica_registrar_autorizacao_manual(
  uuid, uuid, text, text, text, date, text, text
) to authenticated;

comment on function public.clinica_registrar_autorizacao_manual(
  uuid, uuid, text, text, text, date, text, text
) is
  'Registra ou atualiza manualmente a autorização TISS de uma guia ambulatorial, preservando o webservice como fluxo opcional e mantendo vínculo transacional com a guia.';
