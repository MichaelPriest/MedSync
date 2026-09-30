-- MedSync Clinica - prontuario ambulatorial completo (fase 1 do gap HIS-MEDSYNC)
-- Escopo estritamente ambulatorial: sem internacao, leitos, UTI, centro cirurgico ou conta hospitalar.

alter table public.clinica_prontuario_evolucoes
  add column if not exists titulo text,
  add column if not exists subjetivo text,
  add column if not exists objetivo text,
  add column if not exists avaliacao text,
  add column if not exists plano text,
  add column if not exists conteudo_estruturado jsonb not null default '{}'::jsonb,
  add column if not exists assinatura_hash text,
  add column if not exists assinatura_snapshot jsonb not null default '{}'::jsonb,
  add column if not exists updated_at timestamptz not null default now();

alter table public.clinica_beneficiarios
  add column if not exists elegibilidade_status text,
  add column if not exists elegibilidade_verificada_em timestamptz,
  add column if not exists elegibilidade_protocolo text,
  add column if not exists elegibilidade_mensagem text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'clinica_beneficiarios_elegibilidade_status_check'
      and conrelid = 'public.clinica_beneficiarios'::regclass
  ) then
    alter table public.clinica_beneficiarios
      add constraint clinica_beneficiarios_elegibilidade_status_check
      check (
        elegibilidade_status is null
        or elegibilidade_status in ('ativa','inativa','pendente','erro','nao_configurada')
      );
  end if;
end
$$;

alter table public.clinica_agenda
  add column if not exists confirmado_em timestamptz,
  add column if not exists checkin_em timestamptz,
  add column if not exists atendido_em timestamptz,
  add column if not exists cancelado_em timestamptz,
  add column if not exists motivo_cancelamento text;

create table if not exists public.clinica_paciente_alertas (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  paciente_id uuid not null references public.clinica_pacientes(id) on delete cascade,
  atendimento_id uuid references public.clinica_atendimentos(id) on delete set null,
  profissional_id uuid references public.clinica_profissionais(id) on delete set null,
  tipo text not null default 'assistencial'
    check (tipo in ('alergia','comorbidade','gestacao','assistencial','operacional')),
  severidade text not null default 'media'
    check (severidade in ('baixa','media','alta','critica')),
  descricao text not null,
  ativo boolean not null default true,
  inicio_em timestamptz not null default now(),
  fim_em timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists clinica_paciente_alertas_ativos_idx
  on public.clinica_paciente_alertas (tenant_id, paciente_id, ativo, severidade, created_at desc);

create table if not exists public.clinica_diagnosticos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  paciente_id uuid not null references public.clinica_pacientes(id) on delete cascade,
  atendimento_id uuid not null references public.clinica_atendimentos(id) on delete cascade,
  profissional_id uuid references public.clinica_profissionais(id) on delete set null,
  sistema_codigo text not null default 'CID10',
  codigo text,
  descricao text not null,
  tipo text not null default 'secundario'
    check (tipo in ('principal','secundario')),
  status text not null default 'suspeito'
    check (status in ('suspeito','confirmado','resolvido','descartado')),
  observado_em timestamptz not null default now(),
  resolvido_em timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists clinica_diagnosticos_atendimento_idx
  on public.clinica_diagnosticos (tenant_id, atendimento_id, observado_em desc);
create index if not exists clinica_diagnosticos_paciente_idx
  on public.clinica_diagnosticos (tenant_id, paciente_id, status, observado_em desc);

create table if not exists public.clinica_atendimento_encerramentos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  atendimento_id uuid not null references public.clinica_atendimentos(id) on delete cascade,
  paciente_id uuid not null references public.clinica_pacientes(id) on delete restrict,
  profissional_id uuid references public.clinica_profissionais(id) on delete set null,
  desfecho text not null
    check (desfecho in ('alta','retorno_programado','encaminhamento_externo')),
  orientacoes text not null,
  retorno_em date,
  destino_encaminhamento text,
  encerrado_em timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  constraint clinica_atendimento_encerramentos_unique unique (atendimento_id)
);

create index if not exists clinica_encerramentos_paciente_idx
  on public.clinica_atendimento_encerramentos (tenant_id, paciente_id, encerrado_em desc);

do $$
declare
  t text;
