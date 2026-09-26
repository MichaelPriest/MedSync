-- Agenda Clínica: escala semanal, exceções e bloqueio server-side por disponibilidade.
-- Profissionais sem escala cadastrada preservam o comportamento legado.
-- Assim que existir escala ativa, o agendamento passa a ser validado contra ela.

create table if not exists public.clinica_profissional_horarios (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  profissional_id uuid not null references public.clinica_profissionais(id) on delete cascade,
  unidade_id uuid references public.unidades(id) on delete cascade,
  dia_semana smallint not null check (dia_semana between 1 and 7),
  hora_inicio time without time zone not null,
  hora_fim time without time zone not null,
  intervalo_minutos smallint not null default 30 check (intervalo_minutos between 5 and 480),
  ativo boolean not null default true,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (hora_fim > hora_inicio)
);

create table if not exists public.clinica_profissional_excecoes_agenda (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  profissional_id uuid not null references public.clinica_profissionais(id) on delete cascade,
  unidade_id uuid references public.unidades(id) on delete cascade,
  tipo text not null check (tipo in ('bloqueio','ferias','folga','reuniao','disponivel','outro')),
  inicio timestamptz not null,
  fim timestamptz not null,
  motivo text,
  ativo boolean not null default true,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (fim > inicio)
);

create index if not exists clinica_profissional_horarios_lookup_idx
  on public.clinica_profissional_horarios
  (tenant_id, profissional_id, dia_semana, unidade_id, ativo, hora_inicio, hora_fim);

create index if not exists clinica_profissional_excecoes_lookup_idx
  on public.clinica_profissional_excecoes_agenda
  (tenant_id, profissional_id, unidade_id, ativo, inicio, fim);

alter table public.clinica_profissional_horarios enable row level security;
alter table public.clinica_profissional_excecoes_agenda enable row level security;

drop policy if exists clinica_profissional_horarios_tenant on public.clinica_profissional_horarios;
create policy clinica_profissional_horarios_tenant
on public.clinica_profissional_horarios
for all to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.tenant_id = clinica_profissional_horarios.tenant_id
      and coalesce(p.status,'ativo')='ativo'
  )
)
with check (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.tenant_id = clinica_profissional_horarios.tenant_id
      and coalesce(p.status,'ativo')='ativo'
  )
);

drop policy if exists clinica_profissional_excecoes_tenant on public.clinica_profissional_excecoes_agenda;
create policy clinica_profissional_excecoes_tenant
on public.clinica_profissional_excecoes_agenda
for all to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.tenant_id = clinica_profissional_excecoes_agenda.tenant_id
      and coalesce(p.status,'ativo')='ativo'
  )
)
with check (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.tenant_id = clinica_profissional_excecoes_agenda.tenant_id
      and coalesce(p.status,'ativo')='ativo'
  )
);

revoke all on public.clinica_profissional_horarios from anon;
revoke all on public.clinica_profissional_excecoes_agenda from anon;
grant select,insert,update,delete on public.clinica_profissional_horarios to authenticated;
grant select,insert,update,delete on public.clinica_profissional_excecoes_agenda to authenticated;

