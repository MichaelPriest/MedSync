-- Estrutura física ambulatorial multiunidade. Aditiva; não aplicada automaticamente.
begin;
create table if not exists public.clinica_predios (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id) on delete cascade,
 unidade_id uuid not null references public.unidades(id) on delete restrict, codigo text not null, nome text not null check(length(btrim(nome))>0),
 endereco text, ativo boolean not null default true, created_by uuid references auth.users(id) on delete set null default auth.uid(),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(tenant_id,unidade_id,codigo));
create index if not exists clinica_predios_unidade_idx on public.clinica_predios(tenant_id,unidade_id,ativo,nome);
create table if not exists public.clinica_andares (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id) on delete cascade,
 unidade_id uuid not null references public.unidades(id) on delete restrict, predio_id uuid not null references public.clinica_predios(id) on delete restrict,
 codigo text not null, nome text not null check(length(btrim(nome))>0), nivel smallint not null default 0, ativo boolean not null default true,
 created_by uuid references auth.users(id) on delete set null default auth.uid(), created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(), unique(tenant_id,predio_id,codigo));
create index if not exists clinica_andares_predio_idx on public.clinica_andares(tenant_id,predio_id,nivel);
create table if not exists public.clinica_setores_fisicos (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id) on delete cascade,
 unidade_id uuid not null references public.unidades(id) on delete restrict, andar_id uuid references public.clinica_andares(id) on delete restrict,
 codigo text not null, nome text not null check(length(btrim(nome))>0),
 tipo text not null default 'assistencial' check(tipo in ('recepcao','administrativo','assistencial','exames','procedimentos','apoio','estoque','outro')),
 descricao text, ativo boolean not null default true, created_by uuid references auth.users(id) on delete set null default auth.uid(),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(tenant_id,unidade_id,codigo));
create index if not exists clinica_setores_unidade_idx on public.clinica_setores_fisicos(tenant_id,unidade_id,ativo,nome);
create table if not exists public.clinica_salas (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id) on delete cascade,
 unidade_id uuid not null references public.unidades(id) on delete restrict, setor_id uuid not null references public.clinica_setores_fisicos(id) on delete restrict,
 andar_id uuid references public.clinica_andares(id) on delete restrict, codigo text not null, nome text not null check(length(btrim(nome))>0),
 tipo text not null default 'consultorio' check(tipo in ('consultorio','exames','procedimentos','coleta','terapia','reuniao','estoque','administrativa','outro')),
 capacidade smallint not null default 1 check(capacidade between 1 and 500), acessivel boolean not null default false,
 equipamentos text[] not null default '{}', observacoes text, ativo boolean not null default true,
 created_by uuid references auth.users(id) on delete set null default auth.uid(), created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(), unique(tenant_id,unidade_id,codigo));
create index if not exists clinica_salas_setor_idx on public.clinica_salas(tenant_id,setor_id,ativo,nome);
alter table public.clinica_agenda add column if not exists sala_id uuid references public.clinica_salas(id) on delete set null;
create index if not exists clinica_agenda_sala_inicio_idx on public.clinica_agenda(tenant_id,sala_id,inicio) where sala_id is not null;

create table if not exists public.clinica_estrutura_auditoria (
 id bigint generated always as identity primary key, tenant_id uuid not null references public.tenants(id) on delete cascade,
 entidade text not null, registro_id uuid not null, operacao text not null check(operacao in ('INSERT','UPDATE','DELETE')),
 ator uuid references auth.users(id) on delete set null default auth.uid(), ocorrido_em timestamptz not null default now(),
 antes jsonb, depois jsonb);
create index if not exists clinica_estrutura_auditoria_registro_idx on public.clinica_estrutura_auditoria(tenant_id,entidade,registro_id,ocorrido_em desc);

create or replace function private.clinica_validar_estrutura_fisica()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if tg_table_name='clinica_predios' then
  if not exists(select 1 from public.unidades u where u.id=new.unidade_id and u.tenant_id=new.tenant_id) then raise exception 'Unidade do prédio não pertence à organização.' using errcode='23514'; end if;
 elsif tg_table_name='clinica_andares' then
  if not exists(select 1 from public.clinica_predios p where p.id=new.predio_id and p.tenant_id=new.tenant_id and p.unidade_id=new.unidade_id) then raise exception 'Prédio do andar não pertence à unidade.' using errcode='23514'; end if;
 elsif tg_table_name='clinica_setores_fisicos' then
  if not exists(select 1 from public.unidades u where u.id=new.unidade_id and u.tenant_id=new.tenant_id) then raise exception 'Unidade do setor não pertence à organização.' using errcode='23514'; end if;
  if new.andar_id is not null and not exists(select 1 from public.clinica_andares a where a.id=new.andar_id and a.tenant_id=new.tenant_id and a.unidade_id=new.unidade_id) then raise exception 'Andar do setor não pertence à unidade.' using errcode='23514'; end if;
 elsif tg_table_name='clinica_salas' then
  if not exists(select 1 from public.clinica_setores_fisicos s where s.id=new.setor_id and s.tenant_id=new.tenant_id and s.unidade_id=new.unidade_id) then raise exception 'Setor da sala não pertence à unidade.' using errcode='23514'; end if;
  if new.andar_id is not null and not exists(select 1 from public.clinica_andares a where a.id=new.andar_id and a.tenant_id=new.tenant_id and a.unidade_id=new.unidade_id) then raise exception 'Andar da sala não pertence à unidade.' using errcode='23514'; end if;
 elsif tg_table_name='clinica_agenda' then
  if new.sala_id is not null and not exists(select 1 from public.clinica_salas s where s.id=new.sala_id and s.tenant_id=new.tenant_id and s.unidade_id=new.unidade_id and s.ativo) then raise exception 'Sala incompatível com a unidade ou inativa.' using errcode='23514'; end if;
 end if;
 return new;
