-- Registro manual atômico com data real e intervalo de cobertura.
create or replace function public.clinica_registrar_autorizacao_manual_periodo(p_tenant_id uuid,p_guia_id uuid,p_status text,p_numero_guia_operadora text,p_senha_autorizacao text,p_validade_senha date,p_protocolo text,p_observacao text,p_data_autorizacao date,p_cobertura_inicio date,p_cobertura_fim date)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare g public.clinica_guias_tiss%rowtype; a public.clinica_autorizacoes_tiss%rowtype; r jsonb; v_id uuid;
begin
 if not exists(select 1 from public.profiles p where p.id=auth.uid() and p.tenant_id=p_tenant_id and coalesce(p.status,'ativo')='ativo' and (p.role='admin_grupo' or p.is_tenant_admin)) then raise exception 'ACESSO_RESTRITO_PERIODO' using errcode='42501';end if;
 if (p_cobertura_inicio is null)<>(p_cobertura_fim is null) or p_cobertura_inicio>p_cobertura_fim then raise exception 'PERIODO_INVALIDO';end if;
 if p_status in ('autorizada','parcial') and (p_data_autorizacao is null or p_data_autorizacao>(now() at time zone 'America/Sao_Paulo')::date or (p_validade_senha is not null and p_data_autorizacao>p_validade_senha) or nullif(btrim(p_numero_guia_operadora),'') is null or nullif(btrim(p_senha_autorizacao),'') is null) then raise exception 'INFORME_NUMERO_SENHA_E_DATA_REAL_DA_AUTORIZACAO';end if;
 select * into g from public.clinica_guias_tiss where tenant_id=p_tenant_id and id=p_guia_id for update;
 if not found or g.status not in ('rascunho','pendencia') or g.numero_lote is not null or g.protocolo is not null or g.xml_enviado is not null or g.guia_conciliacao_id is not null or exists(select 1 from public.clinica_lote_guias l where l.tenant_id=g.tenant_id and l.guia_id=g.id) then raise exception 'GUIA_NAO_EDITAVEL';end if;
 if g.autorizacao_id is not null then
  select * into a from public.clinica_autorizacoes_tiss where tenant_id=p_tenant_id and id=g.autorizacao_id and atendimento_id=g.atendimento_id for update;
  if not found or coalesce(a.resposta->>'origem','')<>'manual' or exists(select 1 from public.clinica_autorizacoes_previas r where r.tenant_id=p_tenant_id and r.autorizacao_tiss_id=a.id and r.status='vinculada') then raise exception 'AUTORIZACAO_EXISTENTE_USE_EDICAO_DE_PERIODO';end if;
  if exists(select 1 from public.clinica_autorizacao_itens i where i.tenant_id=p_tenant_id and i.autorizacao_id=a.id and (i.quantidade_utilizada>0 or private.clinica_reservas_autorizacao_sessao(p_tenant_id,i.id,null)>0)) and (p_status,nullif(btrim(p_numero_guia_operadora),''),nullif(btrim(p_senha_autorizacao),''),p_validade_senha,p_data_autorizacao) is distinct from (a.status,a.numero_guia_operadora,a.senha_autorizacao,a.validade_senha,private.clinica_data_autorizacao_sessao(a)) then raise exception 'AUTORIZACAO_COM_CONSUMO_OU_RESERVA_NAO_PERMITE_ALTERAR_DADOS';end if;
 end if;
 r:=public.clinica_registrar_autorizacao_manual(p_tenant_id,p_guia_id,p_status,p_numero_guia_operadora,p_senha_autorizacao,p_validade_senha,null,p_observacao);
 v_id:=(r#>>'{autorizacao,id}')::uuid;
 update public.clinica_autorizacoes_tiss set cobertura_inicio=p_cobertura_inicio,cobertura_fim=p_cobertura_fim,resposta=coalesce(resposta,'{}'::jsonb)||jsonb_build_object('data_autorizacao_informada',p_data_autorizacao,'protocolo',p_protocolo,'periodo_registrado_por',auth.uid(),'periodo_registrado_em',clock_timestamp()),updated_at=clock_timestamp() where tenant_id=p_tenant_id and id=v_id returning * into a;
 return jsonb_set(r,'{autorizacao}',to_jsonb(a));
end $$;
revoke all on function public.clinica_registrar_autorizacao_manual_periodo(uuid,uuid,text,text,text,date,text,text,date,date,date) from public,anon;
grant execute on function public.clinica_registrar_autorizacao_manual_periodo(uuid,uuid,text,text,text,date,text,text,date,date,date) to authenticated;
