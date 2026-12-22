import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { maintenanceBytes, maintenanceLevel, maintenanceBatchTotals } from '../src/services/maintenanceCenterMetrics.js'

test('alerts follow the agreed 350/400/450/500 MB thresholds with decimal bytes', () => {
  assert.equal(maintenanceLevel(349999999).label, 'Dentro da meta')
  assert.equal(maintenanceLevel(350000000).label, 'Observação')
  assert.equal(maintenanceLevel(400000000).label, 'Atenção')
  assert.equal(maintenanceLevel(450000000).label, 'Crítico')
  assert.equal(maintenanceLevel(500000000).label, 'Acima do limite')
  assert.equal(maintenanceLevel(777000000).percentage, 155.4)
  assert.equal(maintenanceBytes(777000000), '777 MB')
})
test('batch progress counts records, not individual batches', () => {
  assert.deepEqual(maintenanceBatchTotals([{state:'complete',count:40},{state:'moving',count:10},{state:'blocked',count:20},{state:'queued',count:30}]),
    {complete:40,queued:30,copying:0,moving:10,blocked:20,total:100})
})
test('maintenance API exposes only guarded invoker wrappers and a single retry', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261222212000_medsync_platform_maintenance_center.sql', import.meta.url),'utf8')
  assert.match(sql,/primary key\(run_id,ordinal\)/)
  assert.match(sql,/h\.content::jsonb->>'state'='db_timeout'/)
  assert.match(sql,/private\.is_platform_admin\(\)/)
  assert.match(sql,/public\.platform_maintenance_overview\(\) returns jsonb language sql security invoker/)
  assert.doesNotMatch(sql,/delete from public\.|delete from storage\.|truncate\s|vacuum full/i)
  assert.match(sql,/where state<>'complete'/)
})

test('maintenance screen uses in-app confirmation and a registered custom navigation icon', () => {
  const page = readFileSync(new URL('../src/pages/saas/Manutencao.jsx',import.meta.url),'utf8')
  const icons = readFileSync(new URL('../src/components/layout/MedSyncSidebarIcons.jsx',import.meta.url),'utf8')
  assert.doesNotMatch(page,/window\.(confirm|alert|prompt)\(/)
  assert.match(page,/Confirmar nova tentativa/)
  assert.match(icons,/'\/saas\/manutencao':/)
})
