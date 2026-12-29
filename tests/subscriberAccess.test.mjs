import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { getAccessArea, getLoginPath, getPostLoginPath, eligibleCompanies, companyDestination, normalizeCompanyDestination } from '../src/utils/accessArea.js'

test('three access areas keep independent entry routes', () => {
  assert.equal(getLoginPath('assinante'), '/login?acesso=assinante')
  assert.equal(getLoginPath('saas'), '/login?acesso=saas')
  assert.equal(getLoginPath('sistema'), '/login')
  assert.equal(getPostLoginPath('assinante'), '/escolher-empresa?acesso=assinante')
  assert.equal(getPostLoginPath('saas'), '/dashboard-saas')
  assert.equal(getPostLoginPath(null), '/escolher-empresa')
  assert.equal(getAccessArea('external'), 'sistema')
})

test('subscriber chooser uses role in each company and allows no unauthorized destinations', () => {
  const rows = [{empresa:'a', papel:'usuario'}, {empresa:'b', papel:'admin_grupo'}, {empresa:'c', papel:'financeiro'}]
  assert.deepEqual(eligibleCompanies(rows, true), [rows[1]])
  assert.deepEqual(eligibleCompanies(rows, false), rows)
  assert.deepEqual(eligibleCompanies(rows.slice(0,1), true), [])
  assert.equal(companyDestination(true), '/assinante')
  assert.equal(companyDestination(false), '/dashboard')
  assert.equal(normalizeCompanyDestination('/assinante'), '/assinante')
  assert.equal(normalizeCompanyDestination('https://example.invalid'), '/dashboard')
  assert.equal(normalizeCompanyDestination('/dashboard-saas'), '/dashboard')
})

test('portal routes use their own tenant-restricted layout and global routes are platform-admin only', () => {
  const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
  const subscriberGroup = app.split('requiredRoles={ADMIN_ROLES} subscriberArea><SubscriberLayout')[1]?.split('</Route>')[0]
  assert.ok(subscriberGroup)
  for (const route of ['/assinante','/assinante/assinaturas','/assinante/faturas','/assinante/pagamentos','/assinante/solicitacoes'])
    assert.ok(subscriberGroup.includes('path="' + route + '"'))
  const saasGroup = app.split('platformAdminOnly><SaasLayout')[1]?.split('</Route>')[0]
  assert.ok(saasGroup)
  assert.ok(saasGroup.includes('path="/dashboard-saas"'))
  assert.ok(saasGroup.includes('path="/saas/minha-conta"'))
  assert.ok(!saasGroup.includes('path="/assinante'))
  assert.match(app, /subscriberArea \? '\/login\?acesso=assinante'/)
})

test('subscriber navigation never contains SaaS administration links', () => {
  const layout = readFileSync(new URL('../src/layouts/SubscriberLayout.jsx', import.meta.url), 'utf8')
  assert.doesNotMatch(layout, /\/dashboard-saas|\/saas\/|to="\/tenants"/)
  assert.match(layout, /role === 'admin_grupo'/)
  const saas = readFileSync(new URL('../src/components/layout/SaasSidebar.jsx', import.meta.url), 'utf8')
  assert.doesNotMatch(saas, /href: '\/assinante'/)
})
