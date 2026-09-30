-- Prescrição ambulatorial avançada: criação atômica com múltiplos itens,
-- assinatura SHA-256 e imutabilidade integral após assinatura.

alter table public.clinica_prescricoes
  add column if not exists assinado_em timestamptz,
  add column if not exists assinatura_hash text,
  add column if not exists assinatura_snapshot jsonb not null default '{}'::jsonb;

create or replace function public.clinica_proteger_prescricao_assinada()
returns trigger
language plpgsql
set search_path=public,pg_temp
as $fn$
begin
  if tg_op='INSERT' then
    if new.assinado_em is not null
       or new.assinatura_hash is not null
       or coalesce(new.assinatura_snapshot,'{}'::jsonb) <> '{}'::jsonb then
      raise exception 'ASSINATURA_DIRETA_NAO_PERMITIDA' using errcode='42501';
    end if;
    new.updated_at:=now();
    return new;
  end if;

  if tg_op='DELETE' then
    if old.assinado_em is not null then
      raise exception 'PRESCRICAO_ASSINADA_IMUTAVEL' using errcode='23514';
    end if;
    return old;
  end if;

  if old.assinado_em is not null then
    raise exception 'PRESCRICAO_ASSINADA_IMUTAVEL' using errcode='23514';
  end if;

  if (
    new.assinado_em is distinct from old.assinado_em
    or new.assinatura_hash is distinct from old.assinatura_hash
    or new.assinatura_snapshot is distinct from old.assinatura_snapshot
  ) and coalesce(current_setting('medsync.clinica_assinando_prescricao',true),'') <> '1' then
    raise exception 'ASSINATURA_DIRETA_NAO_PERMITIDA' using errcode='42501';
  end if;

  new.updated_at:=now();
  return new;
end
$fn$;

drop trigger if exists trg_clinica_proteger_prescricao_assinada
  on public.clinica_prescricoes;
create trigger trg_clinica_proteger_prescricao_assinada
before insert or update or delete on public.clinica_prescricoes
for each row execute function public.clinica_proteger_prescricao_assinada();

create or replace function public.clinica_proteger_item_prescricao_assinada()
returns trigger
language plpgsql
set search_path=public,pg_temp
as $fn$
declare
  v_old_assinado timestamptz;
  v_new_assinado timestamptz;
begin
  if tg_op in ('UPDATE','DELETE') then
    select p.assinado_em
      into v_old_assinado
      from public.clinica_prescricoes p
     where p.id=old.prescricao_id
       and p.tenant_id=old.tenant_id;

    if v_old_assinado is not null then
      raise exception 'PRESCRICAO_ASSINADA_IMUTAVEL' using errcode='23514';
    end if;
  end if;

  if tg_op in ('INSERT','UPDATE') then
    select p.assinado_em
      into v_new_assinado
      from public.clinica_prescricoes p
     where p.id=new.prescricao_id
       and p.tenant_id=new.tenant_id;

    if not found then
      raise exception 'PRESCRICAO_NAO_LOCALIZADA' using errcode='23503';
    end if;

    if v_new_assinado is not null then
      raise exception 'PRESCRICAO_ASSINADA_IMUTAVEL' using errcode='23514';
    end if;
  end if;

  return case when tg_op='DELETE' then old else new end;
end
$fn$;

drop trigger if exists trg_clinica_proteger_item_prescricao_assinada
  on public.clinica_prescricao_itens;
create trigger trg_clinica_proteger_item_prescricao_assinada
before insert or update or delete on public.clinica_prescricao_itens
for each row execute function public.clinica_proteger_item_prescricao_assinada();

