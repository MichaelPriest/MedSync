-- Prontuario unico longitudinal por paciente.
-- Um paciente possui um unico numero de prontuario; atendimentos sao episodios vinculados.
-- Mantem registros finalizados imutaveis, acrescenta adendos e versiona autosaves.

comment on column public.clinica_pacientes.numero_prontuario is
  'Identificador unico do prontuario longitudinal do paciente dentro do tenant. Atendimentos sao episodios e nao criam novos prontuarios.';

alter table public.clinica_prontuario_evolucoes
  add column if not exists natureza text not null default 'registro',
  add column if not exists registro_origem_id uuid;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname='clinica_prontuario_evolucoes_natureza_check'
      and conrelid='public.clinica_prontuario_evolucoes'::regclass
  ) then
    alter table public.clinica_prontuario_evolucoes
      add constraint clinica_prontuario_evolucoes_natureza_check
      check (natureza in ('registro','adendo'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname='clinica_prontuario_evolucoes_origem_fkey'
      and conrelid='public.clinica_prontuario_evolucoes'::regclass
  ) then
    alter table public.clinica_prontuario_evolucoes
      add constraint clinica_prontuario_evolucoes_origem_fkey
      foreign key (registro_origem_id)
      references public.clinica_prontuario_evolucoes(id)
      on delete restrict;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname='clinica_prontuario_evolucoes_adendo_origem_check'
      and conrelid='public.clinica_prontuario_evolucoes'::regclass
  ) then
    alter table public.clinica_prontuario_evolucoes
      add constraint clinica_prontuario_evolucoes_adendo_origem_check
      check (
        (natureza='registro' and registro_origem_id is null)
        or (natureza='adendo' and registro_origem_id is not null)
      );
  end if;
end
$$;

create index if not exists clinica_prontuario_evolucoes_origem_idx
  on public.clinica_prontuario_evolucoes (tenant_id, registro_origem_id)
  where registro_origem_id is not null;

alter table public.clinica_prontuario_templates
  add column if not exists especialidade text,
  add column if not exists tipo_atendimento text;

create index if not exists clinica_prontuario_templates_contexto_idx
  on public.clinica_prontuario_templates
  (tenant_id, tipo_registro, especialidade, tipo_atendimento, ativo, nome);

alter table public.clinica_prontuario_rascunhos
  add column if not exists versao integer not null default 1;

create table if not exists public.clinica_prontuario_rascunho_versoes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  rascunho_id uuid not null,
  atendimento_id uuid not null references public.clinica_atendimentos(id) on delete cascade,
  paciente_id uuid references public.clinica_pacientes(id) on delete cascade,
  profissional_id uuid references public.clinica_profissionais(id) on delete set null,
  usuario_id uuid not null references auth.users(id) on delete cascade,
  tipo_registro text not null,
  chave text not null,
  formato text,
  versao integer not null check (versao >= 1),
  payload jsonb not null default '{}'::jsonb,
  snapshot_em timestamptz not null default now(),
  unique (rascunho_id, versao)
);

create index if not exists clinica_prontuario_rascunho_versoes_lookup_idx
  on public.clinica_prontuario_rascunho_versoes
  (tenant_id, usuario_id, atendimento_id, tipo_registro, chave, versao desc);

alter table public.clinica_prontuario_rascunho_versoes enable row level security;

drop policy if exists clinica_prontuario_rascunho_versoes_select on public.clinica_prontuario_rascunho_versoes;
create policy clinica_prontuario_rascunho_versoes_select
on public.clinica_prontuario_rascunho_versoes
for select to authenticated
using (
  usuario_id=(select auth.uid())
  and exists (
    select 1 from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=clinica_prontuario_rascunho_versoes.tenant_id
      and coalesce(p.status,'ativo')='ativo'
  )
);

revoke all on table public.clinica_prontuario_rascunho_versoes from public, anon, authenticated;
grant select on table public.clinica_prontuario_rascunho_versoes to authenticated;

create or replace function private.clinica_versionar_prontuario_rascunho()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $fn$
begin
  if tg_op='DELETE' then
    insert into public.clinica_prontuario_rascunho_versoes (
      tenant_id,rascunho_id,atendimento_id,paciente_id,profissional_id,
      usuario_id,tipo_registro,chave,formato,versao,payload,snapshot_em
    ) values (
      old.tenant_id,old.id,old.atendimento_id,old.paciente_id,old.profissional_id,
      old.usuario_id,old.tipo_registro,old.chave,old.formato,old.versao,old.payload,now()
    )
    on conflict (rascunho_id,versao) do nothing;
    return old;
  end if;

  if old.payload is distinct from new.payload
     or old.formato is distinct from new.formato then
    insert into public.clinica_prontuario_rascunho_versoes (
      tenant_id,rascunho_id,atendimento_id,paciente_id,profissional_id,
      usuario_id,tipo_registro,chave,formato,versao,payload,snapshot_em
    ) values (
      old.tenant_id,old.id,old.atendimento_id,old.paciente_id,old.profissional_id,
      old.usuario_id,old.tipo_registro,old.chave,old.formato,old.versao,old.payload,now()
    )
    on conflict (rascunho_id,versao) do nothing;
    new.versao:=greatest(old.versao,1)+1;
  else
    new.versao:=old.versao;
  end if;

  return new;
