-- Auditoria operacional das guias TISS da Clínica.
-- Registra criação e alterações relevantes sem permitir edição manual da trilha.

create table if not exists public.clinica_guia_eventos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  guia_id uuid not null references public.clinica_guias_tiss(id) on delete cascade,
  atendimento_id uuid references public.clinica_atendimentos(id) on delete set null,
  tipo text not null,
  status_anterior text,
  status_novo text,
  descricao text not null,
  dados jsonb not null default '{}'::jsonb,
  created_by uuid,
  created_at timestamptz not null default now()
);

create index if not exists clinica_guia_eventos_tenant_guia_created_idx
  on public.clinica_guia_eventos (tenant_id, guia_id, created_at desc);

alter table public.clinica_guia_eventos enable row level security;

drop policy if exists clinica_guia_eventos_select_tenant
  on public.clinica_guia_eventos;

create policy clinica_guia_eventos_select_tenant
  on public.clinica_guia_eventos
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.tenant_id = clinica_guia_eventos.tenant_id
        and coalesce(p.status, 'ativo') = 'ativo'
    )
  );

revoke all on table public.clinica_guia_eventos from anon;
revoke insert, update, delete, truncate, references, trigger
  on table public.clinica_guia_eventos from authenticated;
grant select on table public.clinica_guia_eventos to authenticated;

create or replace function public.clinica_registrar_evento_guia()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_descricao text;
  v_tipo text;
begin
  if tg_op = 'INSERT' then
    insert into public.clinica_guia_eventos (
      tenant_id, guia_id, atendimento_id, tipo, status_anterior, status_novo,
      descricao, dados, created_by, created_at
    ) values (
      new.tenant_id, new.id, new.atendimento_id, 'criacao', null, new.status,
      'Guia TISS criada',
      jsonb_build_object(
        'numero_guia_prestador', new.numero_guia_prestador,
        'tipo_guia', new.tipo_guia,
        'versao_tiss', new.versao_tiss,
        'valor_total', new.valor_total
      ),
      coalesce((select auth.uid()), new.created_by),
      coalesce(new.created_at, now())
    );
    return new;
  end if;

  if old.status is not distinct from new.status
     and old.numero_guia_operadora is not distinct from new.numero_guia_operadora
     and old.numero_lote is not distinct from new.numero_lote
     and old.protocolo is not distinct from new.protocolo
     and old.valor_total is not distinct from new.valor_total
     and old.campos_tiss is not distinct from new.campos_tiss
     and old.snapshot_regulatorio_em is not distinct from new.snapshot_regulatorio_em then
    return new;
  end if;

  if old.status is distinct from new.status then
    v_tipo := 'status';
    v_descricao := format('Status alterado de %s para %s', coalesce(old.status, '—'), coalesce(new.status, '—'));
  elsif old.numero_lote is distinct from new.numero_lote then
    v_tipo := 'lote';
    v_descricao := case when new.numero_lote is null then 'Guia removida do lote' else format('Guia vinculada ao lote %s', new.numero_lote) end;
  elsif old.protocolo is distinct from new.protocolo then
    v_tipo := 'protocolo';
    v_descricao := case when new.protocolo is null then 'Protocolo removido' else format('Protocolo %s registrado', new.protocolo) end;
  elsif old.valor_total is distinct from new.valor_total then
    v_tipo := 'valor';
    v_descricao := 'Valor total da guia recalculado';
  elsif old.snapshot_regulatorio_em is distinct from new.snapshot_regulatorio_em then
    v_tipo := 'snapshot';
    v_descricao := 'Snapshot regulatório atualizado';
  else
    v_tipo := 'atualizacao';
    v_descricao := 'Dados TISS da guia atualizados';
  end if;

  insert into public.clinica_guia_eventos (
    tenant_id, guia_id, atendimento_id, tipo, status_anterior, status_novo,
    descricao, dados, created_by
  ) values (
    new.tenant_id, new.id, new.atendimento_id, v_tipo, old.status, new.status,
    v_descricao,
    jsonb_build_object(
      'numero_guia_prestador', new.numero_guia_prestador,
      'numero_guia_operadora', new.numero_guia_operadora,
      'numero_lote', new.numero_lote,
      'protocolo', new.protocolo,
      'valor_total', new.valor_total,
      'versao_tiss', new.versao_tiss
    ),
    coalesce((select auth.uid()), new.created_by)
  );

  return new;
end
$$;

revoke all on function public.clinica_registrar_evento_guia() from public, anon, authenticated;

drop trigger if exists trg_clinica_registrar_evento_guia on public.clinica_guias_tiss;
create trigger trg_clinica_registrar_evento_guia
after insert or update on public.clinica_guias_tiss
for each row execute function public.clinica_registrar_evento_guia();

insert into public.clinica_guia_eventos (
  tenant_id, guia_id, atendimento_id, tipo, status_anterior, status_novo,
  descricao, dados, created_by, created_at
)
select
  g.tenant_id, g.id, g.atendimento_id, 'criacao', null, g.status,
  'Guia TISS criada',
  jsonb_build_object(
    'numero_guia_prestador', g.numero_guia_prestador,
    'tipo_guia', g.tipo_guia,
    'versao_tiss', g.versao_tiss,
    'valor_total', g.valor_total
  ),
  g.created_by, g.created_at
from public.clinica_guias_tiss g
where not exists (
  select 1
  from public.clinica_guia_eventos e
  where e.guia_id = g.id
    and e.tipo = 'criacao'
);
