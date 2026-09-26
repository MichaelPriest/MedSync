-- Fonte assistencial de procedimentos executados e materialização automática na guia TISS.
-- Não armazena preço manual: o item faturável é criado pelo motor de precificação/autorizações existente.

create table if not exists public.clinica_procedimentos_executados (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  atendimento_id uuid not null references public.clinica_atendimentos(id) on delete cascade,
  paciente_id uuid not null references public.clinica_pacientes(id) on delete cascade,
  profissional_id uuid references public.clinica_profissionais(id) on delete set null,
  codigo_tabela text not null default '22' check (codigo_tabela='22'),
  codigo_tuss text not null check (nullif(btrim(codigo_tuss),'') is not null),
  descricao text not null check (nullif(btrim(descricao),'') is not null),
  executado_em timestamptz not null default now(),
  fim_em timestamptz,
  quantidade numeric not null default 1 check (quantidade > 0),
  via_acesso text,
  tecnica_utilizada text,
  reducao_acrescimo numeric not null default 1 check (reducao_acrescimo > 0),
  grau_participacao text,
  status text not null default 'executado' check (status in ('executado','cancelado')),
  guia_id uuid references public.clinica_guias_tiss(id) on delete set null,
  guia_item_id uuid references public.clinica_guia_itens(id) on delete set null,
  materializado_em timestamptz,
  ultima_tentativa_materializacao_em timestamptz,
  materializacao_erro text,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (fim_em is null or fim_em > executado_em)
);

create unique index if not exists clinica_procedimentos_executados_guia_item_uidx
  on public.clinica_procedimentos_executados(guia_item_id)
  where guia_item_id is not null;

create index if not exists clinica_procedimentos_executados_atendimento_idx
  on public.clinica_procedimentos_executados
  (tenant_id,atendimento_id,status,executado_em,created_at);
create index if not exists clinica_procedimentos_executados_paciente_idx
  on public.clinica_procedimentos_executados
  (tenant_id,paciente_id,executado_em desc);
create index if not exists clinica_procedimentos_executados_atendimento_fk_idx
  on public.clinica_procedimentos_executados(atendimento_id);
create index if not exists clinica_procedimentos_executados_paciente_fk_idx
  on public.clinica_procedimentos_executados(paciente_id);
create index if not exists clinica_procedimentos_executados_profissional_fk_idx
  on public.clinica_procedimentos_executados(profissional_id);
create index if not exists clinica_procedimentos_executados_guia_fk_idx
  on public.clinica_procedimentos_executados(guia_id);
create index if not exists clinica_procedimentos_executados_created_by_fk_idx
  on public.clinica_procedimentos_executados(created_by);

alter table public.clinica_procedimentos_executados enable row level security;

drop policy if exists clinica_procedimentos_executados_select on public.clinica_procedimentos_executados;
drop policy if exists clinica_procedimentos_executados_insert on public.clinica_procedimentos_executados;
drop policy if exists clinica_procedimentos_executados_update on public.clinica_procedimentos_executados;
drop policy if exists clinica_procedimentos_executados_delete on public.clinica_procedimentos_executados;

create policy clinica_procedimentos_executados_select
on public.clinica_procedimentos_executados for select to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id=(select auth.uid())
    and p.tenant_id=clinica_procedimentos_executados.tenant_id
    and coalesce(p.status,'ativo')='ativo'
));

create policy clinica_procedimentos_executados_insert
on public.clinica_procedimentos_executados for insert to authenticated
with check (exists (
  select 1 from public.profiles p
  where p.id=(select auth.uid())
    and p.tenant_id=clinica_procedimentos_executados.tenant_id
    and coalesce(p.status,'ativo')='ativo'
));

create policy clinica_procedimentos_executados_update
on public.clinica_procedimentos_executados for update to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id=(select auth.uid())
    and p.tenant_id=clinica_procedimentos_executados.tenant_id
    and coalesce(p.status,'ativo')='ativo'
))
with check (exists (
  select 1 from public.profiles p
  where p.id=(select auth.uid())
    and p.tenant_id=clinica_procedimentos_executados.tenant_id
    and coalesce(p.status,'ativo')='ativo'
));

