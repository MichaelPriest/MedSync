import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const source = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
const library = source('src/components/ui/MedSyncIcon.jsx')
const styles = source('src/components/ui/MedSyncIcon.css')
const gallery = source('src/pages/app/GaleriaIconesMedSync.jsx')
const sidebar = source('src/components/layout/AppSidebar.jsx')
const mobile = source('src/components/layout/MobileQuickActions.jsx')
const platform = source('src/components/layout/SaasSidebar.jsx')
const switcher = source('src/components/layout/ProductSwitcher.jsx')
const app = source('src/App.jsx')

test('biblioteca MedSync contém as funções principais e mantém paleta do sistema', () => {
  assert.match(library, /MEDSYNC_ICON_GLYPHS/)
  for(const token of ['dashboard', 'convenios', 'conciliacoes', 'glosas', 'replica', 'treplica',
    'fechamento_mensal','retornos_tiss','xml_importar','validacao_xml','novo','salvar','filtrar','permissoes']) {
    assert.match(library, new RegExp(`\\b${token}:`))
  }
  assert.match(styles, /#0756d8/)
  assert.match(styles, /#17d3bb/)
  assert.match(styles, /prefers-reduced-motion/)
  assert.match(styles, /medsync-icon--xl/)
})
test('aplicado nos menus de navegação geral, clínica, SaaS, mobile e switcher', () => {
  for(const sourceText of [sidebar,mobile,platform,switcher]) {
    assert.match(sourceText,/MedSyncIcon/)
  }
  assert.match(sidebar, /href=\{item\.href\} icon=\{Icon\}/)
  assert.match(mobile,/href=\{item\.href\} icon=\{Icon\}/)
  assert.match(platform,/href=\{item\.href\} icon=\{Icon\}/)
})
test('galeria é uma rota autenticada sem alterar tabelas ou registros', () => {
  assert.match(app, /path="\/design-system\/icones" element=\{<ProtectedRoute><GaleriaIconesMedSync/)
  assert.match(gallery,/Navegação principal/)
  assert.match(gallery,/Conciliação e financeiro/)
  assert.match(gallery,/TISS e integrações/)
  assert.match(gallery,/Ações e utilidades/)
  assert.match(gallery,/Ações da página Conciliações/)
  assert.match(gallery,/setTema/)
  assert.match(gallery,/setEscala/)
  assert.doesNotMatch(gallery,/supabase|\.insert\(|\.update\(|\.delete\(/)
})
test('atalhos principais mantêm caminhos e controles de acesso', () => {
  assert.match(sidebar,/hasFeature\(item\.feature\)/)
  assert.match(mobile,/hasFeature\(item\.feature\)/)
  assert.match(sidebar,/\.map\(\(item\)/)
})
