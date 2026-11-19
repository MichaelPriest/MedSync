-- Completa os recursos do catálogo SaaS usados pelas rotas da Clínica.
-- Não altera concessões de Conciliação nem habilita Clínica em novos tenants.
insert into public.saas_features (
  feature_key, nome, descricao, categoria, tipo, unidade, ordem, ativo, publico
) values
  ('clinica_unidades', 'Unidades da Clínica', 'Administração das unidades da Clínica.', 'produto_clinica', 'boolean', null, 400, true, true),
  ('clinica_convenios', 'Convênios da Clínica', 'Cadastro e parametrização de operadoras e convênios da Clínica.', 'produto_clinica', 'boolean', null, 410, true, true),
  ('clinica_tabelas', 'Tabelas e contratos da Clínica', 'Cadastro de tabelas TISS, contratos e precificação clínica.', 'produto_clinica', 'boolean', null, 420, true, true),
  ('clinica_configuracoes', 'Configurações da Clínica', 'Parametrizações operacionais da Clínica.', 'produto_clinica', 'boolean', null, 430, true, true)
on conflict (feature_key) do update
set nome=excluded.nome, descricao=excluded.descricao, categoria=excluded.categoria,
    tipo=excluded.tipo, ordem=excluded.ordem, ativo=excluded.ativo,
    publico=excluded.publico, updated_at=now();

insert into public.saas_produto_features (
  product_key, feature_key, shared, default_enabled, ordem
)
select 'clinica', f.feature_key,
       f.feature_key in ('relatorios', 'tiss_retornos'), true, f.ordem
from public.saas_features f
where f.feature_key in (
  'clinica_unidades','clinica_convenios','clinica_tabelas','clinica_configuracoes',
  'relatorios','tiss_retornos'
)
on conflict (product_key, feature_key) do update
set shared=excluded.shared, default_enabled=excluded.default_enabled, ordem=excluded.ordem;
