-- Recurso de glosa em instâncias: réplica (2) e tréplica (3).
-- MVP: rascunho, protocolo externo e registro manual auditado de decisão.
-- NÃO cria envio TISS automático nem altera 'recursos', 'glosas' ou conciliações.
create table if not exists public.recurso_instancias (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id),
  recurso_original_id uuid not null references public.recursos(id),
  instancia smallint not null check (instancia in (2, 3)),
  instancia_anterior_id uuid references public.recurso_instancias(id),
  conciliacao_id uuid references public.conciliacoes(id),
  glosa_id uuid references public.glosas(id),
  guia_tiss_id uuid references public.guias_tiss(id),
  unidade_id uuid not null references public.unidades(id),
  protocolo_anterior text,
  numero_protocolo text,
  canal text not null default 'portal' check (canal in ('portal','manual')),
  status text not null default 'rascunho'
    check (status in ('rascunho','protocolado','deferido','parcialmente_deferido','indeferido')),
  valor_contestado numeric(15,2) not null check (valor_contestado > 0),
  valor_deferido numeric(15,2) not null default 0 check (valor_deferido >= 0),
  valor_indeferido numeric(15,2) not null default 0 check (valor_indeferido >= 0),
  justificativa text not null check (length(btrim(justificativa)) >= 20),
  parecer_operadora text,
  data_protocolo date,
  data_resposta date,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint recurso_instancia_unica unique (tenant_id, recurso_original_id, instancia),
  constraint recurso_instancia_saldo check (valor_deferido + valor_indeferido <= valor_contestado),
  constraint recurso_instancia_antecessora check (
    (instancia = 2 and instancia_anterior_id is null) or
    (instancia = 3 and instancia_anterior_id is not null)
  )
);

create index if not exists idx_recurso_instancias_tenant_data
  on public.recurso_instancias (tenant_id, created_at desc);
create index if not exists idx_recurso_instancias_recurso
  on public.recurso_instancias (recurso_original_id, instancia);

create table if not exists public.recurso_instancia_eventos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id),
  instancia_id uuid not null references public.recurso_instancias(id),
  usuario_id uuid,
  tipo text not null,
  dados jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_recurso_instancia_eventos_historico
  on public.recurso_instancia_eventos (tenant_id, instancia_id, created_at);

alter table public.recurso_instancias enable row level security;
alter table public.recurso_instancia_eventos enable row level security;

revoke all on public.recurso_instancias from anon, authenticated;
revoke all on public.recurso_instancia_eventos from anon, authenticated;
grant select, insert on public.recurso_instancias to authenticated;
grant update (justificativa, status, numero_protocolo, data_protocolo, data_resposta,
              valor_deferido, valor_indeferido, parecer_operadora)
  on public.recurso_instancias to authenticated;
grant select on public.recurso_instancia_eventos to authenticated;

drop policy if exists recurso_instancias_select_tenant on public.recurso_instancias;
create policy recurso_instancias_select_tenant on public.recurso_instancias
  for select to authenticated
  using (exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.tenant_id = recurso_instancias.tenant_id
      and coalesce(p.status,'ativo') = 'ativo'
  ));

drop policy if exists recurso_instancias_insert_tenant on public.recurso_instancias;
create policy recurso_instancias_insert_tenant on public.recurso_instancias
  for insert to authenticated
  with check (
    created_by = (select auth.uid()) and status = 'rascunho'
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.tenant_id = recurso_instancias.tenant_id
        and coalesce(p.status,'ativo') = 'ativo'
        and p.role in ('admin_grupo','admin')
    )
  );

drop policy if exists recurso_instancias_update_tenant on public.recurso_instancias;
create policy recurso_instancias_update_tenant on public.recurso_instancias
  for update to authenticated
  using (exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.tenant_id = recurso_instancias.tenant_id
      and coalesce(p.status,'ativo') = 'ativo'
  ))
  with check (exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.tenant_id = recurso_instancias.tenant_id
      and coalesce(p.status,'ativo') = 'ativo'
  ));