create or replace function public.clinica_criar_prescricao_com_itens(
  p_tenant_id uuid,
  p_atendimento_id uuid,
  p_profissional_id uuid,
  p_tipo text,
  p_titulo text,
  p_observacoes text,
  p_validade_ate date,
  p_itens jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path=public,pg_catalog
as $fn$
declare
  v_uid uuid:=auth.uid();
  v_prescricao public.clinica_prescricoes%rowtype;
  v_itens jsonb:=coalesce(p_itens,'[]'::jsonb);
  v_item jsonb;
  v_ordem integer:=0;
  v_quantidade numeric;
  v_itens_result jsonb;
  v_tipo text:=coalesce(nullif(btrim(coalesce(p_tipo,'')),''),'medicamento');
begin
  if v_uid is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id=v_uid
      and p.tenant_id=p_tenant_id
      and coalesce(p.status,'ativo')='ativo'
  ) then
    raise exception 'USUARIO_SEM_ACESSO_A_ORGANIZACAO' using errcode='42501';
  end if;

  if not exists (
    select 1 from public.clinica_atendimentos a
    where a.id=p_atendimento_id and a.tenant_id=p_tenant_id
  ) then
    raise exception 'ATENDIMENTO_NAO_LOCALIZADO' using errcode='22023';
  end if;

  if p_profissional_id is not null and not exists (
    select 1 from public.clinica_profissionais p
    where p.id=p_profissional_id and p.tenant_id=p_tenant_id and p.ativo=true
  ) then
    raise exception 'PROFISSIONAL_NAO_LOCALIZADO_OU_INATIVO' using errcode='22023';
  end if;

  if v_tipo not in ('medicamento','orientacao','terapia','dieta','outro') then
    raise exception 'TIPO_PRESCRICAO_INVALIDO' using errcode='22023';
  end if;

  if jsonb_typeof(v_itens) <> 'array' then
    raise exception 'ITENS_PRESCRICAO_EXIGEM_LISTA' using errcode='22023';
  end if;

  if jsonb_array_length(v_itens)=0
     and nullif(btrim(coalesce(p_observacoes,'')),'') is null then
    raise exception 'PRESCRICAO_SEM_ITENS_OU_ORIENTACAO' using errcode='22023';
  end if;

  insert into public.clinica_prescricoes (
    tenant_id,atendimento_id,profissional_id,tipo,titulo,observacoes,
    status,validade_ate,created_by
  ) values (
    p_tenant_id,p_atendimento_id,p_profissional_id,v_tipo,
    nullif(btrim(coalesce(p_titulo,'')),''),
    nullif(btrim(coalesce(p_observacoes,'')),''),
    'ativa',p_validade_ate,v_uid
  )
  returning * into v_prescricao;

  for v_item in select value from jsonb_array_elements(v_itens)
  loop
    if nullif(btrim(coalesce(v_item->>'descricao','')),'') is null then
      raise exception 'ITEM_PRESCRICAO_SEM_DESCRICAO' using errcode='22023';
    end if;

    v_ordem:=v_ordem+1;
    v_quantidade:=case
      when nullif(btrim(coalesce(v_item->>'quantidade','')),'') is null then null
      else (v_item->>'quantidade')::numeric
    end;

    if v_quantidade is not null and v_quantidade <= 0 then
      raise exception 'QUANTIDADE_PRESCRICAO_INVALIDA' using errcode='22023';
    end if;

    insert into public.clinica_prescricao_itens (
      tenant_id,prescricao_id,descricao,dose,unidade,via,frequencia,
      duracao,quantidade,instrucoes,ordem,metadata
    ) values (
      p_tenant_id,
      v_prescricao.id,
      btrim(v_item->>'descricao'),
      nullif(btrim(coalesce(v_item->>'dose','')),''),
      nullif(btrim(coalesce(v_item->>'unidade','')),''),
      nullif(btrim(coalesce(v_item->>'via','')),''),
      nullif(btrim(coalesce(v_item->>'frequencia','')),''),
      nullif(btrim(coalesce(v_item->>'duracao','')),''),
      v_quantidade,
      nullif(btrim(coalesce(v_item->>'instrucoes','')),''),
      v_ordem,
      coalesce(v_item->'metadata','{}'::jsonb)
    );
  end loop;

  select coalesce(jsonb_agg(to_jsonb(i) order by i.ordem,i.created_at),'[]'::jsonb)
    into v_itens_result
    from public.clinica_prescricao_itens i
   where i.tenant_id=p_tenant_id
     and i.prescricao_id=v_prescricao.id;

  return jsonb_build_object(
    'prescricao',to_jsonb(v_prescricao),
    'itens',v_itens_result
  );