end
$fn$;

revoke all on function private.clinica_versionar_prontuario_rascunho()
  from public, anon, authenticated;

drop trigger if exists trg_clinica_versionar_prontuario_rascunho
  on public.clinica_prontuario_rascunhos;
create trigger trg_clinica_versionar_prontuario_rascunho
before update or delete on public.clinica_prontuario_rascunhos
for each row execute function private.clinica_versionar_prontuario_rascunho();

alter table public.clinica_paciente_alertas
  drop constraint if exists clinica_paciente_alertas_tipo_check;

alter table public.clinica_paciente_alertas
  add constraint clinica_paciente_alertas_tipo_check
  check (
    tipo in (
      'alergia','comorbidade','medicacao_continua','antecedente',
      'informacao_permanente','gestacao','assistencial','operacional'
    )
  );

create or replace function public.clinica_validar_adendo_evolucao()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_catalog
as $fn$
declare
  v_paciente_origem uuid;
  v_paciente_destino uuid;
  v_assinado_em timestamptz;
begin
  if tg_op='UPDATE' and (
    new.natureza is distinct from old.natureza
    or new.registro_origem_id is distinct from old.registro_origem_id
    or new.atendimento_id is distinct from old.atendimento_id
    or new.tenant_id is distinct from old.tenant_id
  ) then
    raise exception 'VINCULO_ADENDO_IMUTAVEL' using errcode='23514';
  end if;

  if new.natureza='registro' then
    if new.registro_origem_id is not null then
      raise exception 'REGISTRO_ORIGINAL_NAO_PODE_TER_ORIGEM' using errcode='23514';
    end if;
    return new;
  end if;

  if new.registro_origem_id is null or new.registro_origem_id=new.id then
    raise exception 'ADENDO_ORIGEM_INVALIDA' using errcode='23514';
  end if;

  select a.paciente_id, e.assinado_em
    into v_paciente_origem, v_assinado_em
    from public.clinica_prontuario_evolucoes e
    join public.clinica_atendimentos a
      on a.id=e.atendimento_id
     and a.tenant_id=e.tenant_id
   where e.id=new.registro_origem_id
     and e.tenant_id=new.tenant_id;

  if not found then
    raise exception 'ADENDO_ORIGEM_NAO_LOCALIZADA' using errcode='23503';
  end if;

  if v_assinado_em is null then
    raise exception 'ADENDO_EXIGE_REGISTRO_ORIGINAL_ASSINADO' using errcode='23514';
  end if;

  select a.paciente_id
    into v_paciente_destino
    from public.clinica_atendimentos a
   where a.id=new.atendimento_id
     and a.tenant_id=new.tenant_id;

  if not found then
    raise exception 'ATENDIMENTO_ADENDO_NAO_LOCALIZADO' using errcode='23503';
  end if;

  if v_paciente_destino is distinct from v_paciente_origem then
    raise exception 'ADENDO_DEVE_PERTENCER_AO_MESMO_PACIENTE' using errcode='23514';
  end if;

  return new;
end
$fn$;

revoke all on function public.clinica_validar_adendo_evolucao()
  from public, anon, authenticated;

drop trigger if exists trg_clinica_validar_adendo_evolucao
  on public.clinica_prontuario_evolucoes;
create trigger trg_clinica_validar_adendo_evolucao
before insert or update of natureza,registro_origem_id,atendimento_id,tenant_id
on public.clinica_prontuario_evolucoes
for each row execute function public.clinica_validar_adendo_evolucao();

grant insert (natureza,registro_origem_id)
  on table public.clinica_prontuario_evolucoes
  to authenticated;

create or replace function public.clinica_criar_adendo_evolucao(
  p_tenant_id uuid,
  p_registro_origem_id uuid,
  p_atendimento_id uuid,
  p_profissional_id uuid,
  p_titulo text,
  p_conteudo text
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_catalog
as $fn$
declare
  v_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501';
  end if;

  if nullif(btrim(coalesce(p_conteudo,'')), '') is null then
    raise exception 'ADENDO_CONTEUDO_OBRIGATORIO' using errcode='23514';
  end if;

  insert into public.clinica_prontuario_evolucoes (
    tenant_id, atendimento_id, profissional_id, tipo, titulo, conteudo,
    conteudo_estruturado, natureza, registro_origem_id
  ) values (
    p_tenant_id, p_atendimento_id, p_profissional_id, 'adendo',
    coalesce(nullif(btrim(coalesce(p_titulo,'')), ''), 'Adendo ao registro clínico'),
    btrim(p_conteudo),
    jsonb_build_object('formato','adendo','versao',1,'registro_origem_id',p_registro_origem_id),
    'adendo', p_registro_origem_id
  )
  returning id into v_id;

  return jsonb_build_object(
    'id',v_id,
    'registro_origem_id',p_registro_origem_id,
    'natureza','adendo'
  );
end
$fn$;

revoke all on function public.clinica_criar_adendo_evolucao(uuid,uuid,uuid,uuid,text,text)
  from public, anon;
grant execute on function public.clinica_criar_adendo_evolucao(uuid,uuid,uuid,uuid,text,text)
  to authenticated;