create policy clinica_procedimentos_executados_delete
on public.clinica_procedimentos_executados for delete to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id=(select auth.uid())
    and p.tenant_id=clinica_procedimentos_executados.tenant_id
    and coalesce(p.status,'ativo')='ativo'
));

revoke all on public.clinica_procedimentos_executados from anon;
grant select,insert,update,delete on public.clinica_procedimentos_executados to authenticated;

create or replace function private.clinica_proteger_procedimento_materializado()
returns trigger
language plpgsql
set search_path=''
as $fn$
begin
  if tg_op='DELETE' then
    if old.guia_item_id is not null then
      raise exception 'PROCEDIMENTO_JA_MATERIALIZADO_NA_GUIA' using errcode='55000';
    end if;
    return old;
  end if;

  if old.guia_item_id is not null then
    raise exception 'PROCEDIMENTO_JA_MATERIALIZADO_NA_GUIA' using errcode='55000';
  end if;

  new.updated_at:=now();
  return new;
end
$fn$;

drop trigger if exists trg_clinica_procedimento_materializado
  on public.clinica_procedimentos_executados;
create trigger trg_clinica_procedimento_materializado
before update or delete on public.clinica_procedimentos_executados
for each row execute function private.clinica_proteger_procedimento_materializado();

create or replace function public.clinica_registrar_procedimento_executado(
  p_tenant_id uuid,
  p_atendimento_id uuid,
  p_codigo_tuss text,
  p_descricao text,
  p_executado_em timestamptz,
  p_fim_em timestamptz,
  p_quantidade numeric,
  p_profissional_id uuid,
  p_via_acesso text,
  p_tecnica_utilizada text,
  p_reducao_acrescimo numeric,
  p_grau_participacao text
)
returns public.clinica_procedimentos_executados
language plpgsql
security invoker
set search_path=public,pg_catalog
as $fn$
declare
  v_atendimento public.clinica_atendimentos%rowtype;
  v_result public.clinica_procedimentos_executados%rowtype;
  v_profissional_id uuid;
  v_execucao timestamptz:=coalesce(p_executado_em,now());
  v_quantidade numeric:=coalesce(p_quantidade,1);
  v_fator numeric:=coalesce(p_reducao_acrescimo,1);
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id=(select auth.uid()) and p.tenant_id=p_tenant_id
      and coalesce(p.status,'ativo')='ativo'
  ) then
    raise exception 'USUARIO_SEM_ACESSO_A_ORGANIZACAO' using errcode='42501';
  end if;

  select * into v_atendimento
  from public.clinica_atendimentos a
  where a.id=p_atendimento_id and a.tenant_id=p_tenant_id
  for update;

  if not found then
    raise exception 'ATENDIMENTO_NAO_LOCALIZADO' using errcode='P0002';
  end if;
  if v_atendimento.status in ('pronto_faturar','encerrado','cancelado') then
    raise exception 'ATENDIMENTO_FECHADO_NAO_ACEITA_PROCEDIMENTO' using errcode='55000';
  end if;
  if nullif(btrim(coalesce(p_codigo_tuss,'')),'') is null
     or nullif(btrim(coalesce(p_descricao,'')),'') is null then
    raise exception 'PROCEDIMENTO_TUSS_OBRIGATORIO' using errcode='22023';
  end if;
  if v_quantidade <= 0 then
    raise exception 'QUANTIDADE_PROCEDIMENTO_INVALIDA' using errcode='22023';
  end if;
  if v_fator <= 0 then
    raise exception 'FATOR_REDUCAO_ACRESCIMO_INVALIDO' using errcode='22023';
  end if;
  if p_fim_em is not null and p_fim_em <= v_execucao then
    raise exception 'FIM_PROCEDIMENTO_DEVE_SER_POSTERIOR_AO_INICIO' using errcode='22023';
  end if;

  v_profissional_id:=coalesce(p_profissional_id,v_atendimento.profissional_id);
  if v_profissional_id is not null and not exists (
    select 1 from public.clinica_profissionais p
    where p.id=v_profissional_id and p.tenant_id=p_tenant_id and p.ativo=true
  ) then
    raise exception 'PROFISSIONAL_NAO_LOCALIZADO_OU_INATIVO' using errcode='22023';
  end if;

  insert into public.clinica_procedimentos_executados (
    tenant_id,atendimento_id,paciente_id,profissional_id,codigo_tabela,
    codigo_tuss,descricao,executado_em,fim_em,quantidade,via_acesso,
    tecnica_utilizada,reducao_acrescimo,grau_participacao,status,created_by
  ) values (
    p_tenant_id,p_atendimento_id,v_atendimento.paciente_id,v_profissional_id,'22',
    btrim(p_codigo_tuss),btrim(p_descricao),v_execucao,p_fim_em,v_quantidade,
    nullif(btrim(coalesce(p_via_acesso,'')),''),
    nullif(btrim(coalesce(p_tecnica_utilizada,'')),''),
    v_fator,nullif(btrim(coalesce(p_grau_participacao,'')),''),
    'executado',(select auth.uid())
  )
  returning * into v_result;

  return v_result;
