CREATE OR REPLACE FUNCTION private.clinica_proteger_vinculo_sessao()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if (new.autorizacao_guia_compartilhada_id is null) <> (new.autorizacao_item_compartilhado_id is null) then raise exception 'VINCULO_AUTORIZACAO_INCOMPLETO'; end if;
 if tg_op='UPDATE' and old.autorizacao_guia_compartilhada_id is not null then
  if (new.autorizacao_guia_compartilhada_id is distinct from old.autorizacao_guia_compartilhada_id or new.autorizacao_item_compartilhado_id is distinct from old.autorizacao_item_compartilhado_id) and (old.status not in ('agendado','confirmado') or old.checkin_em is not null) then raise exception 'VINCULO_AUTORIZACAO_JA_INICIADO'; end if;
  if new.autorizacao_guia_compartilhada_id is not null and (new.paciente_id is distinct from old.paciente_id or new.beneficiario_id is distinct from old.beneficiario_id or new.unidade_id is distinct from old.unidade_id or new.convenio_id is distinct from old.convenio_id or new.codigo_tuss_previsto is distinct from old.codigo_tuss_previsto or new.codigo_tabela_previsto is distinct from old.codigo_tabela_previsto or new.inicio is distinct from old.inicio or new.tipo is distinct from old.tipo or new.tiss_tipo_atendimento is distinct from old.tiss_tipo_atendimento or new.tiss_regime_atendimento is distinct from old.tiss_regime_atendimento or new.tiss_indicador_acidente is distinct from old.tiss_indicador_acidente) then raise exception 'DESVINCULE_AUTORIZACAO_ANTES_DE_ALTERAR_SESSAO'; end if;
 end if;
 if new.autorizacao_item_compartilhado_id is not null and (tg_op='INSERT' or new.autorizacao_item_compartilhado_id is distinct from old.autorizacao_item_compartilhado_id or new.autorizacao_guia_compartilhada_id is distinct from old.autorizacao_guia_compartilhada_id) then
  if tg_op='INSERT' then raise exception 'VINCULE_AUTORIZACAO_APOS_CRIAR_SESSAO'; end if;
  if new.status not in ('agendado','confirmado') or new.checkin_em is not null or new.tenant_id is distinct from old.tenant_id or new.paciente_id is distinct from old.paciente_id or new.beneficiario_id is distinct from old.beneficiario_id or new.unidade_id is distinct from old.unidade_id or new.convenio_id is distinct from old.convenio_id or new.codigo_tuss_previsto is distinct from old.codigo_tuss_previsto or new.codigo_tabela_previsto is distinct from old.codigo_tabela_previsto or new.inicio is distinct from old.inicio or new.tipo is distinct from old.tipo or new.tiss_tipo_atendimento is distinct from old.tiss_tipo_atendimento or new.tiss_regime_atendimento is distinct from old.tiss_regime_atendimento or new.tiss_indicador_acidente is distinct from old.tiss_indicador_acidente then raise exception 'SALVE_DADOS_DA_SESSAO_ANTES_DE_VINCULAR_AUTORIZACAO'; end if;
  perform 1 from public.clinica_guias_tiss where tenant_id=new.tenant_id and id=new.autorizacao_guia_compartilhada_id for update;
  perform 1 from public.clinica_autorizacao_itens where tenant_id=new.tenant_id and id=new.autorizacao_item_compartilhado_id for update;
  if old.status not in ('agendado','confirmado') or old.checkin_em is not null or not exists(select 1 from jsonb_array_elements(public.clinica_listar_autorizacoes_sessao(new.tenant_id,new.id)) c where c->>'guia_id'=new.autorizacao_guia_compartilhada_id::text and c->>'item_id'=new.autorizacao_item_compartilhado_id::text) then raise exception 'AUTORIZACAO_INCOMPATIVEL_OU_SALDO_INSUFICIENTE'; end if;
 end if;
 return new;
end
$function$
;