drop policy if exists recurso_instancia_eventos_select_tenant on public.recurso_instancia_eventos;
create policy recurso_instancia_eventos_select_tenant on public.recurso_instancia_eventos
  for select to authenticated
  using (exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.tenant_id = recurso_instancia_eventos.tenant_id
      and coalesce(p.status,'ativo') = 'ativo'
  ));

-- Checagens no banco: um cliente não pode alterar identidade, inventar
-- resultados, criar duplicatas nem recorrer de valor já deferido.
create or replace function private.validar_recurso_instancia()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_origem public.recursos%rowtype;
  v_anterior public.recurso_instancias%rowtype;
  v_status text;
  v_saldo numeric(15,2);
  v_role text;
begin
  if (select auth.uid()) is null then
    raise exception 'É necessário estar autenticado para operar a contestação.';
  end if;

  if tg_op = 'INSERT' then
    select * into v_origem from public.recursos
      where id = new.recurso_original_id and tenant_id = new.tenant_id;

    if not found then
      raise exception 'Recurso original inexistente ou fora da organização.';
    end if;
    if v_origem.glosa_id is null then
      raise exception 'Recurso original não possui glosa vinculada.';
    end if;
    if new.status <> 'rascunho' or new.numero_protocolo is not null
       or new.data_protocolo is not null or new.data_resposta is not null
       or new.valor_deferido <> 0 or new.valor_indeferido <> 0 then
      raise exception 'Uma contestação nova precisa iniciar como rascunho sem resultado.';
    end if;

    new.conciliacao_id := v_origem.conciliacao_id;
    new.glosa_id := v_origem.glosa_id;
    new.guia_tiss_id := v_origem.guia_tiss_id;
    new.unidade_id := v_origem.unidade_id;
    new.created_by := (select auth.uid());

    if new.instancia = 2 then
      v_status := lower(coalesce(v_origem.status,''));
      if v_status not in ('indeferido','parcialmente_deferido') then
        raise exception 'Réplica exige decisão de indeferimento no recurso original.';
      end if;
      v_saldo := greatest(0, coalesce(v_origem.valor_indeferido,0));
      if v_status = 'indeferido' and v_saldo = 0 then
        v_saldo := greatest(0, v_origem.valor_solicitado - coalesce(v_origem.valor_deferido,0));
      end if;
      new.protocolo_anterior := nullif(btrim(coalesce(v_origem.numero_protocolo,'')), '');
    else
      select * into v_anterior from public.recurso_instancias
      where id = new.instancia_anterior_id and tenant_id = new.tenant_id
        and recurso_original_id = new.recurso_original_id and instancia = 2;
      if not found or v_anterior.status not in ('indeferido','parcialmente_deferido') then
        raise exception 'Tréplica exige réplica vinculada e indeferida.';
      end if;
      v_saldo := greatest(0, v_anterior.valor_indeferido);
      new.protocolo_anterior := nullif(btrim(coalesce(v_anterior.numero_protocolo,'')), '');
    end if;

    if v_saldo <= 0 or new.valor_contestado > v_saldo then
      raise exception 'Valor contestado excede o saldo indeferido disponível (%).', v_saldo;
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if (to_jsonb(new) - array['status','justificativa','numero_protocolo','data_protocolo',
       'data_resposta','valor_deferido','valor_indeferido','parecer_operadora','updated_at']::text[])
       is distinct from
       (to_jsonb(old) - array['status','justificativa','numero_protocolo','data_protocolo',
       'data_resposta','valor_deferido','valor_indeferido','parecer_operadora','updated_at']::text[]) then
      raise exception 'Identidade e valor da contestação são imutáveis.';
    end if;

    if old.status = 'rascunho' and new.status = 'rascunho' then
      if old.created_by is distinct from (select auth.uid()) then
        raise exception 'Apenas o autor do rascunho pode alterar a justificativa.';
      end if;
      if (to_jsonb(new) - array['justificativa','updated_at']::text[])
         is distinct from (to_jsonb(old) - array['justificativa','updated_at']::text[]) then
        raise exception 'No rascunho, somente a justificativa pode ser editada.';
      end if;
      new.updated_at := now();
      return new;
    end if;

    -- Registro de protocolo/decisão manual apenas por operador administrador.
    select p.role into v_role from public.profiles p
      where p.id = (select auth.uid()) and p.tenant_id = old.tenant_id
        and coalesce(p.status,'ativo') = 'ativo';
    if coalesce(v_role,'') not in ('admin_grupo','admin') then
      raise exception 'Somente administrador pode registrar protocolo e decisão da operadora.';
    end if;

    if old.status = 'rascunho' and new.status = 'protocolado' then
      if nullif(btrim(coalesce(new.numero_protocolo,'')), '') is null or new.data_protocolo is null
         or nullif(btrim(coalesce(new.protocolo_anterior,'')), '') is null then
        raise exception 'Registro de protocolo exige protocolo anterior, novo protocolo e data.';
      end if;
      if new.valor_deferido <> 0 or new.valor_indeferido <> 0 or new.data_resposta is not null then
        raise exception 'Não registrar valores de resposta na protocolização.';
      end if;
    elsif old.status = 'protocolado' and new.status in ('deferido','indeferido','parcialmente_deferido') then
      if new.numero_protocolo is distinct from old.numero_protocolo
         or new.data_protocolo is distinct from old.data_protocolo
         or new.justificativa is distinct from old.justificativa then
        raise exception 'Protocolo, data de envio e justificativa não podem mudar após protocolização.';
      end if;
      if new.data_resposta is null or new.data_resposta < old.data_protocolo
         or nullif(btrim(coalesce(new.parecer_operadora,'')), '') is null then
        raise exception 'Decisão exige data e parecer da operadora.';
      end if;
      if new.valor_deferido + new.valor_indeferido <> new.valor_contestado then
        raise exception 'A resposta deve discriminar todo o valor contestado.';
      end if;
      if (new.status = 'deferido' and new.valor_indeferido <> 0)
         or (new.status = 'indeferido' and new.valor_deferido <> 0)
         or (new.status = 'parcialmente_deferido'
             and (new.valor_deferido <= 0 or new.valor_indeferido <= 0)) then
        raise exception 'Valores incompatíveis com a decisão informada.';
      end if;
    else
      raise exception 'Transição de status não autorizada para esta instância.';
    end if;

    new.updated_at := now();
    return new;
  end if;
  return new;