end
$fn$;

revoke all on function public.clinica_registrar_procedimento_executado(
  uuid,uuid,text,text,timestamptz,timestamptz,numeric,uuid,text,text,numeric,text
) from public,anon;
grant execute on function public.clinica_registrar_procedimento_executado(
  uuid,uuid,text,text,timestamptz,timestamptz,numeric,uuid,text,text,numeric,text
) to authenticated;

create or replace function public.clinica_cancelar_procedimento_executado(
  p_tenant_id uuid,
  p_procedimento_id uuid,
  p_motivo text
)
returns public.clinica_procedimentos_executados
language plpgsql
security invoker
set search_path=public,pg_catalog
as $fn$
declare
  v_result public.clinica_procedimentos_executados%rowtype;
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501';
  end if;

  update public.clinica_procedimentos_executados p
     set status='cancelado',
         metadata=coalesce(p.metadata,'{}'::jsonb)
           || jsonb_strip_nulls(jsonb_build_object(
             'cancelado_em',now(),
             'cancelado_por',(select auth.uid()),
             'motivo_cancelamento',nullif(btrim(coalesce(p_motivo,'')),'')
           )),
         updated_at=now()
   where p.id=p_procedimento_id
     and p.tenant_id=p_tenant_id
     and p.guia_item_id is null
     and p.status='executado'
  returning * into v_result;

  if not found then
    raise exception 'PROCEDIMENTO_NAO_LOCALIZADO_OU_JA_FATURADO' using errcode='55000';
  end if;
  return v_result;
end
$fn$;

revoke all on function public.clinica_cancelar_procedimento_executado(uuid,uuid,text)
  from public,anon;
grant execute on function public.clinica_cancelar_procedimento_executado(uuid,uuid,text)
  to authenticated;

create or replace function private.clinica_materializar_procedimentos_executados(
  p_tenant_id uuid,
  p_atendimento_id uuid,
  p_guia_id uuid
)
returns jsonb
language plpgsql
security invoker
set search_path=''
as $fn$
declare
  v_guia public.clinica_guias_tiss%rowtype;
  v_timezone text:='America/Sao_Paulo';
  v_result jsonb;
  v_item_id uuid;
  v_materializados integer:=0;
  v_pendencias jsonb:='[]'::jsonb;
  r public.clinica_procedimentos_executados%rowtype;
