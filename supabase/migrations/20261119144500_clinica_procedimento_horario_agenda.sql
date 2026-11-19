-- MedSync Clínica: horário faturável vem do agendamento.
-- Mantém a conclusão do atendimento registrada separadamente no fluxo clínico.
-- Não altera lançamentos já existentes nem modifica a estrutura das tabelas.
CREATE OR REPLACE FUNCTION private.clinica_gerar_procedimento_ao_concluir_agenda()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 v_atendimento public.clinica_atendimentos%rowtype;
 v_mapa public.clinica_convenio_cbo_codigos%rowtype;
 v_cbo text;
 v_codigo text:=new.codigo_tuss_previsto;
 v_descricao text:=new.descricao_procedimento_previsto;
 v_vinculo uuid:=new.codigo_convenio_cbo_id;
 v_item_id uuid;
begin
 if new.status is distinct from 'atendido'
    or old.status is not distinct from 'atendido' then return new; end if;
 if new.procedimento_executado_id is not null then return new; end if;
 if new.profissional_id is null or new.convenio_id is null then return new; end if;

 -- Agendamentos antigos também são contemplados caso o convênio+CBO
 -- seja parametrizado depois da criação e antes da conclusão.
 if v_codigo is null then
  select p.cbo into v_cbo from public.clinica_profissionais p
  where p.id=new.profissional_id and p.tenant_id=new.tenant_id and p.ativo=true;
  if v_cbo is null then return new; end if;
  select m.* into v_mapa from public.clinica_convenio_cbo_codigos m
  where m.tenant_id=new.tenant_id and m.convenio_id=new.convenio_id
    and m.cbo=v_cbo and m.tipo_agendamento=new.tipo and m.ativo=true limit 1;
  if not found then return new; end if;
  v_codigo:=v_mapa.codigo_tuss;
  v_descricao:=v_mapa.descricao;
  v_vinculo:=v_mapa.id;
  update public.clinica_agenda a
   set codigo_convenio_cbo_id=v_vinculo,
       codigo_cobranca_vinculo_id=null,
       codigo_tuss_previsto=v_codigo,
       codigo_tabela_previsto='22',
       descricao_procedimento_previsto=v_descricao
   where a.id=new.id and a.tenant_id=new.tenant_id;
 end if;

 select a.* into v_atendimento
 from public.clinica_atendimentos a
 where a.tenant_id=new.tenant_id and a.agenda_id=new.id
 limit 1 for update;
 if not found then
  raise exception 'REALIZE_CHECKIN_ANTES_DE_CONCLUIR' using errcode='23514';
 end if;
 if v_atendimento.status in ('cancelado','encerrado','pronto_faturar') then
  raise exception 'ATENDIMENTO_JA_FECHADO_REVISAR_FATURAMENTO' using errcode='23514';
 end if;

 -- Evitar cobrança duplicada caso o procedimento já tenha sido lançado manualmente.
 select p.id into v_item_id
 from public.clinica_procedimentos_executados p
 where p.tenant_id=new.tenant_id and p.atendimento_id=v_atendimento.id
   and p.codigo_tuss=v_codigo and p.status='executado'
 order by p.created_at limit 1;
 if v_item_id is null then
  -- A execução faturável usa exclusivamente a janela agendada, não a hora
  -- de conclusão/check-in nem o relógio do servidor.
  if new.fim is null or new.fim <= new.inicio then
    raise exception 'AGENDAMENTO_SEM_HORARIO_FINAL_VALIDO_PARA_LANCAMENTO'
      using errcode='22023';
  end if;
  insert into public.clinica_procedimentos_executados
    (tenant_id,atendimento_id,paciente_id,profissional_id,codigo_tabela,
     codigo_tuss,descricao,executado_em,fim_em,quantidade,status,created_by,metadata)
  values
    (new.tenant_id,v_atendimento.id,new.paciente_id,new.profissional_id,'22',
     v_codigo,v_descricao,new.inicio,new.fim,1,'executado',auth.uid(),
     jsonb_build_object('origem','agenda_automatica','agenda_id',new.id,
       'convenio_cbo_regra_id',v_vinculo,'serie_id',new.serie_id))
  on conflict do nothing
  returning id into v_item_id;
  if v_item_id is null then
   select p.id into v_item_id from public.clinica_procedimentos_executados p
   where p.tenant_id=new.tenant_id
     and p.metadata->>'origem'='agenda_automatica'
     and p.metadata->>'agenda_id'=new.id::text limit 1;
  end if;
 end if;
 if v_item_id is not null then
  update public.clinica_agenda a
  set procedimento_executado_id=v_item_id,updated_at=now()
  where a.id=new.id and a.tenant_id=new.tenant_id;
 end if;
 return new;
end
$function$
;
