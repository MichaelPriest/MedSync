import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

const app = read('src/App.jsx')
const sidebar = read('src/components/layout/AppSidebar.jsx')
const header = read('src/components/layout/AppHeader.jsx')
const tenantContext = read('src/contexts/TenantContext.jsx')

test('menu do usuário não aponta para rotas inexistentes de perfil/documentação', () => {
  assert.doesNotMatch(sidebar, /href:\s*['"]\/perfil['"]/) 
  assert.doesNotMatch(sidebar, /href:\s*['"]\/documentacao['"]/) 
  assert.match(sidebar, /href:\s*['"]\/configuracoes\/conta['"][^\n]*Meu Perfil/)
  assert.match(sidebar, /href:\s*['"]\/ajuda['"][^\n]*Ajuda e Documentação/)
  assert.match(app, /path="\/configuracoes\/conta"/)
  assert.match(app, /path="\/ajuda"/)
})

test('atalho de configurações respeita o mesmo papel exigido pela rota', () => {
  assert.match(app, /path="\/configuracoes\/sistema"[^\n]*requiredRoles=\{ADMIN_ROLES\}/)
  assert.match(sidebar, /href:\s*['"]\/configuracoes\/sistema['"][^\n]*roles:\s*\[['"]admin_grupo['"]\]/)
  assert.match(sidebar, /item\.roles\.includes\(profile\?\.role\)/)
  assert.match(header, /isTenantAdmin\s*&&\s*hasFeature\(['"]configuracoes_sistema['"]\)/)
})

test('header usa o loading real do TenantContext para o seletor de unidade', () => {
  assert.match(tenantContext, /loading: loading \|\| authLoading \|\| Boolean\(user\?\.id && profile\?\.tenant_id && !tenantScopeValid && !tenantError\),\s*tenantError/)
  assert.match(header, /loading:\s*loadingUnidades/)
  assert.match(header, /disabled=\{loadingUnidades\}/)
})

test('atalho de notificações do header respeita entitlement da rota', () => {
  assert.match(app, /path="\/notificacoes"[^\n]*feature="notificacoes"/)
  assert.match(header, /hasFeature\(['"]notificacoes['"]\)/)
})