begin
  select * into v_guia
  from public.clinica_guias_tiss g
  where g.id=p_guia_id and g.tenant_id=p_tenant_id
    and g.atendimento_id=p_atendimento_id
  for update;

  if not found then
    raise exception 'GUIA_NAO_LOCALIZADA_PARA_MATERIALIZACAO' using errcode='P0002';
  end if;

  if v_guia.status not in ('rascunho','pendencia') then
    return jsonb_build_object(
      'materializados',0,
      'pendencias',jsonb_build_array(jsonb_build_object(
        'codigo','GUIA_NAO_EDITAVEL',
        'mensagem','A guia já não aceita novos itens assistenciais.'
      ))
    );
  end if;

  select coalesce(
    (
      select c.timezone from public.clinica_configuracoes c
      where c.tenant_id=p_tenant_id and c.unidade_id=v_guia.unidade_id
        and nullif(btrim(coalesce(c.timezone,'')),'') is not null
      order by c.updated_at desc limit 1
    ),
    (
      select c.timezone from public.clinica_configuracoes c
      where c.tenant_id=p_tenant_id and c.unidade_id is null
        and nullif(btrim(coalesce(c.timezone,'')),'') is not null
      order by c.updated_at desc limit 1
    ),
    'America/Sao_Paulo'
  ) into v_timezone;

  if not exists (select 1 from pg_catalog.pg_timezone_names where name=v_timezone) then
    v_timezone:='America/Sao_Paulo';
  end if;

  for r in
    select * from public.clinica_procedimentos_executados p
    where p.tenant_id=p_tenant_id and p.atendimento_id=p_atendimento_id
      and p.status='executado' and p.guia_item_id is null
    order by p.executado_em,p.created_at,p.id
    for update
  loop
    begin
      v_result:=public.clinica_lancar_item_guia_tiss_completo(
        p_tenant_id,p_guia_id,'22',r.codigo_tuss,r.descricao,r.executado_em,
        r.quantidade,r.profissional_id,
        (
          select nullif(btrim(coalesce(pr.cbo,'')),'')
          from public.clinica_profissionais pr
          where pr.id=r.profissional_id and pr.tenant_id=p_tenant_id
        ),
        r.via_acesso,r.tecnica_utilizada,r.reducao_acrescimo,
        case when r.fim_em is null then null
             else to_char(r.fim_em at time zone v_timezone,'HH24:MI') end,
        r.grau_participacao
      );

      v_item_id:=nullif(v_result #>> '{item,id}','')::uuid;
      if v_item_id is null then
        raise exception 'ITEM_GUIA_NAO_RETORNADO' using errcode='P0002';
      end if;

      update public.clinica_procedimentos_executados p
         set guia_id=p_guia_id,
             guia_item_id=v_item_id,
             materializado_em=now(),
             ultima_tentativa_materializacao_em=now(),
             materializacao_erro=null,
             metadata=coalesce(p.metadata,'{}'::jsonb)
               || jsonb_build_object(
                 'precificacao',v_result->'precificacao',
                 'autorizacao',v_result->'autorizacao'
               ),
             updated_at=now()
       where p.id=r.id and p.tenant_id=p_tenant_id;

      v_materializados:=v_materializados+1;
    exception when others then
      update public.clinica_procedimentos_executados p
         set ultima_tentativa_materializacao_em=now(),
             materializacao_erro=sqlerrm,
             updated_at=now()
       where p.id=r.id and p.tenant_id=p_tenant_id;

      v_pendencias:=v_pendencias || jsonb_build_array(jsonb_build_object(
        'procedimento_executado_id',r.id,
        'codigo_tuss',r.codigo_tuss,
        'descricao',r.descricao,
        'erro',sqlerrm
      ));
    end;
  end loop;

  return jsonb_build_object('materializados',v_materializados,'pendencias',v_pendencias);
end
$fn$;

revoke all on function private.clinica_materializar_procedimentos_executados(uuid,uuid,uuid)
  from public,anon;
grant execute on function private.clinica_materializar_procedimentos_executados(uuid,uuid,uuid)
  to authenticated;

create or replace function public.clinica_garantir_guia_faturamento(
  p_tenant_id uuid,
  p_atendimento_id uuid
)
returns public.clinica_guias_tiss
language plpgsql
set search_path=public,pg_catalog
as $fn$
declare
  v_atendimento public.clinica_atendimentos%rowtype;
  v_guia public.clinica_guias_tiss%rowtype;
  v_resolucao jsonb;
  v_versao_tiss text;
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id=(select auth.uid()) and p.tenant_id=p_tenant_id
      and coalesce(p.status,'ativo')='ativo'
  ) then
    raise exception 'USUARIO_SEM_ACESSO_A_ORGANIZACAO' using errcode='42501';
  end if;

  select * into v_atendimento
  from public.clinica_atendimentos a
  where a.id=p_atendimento_id and a.tenant_id=p_tenant_id;

  if not found then
    raise exception 'ATENDIMENTO_NAO_LOCALIZADO' using errcode='P0002';
  end if;
  if v_atendimento.convenio_id is null then
    raise exception 'ATENDIMENTO_SEM_CONVENIO'
      using errcode='23514',
            hint='Vincule um convênio ao atendimento antes de encaminhá-lo ao faturamento.';
  end if;

  select * into v_guia
  from public.clinica_guias_tiss g
  where g.tenant_id=p_tenant_id and g.atendimento_id=p_atendimento_id
    and g.tipo_guia=v_atendimento.tipo_guia_tiss
  order by g.created_at desc limit 1;

  if not found then
    v_resolucao:=public.clinica_resolver_versao_tiss(
      p_tenant_id,v_atendimento.convenio_id,
      coalesce(v_atendimento.data_entrada::date,current_date)
    );
    v_versao_tiss:=nullif(btrim(coalesce(v_resolucao->>'versao_tiss','')),'');

    if v_versao_tiss is null then
      raise exception 'CONVENIO_SEM_VERSAO_TISS_VIGENTE'
        using errcode='23514',
              hint='Configure a versão TISS vigente do convênio para a data do atendimento.';
    end if;

    insert into public.clinica_guias_tiss (
      tenant_id,unidade_id,atendimento_id,paciente_id,beneficiario_id,
      convenio_id,profissional_id,tipo_guia,versao_tiss,status,campos_tiss
    ) values (
      p_tenant_id,v_atendimento.unidade_id,v_atendimento.id,
      v_atendimento.paciente_id,v_atendimento.beneficiario_id,
      v_atendimento.convenio_id,v_atendimento.profissional_id,
      v_atendimento.tipo_guia_tiss,v_versao_tiss,'rascunho',
      jsonb_build_object(
        'caraterAtendimento',v_atendimento.carater_atendimento,
        'indicacaoClinica',v_atendimento.indicacao_clinica,
        'tipoAtendimento',v_atendimento.tiss_tipo_atendimento,
        'indicadorAcidente',v_atendimento.tiss_indicador_acidente,
        'tipoConsulta',v_atendimento.tiss_tipo_consulta,
        'motivoEncerramento',v_atendimento.tiss_motivo_encerramento,
        'coberturaEspecial',v_atendimento.tiss_cobertura_especial,
        'regimeAtendimento',v_atendimento.tiss_regime_atendimento,
        'saudeOcupacional',v_atendimento.tiss_saude_ocupacional,
        'atendimentoRN',case when v_atendimento.atendimento_rn then 'S' else 'N' end
      )
    ) returning * into v_guia;
  end if;

  if v_guia.status in ('rascunho','pendencia') then
    perform private.clinica_materializar_procedimentos_executados(
      p_tenant_id,p_atendimento_id,v_guia.id
    );
    select * into v_guia
    from public.clinica_guias_tiss g
    where g.id=v_guia.id and g.tenant_id=p_tenant_id;
  end if;

  return v_guia;
