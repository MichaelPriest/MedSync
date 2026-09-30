-- Instruções documentais versionadas das tabelas comerciais.
-- Inclui a tabela Bradesco Saúde SP vigente em 01/04/2026, a partir do
-- InstrucoesGerais.pdf fornecido pelo usuário.

create table if not exists public.clinica_tabela_instrucoes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  tabela_id uuid not null references public.clinica_tabelas_precificacao(id) on delete cascade,
  codigo text not null,
  secao text not null,
  titulo text not null,
  resumo text not null,
  pagina_referencia text,
  vigencia_inicio date not null,
  vigencia_fim date,
  aplicabilidade text not null default 'informativa'
    check (aplicabilidade in ('automatica','assistida','informativa','fora_escopo_clinica')),
  documento_referencia text not null,
  metadata jsonb not null default '{}'::jsonb,
  ordem integer not null default 100,
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tabela_id, codigo),
  check (vigencia_fim is null or vigencia_fim >= vigencia_inicio)
);

create index if not exists clinica_tabela_instrucoes_lookup_idx
  on public.clinica_tabela_instrucoes (tenant_id, tabela_id, ativo, ordem);

alter table public.clinica_tabela_instrucoes enable row level security;

drop policy if exists clinica_tabela_instrucoes_select_tenant on public.clinica_tabela_instrucoes;
drop policy if exists clinica_tabela_instrucoes_insert_tenant on public.clinica_tabela_instrucoes;
drop policy if exists clinica_tabela_instrucoes_update_tenant on public.clinica_tabela_instrucoes;
drop policy if exists clinica_tabela_instrucoes_delete_tenant on public.clinica_tabela_instrucoes;

create policy clinica_tabela_instrucoes_select_tenant
on public.clinica_tabela_instrucoes for select to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id=(select auth.uid())
    and coalesce(p.status,'ativo')='ativo'
    and p.tenant_id=clinica_tabela_instrucoes.tenant_id
));

create policy clinica_tabela_instrucoes_insert_tenant
on public.clinica_tabela_instrucoes for insert to authenticated
with check (exists (
  select 1 from public.profiles p
  where p.id=(select auth.uid())
    and coalesce(p.status,'ativo')='ativo'
    and p.tenant_id=clinica_tabela_instrucoes.tenant_id
));

create policy clinica_tabela_instrucoes_update_tenant
on public.clinica_tabela_instrucoes for update to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id=(select auth.uid())
    and coalesce(p.status,'ativo')='ativo'
    and p.tenant_id=clinica_tabela_instrucoes.tenant_id
))
with check (exists (
  select 1 from public.profiles p
  where p.id=(select auth.uid())
    and coalesce(p.status,'ativo')='ativo'
    and p.tenant_id=clinica_tabela_instrucoes.tenant_id
));

create policy clinica_tabela_instrucoes_delete_tenant
on public.clinica_tabela_instrucoes for delete to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id=(select auth.uid())
    and coalesce(p.status,'ativo')='ativo'
    and p.tenant_id=clinica_tabela_instrucoes.tenant_id
));

revoke all on table public.clinica_tabela_instrucoes from anon;
grant select, insert, update, delete on table public.clinica_tabela_instrucoes to authenticated;

with bradesco as (
  select t.id, t.tenant_id, t.vigencia_inicio
  from public.clinica_tabelas_precificacao t
  where lower(t.nome) like '%bradesco%'
    and t.vigencia_inicio = date '2026-04-01'
)
insert into public.clinica_tabela_instrucoes (
  tenant_id,tabela_id,codigo,secao,titulo,resumo,pagina_referencia,
  vigencia_inicio,aplicabilidade,documento_referencia,metadata,ordem
)
select b.tenant_id,b.id,x.codigo,x.secao,x.titulo,x.resumo,x.pagina,
       b.vigencia_inicio,x.aplicabilidade,'InstrucoesGerais.pdf',x.metadata,x.ordem