begin
  foreach t in array array[
    'clinica_paciente_alertas',
    'clinica_diagnosticos',
    'clinica_atendimento_encerramentos'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);

    execute format('drop policy if exists %I on public.%I', t || '_select_tenant', t);
    execute format('drop policy if exists %I on public.%I', t || '_insert_tenant', t);
    execute format('drop policy if exists %I on public.%I', t || '_update_tenant', t);
    execute format('drop policy if exists %I on public.%I', t || '_delete_tenant', t);

    execute format(
      'create policy %I on public.%I for select to authenticated using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status, ''ativo'') = ''ativo'' and p.tenant_id = %I.tenant_id))',
      t || '_select_tenant', t, t
    );
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status, ''ativo'') = ''ativo'' and p.tenant_id = %I.tenant_id))',
      t || '_insert_tenant', t, t
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status, ''ativo'') = ''ativo'' and p.tenant_id = %I.tenant_id)) with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status, ''ativo'') = ''ativo'' and p.tenant_id = %I.tenant_id))',
      t || '_update_tenant', t, t, t
    );
    execute format(
      'create policy %I on public.%I for delete to authenticated using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status, ''ativo'') = ''ativo'' and p.tenant_id = %I.tenant_id))',
      t || '_delete_tenant', t, t
    );

    execute format('revoke all on table public.%I from anon', t);
    execute format('revoke truncate, references, trigger on table public.%I from authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
  end loop;
end
$$;

create or replace function public.clinica_proteger_evolucao_assinada()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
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

  new.updated_at := now();
  return new;
end
$$;

revoke all on function public.clinica_proteger_evolucao_assinada() from public, anon, authenticated;

drop trigger if exists trg_clinica_proteger_evolucao_assinada on public.clinica_prontuario_evolucoes;
create trigger trg_clinica_proteger_evolucao_assinada
before update or delete on public.clinica_prontuario_evolucoes
for each row execute function public.clinica_proteger_evolucao_assinada();

create or replace function public.clinica_assinar_evolucao(
  p_tenant_id uuid,
  p_evolucao_id uuid
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_catalog, extensions
as $$
declare
  v_evolucao public.clinica_prontuario_evolucoes%rowtype;
  v_prof public.clinica_profissionais%rowtype;
  v_hash text;
  v_agora timestamptz := now();
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode = '42501';
  end if;

  select *
    into v_evolucao
    from public.clinica_prontuario_evolucoes
   where id = p_evolucao_id
     and tenant_id = p_tenant_id;

  if not found then
    raise exception 'EVOLUCAO_NAO_LOCALIZADA';
  end if;

  if v_evolucao.assinado_em is not null then
    return jsonb_build_object(
      'id', v_evolucao.id,
      'assinado_em', v_evolucao.assinado_em,
      'assinatura_hash', v_evolucao.assinatura_hash,
      'ja_assinada', true
    );
  end if;

  if v_evolucao.profissional_id is not null then
    select *
      into v_prof
      from public.clinica_profissionais
     where id = v_evolucao.profissional_id
       and tenant_id = p_tenant_id;
  end if;

  v_hash := encode(
    digest(
      concat_ws('|',
        v_evolucao.id::text,
        p_tenant_id::text,
        coalesce(v_evolucao.profissional_id::text, ''),
        (select auth.uid())::text,
        v_evolucao.created_at::text,
        v_agora::text,
        coalesce(v_evolucao.conteudo, ''),
        coalesce(v_evolucao.subjetivo, ''),
        coalesce(v_evolucao.objetivo, ''),
        coalesce(v_evolucao.avaliacao, ''),
        coalesce(v_evolucao.plano, '')
      ),
      'sha256'
    ),
    'hex'
  );

  update public.clinica_prontuario_evolucoes
     set assinado_em = v_agora,
         assinatura_hash = v_hash,
         assinatura_snapshot = jsonb_build_object(
           'usuario_id', (select auth.uid()),
           'profissional_id', v_evolucao.profissional_id,
           'profissional_nome', v_prof.nome,
           'conselho', v_prof.conselho,
           'numero_conselho', v_prof.numero_conselho,
           'uf_conselho', v_prof.uf_conselho,
           'cbo', v_prof.cbo
         ),
         updated_at = v_agora
   where id = p_evolucao_id
     and tenant_id = p_tenant_id;

  return jsonb_build_object(
    'id', p_evolucao_id,
    'assinado_em', v_agora,
    'assinatura_hash', v_hash,
    'ja_assinada', false
  );
end
$$;

revoke all on function public.clinica_assinar_evolucao(uuid, uuid) from public, anon;
grant execute on function public.clinica_assinar_evolucao(uuid, uuid) to authenticated;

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
security invoker
set search_path = public, pg_catalog
as $$
declare
  v_atendimento public.clinica_atendimentos%rowtype;
  v_encerramento public.clinica_atendimento_encerramentos%rowtype;
  v_desfecho text := lower(btrim(coalesce(p_desfecho, '')));
  v_orientacoes text := btrim(coalesce(p_orientacoes, ''));
  v_agora timestamptz := now();
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode = '42501';
  end if;

  if v_desfecho not in ('alta','retorno_programado','encaminhamento_externo') then
    raise exception 'DESFECHO_AMBULATORIAL_INVALIDO';
  end if;

  if v_orientacoes = '' then
    raise exception 'ORIENTACOES_OBRIGATORIAS';
  end if;

  if v_desfecho = 'retorno_programado' and p_retorno_em is null then
    raise exception 'DATA_RETORNO_OBRIGATORIA';
  end if;

  if v_desfecho = 'encaminhamento_externo' and nullif(btrim(coalesce(p_destino_encaminhamento, '')), '') is null then
    raise exception 'DESTINO_ENCAMINHAMENTO_OBRIGATORIO';
  end if;

  select *
    into v_atendimento
    from public.clinica_atendimentos
   where id = p_atendimento_id
     and tenant_id = p_tenant_id
   for update;

  if not found then
    raise exception 'ATENDIMENTO_NAO_LOCALIZADO';
  end if;

  select *
    into v_encerramento
    from public.clinica_atendimento_encerramentos
   where atendimento_id = p_atendimento_id
     and tenant_id = p_tenant_id;

  if found then
    return jsonb_build_object(
      'atendimento_id', p_atendimento_id,
      'encerramento_id', v_encerramento.id,
      'status', v_atendimento.status,
      'ja_encerrado', true
    );
  end if;

  if v_atendimento.status in ('cancelado','encerrado') then
    raise exception 'ATENDIMENTO_NAO_PODE_SER_ENCERRADO';
  end if;

  if not exists (
    select 1
      from public.clinica_prontuario_evolucoes e
     where e.tenant_id = p_tenant_id
       and e.atendimento_id = p_atendimento_id
       and e.assinado_em is not null
  ) then
    raise exception 'ATENDIMENTO_SEM_REGISTRO_CLINICO_ASSINADO';
  end if;

  if exists (
    select 1
      from public.clinica_prescricoes p
     where p.tenant_id = p_tenant_id
       and p.atendimento_id = p_atendimento_id
       and p.status = 'rascunho'
  ) then
    raise exception 'PRESCRICOES_EM_RASCUNHO';
  end if;

  insert into public.clinica_atendimento_encerramentos (
    tenant_id,
    atendimento_id,
    paciente_id,
    profissional_id,
    desfecho,
    orientacoes,
    retorno_em,
    destino_encaminhamento,
    encerrado_em
  ) values (
    p_tenant_id,
    p_atendimento_id,
    v_atendimento.paciente_id,
    v_atendimento.profissional_id,
    v_desfecho,
    v_orientacoes,
    p_retorno_em,
    nullif(btrim(coalesce(p_destino_encaminhamento, '')), ''),
    v_agora
  )
  returning * into v_encerramento;

  update public.clinica_atendimentos
     set status = 'pronto_faturar',
         data_saida = coalesce(data_saida, v_agora),
         updated_at = v_agora
   where id = p_atendimento_id
     and tenant_id = p_tenant_id;

  return jsonb_build_object(
    'atendimento_id', p_atendimento_id,
    'encerramento_id', v_encerramento.id,
    'status', 'pronto_faturar',
    'desfecho', v_desfecho,
    'ja_encerrado', false
  );
end
$$;

revoke all on function public.clinica_encerrar_atendimento_ambulatorial(uuid, uuid, text, text, date, text) from public, anon;
grant execute on function public.clinica_encerrar_atendimento_ambulatorial(uuid, uuid, text, text, date, text) to authenticated;

comment on table public.clinica_paciente_alertas is
  'Alertas assistenciais ambulatoriais do paciente, como alergias e comorbidades. Nao representa classificacao de internacao.';
comment on table public.clinica_diagnosticos is
  'Diagnosticos e hipoteses vinculados ao episodio ambulatorial, com codigo CID quando aplicavel.';
comment on table public.clinica_atendimento_encerramentos is
  'Encerramento clinico de episodio ambulatorial. O handoff operacional muda o atendimento para pronto_faturar.';
comment on function public.clinica_encerrar_atendimento_ambulatorial(uuid, uuid, text, text, date, text) is
  'Encerra apenas atendimento ambulatorial, exige registro clinico assinado e encaminha o episodio para faturamento.';
