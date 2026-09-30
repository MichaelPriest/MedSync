-- Hardening do prontuário: versões históricas somente leitura, edição restrita
-- a campos clínicos de rascunho e assinatura controlada por RPC.
-- Evolução e anamnese assinadas permanecem imutáveis.

create or replace function public.clinica_proteger_evolucao_assinada()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $fn$
begin
  if tg_op = 'DELETE' then
    if old.assinado_em is not null then
      raise exception 'EVOLUCAO_ASSINADA_IMUTAVEL';
    end if;
    return old;
  end if;

  if old.assinado_em is not null then
    raise exception 'EVOLUCAO_ASSINADA_IMUTAVEL';
  end if;

  if (
    new.assinado_em is distinct from old.assinado_em
    or new.assinatura_hash is distinct from old.assinatura_hash
    or new.assinatura_snapshot is distinct from old.assinatura_snapshot
  ) and coalesce(current_setting('medsync.clinica_assinando_evolucao', true), '') <> '1' then
    raise exception 'ASSINATURA_DIRETA_NAO_PERMITIDA'
      using errcode='42501';
  end if;

  new.updated_at := now();
  return new;
end
$fn$;

revoke all on table public.clinica_prontuario_evolucao_versoes from authenticated;
grant select on table public.clinica_prontuario_evolucao_versoes to authenticated;

revoke insert, update on table public.clinica_prontuario_evolucoes from authenticated;

grant insert (
  tenant_id,
  atendimento_id,
  profissional_id,
  tipo,
  conteudo,
  titulo,
  subjetivo,
  objetivo,
  avaliacao,
  plano,
  conteudo_estruturado
) on table public.clinica_prontuario_evolucoes to authenticated;

grant update (
  tipo,
  conteudo,
  titulo,
  subjetivo,
  objetivo,
  avaliacao,
  plano,
  conteudo_estruturado,
  updated_at
) on table public.clinica_prontuario_evolucoes to authenticated;

revoke truncate, references, trigger
  on table public.clinica_prontuario_rascunhos
  from authenticated;

revoke truncate, references, trigger
  on table public.clinica_prontuario_templates
  from authenticated;

create or replace function public.clinica_assinar_evolucao(
  p_tenant_id uuid,
  p_evolucao_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, extensions
as $fn$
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
$fn$;

revoke all on function public.clinica_assinar_evolucao(uuid,uuid)
  from public, anon;
grant execute on function public.clinica_assinar_evolucao(uuid,uuid)
  to authenticated;

create index if not exists clinica_prontuario_evolucoes_atendimento_fk_idx
  on public.clinica_prontuario_evolucoes (atendimento_id);

create index if not exists clinica_prontuario_evolucoes_profissional_fk_idx
  on public.clinica_prontuario_evolucoes (profissional_id)
  where profissional_id is not null;

create index if not exists clinica_prontuario_evolucoes_created_by_fk_idx
  on public.clinica_prontuario_evolucoes (created_by)
  where created_by is not null;

drop policy if exists clinica_prontuario_evolucoes_select_tenant
  on public.clinica_prontuario_evolucoes;
create policy clinica_prontuario_evolucoes_select_tenant
on public.clinica_prontuario_evolucoes
for select to authenticated
using (
  exists (
    select 1
    from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=clinica_prontuario_evolucoes.tenant_id
      and coalesce(p.status,'ativo')='ativo'
  )
);

drop policy if exists clinica_prontuario_evolucoes_insert_tenant
  on public.clinica_prontuario_evolucoes;
create policy clinica_prontuario_evolucoes_insert_tenant
on public.clinica_prontuario_evolucoes
for insert to authenticated
with check (
  exists (
    select 1
    from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=clinica_prontuario_evolucoes.tenant_id
      and coalesce(p.status,'ativo')='ativo'
  )
);

drop policy if exists clinica_prontuario_evolucoes_update_tenant
  on public.clinica_prontuario_evolucoes;
create policy clinica_prontuario_evolucoes_update_tenant
on public.clinica_prontuario_evolucoes
for update to authenticated
using (
  exists (
    select 1
    from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=clinica_prontuario_evolucoes.tenant_id
      and coalesce(p.status,'ativo')='ativo'
  )
)
with check (
  exists (
    select 1
    from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=clinica_prontuario_evolucoes.tenant_id
      and coalesce(p.status,'ativo')='ativo'
  )
);

drop policy if exists clinica_prontuario_evolucoes_delete_tenant
  on public.clinica_prontuario_evolucoes;
create policy clinica_prontuario_evolucoes_delete_tenant
on public.clinica_prontuario_evolucoes
for delete to authenticated
using (
  exists (
    select 1
    from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=clinica_prontuario_evolucoes.tenant_id
      and coalesce(p.status,'ativo')='ativo'
  )
);

create or replace function public.clinica_proteger_anamnese_assinada()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $fn$
begin
  if tg_op='DELETE' then
    if old.assinado_em is not null then
      raise exception 'ANAMNESE_ASSINADA_IMUTAVEL' using errcode='23514';
    end if;
    return old;
  end if;

  if old.assinado_em is not null then
    raise exception 'ANAMNESE_ASSINADA_IMUTAVEL' using errcode='23514';
  end if;

  if (
    new.assinado_em is distinct from old.assinado_em
    or new.assinatura_hash is distinct from old.assinatura_hash
    or new.assinatura_snapshot is distinct from old.assinatura_snapshot
  ) and coalesce(current_setting('medsync.clinica_assinando_anamnese',true),'') <> '1' then
    raise exception 'ASSINATURA_DIRETA_NAO_PERMITIDA' using errcode='42501';
  end if;

  new.updated_at:=now();
  return new;
end
$fn$;

drop trigger if exists clinica_anamneses_proteger_assinada
  on public.clinica_anamneses;
create trigger clinica_anamneses_proteger_assinada
before delete or update on public.clinica_anamneses
for each row execute function public.clinica_proteger_anamnese_assinada();

revoke all on table public.clinica_anamnese_versoes from authenticated;
grant select on table public.clinica_anamnese_versoes to authenticated;

revoke insert, update on table public.clinica_anamneses from authenticated;

grant insert (
  tenant_id,
  atendimento_id,
  paciente_id,
  profissional_id,
  queixa_principal,
  historia_doenca_atual,
  antecedentes_pessoais,
  antecedentes_familiares,
  habitos_vida,
  medicacoes_uso,
  revisao_sistemas,
  exame_fisico_geral,
  hipotese_diagnostica,
  conduta_inicial,
  metadata
) on table public.clinica_anamneses to authenticated;

grant update (
  queixa_principal,
  historia_doenca_atual,
  antecedentes_pessoais,
  antecedentes_familiares,
  habitos_vida,
  medicacoes_uso,
  revisao_sistemas,
  exame_fisico_geral,
  hipotese_diagnostica,
  conduta_inicial,
  metadata,
  updated_at
) on table public.clinica_anamneses to authenticated;

create or replace function public.clinica_assinar_anamnese(
  p_tenant_id uuid,
  p_anamnese_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, extensions
as $fn$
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
$fn$;

revoke all on function public.clinica_assinar_anamnese(uuid,uuid)
  from public,anon;
grant execute on function public.clinica_assinar_anamnese(uuid,uuid)
  to authenticated;
