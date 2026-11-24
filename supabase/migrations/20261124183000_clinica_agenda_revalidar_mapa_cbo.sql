-- Evita reutilizar CBO/tabela de uma operadora quando a agenda muda de contexto.
CREATE OR REPLACE FUNCTION private.clinica_codigo_agenda()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 v_mapa public.clinica_convenio_cbo_codigos%rowtype;
 v_cbo text;
 v_selecionado uuid:=new.codigo_convenio_cbo_id;
 v_quantidade integer;
begin
 -- Se a ocupacao, operadora, unidade ou tipo mudar, nao reutilizar
 -- automaticamente uma regra escolhida para o contexto anterior.
 if tg_op='UPDATE' then
   if (new.profissional_id is distinct from old.profissional_id
      or new.convenio_id is distinct from old.convenio_id
      or new.unidade_id is distinct from old.unidade_id
      or new.tipo is distinct from old.tipo)
     and new.codigo_convenio_cbo_id is not distinct from old.codigo_convenio_cbo_id then
     v_selecionado:=null;
   end if;
 end if;
 new.codigo_cobranca_vinculo_id:=null;
 new.codigo_convenio_cbo_id:=null;
 new.codigo_tuss_previsto:=null;
 new.codigo_tabela_previsto:=null;
 new.descricao_procedimento_previsto:=null;
 if new.convenio_id is null or new.profissional_id is null then return new; end if;
 select p.cbo into v_cbo from public.clinica_profissionais p
 where p.id=new.profissional_id and p.tenant_id=new.tenant_id and p.ativo=true;
 if v_cbo is null then return new; end if;

 if v_selecionado is not null then
   select m.* into v_mapa from public.clinica_convenio_cbo_codigos m
   where m.id=v_selecionado and m.tenant_id=new.tenant_id and m.convenio_id=new.convenio_id
     and m.cbo=v_cbo and m.tipo_agendamento=new.tipo and m.ativo=true
     and (m.unidade_id is null or m.unidade_id=new.unidade_id);
   if not found then
     raise exception 'REGRA_CBO_NAO_COMPATIVEL_COM_CONVENIO_UNIDADE_PROFISSIONAL'
       using errcode='22023';
   end if;
 else
   select count(*) into v_quantidade from public.clinica_convenio_cbo_codigos m
   where m.tenant_id=new.tenant_id and m.convenio_id=new.convenio_id and m.cbo=v_cbo
     and m.tipo_agendamento=new.tipo and m.ativo=true
     and (m.unidade_id is null or m.unidade_id=new.unidade_id);
   if v_quantidade=1 then
     select m.* into v_mapa from public.clinica_convenio_cbo_codigos m
     where m.tenant_id=new.tenant_id and m.convenio_id=new.convenio_id and m.cbo=v_cbo
       and m.tipo_agendamento=new.tipo and m.ativo=true
       and (m.unidade_id is null or m.unidade_id=new.unidade_id) limit 1;
   else
     return new;
   end if;
 end if;
 new.codigo_convenio_cbo_id:=v_mapa.id;
 new.codigo_tuss_previsto:=v_mapa.codigo_tuss;
 new.codigo_tabela_previsto:=v_mapa.codigo_tabela;
 new.descricao_procedimento_previsto:=v_mapa.descricao;
 return new;
end
$function$;