from bradesco b
cross join (
  values
    ('GERAL_01','Instruções Gerais','Valores da tabela',
     'Os valores são referências em reais e devem respeitar as condições do contrato e os acordos previamente negociados.',
     '1','informativa','{"item":"1.1-1.2"}'::jsonb,10),
    ('URG_EMERG_30','Urgência e Emergência','Acréscimo de 30%',
     'Procedimentos cirúrgicos cobertos caracterizados como urgência ou emergência recebem acréscimo de 30% entre 19h e 7h e em qualquer horário aos sábados, domingos e feriados. Quando iniciados em horário normal, o acréscimo depende de mais da metade do ato ocorrer no período especial.',
     '1','assistida','{"item":"2.1-2.2","percentual":30}'::jsonb,20),
    ('CIR_POS_OP_10D','Procedimentos Cirúrgicos','Cuidados pós-operatórios',
     'O valor do procedimento cirúrgico inclui os cuidados pós-operatórios até 10 dias, inclusive retirada de pontos e curativos. A partir do 11º dia aplica-se a regra de visita/consulta pertinente.',
     '1','assistida','{"item":"3.1","dias_inclusos":10}'::jsonb,30),
    ('MULTI_MESMA_VIA_50','Valoração de Procedimentos','Múltiplos atos pela mesma via',
     'Quando houver vários atos em órgãos ou regiões pela mesma via, orifício natural ou cavidade, o maior valor é integral e os demais são valorados em 50%, salvo código específico do conjunto.',
     '2','assistida','{"item":"4.1","percentual_demais":50}'::jsonb,40),
    ('MULTI_VIAS_70','Valoração de Procedimentos','Múltiplos atos por vias diferentes',
     'Quando houver mais de uma intervenção por diferentes vias de acesso em regiões distintas, o maior valor é integral e os demais são valorados em 70%, salvo código específico do conjunto.',
     '2','assistida','{"item":"4.2","percentual_demais":70}'::jsonb,50),
    ('BILATERAL_50_70','Valoração de Procedimentos','Cirurgia bilateral',
     'Cirurgia bilateral sem código específico segue 70% para atos por diferentes incisões e 50% quando realizados pela mesma incisão.',
     '2','assistida','{"item":"4.3","mesma_incisao":50,"incisoes_diferentes":70}'::jsonb,60),
    ('AUXILIARES_30_20_10','Auxiliares de Cirurgia','Percentuais dos auxiliares',
     'Quando previstos em tabela, o 1º auxiliar recebe 30% dos honorários do cirurgião, 2º e 3º auxiliares 20% e instrumentador habilitado 10%.',
     '2','assistida','{"item":"5.1","primeiro_auxiliar":30,"segundo_terceiro":20,"instrumentador":10}'::jsonb,70),
    ('CONSULTA_RETORNO_EXAMES','Consultas','Retorno para avaliação de exames',
     'Quando exames complementares não puderem ser executados e avaliados no mesmo período, o retorno para entrega e avaliação é continuidade do ato e não uma nova consulta.',
     '3','assistida','{"secao":"CONSULTAS","item":"2"}'::jsonb,80),
    ('ACUPUNTURA_INCLUSOS','Acupuntura','Despesas incluídas',
     'A sessão de acupuntura inclui as despesas necessárias à realização, como materiais, medicamentos e taxas.',
     '4','automatica','{"secao":"ACUPUNTURA","inclui":["materiais","medicamentos","taxas"]}'::jsonb,90),
    ('TERAPIAS_INCLUSOS','Terapias não médicas','Despesas incluídas',
     'Sessões de terapias não médicas cobertas incluem as despesas necessárias à realização, como materiais, medicamentos e taxas.',
     '4','automatica','{"secao":"TERAPIAS NÃO MÉDICAS","inclui":["materiais","medicamentos","taxas"]}'::jsonb,100),
    ('ANESTESIA_PORTES','Anestesiologia','Portes anestésicos',
     'Os atos anestésicos utilizam portes de 0 a 8; procedimentos concomitantes e bilaterais seguem critérios específicos de 50%/70%, e consulta pré-anestésica ambulatorial em consultório corresponde a uma consulta médica quando aplicável.',
     '6-7','assistida','{"secao":"ANESTESIOLOGIA"}'::jsonb,110),
    ('ENDOSCOPIA_REGRAS','Endoscopias','Combinação de exames e procedimentos',
     'Exames endoscópicos podem ser somados; quando exame e procedimento são realizados no mesmo ato, o maior valor é integral e os demais seguem 50% na mesma via ou 70% em vias diferentes, respeitando exceções do documento.',
     '10','assistida','{"secao":"ENDOSCOPIAS","mesma_via":50,"vias_diferentes":70}'::jsonb,120),
    ('RADIOLOGIA_COMPONENTES','Radiologia Geral','Filme e itens cobrados à parte',
     'O consumo de filme é calculado em metros quadrados conforme a tabela. Materiais, medicamentos, equipamentos e contrastes não estão incluídos e devem ser tratados conforme o referencial contratual aplicável.',
     '11','assistida','{"secao":"RADIOLOGIA GERAL","filme_m2":true}'::jsonb,130),
    ('INTERNACAO_FORA_ESCOPO','Tipo de Acomodação','Regras de internação',
     'As regras de acomodação hospitalar, UTI e internação permanecem documentadas, mas não são executadas pelo produto MedSync Clínica Ambulatorial.',
     '2','fora_escopo_clinica','{"item":"6","motivo":"produto ambulatorial"}'::jsonb,900)
) as x(codigo,secao,titulo,resumo,pagina,aplicabilidade,metadata,ordem)
on conflict (tabela_id,codigo) do update
set secao=excluded.secao,
    titulo=excluded.titulo,
    resumo=excluded.resumo,
    pagina_referencia=excluded.pagina_referencia,
    vigencia_inicio=excluded.vigencia_inicio,
    aplicabilidade=excluded.aplicabilidade,
    documento_referencia=excluded.documento_referencia,
    metadata=excluded.metadata,
    ordem=excluded.ordem,
    ativo=true,
    updated_at=now();

update public.clinica_tabelas_precificacao
set metadata = coalesce(metadata,'{}'::jsonb) || jsonb_build_object(
      'documentos_referencia',
      jsonb_build_array(
        jsonb_build_object('nome','TabelaProcedimentosTUSS_5.pdf','tipo','precos'),
        jsonb_build_object('nome','InstrucoesGerais.pdf','tipo','instrucoes','vigencia','2026-04-01')
      ),
      'instrucoes_gerais_importadas', true
    ),
    updated_at=now()
where lower(nome) like '%bradesco%'
  and vigencia_inicio=date '2026-04-01';