end
$fn$;

revoke all on function public.clinica_criar_prescricao_com_itens(
  uuid,uuid,uuid,text,text,text,date,jsonb
) from public,anon;
grant execute on function public.clinica_criar_prescricao_com_itens(
  uuid,uuid,uuid,text,text,text,date,jsonb
) to authenticated;

create or replace function public.clinica_assinar_prescricao(
  p_tenant_id uuid,
  p_prescricao_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path=pg_catalog,extensions
as $fn$
declare
  v_uid uuid:=auth.uid();
  v_prescricao public.clinica_prescricoes%rowtype;
  v_prof public.clinica_profissionais%rowtype;
  v_itens jsonb;
  v_snapshot jsonb;
  v_hash text;
  v_agora timestamptz:=now();
begin
  if v_uid is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id=v_uid
      and p.tenant_id=p_tenant_id
      and coalesce(p.status,'ativo')='ativo'
  ) then
    raise exception 'USUARIO_SEM_ACESSO_A_ORGANIZACAO' using errcode='42501';
  end if;

  select *
    into v_prescricao
    from public.clinica_prescricoes
   where id=p_prescricao_id
     and tenant_id=p_tenant_id
   for update;

  if not found then
    raise exception 'PRESCRICAO_NAO_LOCALIZADA' using errcode='P0002';
  end if;

  if v_prescricao.assinado_em is not null then
    return jsonb_build_object(
      'id',v_prescricao.id,
      'assinado_em',v_prescricao.assinado_em,
      'assinatura_hash',v_prescricao.assinatura_hash,
      'ja_assinada',true
    );
  end if;

  if v_prescricao.profissional_id is not null then
    select *
      into v_prof
      from public.clinica_profissionais
     where id=v_prescricao.profissional_id
       and tenant_id=p_tenant_id;
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id',i.id,
      'ordem',i.ordem,
      'descricao',i.descricao,
      'dose',i.dose,
      'unidade',i.unidade,
      'via',i.via,
      'frequencia',i.frequencia,
      'duracao',i.duracao,
      'quantidade',i.quantidade,
      'instrucoes',i.instrucoes,
      'metadata',i.metadata
    ) order by i.ordem,i.created_at
  ),'[]'::jsonb)
  into v_itens
  from public.clinica_prescricao_itens i
  where i.tenant_id=p_tenant_id
    and i.prescricao_id=p_prescricao_id;

  v_snapshot:=jsonb_build_object(
    'id',v_prescricao.id,
    'tenant_id',v_prescricao.tenant_id,
    'atendimento_id',v_prescricao.atendimento_id,
    'profissional_id',v_prescricao.profissional_id,
    'tipo',v_prescricao.tipo,
    'titulo',v_prescricao.titulo,
    'observacoes',v_prescricao.observacoes,
    'status',v_prescricao.status,
    'prescrita_em',v_prescricao.prescrita_em,
    'validade_ate',v_prescricao.validade_ate,
    'itens',v_itens,
    'profissional',jsonb_strip_nulls(jsonb_build_object(
      'nome',v_prof.nome,
      'conselho',v_prof.conselho,
      'numero_conselho',v_prof.numero_conselho,
      'uf_conselho',v_prof.uf_conselho,
      'cbo',v_prof.cbo
    )),
    'assinado_por',v_uid,
    'assinado_em',v_agora
  );

  v_hash:=pg_catalog.encode(
    extensions.digest(pg_catalog.convert_to(v_snapshot::text,'UTF8'),'sha256'),
    'hex'
  );

  perform pg_catalog.set_config('medsync.clinica_assinando_prescricao','1',true);

  update public.clinica_prescricoes
     set assinado_em=v_agora,
         assinatura_hash=v_hash,
         assinatura_snapshot=v_snapshot,
         updated_at=v_agora
   where id=p_prescricao_id
     and tenant_id=p_tenant_id;

  return jsonb_build_object(
    'id',p_prescricao_id,
    'assinado_em',v_agora,
    'assinatura_hash',v_hash,
    'ja_assinada',false
  );
