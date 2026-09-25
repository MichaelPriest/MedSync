-- Workspace ambulatorial v2: triagem, anamnese, avaliações, documentos,
-- laudos e prontidão antiglosa. Este arquivo NÃO cria fluxos hospitalares.

-- A Clínica aceita apenas guias compatíveis com o escopo ambulatorial.
alter table public.clinica_atendimentos
  drop constraint if exists clinica_atendimentos_tipo_guia_tiss_check;

alter table public.clinica_atendimentos
  add constraint clinica_atendimentos_tipo_guia_tiss_check
  check (tipo_guia_tiss in ('CONSULTA','SP_SADT','HONORARIO_INDIVIDUAL','ODONTOLOGIA'))
  not valid;

create table if not exists public.clinica_triagens (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  atendimento_id uuid not null references public.clinica_atendimentos(id) on delete cascade,
  paciente_id uuid not null references public.clinica_pacientes(id) on delete cascade,
  profissional_id uuid references public.clinica_profissionais(id) on delete set null,
  queixa_principal text,
  prioridade_assistencial text not null default 'rotina'
    check (prioridade_assistencial in ('rotina','atencao','prioritaria')),
  observacoes text,
  concluida_em timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint clinica_triagens_atendimento_unique unique (atendimento_id)
);

create table if not exists public.clinica_anamneses (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  atendimento_id uuid not null references public.clinica_atendimentos(id) on delete cascade,
  paciente_id uuid not null references public.clinica_pacientes(id) on delete cascade,
  profissional_id uuid references public.clinica_profissionais(id) on delete set null,
  queixa_principal text,
  historia_doenca_atual text,
  antecedentes_pessoais text,
  antecedentes_familiares text,
  habitos_vida text,
  medicacoes_uso text,
  revisao_sistemas text,
  exame_fisico_geral text,
  hipotese_diagnostica text,
  conduta_inicial text,
  assinado_em timestamptz,
  assinatura_hash text,
  assinatura_snapshot jsonb not null default '{}'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.clinica_avaliacoes_interprofissionais (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  atendimento_id uuid not null references public.clinica_atendimentos(id) on delete cascade,
  paciente_id uuid not null references public.clinica_pacientes(id) on delete cascade,
  solicitante_profissional_id uuid references public.clinica_profissionais(id) on delete set null,
  profissional_responsavel_id uuid references public.clinica_profissionais(id) on delete set null,
  especialidade text,
  motivo text not null,
  prioridade text not null default 'rotina'
    check (prioridade in ('rotina','prioritaria')),
  status text not null default 'solicitada'
    check (status in ('solicitada','em_avaliacao','concluida','cancelada')),
  parecer text,
  solicitada_em timestamptz not null default now(),
  respondida_em timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.clinica_documentos_clinicos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  atendimento_id uuid not null references public.clinica_atendimentos(id) on delete cascade,
  paciente_id uuid not null references public.clinica_pacientes(id) on delete cascade,
  profissional_id uuid references public.clinica_profissionais(id) on delete set null,
  prescricao_id uuid references public.clinica_prescricoes(id) on delete set null,
  tipo_documento text not null default 'orientacao'
    check (tipo_documento in ('receituario','orientacao','atestado','declaracao','relatorio','outro')),
  titulo text,
  conteudo text not null,
  status text not null default 'rascunho'
    check (status in ('rascunho','assinado','cancelado')),
  emitido_em timestamptz not null default now(),
  assinado_em timestamptz,
  assinatura_hash text,
  assinatura_snapshot jsonb not null default '{}'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.clinica_exames
  add column if not exists laudado_por_profissional_id uuid references public.clinica_profissionais(id) on delete set null,
  add column if not exists laudado_em timestamptz,
  add column if not exists laudo_assinado_em timestamptz,
  add column if not exists laudo_snapshot jsonb not null default '{}'::jsonb;

alter table public.clinica_atendimento_encerramentos
  add column if not exists snapshot_antiglosa jsonb not null default '{}'::jsonb,
  add column if not exists pendencias_faturamento jsonb not null default '[]'::jsonb;

-- "Alta" aqui era apenas um rótulo legado de encerramento ambulatorial.
-- Troca para "conclusao" para não confundir com alta hospitalar.
update public.clinica_atendimento_encerramentos
   set desfecho = 'conclusao'
 where desfecho = 'alta';

alter table public.clinica_atendimento_encerramentos
  drop constraint if exists clinica_atendimento_encerramentos_desfecho_check;

alter table public.clinica_atendimento_encerramentos
  add constraint clinica_atendimento_encerramentos_desfecho_check
  check (desfecho in ('conclusao','retorno_programado','encaminhamento_externo'));

create index if not exists clinica_triagens_tenant_paciente_idx
  on public.clinica_triagens (tenant_id, paciente_id, concluida_em desc);
create index if not exists clinica_triagens_profissional_idx
  on public.clinica_triagens (profissional_id) where profissional_id is not null;

create index if not exists clinica_anamneses_atendimento_idx
  on public.clinica_anamneses (tenant_id, atendimento_id, created_at desc);
create index if not exists clinica_anamneses_paciente_idx
  on public.clinica_anamneses (tenant_id, paciente_id, created_at desc);
create index if not exists clinica_anamneses_profissional_idx
  on public.clinica_anamneses (profissional_id) where profissional_id is not null;

create index if not exists clinica_avaliacoes_atendimento_idx
  on public.clinica_avaliacoes_interprofissionais (tenant_id, atendimento_id, solicitada_em desc);
create index if not exists clinica_avaliacoes_paciente_idx
  on public.clinica_avaliacoes_interprofissionais (tenant_id, paciente_id, solicitada_em desc);
create index if not exists clinica_avaliacoes_solicitante_idx
  on public.clinica_avaliacoes_interprofissionais (solicitante_profissional_id)
  where solicitante_profissional_id is not null;
create index if not exists clinica_avaliacoes_responsavel_idx
  on public.clinica_avaliacoes_interprofissionais (profissional_responsavel_id)
  where profissional_responsavel_id is not null;

create index if not exists clinica_documentos_atendimento_idx
  on public.clinica_documentos_clinicos (tenant_id, atendimento_id, emitido_em desc);
create index if not exists clinica_documentos_paciente_idx
  on public.clinica_documentos_clinicos (tenant_id, paciente_id, emitido_em desc);
create index if not exists clinica_documentos_profissional_idx
  on public.clinica_documentos_clinicos (profissional_id) where profissional_id is not null;
create index if not exists clinica_documentos_prescricao_idx
  on public.clinica_documentos_clinicos (prescricao_id) where prescricao_id is not null;
create index if not exists clinica_exames_laudado_por_idx
  on public.clinica_exames (laudado_por_profissional_id)
  where laudado_por_profissional_id is not null;

do $$
declare
  v_table text;
  v_policy text;
begin
  foreach v_table in array array[
    'clinica_triagens',
    'clinica_anamneses',
    'clinica_avaliacoes_interprofissionais',
    'clinica_documentos_clinicos'
  ]
  loop
    execute format('alter table public.%I enable row level security', v_table);

    v_policy := v_table || '_tenant_select';
    execute format('drop policy if exists %I on public.%I', v_policy, v_table);
    execute format(
      'create policy %I on public.%I for select to authenticated using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status, ''ativo'') = ''ativo'' and p.tenant_id = %I.tenant_id))',
      v_policy, v_table, v_table
    );

    v_policy := v_table || '_tenant_insert';
    execute format('drop policy if exists %I on public.%I', v_policy, v_table);
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status, ''ativo'') = ''ativo'' and p.tenant_id = %I.tenant_id))',
      v_policy, v_table, v_table
    );

    v_policy := v_table || '_tenant_update';
    execute format('drop policy if exists %I on public.%I', v_policy, v_table);
    execute format(
      'create policy %I on public.%I for update to authenticated using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status, ''ativo'') = ''ativo'' and p.tenant_id = %I.tenant_id)) with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status, ''ativo'') = ''ativo'' and p.tenant_id = %I.tenant_id))',
      v_policy, v_table, v_table, v_table
    );

    v_policy := v_table || '_tenant_delete';
    execute format('drop policy if exists %I on public.%I', v_policy, v_table);
    execute format(
      'create policy %I on public.%I for delete to authenticated using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and coalesce(p.status, ''ativo'') = ''ativo'' and p.tenant_id = %I.tenant_id))',
      v_policy, v_table, v_table
    );
  end loop;
