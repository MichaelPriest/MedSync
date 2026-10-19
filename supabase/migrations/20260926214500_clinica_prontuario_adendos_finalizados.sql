create table if not exists public.clinica_prontuario_adendos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  atendimento_id uuid not null references public.clinica_atendimentos(id) on delete cascade,
  paciente_id uuid not null references public.clinica_pacientes(id) on delete restrict,
  profissional_id uuid references public.clinica_profissionais(id) on delete set null,
  tipo_registro text not null check (tipo_registro in ('triagem','avaliacao_interprofissional')),
  registro_origem_id uuid not null,
  titulo text,
  conteudo text not null check (nullif(btrim(conteudo),'') is not null),
  assinado_em timestamptz,
  assinatura_hash text,
  assinatura_snapshot jsonb,
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists clinica_prontuario_adendos_atendimento_idx
  on public.clinica_prontuario_adendos (tenant_id, atendimento_id, created_at desc);

create index if not exists clinica_prontuario_adendos_origem_idx
  on public.clinica_prontuario_adendos (tenant_id, tipo_registro, registro_origem_id, created_at);

alter table public.clinica_prontuario_adendos enable row level security;

drop policy if exists clinica_prontuario_adendos_select_tenant on public.clinica_prontuario_adendos;
create policy clinica_prontuario_adendos_select_tenant
on public.clinica_prontuario_adendos
for select to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=clinica_prontuario_adendos.tenant_id
      and coalesce(p.status,'ativo')='ativo'
  )
);

drop policy if exists clinica_prontuario_adendos_insert_autor on public.clinica_prontuario_adendos;
create policy clinica_prontuario_adendos_insert_autor
on public.clinica_prontuario_adendos
for insert to authenticated
with check (
  created_by=(select auth.uid())
  and exists (
    select 1 from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=clinica_prontuario_adendos.tenant_id
      and coalesce(p.status,'ativo')='ativo'
  )
);

drop policy if exists clinica_prontuario_adendos_update_autor on public.clinica_prontuario_adendos;
create policy clinica_prontuario_adendos_update_autor
on public.clinica_prontuario_adendos
for update to authenticated
using (
  created_by=(select auth.uid())
  and exists (
    select 1 from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=clinica_prontuario_adendos.tenant_id
      and coalesce(p.status,'ativo')='ativo'
  )
)
with check (
  created_by=(select auth.uid())
  and exists (
    select 1 from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=clinica_prontuario_adendos.tenant_id
      and coalesce(p.status,'ativo')='ativo'
  )
);

drop policy if exists clinica_prontuario_adendos_delete_autor on public.clinica_prontuario_adendos;
create policy clinica_prontuario_adendos_delete_autor
on public.clinica_prontuario_adendos
for delete to authenticated
using (
  created_by=(select auth.uid())
  and exists (
    select 1 from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=clinica_prontuario_adendos.tenant_id
      and coalesce(p.status,'ativo')='ativo'
  )
);

revoke all on table public.clinica_prontuario_adendos from public, anon, authenticated;
grant select, insert, update, delete on table public.clinica_prontuario_adendos to authenticated;

create or replace function public.clinica_validar_adendo_prontuario()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_catalog
as $fn$
declare
  v_atendimento uuid;
  v_paciente uuid;
begin
  if tg_op='UPDATE' and (
    new.tenant_id is distinct from old.tenant_id
    or new.atendimento_id is distinct from old.atendimento_id
    or new.paciente_id is distinct from old.paciente_id
    or new.tipo_registro is distinct from old.tipo_registro
    or new.registro_origem_id is distinct from old.registro_origem_id
    or new.created_by is distinct from old.created_by
  ) then
    raise exception 'VINCULO_ADENDO_PRONTUARIO_IMUTAVEL' using errcode='23514';
  end if;

  if new.tipo_registro='triagem' then
    select t.atendimento_id,t.paciente_id
      into v_atendimento,v_paciente
      from public.clinica_triagens t
     where t.id=new.registro_origem_id
       and t.tenant_id=new.tenant_id
       and t.concluida_em is not null;
  elsif new.tipo_registro='avaliacao_interprofissional' then
    select a.atendimento_id,a.paciente_id
      into v_atendimento,v_paciente
      from public.clinica_avaliacoes_interprofissionais a
     where a.id=new.registro_origem_id
       and a.tenant_id=new.tenant_id
       and a.status in ('concluida','cancelada');
  else
    raise exception 'TIPO_ADENDO_PRONTUARIO_INVALIDO' using errcode='23514';
  end if;

  if v_atendimento is null then
    raise exception 'REGISTRO_ORIGINAL_NAO_FINALIZADO_OU_NAO_LOCALIZADO' using errcode='23503';
  end if;

  if v_atendimento is distinct from new.atendimento_id
     or v_paciente is distinct from new.paciente_id then
    raise exception 'ADENDO_DEVE_PERTENCER_AO_MESMO_EPISODIO_E_PACIENTE' using errcode='23514';
  end if;

  return new;
