import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const page = read('src/pages/app/clinica/RegrasXmlOperadorasClinica.jsx')
const service = read('src/services/clinicaTissRulesService.js')
const app = read('src/App.jsx')
const sidebar = read('src/components/layout/AppSidebar.jsx')
const migration = read('supabase/migrations/20261214153000_tiss_operadora_rules_admin.sql')

test('central de regras XML é uma rota clínica protegida por papel administrativo', () => {
  assert.match(app, /\/clinica\/regras-xml/)
  assert.match(app, /requiredRoles=\{ADMIN_ROLES\}/)
  assert.match(sidebar, /Regras XML por operadora/)
  assert.match(sidebar, /item\.roles\.includes\(profile\?\.role\)/)
})

test('tela administra regras por TUSS, papel, escopo, unidade e vigência', () => {
  for (const term of ['codigo_procedimento','codigo_prestador','ORIGEM','SOLICITANTE','EXECUTANTE','CONSULTA','TERAPIA','vigencia_inicio','vigencia_fim']) {
    assert.ok(page.includes(term), 'campo ausente: ' + term)
  }
  assert.match(page, /listarRegrasPrestadorTiss/)
  assert.match(page, /desativarRegraPrestadorTiss/)
})

test('gravação ocorre por RPC com isolamento de tenant e trilha de auditoria', () => {
  assert.match(service, /salvar_regra_prestador_tiss/)
  assert.match(service, /desativar_regra_prestador_tiss/)
  assert.match(migration, /p\.tenant_id/)
  assert.match(migration, /select p\.tenant_id,p\.role into v_tenant,v_role/)
  assert.match(migration, /where p\.id=auth\.uid\(\) and \(p\.status is null or p\.status='ativo'\)/)
  assert.equal((migration.match(/if v_role<>'admin_grupo' then raise exception/g) || []).length, 3)
  assert.match(migration, /tiss_prestador_regras_auditoria/)
  assert.match(migration, /revoke all on function public\.salvar_regra_prestador_tiss/)
})
