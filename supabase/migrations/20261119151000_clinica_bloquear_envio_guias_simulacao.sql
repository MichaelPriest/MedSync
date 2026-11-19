-- Segurança de faturamento: atendimentos marcados como simulação podem
-- gerar guias para testes internos de conferência, mas não podem ser
-- liberados para transmissão ou incluídos em lote TISS.
-- Exceção somente após reclassificação clínica expressa do atendimento.
create or replace function private.clinica_impedir_envio_guia_simulacao()
returns trigger
language plpgsql
security invoker
set search_path=''
as $function$
begin
  if new.status in ('pronta_envio','em_lote','enviada','enviada_lote','protocolada','processada')
     and new.atendimento_id is not null
     and exists (
       select 1 from public.clinica_atendimentos a
       where a.tenant_id=new.tenant_id
         and a.id=new.atendimento_id
         and (
           coalesce(a.metadata->>'simulacao_teste','false')='true'
           or coalesce(a.metadata->>'nao_enviar_a_operadora','false')='true'
         )
     )
  then
    raise exception 'GUIA_DE_SIMULACAO_NAO_PODE_SER_ENVIADA'
      using errcode='23514',
      hint='A guia é apenas para conferência interna. Não forme lotes ou transmita estes atendimentos de teste.';
  end if;
  return new;
end;
$function$;

drop trigger if exists trg_clinica_impedir_envio_guia_simulacao
  on public.clinica_guias_tiss;
create trigger trg_clinica_impedir_envio_guia_simulacao
before insert or update of status, atendimento_id
on public.clinica_guias_tiss
for each row
execute function private.clinica_impedir_envio_guia_simulacao();

comment on function private.clinica_impedir_envio_guia_simulacao() is
  'Impede envio/lote de guias vinculadas a atendimentos explicitamente marcados como simulação de teste.';