create or replace function public.clinica_substituir_horarios_profissional(
  p_tenant_id uuid,
  p_profissional_id uuid,
  p_unidade_id uuid,
  p_horarios jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_catalog
as $fn$
declare
  v_horarios jsonb := coalesce(p_horarios, '[]'::jsonb);
  v_total integer;
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501';
  end if;

  if jsonb_typeof(v_horarios) <> 'array' then
    raise exception 'HORARIOS_PROFISSIONAL_EXIGEM_LISTA' using errcode='22023';
  end if;

  if not exists (
    select 1 from public.clinica_profissionais p
    where p.id=p_profissional_id
      and p.tenant_id=p_tenant_id
      and p.ativo=true
  ) then
    raise exception 'PROFISSIONAL_NAO_LOCALIZADO_OU_INATIVO' using errcode='22023';
  end if;

  if p_unidade_id is not null and not exists (
    select 1 from public.unidades u
    where u.id=p_unidade_id and u.tenant_id=p_tenant_id
  ) then
    raise exception 'UNIDADE_NAO_LOCALIZADA' using errcode='22023';
  end if;

  delete from public.clinica_profissional_horarios h
   where h.tenant_id=p_tenant_id
     and h.profissional_id=p_profissional_id
     and (
       (p_unidade_id is null and h.unidade_id is null)
       or h.unidade_id=p_unidade_id
     );

  insert into public.clinica_profissional_horarios (
    tenant_id,profissional_id,unidade_id,dia_semana,
    hora_inicio,hora_fim,intervalo_minutos,ativo,created_by
  )
  select
    p_tenant_id,
    p_profissional_id,
    p_unidade_id,
    x.dia_semana,
    x.hora_inicio::time,
    x.hora_fim::time,
    coalesce(x.intervalo_minutos,30),
    coalesce(x.ativo,true),
    (select auth.uid())
  from jsonb_to_recordset(v_horarios) as x(
    dia_semana smallint,
    hora_inicio text,
    hora_fim text,
    intervalo_minutos smallint,
    ativo boolean
  );

  if exists (
    select 1
    from public.clinica_profissional_horarios a
    join public.clinica_profissional_horarios b
      on b.tenant_id=a.tenant_id
     and b.profissional_id=a.profissional_id
     and b.dia_semana=a.dia_semana
     and b.id>a.id
     and coalesce(b.unidade_id,'00000000-0000-0000-0000-000000000000'::uuid)
         = coalesce(a.unidade_id,'00000000-0000-0000-0000-000000000000'::uuid)
     and b.ativo and a.ativo
     and a.hora_inicio < b.hora_fim
     and b.hora_inicio < a.hora_fim
    where a.tenant_id=p_tenant_id
      and a.profissional_id=p_profissional_id
      and (
        (p_unidade_id is null and a.unidade_id is null)
        or a.unidade_id=p_unidade_id
      )
  ) then
    raise exception 'ESCALA_PROFISSIONAL_SOBREPOSTA' using errcode='23P01';
  end if;

  select count(*) into v_total
  from public.clinica_profissional_horarios h
  where h.tenant_id=p_tenant_id
    and h.profissional_id=p_profissional_id
    and (
      (p_unidade_id is null and h.unidade_id is null)
      or h.unidade_id=p_unidade_id
    );

  return jsonb_build_object(
    'profissional_id',p_profissional_id,
    'unidade_id',p_unidade_id,
    'quantidade',v_total
  );
end
$fn$;

revoke all on function public.clinica_substituir_horarios_profissional(uuid,uuid,uuid,jsonb)
  from public,anon;
grant execute on function public.clinica_substituir_horarios_profissional(uuid,uuid,uuid,jsonb)
  to authenticated;

create or replace function private.clinica_validar_disponibilidade_profissional(
  p_tenant_id uuid,
  p_unidade_id uuid,
  p_profissional_id uuid,
  p_inicio timestamptz,
  p_fim timestamptz
)
returns void
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v_timezone text;
  v_inicio_local timestamp;
  v_fim_local timestamp;
  v_dia smallint;
  v_tem_escala boolean;
begin
  if p_profissional_id is null then
    return;
  end if;

  select coalesce(
    (
      select c.timezone
      from public.clinica_configuracoes c
      where c.tenant_id=p_tenant_id
        and c.unidade_id=p_unidade_id
        and nullif(btrim(coalesce(c.timezone,'')),'') is not null
      order by c.updated_at desc
      limit 1
    ),
    (
      select c.timezone
      from public.clinica_configuracoes c
      where c.tenant_id=p_tenant_id
        and c.unidade_id is null
        and nullif(btrim(coalesce(c.timezone,'')),'') is not null
      order by c.updated_at desc
      limit 1
    ),
    'America/Sao_Paulo'
  ) into v_timezone;

  if not exists (select 1 from pg_catalog.pg_timezone_names where name=v_timezone) then
    v_timezone := 'America/Sao_Paulo';
  end if;

  if exists (
    select 1
    from public.clinica_profissional_excecoes_agenda e
    where e.tenant_id=p_tenant_id
      and e.profissional_id=p_profissional_id
      and e.ativo=true
      and e.tipo <> 'disponivel'
      and (e.unidade_id is null or e.unidade_id=p_unidade_id)
      and e.inicio < p_fim
      and e.fim > p_inicio
  ) then
    raise exception 'PROFISSIONAL_INDISPONIVEL_EXCECAO'
      using errcode='23P01';
  end if;

  if exists (
    select 1
    from public.clinica_profissional_excecoes_agenda e
    where e.tenant_id=p_tenant_id
      and e.profissional_id=p_profissional_id
      and e.ativo=true
      and e.tipo='disponivel'
      and (e.unidade_id is null or e.unidade_id=p_unidade_id)
      and e.inicio <= p_inicio
      and e.fim >= p_fim
  ) then
    return;
  end if;

  select exists (
    select 1
    from public.clinica_profissional_horarios h
    where h.tenant_id=p_tenant_id
      and h.profissional_id=p_profissional_id
      and h.ativo=true
  ) into v_tem_escala;

  if not v_tem_escala then
    return;
  end if;

  v_inicio_local := p_inicio at time zone v_timezone;
  v_fim_local := p_fim at time zone v_timezone;

  if v_inicio_local::date <> v_fim_local::date then
    raise exception 'PROFISSIONAL_FORA_DA_ESCALA'
      using errcode='23P01';
  end if;

  v_dia := extract(isodow from v_inicio_local)::smallint;

  if not exists (
    select 1
    from public.clinica_profissional_horarios h
    where h.tenant_id=p_tenant_id
      and h.profissional_id=p_profissional_id
      and h.ativo=true
      and h.dia_semana=v_dia
      and (h.unidade_id is null or h.unidade_id=p_unidade_id)
      and h.hora_inicio <= v_inicio_local::time
      and h.hora_fim >= v_fim_local::time
  ) then
    raise exception 'PROFISSIONAL_FORA_DA_ESCALA'
      using errcode='23P01';
  end if;
end
$fn$;

revoke all on function private.clinica_validar_disponibilidade_profissional(uuid,uuid,uuid,timestamptz,timestamptz)
  from public,anon,authenticated;

create or replace function public.clinica_criar_agendamento(
  p_tenant_id uuid,
  p_unidade_id uuid,
  p_paciente_id uuid,
  p_beneficiario_id uuid,
  p_profissional_id uuid,
  p_convenio_id uuid,
  p_inicio timestamptz,
  p_fim timestamptz,
  p_tipo text,
  p_observacao text
)
returns public.clinica_agenda
language plpgsql
security definer
set search_path = public, pg_catalog
as $fn$
declare
  v_fim timestamptz;
  v_result public.clinica_agenda%rowtype;
  v_conflict public.clinica_agenda%rowtype;
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501';
  end if;

  if not exists (
    select 1
    from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=p_tenant_id
      and coalesce(p.status,'ativo')='ativo'
  ) then
    raise exception 'USUARIO_SEM_ACESSO_A_ORGANIZACAO' using errcode='42501';
  end if;

  if p_paciente_id is null or p_inicio is null then
    raise exception 'PACIENTE_E_INICIO_OBRIGATORIOS' using errcode='22023';
  end if;

  if not exists (
    select 1 from public.clinica_pacientes p
    where p.id=p_paciente_id and p.tenant_id=p_tenant_id
  ) then
    raise exception 'PACIENTE_NAO_LOCALIZADO' using errcode='22023';
  end if;

  if p_profissional_id is not null and not exists (
    select 1 from public.clinica_profissionais p
    where p.id=p_profissional_id
      and p.tenant_id=p_tenant_id
      and p.ativo=true
  ) then
    raise exception 'PROFISSIONAL_NAO_LOCALIZADO_OU_INATIVO' using errcode='22023';
  end if;

  if p_beneficiario_id is not null and not exists (
    select 1 from public.clinica_beneficiarios b
    where b.id=p_beneficiario_id
      and b.tenant_id=p_tenant_id
      and b.paciente_id=p_paciente_id
  ) then
    raise exception 'BENEFICIARIO_INCOMPATIVEL_COM_PACIENTE' using errcode='22023';
  end if;

  v_fim := coalesce(p_fim, p_inicio + interval '30 minutes');
  if v_fim <= p_inicio then
    raise exception 'HORARIO_FINAL_DEVE_SER_POSTERIOR_AO_INICIO' using errcode='22023';
  end if;

  if p_profissional_id is not null then
    perform private.clinica_validar_disponibilidade_profissional(
      p_tenant_id,p_unidade_id,p_profissional_id,p_inicio,v_fim
    );
  end if;

  perform pg_advisory_xact_lock(hashtextextended(
    'clinica-agenda-paciente:' || p_tenant_id::text || ':' || p_paciente_id::text, 0
  ));
  if p_profissional_id is not null then
    perform pg_advisory_xact_lock(hashtextextended(
      'clinica-agenda-profissional:' || p_tenant_id::text || ':' || p_profissional_id::text, 0
    ));
  end if;

  select a.*
    into v_conflict
    from public.clinica_agenda a
   where a.tenant_id=p_tenant_id
     and a.paciente_id=p_paciente_id
     and a.status not in ('cancelado','faltou')
     and tstzrange(a.inicio, coalesce(a.fim, a.inicio + interval '30 minutes'), '[)')
         && tstzrange(p_inicio, v_fim, '[)')
   order by a.inicio
   limit 1;

  if found then
    raise exception 'CONFLITO_AGENDA_PACIENTE: paciente já possui agendamento entre % e %.',
      v_conflict.inicio, coalesce(v_conflict.fim, v_conflict.inicio + interval '30 minutes')
      using errcode='23P01';
  end if;

  if p_profissional_id is not null then
    select a.*
      into v_conflict
      from public.clinica_agenda a
     where a.tenant_id=p_tenant_id
       and a.profissional_id=p_profissional_id
       and a.status not in ('cancelado','faltou')
       and tstzrange(a.inicio, coalesce(a.fim, a.inicio + interval '30 minutes'), '[)')
           && tstzrange(p_inicio, v_fim, '[)')
     order by a.inicio
     limit 1;

    if found then
      raise exception 'CONFLITO_AGENDA_PROFISSIONAL: profissional já possui agendamento entre % e %.',
        v_conflict.inicio, coalesce(v_conflict.fim, v_conflict.inicio + interval '30 minutes')
        using errcode='23P01';
    end if;
  end if;

  insert into public.clinica_agenda (
    tenant_id,unidade_id,paciente_id,beneficiario_id,profissional_id,
    convenio_id,inicio,fim,tipo,status,observacao,created_by
  ) values (
    p_tenant_id,p_unidade_id,p_paciente_id,p_beneficiario_id,p_profissional_id,
    p_convenio_id,p_inicio,v_fim,
    coalesce(nullif(btrim(coalesce(p_tipo,'')),''),'consulta'),
    'agendado',
    nullif(btrim(coalesce(p_observacao,'')),''),
    (select auth.uid())
  )
  returning * into v_result;

  return v_result;
end
$fn$;

revoke all on function public.clinica_criar_agendamento(
  uuid,uuid,uuid,uuid,uuid,uuid,timestamptz,timestamptz,text,text
) from public,anon;
grant execute on function public.clinica_criar_agendamento(
  uuid,uuid,uuid,uuid,uuid,uuid,timestamptz,timestamptz,text,text
) to authenticated;

comment on table public.clinica_profissional_horarios is
  'Escala semanal do profissional por unidade; dia_semana usa ISO 1=segunda a 7=domingo.';
comment on table public.clinica_profissional_excecoes_agenda is
  'Exceções da agenda profissional: bloqueios, férias, folgas, reuniões ou disponibilidade extraordinária.';
comment on function public.clinica_criar_agendamento(
  uuid,uuid,uuid,uuid,uuid,uuid,timestamptz,timestamptz,text,text
) is 'Cria agendamento ambulatorial validando disponibilidade semanal, exceções e conflitos transacionais.';
