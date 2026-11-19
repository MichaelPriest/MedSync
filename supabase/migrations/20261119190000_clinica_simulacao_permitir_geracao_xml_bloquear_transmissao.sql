-- Teste operacional da Clínica: permitir finalizar guia, formar lote e gerar XML.
-- Bloquear somente envio efetivo / protocolo / processamento de dados simulados.

create or replace function private.clinica_impedir_envio_guia_simulacao()
returns trigger
language plpgsql
security invoker
set search_path=''
as $function$
begin
  if (
      new.status in ('enviada','protocolada','processada')
      or new.protocolo is not null
      or new.xml_enviado is not null
     )
     and new.atendimento_id is not null
     and exists (
       select 1 from public.clinica_atendimentos a
        where a.tenant_id=new.tenant_id
          and a.id=new.atendimento_id
          and (
            a.metadata->>'simulacao_teste'='true'
            or a.metadata->>'nao_enviar_a_operadora'='true'
          )
     )
  then
    raise exception 'GUIA_DE_SIMULACAO_NAO_PODE_SER_ENVIADA'
      using errcode='23514',
      hint='Pode fechar a guia, montar o lote e gerar o XML para conferência; não é permitido transmitir, protocolar ou processar esta simulação.';
  end if;
  return new;
end;
$function$;

-- A proteção antiga em status é mantida, mas também cobre alterações de
-- protocolo e xml_enviado mesmo quando o status não é alterado.
drop trigger if exists trg_clinica_impedir_envio_guia_simulacao on public.clinica_guias_tiss;
create trigger trg_clinica_impedir_envio_guia_simulacao
before insert or update of status, atendimento_id, protocolo, xml_enviado
on public.clinica_guias_tiss
for each row
execute function private.clinica_impedir_envio_guia_simulacao();

-- Segurança da camada de lotes. XML gerado em clinica_lotes_tiss.xml_enviado
-- é somente o payload preparado; nao significa que foi transmitido.
create or replace function private.clinica_impedir_transmissao_lote_simulacao()
returns trigger
language plpgsql
security invoker
set search_path=''
as $function$
begin
  if (
       new.status in ('enviado','protocolado','processado')
       or new.protocolo is not null
       or new.data_envio is not null
       or new.portal_enviado_em is not null
       or new.portal_protocolo_registrado_em is not null
     )
     and exists (
       select 1
       from public.clinica_lote_guias lg
       join public.clinica_guias_tiss g
         on g.id=lg.guia_id and g.tenant_id=lg.tenant_id
       join public.clinica_atendimentos a
         on a.id=g.atendimento_id and a.tenant_id=g.tenant_id
       where lg.tenant_id=new.tenant_id
         and lg.lote_id=new.id
         and (
           a.metadata->>'simulacao_teste'='true'
           or a.metadata->>'nao_enviar_a_operadora'='true'
         )
     )
  then
    raise exception 'LOTE_DE_SIMULACAO_NAO_PODE_SER_ENVIADO'
      using errcode='23514',
      hint='O fechamento e a geração/download do XML são permitidos. Transmissão real, protocolo e processamento estão bloqueados.';
  end if;
  return new;
end;
$function$;

drop trigger if exists trg_clinica_impedir_transmissao_lote_simulacao
  on public.clinica_lotes_tiss;
create trigger trg_clinica_impedir_transmissao_lote_simulacao
before update of status, protocolo, data_envio, portal_enviado_em, portal_protocolo_registrado_em
on public.clinica_lotes_tiss
for each row
execute function private.clinica_impedir_transmissao_lote_simulacao();

-- Marcar lote de teste ao vincular a primeira guia simulada para
-- distinguir claramente XML de teste das cobranças reais na interface.
create or replace function private.clinica_marcar_lote_com_guia_simulada()
returns trigger
language plpgsql
security invoker
set search_path=''
as $function$
begin
  if exists (
    select 1 from public.clinica_guias_tiss g
    join public.clinica_atendimentos a
      on a.id=g.atendimento_id and a.tenant_id=g.tenant_id
    where g.tenant_id=new.tenant_id and g.id=new.guia_id
      and (
        a.metadata->>'simulacao_teste'='true'
        or a.metadata->>'nao_enviar_a_operadora'='true'
      )
  ) then
    update public.clinica_lotes_tiss l
       set metadata=coalesce(l.metadata,'{}'::jsonb) ||
          jsonb_build_object(
            'simulacao_teste',true,
            'nao_enviar_a_operadora',true,
            'descricao_simulacao','XML gerado para conferência interna; não transmitir à operadora'
          )
     where l.id=new.lote_id and l.tenant_id=new.tenant_id
       and l.metadata->>'simulacao_teste' is distinct from 'true';
  end if;
  return new;
end;
$function$;

drop trigger if exists trg_clinica_marcar_lote_com_guia_simulada
  on public.clinica_lote_guias;
create trigger trg_clinica_marcar_lote_com_guia_simulada
after insert on public.clinica_lote_guias
for each row
execute function private.clinica_marcar_lote_com_guia_simulada();

comment on function private.clinica_impedir_envio_guia_simulacao()
  is 'Simulação pode ser preparada em guia, lote e XML; bloqueia status/registro de transmissão real.';
comment on function private.clinica_impedir_transmissao_lote_simulacao()
  is 'Impede envio, protocolo e processamento de lotes que contenham guias simuladas.';
