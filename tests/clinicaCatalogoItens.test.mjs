import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const migration = fs.readFileSync(new URL('../supabase/migrations/20261020205830_clinica_catalogo_itens_completo.sql', import.meta.url), 'utf8')
const page = fs.readFileSync(new URL('../src/pages/app/clinica/CatalogoItensClinica.jsx', import.meta.url), 'utf8')
const app = fs.readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
const sidebar = fs.readFileSync(new URL('../src/components/layout/AppSidebar.jsx', import.meta.url), 'utf8')

test('catálogo suporta os tipos de item necessários à clínica ambulatorial', () => {
  for (const type of ['material','medicamento','diaria','taxa','procedimento','honorario','exame','pacote','opme','gas_medicinal','servico','outro']) {
    assert.ok(migration.includes(`'${type}'`), `tipo ${type} deve estar permitido no banco`)
    assert.ok(page.includes(`['${type}'`), `tipo ${type} deve estar disponível no formulário`)
  }
})

test('catálogo contém grupos, subgrupos, codificações clínicas e fiscais e regras de estoque', () => {
  for (const column of [
    'grupo_id','subgrupo_id','codigo_interno','codigo_tuss','tabela_tuss','codigo_cbhpm','codigo_sigtap',
    'codigo_simpro','codigo_brasindice','registro_anvisa','codigo_barras_ean','codigo_ncm','codigo_cest',
    'cfop_padrao','cst_icms','cst_pis','cst_cofins','unidade_medida','unidade_cobranca',
    'controla_estoque','controla_lote','controla_validade','estoque_minimo','estoque_maximo',
    'exige_prescricao','exige_autorizacao','exige_laudo','exige_profissional_executante',
    'quantidade_ch','quantidade_uco','porte_anestesico','valor_honorario','valor_referencia',
    'centro_custo','conta_contabil','vigencia_inicio','vigencia_fim','metadata'
  ]) assert.ok(migration.includes(column), `campo ${column} deve existir`)
  assert.match(migration, /clinica_itens_grupos/)
  assert.match(migration, /clinica_itens_subgrupos/)
})

test('RLS isola catálogo por tenant e triggers validam relações e referências', () => {
  assert.match(migration, /enable row level security/)
  assert.match(migration, /p\.tenant_id = clinica_itens_catalogo\.tenant_id/)
  assert.match(migration, /clinica_catalogo_validar_relacoes/)
  assert.match(migration, /u\.tenant_id = new\.tenant_id/)
  assert.match(migration, /clinica_catalogo_subgrupo_validar_relacao/)
  assert.match(migration, /clinica_catalogo_validar_vinculo_item/)
  assert.match(migration, /p\.id = \(select auth\.uid\(\)\)/)
})

test('tela oferece CRUD seguro sem excluir histórico e está acessível no menu da Clínica', () => {
  assert.match(page, /salvarItem/)
  assert.match(page, /salvarGrupo/)
  assert.match(page, /salvarSubgrupo/)
  assert.match(page, /async function desativarItem\(item\)/)
  assert.match(page, /O histórico e os vínculos financeiros serão preservados\./)
  assert.match(page, /swalConfirm\(/)
  assert.match(page, /clinica_itens_catalogo/)
  assert.match(app, /path="\/clinica\/catalogo-itens"/)
  assert.match(sidebar, /label: 'Cadastro de Itens'/)
})

test('catálogo integra itens com precificação, estoque e guia de cobrança', () => {
  assert.match(migration, /alter table public\.clinica_tabela_itens_precificacao/)
  assert.match(migration, /alter table public\.clinica_guia_itens/)
  assert.match(migration, /estoque_produto_id uuid references public\.clinica_estoque_produtos/)
  assert.match(migration, /fornecedor_preferencial_id uuid references public\.clinica_fornecedores/)
})
