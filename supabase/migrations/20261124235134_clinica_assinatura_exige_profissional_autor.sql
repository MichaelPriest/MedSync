CREATE OR REPLACE FUNCTION public.clinica_assinar_anamnese(p_tenant_id uuid, p_anamnese_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'extensions'
AS $function$
declare
  v_item public.clinica_anamneses%rowtype;
  v_snapshot jsonb;
  v_hash text;
  v_agora timestamptz:=now();
  v_uid uuid:=auth.uid();
begin
  if v_uid is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501';
  end if;

  if not exists (
    select 1
    from public.profiles p
    where p.id=v_uid
      and p.tenant_id=p_tenant_id
      and coalesce(p.status,'ativo')='ativo'
  ) then
    raise exception 'USUARIO_SEM_ACESSO_A_ORGANIZACAO' using errcode='42501';
  end if;

  select *
    into v_item
    from public.clinica_anamneses
   where id=p_anamnese_id
     and tenant_id=p_tenant_id
   for update;

  if not found then
    raise exception 'ANAMNESE_NAO_LOCALIZADA' using errcode='P0002';
  end if;

  -- Verificação de autoria no servidor, antes inclusive do retorno idempotente.
  if not exists (
    select 1 from public.clinica_profissionais cp
    where cp.id=v_item.profissional_id
      and cp.tenant_id=p_tenant_id
      and cp.auth_user_id=v_uid
      and cp.ativo is true
  ) then
    raise exception 'ASSINATURA_EXIGE_PROFISSIONAL_AUTOR' using errcode='42501';
  end if;

  if v_item.assinado_em is not null then
    return jsonb_build_object(
      'id',v_item.id,
      'assinado_em',v_item.assinado_em,
      'assinatura_hash',v_item.assinatura_hash,
      'ja_assinada',true
    );
  end if;

  v_snapshot:=jsonb_build_object(
    'id',v_item.id,
    'tenant_id',v_item.tenant_id,
    'atendimento_id',v_item.atendimento_id,
    'paciente_id',v_item.paciente_id,
    'profissional_id',v_item.profissional_id,
    'queixa_principal',v_item.queixa_principal,
    'historia_doenca_atual',v_item.historia_doenca_atual,
    'antecedentes_pessoais',v_item.antecedentes_pessoais,
    'antecedentes_familiares',v_item.antecedentes_familiares,
    'habitos_vida',v_item.habitos_vida,
    'medicacoes_uso',v_item.medicacoes_uso,
    'revisao_sistemas',v_item.revisao_sistemas,
    'exame_fisico_geral',v_item.exame_fisico_geral,
    'hipotese_diagnostica',v_item.hipotese_diagnostica,
    'conduta_inicial',v_item.conduta_inicial,
    'metadata',v_item.metadata,
    'versao',v_item.versao,
    'assinado_por',v_uid,
    'assinado_em',v_agora
  );

  v_hash:=pg_catalog.encode(
    extensions.digest(
      pg_catalog.convert_to(v_snapshot::text,'UTF8'),
      'sha256'
    ),
    'hex'
  );

  perform pg_catalog.set_config('medsync.clinica_assinando_anamnese','1',true);

  update public.clinica_anamneses
     set assinado_em=v_agora,
         assinatura_snapshot=v_snapshot,
         assinatura_hash=v_hash,
         updated_at=v_agora
   where id=v_item.id
     and tenant_id=p_tenant_id;

  return jsonb_build_object(
    'id',v_item.id,
    'assinado_em',v_agora,
    'assinatura_hash',v_hash,
    'ja_assinada',false
  );
end
$function$
;

CREATE OR REPLACE FUNCTION public.clinica_assinar_evolucao(p_tenant_id uuid, p_evolucao_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'extensions'
AS $function$
declare
  v_evolucao public.clinica_prontuario_evolucoes%rowtype;
  v_prof public.clinica_profissionais%rowtype;
  v_hash text;
  v_agora timestamptz := now();
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501';
  end if;

  if not exists (
    select 1
    from public.profiles p
    where p.id=v_uid
      and p.tenant_id=p_tenant_id
      and coalesce(p.status,'ativo')='ativo'
  ) then
    raise exception 'USUARIO_SEM_ACESSO_A_ORGANIZACAO' using errcode='42501';
  end if;

  select *
    into v_evolucao
    from public.clinica_prontuario_evolucoes
   where id=p_evolucao_id
     and tenant_id=p_tenant_id
   for update;

  if not found then
    raise exception 'EVOLUCAO_NAO_LOCALIZADA' using errcode='P0002';
  end if;

  -- Verificação de autoria no servidor, antes inclusive do retorno idempotente.
  if not exists (
    select 1 from public.clinica_profissionais cp
    where cp.id=v_evolucao.profissional_id
      and cp.tenant_id=p_tenant_id
      and cp.auth_user_id=v_uid
      and cp.ativo is true
  ) then
    raise exception 'ASSINATURA_EXIGE_PROFISSIONAL_AUTOR' using errcode='42501';
  end if;

  if v_evolucao.assinado_em is not null then
    return jsonb_build_object(
      'id',v_evolucao.id,
      'assinado_em',v_evolucao.assinado_em,
      'assinatura_hash',v_evolucao.assinatura_hash,
      'ja_assinada',true
    );
  end if;

  if v_evolucao.profissional_id is not null then
    select *
      into v_prof
      from public.clinica_profissionais
     where id=v_evolucao.profissional_id
       and tenant_id=p_tenant_id;
  end if;

  v_hash := pg_catalog.encode(
    extensions.digest(
      pg_catalog.convert_to(
        pg_catalog.concat_ws('|',
          v_evolucao.id::text,
          p_tenant_id::text,
          coalesce(v_evolucao.profissional_id::text,''),
          v_uid::text,
          v_evolucao.created_at::text,
          v_agora::text,
          coalesce(v_evolucao.conteudo,''),
          coalesce(v_evolucao.subjetivo,''),
          coalesce(v_evolucao.objetivo,''),
          coalesce(v_evolucao.avaliacao,''),
          coalesce(v_evolucao.plano,'')
        ),
        'UTF8'
      ),
      'sha256'
    ),
    'hex'
  );

  perform pg_catalog.set_config('medsync.clinica_assinando_evolucao','1',true);

  update public.clinica_prontuario_evolucoes
     set assinado_em=v_agora,
         assinatura_hash=v_hash,
         assinatura_snapshot=jsonb_build_object(
           'usuario_id',v_uid,
           'profissional_id',v_evolucao.profissional_id,
           'profissional_nome',v_prof.nome,
           'conselho',v_prof.conselho,
           'numero_conselho',v_prof.numero_conselho,
           'uf_conselho',v_prof.uf_conselho,
           'cbo',v_prof.cbo
         ),
         updated_at=v_agora
   where id=p_evolucao_id
     and tenant_id=p_tenant_id;

  return jsonb_build_object(
    'id',p_evolucao_id,
    'assinado_em',v_agora,
    'assinatura_hash',v_hash,
    'ja_assinada',false
  );
end
$function$
;

CREATE OR REPLACE FUNCTION public.clinica_assinar_prescricao(p_tenant_id uuid, p_prescricao_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'extensions'
AS $function$
declare
  v_uid uuid:=auth.uid();
  v_prescricao public.clinica_prescricoes%rowtype;
  v_prof public.clinica_profissionais%rowtype;
  v_itens jsonb;
  v_snapshot jsonb;
  v_hash text;
  v_agora timestamptz:=now();
begin
  if v_uid is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id=v_uid
      and p.tenant_id=p_tenant_id
      and coalesce(p.status,'ativo')='ativo'
  ) then
    raise exception 'USUARIO_SEM_ACESSO_A_ORGANIZACAO' using errcode='42501';
  end if;

  select *
    into v_prescricao
    from public.clinica_prescricoes
   where id=p_prescricao_id
     and tenant_id=p_tenant_id
   for update;

  if not found then
    raise exception 'PRESCRICAO_NAO_LOCALIZADA' using errcode='P0002';
  end if;

  -- Verificação de autoria no servidor, antes inclusive do retorno idempotente.
  if not exists (
    select 1 from public.clinica_profissionais cp
    where cp.id=v_prescricao.profissional_id
      and cp.tenant_id=p_tenant_id
      and cp.auth_user_id=v_uid
      and cp.ativo is true
  ) then
    raise exception 'ASSINATURA_EXIGE_PROFISSIONAL_AUTOR' using errcode='42501';
  end if;

  if v_prescricao.assinado_em is not null then
    return jsonb_build_object(
      'id',v_prescricao.id,
      'assinado_em',v_prescricao.assinado_em,
      'assinatura_hash',v_prescricao.assinatura_hash,
      'ja_assinada',true
    );
  end if;

  if v_prescricao.profissional_id is not null then
    select *
      into v_prof
      from public.clinica_profissionais
     where id=v_prescricao.profissional_id
       and tenant_id=p_tenant_id;
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id',i.id,
      'ordem',i.ordem,
      'descricao',i.descricao,
      'dose',i.dose,
      'unidade',i.unidade,
      'via',i.via,
      'frequencia',i.frequencia,
      'duracao',i.duracao,
      'quantidade',i.quantidade,
      'instrucoes',i.instrucoes,
      'metadata',i.metadata
    ) order by i.ordem,i.created_at
  ),'[]'::jsonb)
  into v_itens
  from public.clinica_prescricao_itens i
  where i.tenant_id=p_tenant_id
    and i.prescricao_id=p_prescricao_id;

  v_snapshot:=jsonb_build_object(
    'id',v_prescricao.id,
    'tenant_id',v_prescricao.tenant_id,
    'atendimento_id',v_prescricao.atendimento_id,
    'profissional_id',v_prescricao.profissional_id,
    'tipo',v_prescricao.tipo,
    'titulo',v_prescricao.titulo,
    'observacoes',v_prescricao.observacoes,
    'status',v_prescricao.status,
    'prescrita_em',v_prescricao.prescrita_em,
    'validade_ate',v_prescricao.validade_ate,
    'itens',v_itens,
    'profissional',jsonb_strip_nulls(jsonb_build_object(
      'nome',v_prof.nome,
      'conselho',v_prof.conselho,
      'numero_conselho',v_prof.numero_conselho,
      'uf_conselho',v_prof.uf_conselho,
      'cbo',v_prof.cbo
    )),
    'assinado_por',v_uid,
    'assinado_em',v_agora
  );

  v_hash:=pg_catalog.encode(
    extensions.digest(pg_catalog.convert_to(v_snapshot::text,'UTF8'),'sha256'),
    'hex'
  );

  perform pg_catalog.set_config('medsync.clinica_assinando_prescricao','1',true);

  update public.clinica_prescricoes
     set assinado_em=v_agora,
         assinatura_hash=v_hash,
         assinatura_snapshot=v_snapshot,
         updated_at=v_agora
   where id=p_prescricao_id
     and tenant_id=p_tenant_id;

  return jsonb_build_object(
    'id',p_prescricao_id,
    'assinado_em',v_agora,
    'assinatura_hash',v_hash,
    'ja_assinada',false
  );
end
$function$
;