end
$fn$;

revoke all on function public.clinica_assinar_prescricao(uuid,uuid)
  from public,anon;
grant execute on function public.clinica_assinar_prescricao(uuid,uuid)
  to authenticated;

create index if not exists clinica_prescricoes_atendimento_fk_idx
  on public.clinica_prescricoes (atendimento_id);
create index if not exists clinica_prescricoes_profissional_fk_idx
  on public.clinica_prescricoes (profissional_id)
  where profissional_id is not null;
create index if not exists clinica_prescricoes_created_by_fk_idx
  on public.clinica_prescricoes (created_by)
  where created_by is not null;
create index if not exists clinica_prescricao_itens_prescricao_fk_idx
  on public.clinica_prescricao_itens (prescricao_id);

drop policy if exists clinica_prescricoes_select_tenant on public.clinica_prescricoes;
create policy clinica_prescricoes_select_tenant
on public.clinica_prescricoes for select to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id=(select auth.uid())
    and p.tenant_id=clinica_prescricoes.tenant_id
    and coalesce(p.status,'ativo')='ativo'
));

drop policy if exists clinica_prescricoes_insert_tenant on public.clinica_prescricoes;
create policy clinica_prescricoes_insert_tenant
on public.clinica_prescricoes for insert to authenticated
with check (exists (
  select 1 from public.profiles p
  where p.id=(select auth.uid())
    and p.tenant_id=clinica_prescricoes.tenant_id
    and coalesce(p.status,'ativo')='ativo'
));

drop policy if exists clinica_prescricoes_update_tenant on public.clinica_prescricoes;
create policy clinica_prescricoes_update_tenant
on public.clinica_prescricoes for update to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id=(select auth.uid())
    and p.tenant_id=clinica_prescricoes.tenant_id
    and coalesce(p.status,'ativo')='ativo'
))
with check (exists (
  select 1 from public.profiles p
  where p.id=(select auth.uid())
    and p.tenant_id=clinica_prescricoes.tenant_id
    and coalesce(p.status,'ativo')='ativo'
));

drop policy if exists clinica_prescricoes_delete_tenant on public.clinica_prescricoes;
create policy clinica_prescricoes_delete_tenant
on public.clinica_prescricoes for delete to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id=(select auth.uid())
    and p.tenant_id=clinica_prescricoes.tenant_id
    and coalesce(p.status,'ativo')='ativo'
));

drop policy if exists clinica_prescricao_itens_select_tenant on public.clinica_prescricao_itens;
create policy clinica_prescricao_itens_select_tenant
on public.clinica_prescricao_itens for select to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id=(select auth.uid())
    and p.tenant_id=clinica_prescricao_itens.tenant_id
    and coalesce(p.status,'ativo')='ativo'
));

drop policy if exists clinica_prescricao_itens_insert_tenant on public.clinica_prescricao_itens;
create policy clinica_prescricao_itens_insert_tenant
on public.clinica_prescricao_itens for insert to authenticated
with check (exists (
  select 1 from public.profiles p
  where p.id=(select auth.uid())
    and p.tenant_id=clinica_prescricao_itens.tenant_id
    and coalesce(p.status,'ativo')='ativo'
));

drop policy if exists clinica_prescricao_itens_update_tenant on public.clinica_prescricao_itens;
create policy clinica_prescricao_itens_update_tenant
on public.clinica_prescricao_itens for update to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id=(select auth.uid())
    and p.tenant_id=clinica_prescricao_itens.tenant_id
    and coalesce(p.status,'ativo')='ativo'
))
with check (exists (
  select 1 from public.profiles p
  where p.id=(select auth.uid())
    and p.tenant_id=clinica_prescricao_itens.tenant_id
    and coalesce(p.status,'ativo')='ativo'
));

drop policy if exists clinica_prescricao_itens_delete_tenant on public.clinica_prescricao_itens;
create policy clinica_prescricao_itens_delete_tenant
on public.clinica_prescricao_itens for delete to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id=(select auth.uid())
    and p.tenant_id=clinica_prescricao_itens.tenant_id
    and coalesce(p.status,'ativo')='ativo'
));