end;
$$;

drop trigger if exists validar_recurso_instancia on public.recurso_instancias;
create trigger validar_recurso_instancia
  before insert or update on public.recurso_instancias
  for each row execute function private.validar_recurso_instancia();

-- Somente o trigger privilegiado pode escrever os eventos de auditoria.
create or replace function private.auditar_recurso_instancia()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.recurso_instancia_eventos
    (tenant_id, instancia_id, usuario_id, tipo, dados)
  values (
    new.tenant_id, new.id, (select auth.uid()),
    case when tg_op = 'INSERT' then 'criado'
         when old.status is distinct from new.status then 'mudanca_status'
         else 'justificativa_editada' end,
    jsonb_build_object(
      'status_anterior', case when tg_op = 'INSERT' then null else old.status end,
      'status_atual', new.status,
      'valor_contestado', new.valor_contestado,
      'valor_deferido', new.valor_deferido,
      'valor_indeferido', new.valor_indeferido,
      'numero_protocolo', new.numero_protocolo
    )
  );
  return new;
end;
$$;

drop trigger if exists auditar_recurso_instancia on public.recurso_instancias;
create trigger auditar_recurso_instancia
  after insert or update on public.recurso_instancias
  for each row execute function private.auditar_recurso_instancia();

revoke all on function private.validar_recurso_instancia() from public, anon, authenticated;
revoke all on function private.auditar_recurso_instancia() from public, anon, authenticated;

comment on table public.recurso_instancias is
  'Réplica e tréplica administrativas por item de recurso original. Sem envio TISS automático e sem reflexo automático no caixa.';
comment on table public.recurso_instancia_eventos is
  'Trilha append-only das alterações de contestação; escrita exclusiva por trigger.';
