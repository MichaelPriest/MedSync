-- Consentimentos/LGPD do paciente: termos versionados, revogação e trilha imutável.

create table if not exists public.clinica_consentimentos_paciente (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  paciente_id uuid not null references public.clinica_pacientes(id) on delete cascade,
  tipo text not null check (char_length(btrim(tipo)) between 2 and 80),
  versao_termo text not null check (char_length(btrim(versao_termo)) between 1 and 40),
  titulo text not null check (char_length(btrim(titulo)) between 2 and 180),
  status text not null default 'concedido' check (status in ('concedido','revogado')),
  canal text not null default 'presencial'
    check (canal in ('presencial','digital','portal','email','telefone','outro')),
  concedido_em timestamptz not null default now(),
  revogado_em timestamptz,
  motivo_revogacao text,
  representante_nome text,
  representante_documento text,
  evidencia_tipo text
    check (evidencia_tipo is null or evidencia_tipo in ('assinatura_digital','documento_assinado','checkbox','gravacao','outro')),
  evidencia_referencia text,
  evidencia_hash_sha256 text,
  observacoes text,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (status='concedido' and revogado_em is null)
    or (status='revogado' and revogado_em is not null)
  )
);

create unique index if not exists clinica_consentimentos_ativos_uidx
  on public.clinica_consentimentos_paciente (tenant_id,paciente_id,tipo,versao_termo)
  where status='concedido';

create index if not exists clinica_consentimentos_paciente_idx
  on public.clinica_consentimentos_paciente (tenant_id,paciente_id,created_at desc);

create table if not exists public.clinica_consentimento_eventos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  paciente_id uuid not null references public.clinica_pacientes(id) on delete cascade,
  consentimento_id uuid not null references public.clinica_consentimentos_paciente(id) on delete cascade,
  evento text not null check (evento in ('concedido','revogado')),
  actor_id uuid references auth.users(id) on delete set null,
  ocorrido_em timestamptz not null default now(),
  snapshot jsonb not null default '{}'::jsonb
);

create index if not exists clinica_consentimento_eventos_lookup_idx
  on public.clinica_consentimento_eventos
  (tenant_id,paciente_id,consentimento_id,ocorrido_em desc);

alter table public.clinica_consentimentos_paciente enable row level security;
alter table public.clinica_consentimento_eventos enable row level security;

drop policy if exists clinica_consentimentos_select_tenant on public.clinica_consentimentos_paciente;
create policy clinica_consentimentos_select_tenant
on public.clinica_consentimentos_paciente
for select to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=clinica_consentimentos_paciente.tenant_id
      and coalesce(p.status,'ativo')='ativo'
  )
);

drop policy if exists clinica_consentimento_eventos_select_tenant on public.clinica_consentimento_eventos;
create policy clinica_consentimento_eventos_select_tenant
on public.clinica_consentimento_eventos
for select to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=clinica_consentimento_eventos.tenant_id
      and coalesce(p.status,'ativo')='ativo'
  )
);

revoke all on public.clinica_consentimentos_paciente from anon,authenticated;
revoke all on public.clinica_consentimento_eventos from anon,authenticated;
grant select on public.clinica_consentimentos_paciente to authenticated;
grant select on public.clinica_consentimento_eventos to authenticated;

