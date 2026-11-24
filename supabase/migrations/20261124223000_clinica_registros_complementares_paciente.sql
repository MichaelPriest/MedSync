-- Registros complementares da central do paciente: somente uso administrativo interno.
-- Não substituem prontuário assinado, autorização TISS, contrato comercial ou emissão fiscal.
create table if not exists public.clinica_paciente_registros_complementares(
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null,
 paciente_id uuid not null references public.clinica_pacientes(id) on delete restrict,
 unidade_id uuid references public.unidades(id) on delete restrict,
 categoria text not null check(categoria in ('responsavel','escola','disponibilidade','equipe_referencia','contrato_referencia','padrao_autorizacao','conteudo','feed','nps','observacao','pre_anamnese','externo','pic_rascunho','protocolo_rascunho')),
 titulo text not null check(length(btrim(titulo)) between 1 and 200),
 dados jsonb not null default '{}'::jsonb check(jsonb_typeof(dados)='object' and octet_length(dados::text)<=32768),
 substitui_id uuid references public.clinica_paciente_registros_complementares(id) on delete restrict,
 created_by uuid not null default auth.uid(),
 created_at timestamptz not null default now()
);
create index if not exists idx_clinica_paciente_registros_escopo on public.clinica_paciente_registros_complementares(tenant_id,paciente_id,unidade_id,categoria,created_at desc);
create unique index if not exists idx_clinica_paciente_registros_revisao on public.clinica_paciente_registros_complementares(substitui_id) where substitui_id is not null;
alter table public.clinica_paciente_registros_complementares enable row level security;
revoke all on public.clinica_paciente_registros_complementares from public,anon,authenticated;
grant select,insert on public.clinica_paciente_registros_complementares to authenticated;
create or replace function private.clinica_validar_registro_complementar_paciente()
returns trigger language plpgsql security invoker set search_path='' as $fn$
begin
 if auth.uid() is null or new.created_by is distinct from auth.uid() then raise exception 'AUTOR_INVALIDO' using errcode='42501';end if;
 if not exists(select 1 from public.clinica_pacientes p where p.id=new.paciente_id and p.tenant_id=new.tenant_id) then raise exception 'PACIENTE_FORA_DA_ORGANIZACAO' using errcode='23514';end if;
 if new.unidade_id is not null and not exists(select 1 from public.unidades u where u.id=new.unidade_id and u.tenant_id=new.tenant_id) then raise exception 'UNIDADE_FORA_DA_ORGANIZACAO' using errcode='23514';end if;
 if new.substitui_id is not null and not exists(select 1 from public.clinica_paciente_registros_complementares r where r.id=new.substitui_id and r.tenant_id=new.tenant_id and r.paciente_id=new.paciente_id and r.unidade_id is not distinct from new.unidade_id and r.categoria=new.categoria) then raise exception 'REVISAO_FORA_DO_ESCOPO' using errcode='23514';end if;
 if new.categoria='nps' then
  if coalesce(new.dados->>'nota','') !~ '^(10|[0-9])$' then raise exception 'NOTA_NPS_INVALIDA' using errcode='22023';end if;
 end if;
 new.created_at:=clock_timestamp();
 return new;
end
$fn$;
drop trigger if exists trg_clinica_validar_registro_complementar on public.clinica_paciente_registros_complementares;
create trigger trg_clinica_validar_registro_complementar before insert on public.clinica_paciente_registros_complementares for each row execute function private.clinica_validar_registro_complementar_paciente();
drop policy if exists clinica_registros_complementares_select on public.clinica_paciente_registros_complementares;
create policy clinica_registros_complementares_select on public.clinica_paciente_registros_complementares for select to authenticated using (
 exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.tenant_id=clinica_paciente_registros_complementares.tenant_id and coalesce(p.status,'ativo')='ativo' and (p.role='admin_grupo' or p.is_tenant_admin is true))
);
drop policy if exists clinica_registros_complementares_insert on public.clinica_paciente_registros_complementares;
create policy clinica_registros_complementares_insert on public.clinica_paciente_registros_complementares for insert to authenticated with check (
 created_by=(select auth.uid()) and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.tenant_id=clinica_paciente_registros_complementares.tenant_id and coalesce(p.status,'ativo')='ativo' and (p.role='admin_grupo' or p.is_tenant_admin is true))
);