end
$$;

grant select, insert, update, delete on table
  public.clinica_triagens,
  public.clinica_anamneses,
  public.clinica_avaliacoes_interprofissionais,
  public.clinica_documentos_clinicos
to authenticated;

create or replace function public.clinica_proteger_anamnese_assinada()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
begin
  if old.assinado_em is not null and new is distinct from old then
    raise exception 'ANAMNESE_ASSINADA_IMUTAVEL' using errcode = '23514';
  end if;
  new.updated_at := now();
  return new;
end
$$;

drop trigger if exists clinica_anamneses_proteger_assinada on public.clinica_anamneses;
create trigger clinica_anamneses_proteger_assinada
before update on public.clinica_anamneses
for each row execute function public.clinica_proteger_anamnese_assinada();

create or replace function public.clinica_assinar_anamnese(
  p_tenant_id uuid,
  p_anamnese_id uuid
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
declare
  v_item public.clinica_anamneses%rowtype;
  v_snapshot jsonb;
  v_agora timestamptz := now();
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode = '42501';
  end if;

  select * into v_item
    from public.clinica_anamneses
   where id = p_anamnese_id
     and tenant_id = p_tenant_id
   for update;

  if not found then
    raise exception 'ANAMNESE_NAO_LOCALIZADA';
  end if;

  if v_item.assinado_em is not null then
    return jsonb_build_object('id', v_item.id, 'assinado_em', v_item.assinado_em, 'ja_assinada', true);
  end if;

  v_snapshot := jsonb_build_object(
    'id', v_item.id,
    'tenant_id', v_item.tenant_id,
    'atendimento_id', v_item.atendimento_id,
    'paciente_id', v_item.paciente_id,
    'profissional_id', v_item.profissional_id,
    'queixa_principal', v_item.queixa_principal,
    'historia_doenca_atual', v_item.historia_doenca_atual,
    'antecedentes_pessoais', v_item.antecedentes_pessoais,
    'antecedentes_familiares', v_item.antecedentes_familiares,
    'habitos_vida', v_item.habitos_vida,
    'medicacoes_uso', v_item.medicacoes_uso,
    'revisao_sistemas', v_item.revisao_sistemas,
    'exame_fisico_geral', v_item.exame_fisico_geral,
    'hipotese_diagnostica', v_item.hipotese_diagnostica,
    'conduta_inicial', v_item.conduta_inicial,
    'assinado_por', (select auth.uid()),
    'assinado_em', v_agora
  );

  update public.clinica_anamneses
     set assinado_em = v_agora,
         assinatura_snapshot = v_snapshot,
         assinatura_hash = md5(v_snapshot::text),
         updated_at = v_agora
   where id = v_item.id
     and tenant_id = p_tenant_id;

  return jsonb_build_object('id', v_item.id, 'assinado_em', v_agora, 'ja_assinada', false);
end
$$;

create or replace function public.clinica_proteger_documento_assinado()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
begin
  if old.assinado_em is not null and new is distinct from old then
    raise exception 'DOCUMENTO_CLINICO_ASSINADO_IMUTAVEL' using errcode = '23514';
  end if;
  new.updated_at := now();
  return new;
end
$$;

drop trigger if exists clinica_documentos_proteger_assinado on public.clinica_documentos_clinicos;
create trigger clinica_documentos_proteger_assinado
before update on public.clinica_documentos_clinicos
for each row execute function public.clinica_proteger_documento_assinado();

create or replace function public.clinica_assinar_documento_clinico(
  p_tenant_id uuid,
  p_documento_id uuid
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
declare
  v_item public.clinica_documentos_clinicos%rowtype;
  v_snapshot jsonb;
  v_agora timestamptz := now();
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode = '42501';
  end if;

  select * into v_item
    from public.clinica_documentos_clinicos
   where id = p_documento_id
     and tenant_id = p_tenant_id
   for update;

  if not found then
    raise exception 'DOCUMENTO_CLINICO_NAO_LOCALIZADO';
  end if;

  if v_item.assinado_em is not null then
    return jsonb_build_object('id', v_item.id, 'assinado_em', v_item.assinado_em, 'ja_assinado', true);
  end if;

  v_snapshot := jsonb_build_object(
    'id', v_item.id,
    'tenant_id', v_item.tenant_id,
    'atendimento_id', v_item.atendimento_id,
    'paciente_id', v_item.paciente_id,
    'profissional_id', v_item.profissional_id,
    'prescricao_id', v_item.prescricao_id,
    'tipo_documento', v_item.tipo_documento,
    'titulo', v_item.titulo,
    'conteudo', v_item.conteudo,
    'assinado_por', (select auth.uid()),
    'assinado_em', v_agora
  );

  update public.clinica_documentos_clinicos
     set status = 'assinado',
         assinado_em = v_agora,
         assinatura_snapshot = v_snapshot,
         assinatura_hash = md5(v_snapshot::text),
         updated_at = v_agora
   where id = v_item.id
     and tenant_id = p_tenant_id;

  return jsonb_build_object('id', v_item.id, 'assinado_em', v_agora, 'ja_assinado', false);
end
$$;

create or replace function public.clinica_proteger_laudo_assinado()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
begin
  if old.laudo_assinado_em is not null and new is distinct from old then
    raise exception 'LAUDO_ASSINADO_IMUTAVEL' using errcode = '23514';
  end if;
  return new;
end
$$;

drop trigger if exists clinica_exames_proteger_laudo_assinado on public.clinica_exames;
create trigger clinica_exames_proteger_laudo_assinado
before update on public.clinica_exames
for each row execute function public.clinica_proteger_laudo_assinado();

create or replace function public.clinica_prontidao_antiglosa_ambulatorial(
  p_tenant_id uuid,
  p_atendimento_id uuid
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
declare
  v_atendimento public.clinica_atendimentos%rowtype;
  v_beneficiario public.clinica_beneficiarios%rowtype;
  v_profissional public.clinica_profissionais%rowtype;
  v_unidade_cnes text;
  v_convenio_registro_ans text;
  v_autorizacao_status text;
  v_autorizacao_senha text;
  v_guia_id uuid;
  v_guia_status text;
  v_guia_versao text;
  v_itens jsonb := '[]'::jsonb;
  v_assinados integer := 0;
  v_pendencias jsonb := '[]'::jsonb;
begin
  select *
    into v_atendimento
    from public.clinica_atendimentos
   where id = p_atendimento_id
     and tenant_id = p_tenant_id;

  if not found then
    raise exception 'ATENDIMENTO_NAO_LOCALIZADO';
  end if;

  if v_atendimento.tipo_guia_tiss not in ('CONSULTA','SP_SADT','HONORARIO_INDIVIDUAL','ODONTOLOGIA') then
    v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
      'codigo','ESCOPO_GUIA_INVALIDO',
      'grupo','Escopo ambulatorial',
      'mensagem','Tipo de guia incompatível com a Clínica ambulatorial.'
    ));
  end if;

  if v_atendimento.profissional_id is null then
    v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
      'codigo','PROFISSIONAL_AUSENTE','grupo','Cadastro prestador','mensagem','Profissional executante não informado.'
    ));
  else
    select * into v_profissional
      from public.clinica_profissionais
     where id = v_atendimento.profissional_id
       and tenant_id = p_tenant_id;

    if not found
       or nullif(btrim(coalesce(v_profissional.cbo,'')), '') is null
       or nullif(btrim(coalesce(v_profissional.conselho,'')), '') is null
       or nullif(btrim(coalesce(v_profissional.numero_conselho,'')), '') is null
       or nullif(btrim(coalesce(v_profissional.uf_conselho,'')), '') is null
       or not coalesce(v_profissional.habilitado_tiss, false) then
      v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
        'codigo','PROFISSIONAL_TISS_INCOMPLETO',
        'grupo','Cadastro prestador',
        'mensagem','Complete CBO, conselho, número/UF e habilitação TISS do profissional.'
      ));
    end if;
  end if;

  if v_atendimento.unidade_id is null then
    v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
      'codigo','UNIDADE_AUSENTE','grupo','Cadastro prestador','mensagem','Unidade prestadora não informada.'
    ));
  else
    select cnes into v_unidade_cnes
      from public.unidades
     where id = v_atendimento.unidade_id
       and tenant_id = p_tenant_id;

    if nullif(btrim(coalesce(v_unidade_cnes,'')), '') is null or v_unidade_cnes !~ '^[0-9]{7}$' then
      v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
        'codigo','CNES_INVALIDO','grupo','Cadastro prestador','mensagem','CNES da unidade deve ter 7 dígitos.'
      ));
    end if;
  end if;

  if v_atendimento.convenio_id is not null then
    select registro_ans into v_convenio_registro_ans
      from public.convenios
     where id = v_atendimento.convenio_id
       and tenant_id = p_tenant_id;

    if nullif(btrim(coalesce(v_convenio_registro_ans,'')), '') is null or v_convenio_registro_ans !~ '^[0-9]{6}$' then
      v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
        'codigo','REGISTRO_ANS_INVALIDO','grupo','Convênio / plano','mensagem','Registro ANS do convênio deve ter 6 dígitos.'
      ));
    end if;

    if v_atendimento.beneficiario_id is null then
      v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
        'codigo','BENEFICIARIO_AUSENTE','grupo','Beneficiário','mensagem','Carteirinha do beneficiário não vinculada.'
      ));
    else
      select * into v_beneficiario
        from public.clinica_beneficiarios
       where id = v_atendimento.beneficiario_id
         and tenant_id = p_tenant_id;

      if not found or nullif(btrim(coalesce(v_beneficiario.numero_carteira,'')), '') is null then
        v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
          'codigo','CARTEIRINHA_AUSENTE','grupo','Beneficiário','mensagem','Número da carteirinha não informado.'
        ));
      end if;

      if v_beneficiario.validade_carteira is not null and v_beneficiario.validade_carteira < current_date then
        v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
          'codigo','CARTEIRINHA_VENCIDA','grupo','Beneficiário','mensagem','Carteirinha do beneficiário está vencida.'
        ));
      end if;

      if coalesce(v_beneficiario.elegibilidade_status,'pendente') <> 'ativa' then
        v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
          'codigo','ELEGIBILIDADE_PENDENTE','grupo','Beneficiário','mensagem','Elegibilidade ainda não está confirmada como ativa.'
        ));
      end if;
    end if;
  end if;

  if v_atendimento.tipo_guia_tiss = 'SP_SADT'
     and nullif(btrim(coalesce(v_atendimento.indicacao_clinica,'')), '') is null then
    v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
      'codigo','INDICACAO_CLINICA_AUSENTE','grupo','Guia TISS','mensagem','Informe a indicação clínica do atendimento SP/SADT.'
    ));
  end if;

  select count(*) into v_assinados
    from public.clinica_prontuario_evolucoes e
   where e.tenant_id = p_tenant_id
     and e.atendimento_id = p_atendimento_id
     and e.assinado_em is not null;

  if v_assinados = 0 then
    v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
      'codigo','REGISTRO_CLINICO_NAO_ASSINADO','grupo','Prontuário','mensagem','Assine ao menos um registro clínico antes do faturamento.'
    ));
  end if;

  select a.status, a.senha_autorizacao
    into v_autorizacao_status, v_autorizacao_senha
    from public.clinica_autorizacoes_tiss a
   where a.tenant_id = p_tenant_id
     and a.atendimento_id = p_atendimento_id
   order by a.created_at desc
   limit 1;

  select g.id, g.status, g.versao_tiss
    into v_guia_id, v_guia_status, v_guia_versao
    from public.clinica_guias_tiss g
   where g.tenant_id = p_tenant_id
     and g.atendimento_id = p_atendimento_id
   order by g.created_at desc
   limit 1;

  if v_guia_id is not null then
    select coalesce(jsonb_agg(jsonb_build_object(
      'codigo_tabela', i.codigo_tabela,
      'codigo_procedimento', i.codigo_procedimento,
      'descricao', i.descricao,
      'quantidade', i.quantidade,
      'valor_unitario', i.valor_unitario,
      'valor_total', i.valor_total,
      'cbo', i.cbo
    ) order by i.sequencia), '[]'::jsonb)
      into v_itens
      from public.clinica_guia_itens i
     where i.tenant_id = p_tenant_id
       and i.guia_id = v_guia_id;

    if jsonb_array_length(v_itens) = 0 then
      v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
        'codigo','GUIA_SEM_ITENS','grupo','Faturamento','mensagem','A guia criada ainda não possui procedimento TUSS faturável.'
      ));
    end if;
  else
    v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
      'codigo','GUIA_AINDA_NAO_GERADA','grupo','Faturamento','mensagem','A guia TISS ainda não foi gerada para conferência.'
    ));
  end if;

  return jsonb_build_object(
    'gerado_em', now(),
    'atendimento_id', v_atendimento.id,
    'tipo_guia_tiss', v_atendimento.tipo_guia_tiss,
    'indicacao_clinica', v_atendimento.indicacao_clinica,
    'beneficiario', jsonb_build_object(
      'id', v_atendimento.beneficiario_id,
      'numero_carteira', v_beneficiario.numero_carteira,
      'validade_carteira', v_beneficiario.validade_carteira,
      'elegibilidade_status', v_beneficiario.elegibilidade_status,
      'elegibilidade_protocolo', v_beneficiario.elegibilidade_protocolo
    ),
    'profissional', jsonb_build_object(
      'id', v_atendimento.profissional_id,
      'cbo', v_profissional.cbo,
      'conselho', v_profissional.conselho,
      'numero_conselho', v_profissional.numero_conselho,
      'uf_conselho', v_profissional.uf_conselho,
      'codigo_conselho_ans', v_profissional.codigo_conselho_ans
    ),
    'unidade', jsonb_build_object('id', v_atendimento.unidade_id, 'cnes', v_unidade_cnes),
    'convenio', jsonb_build_object('id', v_atendimento.convenio_id, 'registro_ans', v_convenio_registro_ans),
    'autorizacao', jsonb_build_object('status', v_autorizacao_status, 'senha', v_autorizacao_senha),
    'guia', jsonb_build_object('id', v_guia_id, 'status', v_guia_status, 'versao_tiss', v_guia_versao, 'itens', v_itens),
    'registros_clinicos_assinados', v_assinados,
    'pendencias', v_pendencias,
    'pronto_tiss', jsonb_array_length(v_pendencias) = 0
  );