create or replace function private.clinica_guardar_consentimento_imutavel()
returns trigger
language plpgsql
security definer
set search_path=''
as $fn$
begin
  if old.tenant_id is distinct from new.tenant_id
     or old.paciente_id is distinct from new.paciente_id
     or old.tipo is distinct from new.tipo
     or old.versao_termo is distinct from new.versao_termo
     or old.titulo is distinct from new.titulo
     or old.canal is distinct from new.canal
     or old.concedido_em is distinct from new.concedido_em
     or old.representante_nome is distinct from new.representante_nome
     or old.representante_documento is distinct from new.representante_documento
     or old.evidencia_tipo is distinct from new.evidencia_tipo
     or old.evidencia_referencia is distinct from new.evidencia_referencia
     or old.evidencia_hash_sha256 is distinct from new.evidencia_hash_sha256
     or old.observacoes is distinct from new.observacoes
     or old.created_by is distinct from new.created_by
     or old.created_at is distinct from new.created_at then
    raise exception 'CONSENTIMENTO_IMUTAVEL_APOS_REGISTRO'
      using errcode='55000';
  end if;

  if old.status='revogado' and new.status is distinct from old.status then
    raise exception 'CONSENTIMENTO_REVOGADO_NAO_PODE_SER_REATIVADO'
      using errcode='55000';
  end if;

  if old.status='concedido' and new.status='revogado' then
    if new.revogado_em is null then
      new.revogado_em := now();
    end if;
  elsif new.status is distinct from old.status
     or new.revogado_em is distinct from old.revogado_em
     or new.motivo_revogacao is distinct from old.motivo_revogacao then
    raise exception 'ALTERACAO_CONSENTIMENTO_NAO_PERMITIDA'
      using errcode='55000';
  end if;

  new.updated_at := now();
  return new;
end
$fn$;

drop trigger if exists trg_clinica_consentimento_imutavel
  on public.clinica_consentimentos_paciente;
create trigger trg_clinica_consentimento_imutavel
before update on public.clinica_consentimentos_paciente
for each row execute function private.clinica_guardar_consentimento_imutavel();

create or replace function private.clinica_log_consentimento_evento()
returns trigger
language plpgsql
security definer
set search_path=''
as $fn$
declare
  v_evento text;
begin
  if tg_op='INSERT' then
    v_evento := 'concedido';
  elsif old.status='concedido' and new.status='revogado' then
    v_evento := 'revogado';
  else
    return new;
  end if;

  insert into public.clinica_consentimento_eventos (
    tenant_id,paciente_id,consentimento_id,evento,actor_id,ocorrido_em,snapshot
  ) values (
    new.tenant_id,
    new.paciente_id,
    new.id,
    v_evento,
    (select auth.uid()),
    case when v_evento='revogado' then new.revogado_em else new.concedido_em end,
    jsonb_strip_nulls(jsonb_build_object(
      'tipo',new.tipo,
      'versao_termo',new.versao_termo,
      'titulo',new.titulo,
      'status',new.status,
      'canal',new.canal,
      'concedido_em',new.concedido_em,
      'revogado_em',new.revogado_em,
      'motivo_revogacao',new.motivo_revogacao,
      'representante_nome',new.representante_nome,
      'representante_documento',new.representante_documento,
      'evidencia_tipo',new.evidencia_tipo,
      'evidencia_referencia',new.evidencia_referencia,
      'evidencia_hash_sha256',new.evidencia_hash_sha256,
      'observacoes',new.observacoes
    ))
  );

  return new;
end
$fn$;

drop trigger if exists trg_clinica_consentimento_evento
  on public.clinica_consentimentos_paciente;
create trigger trg_clinica_consentimento_evento
after insert or update of status on public.clinica_consentimentos_paciente
for each row execute function private.clinica_log_consentimento_evento();

