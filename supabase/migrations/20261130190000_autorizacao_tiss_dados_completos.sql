-- Persistência dos campos completos do formulário de autorização TISS.
-- Mantém compatibilidade com clientes que ainda chamam a assinatura anterior.
create or replace function public.clinica_registrar_autorizacao_manual_periodo(
  p_tenant_id uuid,p_guia_id uuid,p_status text,p_numero_guia_operadora text,
  p_senha_autorizacao text,p_validade_senha date,p_protocolo text,p_observacao text,
  p_data_autorizacao date,p_cobertura_inicio date,p_cobertura_fim date,p_dados_guia jsonb
)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  v_resultado jsonb;
  v_autorizacao public.clinica_autorizacoes_tiss%rowtype;
  v_id uuid;
  v_dados jsonb := coalesce(p_dados_guia,'{}'::jsonb);
begin
  if jsonb_typeof(v_dados)<>'object' or pg_column_size(v_dados)>16384 then
    raise exception 'DADOS_GUIA_INVALIDOS' using errcode='22023';
  end if;
  v_resultado:=public.clinica_registrar_autorizacao_manual_periodo(
    p_tenant_id,p_guia_id,p_status,p_numero_guia_operadora,p_senha_autorizacao,
    p_validade_senha,p_protocolo,p_observacao,p_data_autorizacao,p_cobertura_inicio,p_cobertura_fim
  );
  v_id:=(v_resultado#>>'{autorizacao,id}')::uuid;
  update public.clinica_autorizacoes_tiss
     set resposta=coalesce(resposta,'{}'::jsonb)||jsonb_build_object('dados_guia',v_dados),
         updated_at=clock_timestamp()
   where tenant_id=p_tenant_id and id=v_id
   returning * into v_autorizacao;
  if not found then raise exception 'AUTORIZACAO_NAO_LOCALIZADA';end if;
  return jsonb_set(v_resultado,'{autorizacao}',to_jsonb(v_autorizacao));
end $$;
revoke all on function public.clinica_registrar_autorizacao_manual_periodo(uuid,uuid,text,text,text,date,text,text,date,date,date,jsonb) from public,anon;
grant execute on function public.clinica_registrar_autorizacao_manual_periodo(uuid,uuid,text,text,text,date,text,text,date,date,date,jsonb) to authenticated;
comment on function public.clinica_registrar_autorizacao_manual_periodo(uuid,uuid,text,text,text,date,text,text,date,date,date,jsonb) is 'Registra autorização manual TISS e persiste dados complementares do cabeçalho, beneficiário, solicitante e atendimento.';