end
$$;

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
  v_snapshot jsonb;
  v_pendencias jsonb := '[]'::jsonb;
  v_agora timestamptz := now();
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode = '42501';
  end if;

  if v_desfecho not in ('conclusao','retorno_programado','encaminhamento_externo') then
    raise exception 'DESFECHO_AMBULATORIAL_INVALIDO';
  end if;

  if v_orientacoes = '' then
    raise exception 'ORIENTACOES_OBRIGATORIAS';
  end if;

  if v_desfecho = 'retorno_programado' and p_retorno_em is null then
    raise exception 'DATA_RETORNO_OBRIGATORIA';
  end if;

  if v_desfecho = 'encaminhamento_externo'
     and nullif(btrim(coalesce(p_destino_encaminhamento, '')), '') is null then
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
      'snapshot_antiglosa', v_encerramento.snapshot_antiglosa,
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
  ) and not exists (
    select 1
      from public.clinica_anamneses a
     where a.tenant_id = p_tenant_id
       and a.atendimento_id = p_atendimento_id
       and a.assinado_em is not null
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

  if exists (
    select 1
      from public.clinica_documentos_clinicos d
     where d.tenant_id = p_tenant_id
       and d.atendimento_id = p_atendimento_id
       and d.status = 'rascunho'
  ) then
    raise exception 'DOCUMENTOS_CLINICOS_EM_RASCUNHO';
  end if;

  v_snapshot := public.clinica_prontidao_antiglosa_ambulatorial(p_tenant_id, p_atendimento_id);
  v_pendencias := coalesce(v_snapshot->'pendencias', '[]'::jsonb);

  insert into public.clinica_atendimento_encerramentos (
    tenant_id,
    atendimento_id,
    paciente_id,
    profissional_id,
    desfecho,
    orientacoes,
    retorno_em,
    destino_encaminhamento,
    encerrado_em,
    snapshot_antiglosa,
    pendencias_faturamento
  ) values (
    p_tenant_id,
    p_atendimento_id,
    v_atendimento.paciente_id,
    v_atendimento.profissional_id,
    v_desfecho,
    v_orientacoes,
    p_retorno_em,
    nullif(btrim(coalesce(p_destino_encaminhamento, '')), ''),
    v_agora,
    v_snapshot,
    v_pendencias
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
    'snapshot_antiglosa', v_snapshot,
    'pendencias_faturamento', v_pendencias,
    'ja_encerrado', false
  );
end
$$;

revoke all on function public.clinica_assinar_anamnese(uuid, uuid) from public, anon;
grant execute on function public.clinica_assinar_anamnese(uuid, uuid) to authenticated;

revoke all on function public.clinica_assinar_documento_clinico(uuid, uuid) from public, anon;
grant execute on function public.clinica_assinar_documento_clinico(uuid, uuid) to authenticated;

revoke all on function public.clinica_prontidao_antiglosa_ambulatorial(uuid, uuid) from public, anon;
grant execute on function public.clinica_prontidao_antiglosa_ambulatorial(uuid, uuid) to authenticated;

comment on table public.clinica_triagens is
  'Triagem estruturada de atendimento ambulatorial. Não representa pronto-socorro nem classificação hospitalar.';
comment on table public.clinica_anamneses is
  'Anamnese clínica estruturada do episódio ambulatorial, assinável e imutável após assinatura.';
comment on table public.clinica_avaliacoes_interprofissionais is
  'Avaliações, pareceres e interconsultas ambulatoriais entre profissionais no mesmo episódio.';
comment on table public.clinica_documentos_clinicos is
  'Receituários, orientações, atestados, declarações e relatórios clínicos ambulatoriais.';
comment on function public.clinica_prontidao_antiglosa_ambulatorial(uuid, uuid) is
  'Monta snapshot antiglosa do episódio ambulatorial com dados TISS/TUSS, beneficiário, prestador, autorização e guia.';
