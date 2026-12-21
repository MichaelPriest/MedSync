import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DIAGNOSTICS_BASE,DIAGNOSTICS_NAV,diagnosticsPath,getDiagnosticsSection,diagnosticsWorkspaceRows} from '../src/lib/diagnosticos/navigation.js'
test('each diagnostics area has unique isolated internal route',()=>{
  const items=DIAGNOSTICS_NAV.flatMap(g=>g.items)
  const paths=items.map(i=>diagnosticsPath(i.id))
  assert.equal(new Set(paths).size,items.length)
  for(const [index,path] of paths.entries()){assert.ok(path.startsWith(DIAGNOSTICS_BASE));assert.equal(getDiagnosticsSection(path).id,items[index].id)}
  assert.equal(getDiagnosticsSection('/clinica').id,'visao-geral')
  assert.throws(()=>diagnosticsPath('/clinica'))
  assert.equal(new Set(items.filter(i=>i.specialty).map(i=>i.specialty)).size,7)
})
test('diagnostics route is outside shared AppLayout and retains preview and administrator guard',()=>{
  const app=readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8')
  const route=app.split('\n').find(line=>line.includes('path="/diagnosticos/sandbox/*"'))
  assert.ok(route)
  assert.ok(route.includes('import.meta.env.DEV || import.meta.env.VITE_DIAGNOSTICOS_PREVIEW === true'))
  assert.ok(route.includes('<ProtectedRoute platformAdminOnly>'))
  assert.ok(app.indexOf(route)<app.indexOf('<Route element={<AppLayout />}>' ))
  assert.equal(app.split('path="/diagnosticos/').length,2)
})
test('sector and report queues include only their synthetic items',()=>{
  const item=(id,specialty,status,simulated=true)=>({id,exam:{specialty,name:id},status,simulated,payer:{type:'SUS'}})
  const requests=[{id:'r',simulated:true,patientRef:'p',serviceDate:'2026-12-21',items:[item('lab','LIS','requested'),item('img','RIS','executed'),item('pat','PATOLOGIA','reviewed'),item('non','LIS','executed',false)]},{id:'bad',simulated:false,items:[item('other','LIS','requested')]}]
  assert.deepEqual(diagnosticsWorkspaceRows(requests,'laboratorio').map(i=>i.itemId),['lab'])
  assert.deepEqual(diagnosticsWorkspaceRows(requests,'imagem').map(i=>i.itemId),['img'])
  assert.deepEqual(diagnosticsWorkspaceRows(requests,'laudos').map(i=>i.itemId),['img','pat'])
  assert.deepEqual(diagnosticsWorkspaceRows(requests,'catalogo'),[])
})