end
$fn$;

create or replace function public.clinica_encerrar_atendimento_ambulatorial(
  p_tenant_id uuid,
  p_atendimento_id uuid,
  p_desfecho text,
  p_orientacoes text,
  p_retorno_em date default null,
  p_destino_encaminhamento text default null
)
returns jsonb
language plpgsql
set search_path=public,pg_catalog
as $fn$
declare
  v_atendimento public.clinica_atendimentos%rowtype;
  v_encerramento public.clinica_atendimento_encerramentos%rowtype;
  v_guia public.clinica_guias_tiss%rowtype;
  v_desfecho text:=lower(btrim(coalesce(p_desfecho,'')));
  v_orientacoes text:=btrim(coalesce(p_orientacoes,''));
  v_snapshot jsonb;
  v_pendencias jsonb:='[]'::jsonb;
  v_agora timestamptz:=now();
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501';
  end if;
  if v_desfecho not in ('conclusao','retorno_programado','encaminhamento_externo') then
    raise exception 'DESFECHO_AMBULATORIAL_INVALIDO';
  end if;
  if v_orientacoes='' then raise exception 'ORIENTACOES_OBRIGATORIAS'; end if;
  if v_desfecho='retorno_programado' and p_retorno_em is null then
    raise exception 'DATA_RETORNO_OBRIGATORIA';
  end if;
  if v_desfecho='encaminhamento_externo'
     and nullif(btrim(coalesce(p_destino_encaminhamento,'')),'') is null then
    raise exception 'DESTINO_ENCAMINHAMENTO_OBRIGATORIO';
  end if;

  select * into v_atendimento
  from public.clinica_atendimentos
  where id=p_atendimento_id and tenant_id=p_tenant_id
  for update;
  if not found then raise exception 'ATENDIMENTO_NAO_LOCALIZADO'; end if;

  select * into v_encerramento
  from public.clinica_atendimento_encerramentos
  where atendimento_id=p_atendimento_id and tenant_id=p_tenant_id;

  if found then
    v_guia:=public.clinica_garantir_guia_faturamento(p_tenant_id,p_atendimento_id);
    return jsonb_build_object(
      'atendimento_id',p_atendimento_id,'encerramento_id',v_encerramento.id,
      'guia_id',v_guia.id,'numero_guia_prestador',v_guia.numero_guia_prestador,
      'status',v_atendimento.status,'snapshot_antiglosa',v_encerramento.snapshot_antiglosa,
      'ja_encerrado',true
    );
  end if;

  if v_atendimento.status in ('cancelado','encerrado') then
    raise exception 'ATENDIMENTO_NAO_PODE_SER_ENCERRADO';
  end if;

  if not exists (
    select 1 from public.clinica_prontuario_evolucoes e
    where e.tenant_id=p_tenant_id and e.atendimento_id=p_atendimento_id
      and e.assinado_em is not null
  ) and not exists (
    select 1 from public.clinica_anamneses a
    where a.tenant_id=p_tenant_id and a.atendimento_id=p_atendimento_id
      and a.assinado_em is not null
  ) then
    raise exception 'ATENDIMENTO_SEM_REGISTRO_CLINICO_ASSINADO';
  end if;

  if exists (
    select 1 from public.clinica_prescricoes p
    where p.tenant_id=p_tenant_id and p.atendimento_id=p_atendimento_id
      and p.status='rascunho'
  ) then
    raise exception 'PRESCRICOES_EM_RASCUNHO';
  end if;

  if exists (
    select 1 from public.clinica_documentos_clinicos d
    where d.tenant_id=p_tenant_id and d.atendimento_id=p_atendimento_id
      and d.status='rascunho'
  ) then
    raise exception 'DOCUMENTOS_CLINICOS_EM_RASCUNHO';
  end if;

  -- Garante a guia e materializa os atos executados ANTES do snapshot antiglosa.
  v_guia:=public.clinica_garantir_guia_faturamento(p_tenant_id,p_atendimento_id);
  v_snapshot:=public.clinica_prontidao_antiglosa_ambulatorial(p_tenant_id,p_atendimento_id);
  v_pendencias:=coalesce(v_snapshot->'pendencias','[]'::jsonb);

  insert into public.clinica_atendimento_encerramentos (
    tenant_id,atendimento_id,paciente_id,profissional_id,desfecho,
    orientacoes,retorno_em,destino_encaminhamento,encerrado_em,
    snapshot_antiglosa,pendencias_faturamento
  ) values (
    p_tenant_id,p_atendimento_id,v_atendimento.paciente_id,
    v_atendimento.profissional_id,v_desfecho,v_orientacoes,p_retorno_em,
    nullif(btrim(coalesce(p_destino_encaminhamento,'')),''),
    v_agora,v_snapshot,v_pendencias
  ) returning * into v_encerramento;

  update public.clinica_atendimentos
     set status='pronto_faturar',data_saida=coalesce(data_saida,v_agora),updated_at=v_agora
   where id=p_atendimento_id and tenant_id=p_tenant_id
  returning * into v_atendimento;

  return jsonb_build_object(
    'atendimento_id',p_atendimento_id,'encerramento_id',v_encerramento.id,
    'guia_id',v_guia.id,'numero_guia_prestador',v_guia.numero_guia_prestador,
    'status','pronto_faturar','desfecho',v_desfecho,
    'snapshot_antiglosa',v_snapshot,'pendencias_faturamento',v_pendencias,
    'ja_encerrado',false
  );
end
$fn$;

revoke all on function private.clinica_proteger_procedimento_materializado()
  from public,anon,authenticated;

comment on table public.clinica_procedimentos_executados is
  'Fonte assistencial dos procedimentos efetivamente executados; a materialização TISS cria o item faturável sem duplicar o ato clínico.';