end
$fn$;

create or replace function public.clinica_proteger_adendo_prontuario_assinado()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_catalog
as $fn$
begin
  if tg_op='DELETE' then
    if old.assinado_em is not null then
      raise exception 'ADENDO_PRONTUARIO_ASSINADO_IMUTAVEL' using errcode='23514';
    end if;
    return old;
  end if;

  if old.assinado_em is not null then
    raise exception 'ADENDO_PRONTUARIO_ASSINADO_IMUTAVEL' using errcode='23514';
  end if;

  if (
    new.assinado_em is distinct from old.assinado_em
    or new.assinatura_hash is distinct from old.assinatura_hash
    or new.assinatura_snapshot is distinct from old.assinatura_snapshot
  ) and coalesce(current_setting('medsync.clinica_assinando_adendo_prontuario',true),'') <> '1' then
    raise exception 'ASSINATURA_ADENDO_DEVE_USAR_RPC' using errcode='23514';
  end if;

  return new;
end
$fn$;

drop trigger if exists trg_clinica_validar_adendo_prontuario on public.clinica_prontuario_adendos;
create trigger trg_clinica_validar_adendo_prontuario
before insert or update of tenant_id,atendimento_id,paciente_id,tipo_registro,registro_origem_id,created_by
on public.clinica_prontuario_adendos
for each row execute function public.clinica_validar_adendo_prontuario();

drop trigger if exists trg_clinica_proteger_adendo_prontuario_assinado on public.clinica_prontuario_adendos;
create trigger trg_clinica_proteger_adendo_prontuario_assinado
before update or delete on public.clinica_prontuario_adendos
for each row execute function public.clinica_proteger_adendo_prontuario_assinado();

create or replace function public.clinica_assinar_adendo_prontuario(
  p_tenant_id uuid,
  p_adendo_id uuid
)
returns jsonb
language plpgsql
security invoker
set search_path = pg_catalog, public, extensions
as $fn$
declare
  v_uid uuid:=auth.uid();
  v_item public.clinica_prontuario_adendos%rowtype;
  v_snapshot jsonb;
  v_hash text;
  v_agora timestamptz:=now();
begin
  if v_uid is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501';
  end if;

  select *
    into v_item
    from public.clinica_prontuario_adendos
   where id=p_adendo_id
     and tenant_id=p_tenant_id
   for update;

  if not found then
    raise exception 'ADENDO_PRONTUARIO_NAO_LOCALIZADO' using errcode='P0002';
  end if;

  if v_item.created_by is distinct from v_uid then
    raise exception 'ADENDO_PRONTUARIO_SOMENTE_AUTOR_ASSINA' using errcode='42501';
  end if;

  if v_item.assinado_em is not null then
    return jsonb_build_object(
      'id',v_item.id,
      'assinado_em',v_item.assinado_em,
      'assinatura_hash',v_item.assinatura_hash,
      'ja_assinado',true
    );
  end if;

  v_snapshot:=jsonb_build_object(
    'id',v_item.id,
    'tenant_id',v_item.tenant_id,
    'atendimento_id',v_item.atendimento_id,
    'paciente_id',v_item.paciente_id,
    'profissional_id',v_item.profissional_id,
    'tipo_registro',v_item.tipo_registro,
    'registro_origem_id',v_item.registro_origem_id,
    'titulo',v_item.titulo,
    'conteudo',v_item.conteudo,
    'created_by',v_item.created_by,
    'created_at',v_item.created_at,
    'assinado_por',v_uid,
    'assinado_em',v_agora
  );

  v_hash:=pg_catalog.encode(
    extensions.digest(pg_catalog.convert_to(v_snapshot::text,'UTF8'),'sha256'),
    'hex'
  );

  perform pg_catalog.set_config('medsync.clinica_assinando_adendo_prontuario','1',true);

  update public.clinica_prontuario_adendos
     set assinado_em=v_agora,
         assinatura_hash=v_hash,
         assinatura_snapshot=v_snapshot,
         updated_at=v_agora
   where id=v_item.id
     and tenant_id=p_tenant_id;

  return jsonb_build_object(
    'id',v_item.id,
    'assinado_em',v_agora,
    'assinatura_hash',v_hash,
    'ja_assinado',false
  );
end
$fn$;

revoke all on function public.clinica_validar_adendo_prontuario() from public, anon, authenticated;
revoke all on function public.clinica_proteger_adendo_prontuario_assinado() from public, anon, authenticated;
revoke all on function public.clinica_assinar_adendo_prontuario(uuid,uuid) from public, anon, authenticated;
grant execute on function public.clinica_assinar_adendo_prontuario(uuid,uuid) to authenticated;
