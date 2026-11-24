-- Registro direto de autorização já concedida. Não cria guia, atendimento ou saldo operacional.
alter table public.clinica_autorizacoes_previas add column if not exists senha_autorizacao text check(length(senha_autorizacao)<=100);
CREATE OR REPLACE FUNCTION private.clinica_validar_autorizacao_previa()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare ant public.clinica_autorizacoes_previas%rowtype; m jsonb; n int;
begin
 if auth.uid() is null or new.created_by is distinct from auth.uid() then raise exception 'AUTOR_INVALIDO' using errcode='42501';end if;
 if not exists(select 1 from public.clinica_beneficiarios b join public.clinica_pacientes c on c.id=b.paciente_id and c.tenant_id=b.tenant_id join public.unidades u on u.id=new.unidade_id and u.tenant_id=b.tenant_id join public.convenios cv on cv.id=b.convenio_id and cv.tenant_id=b.tenant_id where b.id=new.beneficiario_id and b.tenant_id=new.tenant_id and b.paciente_id=new.paciente_id and b.convenio_id=new.convenio_id and (b.unidade_id is null or b.unidade_id=new.unidade_id)) then raise exception 'BENEFICIARIO_FORA_DO_ESCOPO';end if;
 perform pg_advisory_xact_lock(hashtextextended(new.tenant_id::text||':'||new.beneficiario_id::text,0));
 select * into ant from public.clinica_autorizacoes_previas where tenant_id=new.tenant_id and solicitacao_id=new.solicitacao_id order by versao desc limit 1;
 new.senha_autorizacao:=nullif(btrim(new.senha_autorizacao),'');
 if ant.id is null then
  if new.versao<>1 or new.anterior_id is not null or new.status not in ('rascunho','retorno_registrado') then raise exception 'INICIE_COM_RASCUNHO_OU_AUTORIZACAO_CONCEDIDA';end if;
  if new.status='retorno_registrado' and new.senha_autorizacao is null then raise exception 'INFORME_SENHA_DA_AUTORIZACAO';end if;
  if not exists(select 1 from public.clinica_beneficiarios where id=new.beneficiario_id and tenant_id=new.tenant_id and ativo) then raise exception 'BENEFICIARIO_INATIVO';end if;
  if new.renovacao_de_id is not null and not exists(select 1 from public.clinica_autorizacoes_previas a where a.id=new.renovacao_de_id and a.tenant_id=new.tenant_id and a.paciente_id=new.paciente_id and a.unidade_id=new.unidade_id and a.beneficiario_id=new.beneficiario_id and a.status in ('retorno_registrado','vinculada') and not exists(select 1 from public.clinica_autorizacoes_previas z where z.anterior_id=a.id)) then raise exception 'RENOVACAO_INVALIDA';end if;
 else
  if (new.paciente_id,new.unidade_id,new.beneficiario_id,new.convenio_id,new.renovacao_de_id) is distinct from (ant.paciente_id,ant.unidade_id,ant.beneficiario_id,ant.convenio_id,ant.renovacao_de_id) or new.versao<>ant.versao+1 or new.anterior_id is distinct from ant.id or ant.status in ('vinculada','cancelada') then raise exception 'VERSAO_DESATUALIZADA_OU_ENCERRADA';end if;
  if not ((ant.status='rascunho' and new.status in ('rascunho','solicitada','cancelada')) or (ant.status='solicitada' and new.status in ('solicitada','retorno_registrado','negada','cancelada')) or (ant.status='retorno_registrado' and new.status in ('retorno_registrado','vinculada','cancelada')) or (ant.status='negada' and new.status='cancelada')) then raise exception 'TRANSICAO_INVALIDA';end if;
 end if;
 for m in select value from jsonb_array_elements(new.itens) loop
  if coalesce(m->>'tabela','') !~ '^[0-9]{2}$' or coalesce(m->>'codigo','') !~ '^[0-9A-Za-z.-]{1,30}$' or length(btrim(coalesce(m->>'descricao',''))) not between 1 and 500 or coalesce(m->>'solicitada','') !~ '^[1-9][0-9]{0,4}$' or coalesce(m->>'concedida','0') !~ '^(0|[1-9][0-9]{0,4})$' then raise exception 'ITEM_INVALIDO';end if;
  if (m->>'concedida')::integer>(m->>'solicitada')::integer then raise exception 'CONCEDIDA_SUPERIOR_A_SOLICITADA';end if;
  if new.status in ('rascunho','solicitada','negada') and coalesce((m->>'concedida')::integer,0)<>0 then raise exception 'QUANTIDADE_CONCEDIDA_SEM_RETORNO';end if;
 end loop;
 select count(distinct (value->>'tabela',value->>'codigo')) into n from jsonb_array_elements(new.itens);
 if n<>jsonb_array_length(new.itens) then raise exception 'PROCEDIMENTO_DUPLICADO';end if;
 if new.status in ('solicitada','retorno_registrado','negada','vinculada') and (new.solicitado_em is null or new.solicitado_em>(now() at time zone 'America/Sao_Paulo')::date) then raise exception 'DATA_SOLICITACAO_INVALIDA';end if;
 if new.status in ('retorno_registrado','negada','vinculada') and (new.retorno_em is null or new.retorno_em<new.solicitado_em or new.retorno_em>(now() at time zone 'America/Sao_Paulo')::date) then raise exception 'DATA_RETORNO_INVALIDA';end if;
 if new.status in ('retorno_registrado','vinculada') then
  if nullif(btrim(new.numero_guia_operadora),'') is null or new.validade_ate is null or new.validade_ate<new.retorno_em or not exists(select 1 from jsonb_array_elements(new.itens) i where (i->>'concedida')::int>0) then raise exception 'INFORME_RETORNO_REAL_DA_OPERADORA';end if;
  if exists(select 1 from public.clinica_autorizacoes_previas a where a.tenant_id=new.tenant_id and a.beneficiario_id=new.beneficiario_id and a.solicitacao_id<>new.solicitacao_id and a.numero_guia_operadora=new.numero_guia_operadora and a.status in ('retorno_registrado','vinculada') and not exists(select 1 from public.clinica_autorizacoes_previas z where z.anterior_id=a.id)) then raise exception 'NUMERO_JA_REGISTRADO_CONFERIR';end if;
 end if;
 if new.status='vinculada' then
  if ant.id is null or (new.numero_guia_operadora,new.senha_autorizacao,new.solicitado_em,new.retorno_em,new.validade_ate,new.itens) is distinct from (ant.numero_guia_operadora,ant.senha_autorizacao,ant.solicitado_em,ant.retorno_em,ant.validade_ate,ant.itens) then raise exception 'REGISTRE_CORRECOES_ANTES_DE_VINCULAR';end if;
  if new.autorizacao_tiss_id is null or not exists(select 1 from public.clinica_autorizacoes_tiss au join public.clinica_atendimentos a on a.id=au.atendimento_id and a.tenant_id=au.tenant_id where au.id=new.autorizacao_tiss_id and au.tenant_id=new.tenant_id and au.convenio_id=new.convenio_id and a.paciente_id=new.paciente_id and a.beneficiario_id=new.beneficiario_id and a.unidade_id=new.unidade_id and au.numero_guia_operadora=new.numero_guia_operadora and (new.senha_autorizacao is null or au.senha_autorizacao=new.senha_autorizacao) and au.status in ('autorizada','parcial') and au.validade_senha is not distinct from new.validade_ate) then raise exception 'AUTORIZACAO_TISS_DIVERGENTE';end if;
  if exists(select 1 from jsonb_array_elements(new.itens) i where (i->>'concedida')::int>0 and (select coalesce(sum(ai.quantidade_autorizada),0) from public.clinica_autorizacao_itens ai where ai.tenant_id=new.tenant_id and ai.autorizacao_id=new.autorizacao_tiss_id and ai.codigo_tabela=i->>'tabela' and ai.codigo_procedimento=i->>'codigo' and ai.status in ('autorizado','parcial'))<>(i->>'concedida')::int) then raise exception 'QUANTIDADES_TISS_DIVERGENTES';end if;
  if exists(select 1 from public.clinica_autorizacao_itens ai where ai.tenant_id=new.tenant_id and ai.autorizacao_id=new.autorizacao_tiss_id and ai.quantidade_autorizada>0 and ai.status in ('autorizado','parcial') and not exists(select 1 from jsonb_array_elements(new.itens) i where i->>'tabela'=ai.codigo_tabela and i->>'codigo'=ai.codigo_procedimento and (i->>'concedida')::int>0)) then raise exception 'ITENS_TISS_DIVERGENTES';end if;
 else new.autorizacao_tiss_id:=null;end if;
 new.created_at:=clock_timestamp();
 return new;
end
$function$;