end $$;
revoke all on function private.clinica_validar_estrutura_fisica() from public,anon,authenticated;
do $$ declare t text; begin
 foreach t in array array['clinica_predios','clinica_andares','clinica_setores_fisicos','clinica_salas','clinica_agenda'] loop
  execute format('drop trigger if exists trg_validar_estrutura_fisica_%I on public.%I',t,t);
  execute format('create trigger trg_validar_estrutura_fisica_%I before insert or update on public.%I for each row execute function private.clinica_validar_estrutura_fisica()',t,t);
 end loop;
 foreach t in array array['clinica_predios','clinica_andares','clinica_setores_fisicos','clinica_salas'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('drop policy if exists %I on public.%I',t||'_select_tenant',t);
  execute format('drop policy if exists %I on public.%I',t||'_insert_tenant',t);
  execute format('drop policy if exists %I on public.%I',t||'_update_tenant',t);
  execute format('drop policy if exists %I on public.%I',t||'_delete_tenant',t);
  execute format('create policy %I on public.%I for select to authenticated using (exists(select 1 from public.profiles p where p.id=auth.uid() and coalesce(p.status,''ativo'')=''ativo'' and p.tenant_id=%I.tenant_id))',t||'_select_tenant',t,t);
  execute format('create policy %I on public.%I for insert to authenticated with check (exists(select 1 from public.profiles p where p.id=auth.uid() and coalesce(p.status,''ativo'')=''ativo'' and p.tenant_id=%I.tenant_id))',t||'_insert_tenant',t,t);
  execute format('create policy %I on public.%I for update to authenticated using (exists(select 1 from public.profiles p where p.id=auth.uid() and coalesce(p.status,''ativo'')=''ativo'' and p.tenant_id=%I.tenant_id)) with check (exists(select 1 from public.profiles p where p.id=auth.uid() and coalesce(p.status,''ativo'')=''ativo'' and p.tenant_id=%I.tenant_id))',t||'_update_tenant',t,t,t);
  execute format('create policy %I on public.%I for delete to authenticated using (exists(select 1 from public.profiles p where p.id=auth.uid() and coalesce(p.status,''ativo'')=''ativo'' and p.tenant_id=%I.tenant_id))',t||'_delete_tenant',t,t);
  execute format('revoke all on table public.%I from anon',t);
  execute format('revoke truncate,references,trigger on table public.%I from authenticated',t);
  execute format('grant select,insert,update,delete on table public.%I to authenticated',t);
 end loop;
end $$;
alter table public.clinica_estrutura_auditoria enable row level security;
create policy clinica_estrutura_auditoria_select_tenant on public.clinica_estrutura_auditoria for select to authenticated using (exists(select 1 from public.profiles p where p.id=auth.uid() and coalesce(p.status,'ativo')='ativo' and p.tenant_id=clinica_estrutura_auditoria.tenant_id));
revoke all on table public.clinica_estrutura_auditoria from anon,authenticated;
grant select on table public.clinica_estrutura_auditoria to authenticated;
create or replace function private.clinica_auditar_estrutura_fisica()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 insert into public.clinica_estrutura_auditoria(tenant_id,entidade,registro_id,operacao,ator,antes,depois)
 values(coalesce(new.tenant_id,old.tenant_id),tg_table_name,coalesce(new.id,old.id),tg_op,auth.uid(),
 case when tg_op in('UPDATE','DELETE') then to_jsonb(old) end,
 case when tg_op in('INSERT','UPDATE') then to_jsonb(new) end);
 if tg_op='DELETE' then return old; end if; return new;
end $$;
revoke all on function private.clinica_auditar_estrutura_fisica() from public,anon,authenticated;
do $$ declare t text; begin foreach t in array array['clinica_predios','clinica_andares','clinica_setores_fisicos','clinica_salas'] loop
 execute format('drop trigger if exists trg_auditar_estrutura_fisica_%I on public.%I',t,t);
 execute format('create trigger trg_auditar_estrutura_fisica_%I after insert or update or delete on public.%I for each row execute function private.clinica_auditar_estrutura_fisica()',t,t);
end loop; end $$;
comment on table public.clinica_predios is 'Prédios e blocos de unidades ambulatoriais.';
comment on table public.clinica_andares is 'Andares de prédios físicos da clínica.';
comment on table public.clinica_setores_fisicos is 'Setores físicos/operacionais ambulatoriais.';
comment on table public.clinica_salas is 'Salas e consultórios com capacidade, acessibilidade e equipamentos.';
comment on column public.clinica_agenda.sala_id is 'Sala física opcional do agendamento; deve pertencer ao mesmo tenant e unidade.';
commit;