create or replace function public.clinica_registrar_consentimento_paciente(
  p_tenant_id uuid,
  p_paciente_id uuid,
  p_tipo text,
  p_versao_termo text,
  p_titulo text,
  p_canal text,
  p_concedido_em timestamptz,
  p_representante_nome text,
  p_representante_documento text,
  p_evidencia_tipo text,
  p_evidencia_referencia text,
  p_evidencia_hash_sha256 text,
  p_observacoes text
)
returns public.clinica_consentimentos_paciente
language plpgsql
security definer
set search_path=''
as $fn$
declare
  v_result public.clinica_consentimentos_paciente%rowtype;
  v_canal text := coalesce(nullif(btrim(coalesce(p_canal,'')),''),'presencial');
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=p_tenant_id
      and coalesce(p.status,'ativo')='ativo'
  ) then
    raise exception 'USUARIO_SEM_ACESSO_A_ORGANIZACAO' using errcode='42501';
  end if;

  if not exists (
    select 1 from public.clinica_pacientes p
    where p.id=p_paciente_id and p.tenant_id=p_tenant_id
  ) then
    raise exception 'PACIENTE_NAO_LOCALIZADO' using errcode='22023';
  end if;

  if nullif(btrim(coalesce(p_tipo,'')),'') is null
     or nullif(btrim(coalesce(p_versao_termo,'')),'') is null
     or nullif(btrim(coalesce(p_titulo,'')),'') is null then
    raise exception 'TIPO_VERSAO_TITULO_CONSENTIMENTO_OBRIGATORIOS' using errcode='22023';
  end if;

  if v_canal not in ('presencial','digital','portal','email','telefone','outro') then
    raise exception 'CANAL_CONSENTIMENTO_INVALIDO' using errcode='22023';
  end if;

  insert into public.clinica_consentimentos_paciente (
    tenant_id,paciente_id,tipo,versao_termo,titulo,status,canal,
    concedido_em,representante_nome,representante_documento,
    evidencia_tipo,evidencia_referencia,evidencia_hash_sha256,
    observacoes,created_by
  ) values (
    p_tenant_id,p_paciente_id,btrim(p_tipo),btrim(p_versao_termo),btrim(p_titulo),
    'concedido',v_canal,coalesce(p_concedido_em,now()),
    nullif(btrim(coalesce(p_representante_nome,'')),''),
    nullif(btrim(coalesce(p_representante_documento,'')),''),
    nullif(btrim(coalesce(p_evidencia_tipo,'')),''),
    nullif(btrim(coalesce(p_evidencia_referencia,'')),''),
    nullif(btrim(coalesce(p_evidencia_hash_sha256,'')),''),
    nullif(btrim(coalesce(p_observacoes,'')),''),
    (select auth.uid())
  )
  returning * into v_result;

  return v_result;
exception
  when unique_violation then
    raise exception 'CONSENTIMENTO_ATIVO_DESTA_VERSAO_JA_EXISTE'
      using errcode='23505';
end
$fn$;

create or replace function public.clinica_revogar_consentimento_paciente(
  p_tenant_id uuid,
  p_consentimento_id uuid,
  p_motivo text,
  p_revogado_em timestamptz
)
returns public.clinica_consentimentos_paciente
language plpgsql
security definer
set search_path=''
as $fn$
declare
  v_result public.clinica_consentimentos_paciente%rowtype;
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=p_tenant_id
      and coalesce(p.status,'ativo')='ativo'
  ) then
    raise exception 'USUARIO_SEM_ACESSO_A_ORGANIZACAO' using errcode='42501';
  end if;

  update public.clinica_consentimentos_paciente c
     set status='revogado',
         revogado_em=coalesce(p_revogado_em,now()),
         motivo_revogacao=nullif(btrim(coalesce(p_motivo,'')),'')
   where c.id=p_consentimento_id
     and c.tenant_id=p_tenant_id
     and c.status='concedido'
  returning * into v_result;

  if not found then
    raise exception 'CONSENTIMENTO_ATIVO_NAO_LOCALIZADO' using errcode='22023';
  end if;

  return v_result;
end
$fn$;

revoke all on function public.clinica_registrar_consentimento_paciente(
  uuid,uuid,text,text,text,text,timestamptz,text,text,text,text,text,text
) from public,anon;
grant execute on function public.clinica_registrar_consentimento_paciente(
  uuid,uuid,text,text,text,text,timestamptz,text,text,text,text,text,text
) to authenticated;

revoke all on function public.clinica_revogar_consentimento_paciente(
  uuid,uuid,text,timestamptz
) from public,anon;
grant execute on function public.clinica_revogar_consentimento_paciente(
  uuid,uuid,text,timestamptz
) to authenticated;

revoke all on function private.clinica_guardar_consentimento_imutavel() from public,anon,authenticated;
revoke all on function private.clinica_log_consentimento_evento() from public,anon,authenticated;

comment on table public.clinica_consentimentos_paciente is
  'Consentimentos versionados do paciente; conteúdo concedido é imutável e somente pode ser revogado.';
comment on table public.clinica_consentimento_eventos is
  'Trilha imutável de concessão e revogação dos consentimentos do paciente.';
