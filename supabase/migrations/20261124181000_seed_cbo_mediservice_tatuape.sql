-- Parametrizacao por unidade: Mediservice Tatuape, TISS tabela 00.
-- CBOs obtidos do catalogo TUSS 24 e aplicados as ocupacoes descritas na negociacao.
-- Musicoterapia aceita apenas as quatro ocupacoes expressamente enumeradas.
-- Neuropsicologia inicial e subsequente exigem selecao do procedimento.
with regras(cbo,tipo,codigo) as (
  values ('251510','terapia','84250895'),
         ('223810','terapia','84250909'),
         ('223915','terapia','84250917'),
         ('223605','terapia','84250925'),
         ('223905','terapia','84250933'),
         ('251510','terapia','84250950'),
         ('223810','terapia','84250950'),
         ('223905','terapia','84250950'),
         ('223605','terapia','84250950'),
         ('223710','terapia','84005793'),
         ('251545','exame','84250119'),
         ('251545','exame','84250127'),
         ('239425','terapia','84250267')
), contrato as (
  select distinct c.tenant_id, c.convenio_id, c.unidade_id, t.id as tabela_id
  from public.clinica_contratos_precificacao c
  join public.clinica_contrato_tabelas_precificacao ct on ct.contrato_id=c.id and ct.tenant_id=c.tenant_id
  join public.clinica_tabelas_precificacao t on t.id=ct.tabela_id and t.tenant_id=c.tenant_id
  join public.convenios conv on conv.id=c.convenio_id and conv.tenant_id=c.tenant_id
  join public.unidades u on u.id=c.unidade_id and u.tenant_id=c.tenant_id
  where lower(c.nome)='mediservice - tatuape'
    and u.nome='Bloomy Tatuapé'
    and conv.nome='MEDISERVICE OPERADORA DE PLANOS DE SAÚDE S.A.'
    and t.nome='Mediservice - tatuape - propria'
    and c.status='ativo'
)
insert into public.clinica_convenio_cbo_codigos
  (tenant_id,convenio_id,unidade_id,cbo,tipo_agendamento,codigo_tabela,
    codigo_tuss,descricao,codigo_cobranca_operadora,ativo)
select
  c.tenant_id,c.convenio_id,c.unidade_id,r.cbo,r.tipo,'00',r.codigo,i.descricao,null,true
from regras r
join contrato c on true
join public.clinica_tabela_itens_precificacao i
  on i.tabela_id=c.tabela_id and i.tenant_id=c.tenant_id and i.codigo_origem=r.codigo and i.ativo=true
join public.clinica_tabela_depara_tuss d
  on d.item_id=i.id and d.tenant_id=i.tenant_id and d.tabela_tuss=0 and d.codigo_tuss=r.codigo and d.ativo=true
where not exists (
  select 1 from public.clinica_convenio_cbo_codigos anterior
  where anterior.tenant_id=c.tenant_id and anterior.convenio_id=c.convenio_id
    and anterior.unidade_id=c.unidade_id and anterior.cbo=r.cbo
    and anterior.tipo_agendamento=r.tipo and anterior.codigo_tuss=r.codigo
)
and (r.codigo <> '84250950' or not exists (
  -- Nao reintroduzir ocupacoes de musicoterapia removidas pela equipe.
  select 1 from public.clinica_convenio_cbo_codigos musica
  where musica.tenant_id=c.tenant_id and musica.convenio_id=c.convenio_id
    and musica.unidade_id=c.unidade_id and musica.codigo_tuss='84250950'
))
on conflict do nothing;
