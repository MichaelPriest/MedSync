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
test('independent layout reuses MedSync visual primitives without product shell',()=>{
  const layout=readFileSync(new URL('../src/pages/app/diagnosticos/DiagnosticosLayout.jsx',import.meta.url),'utf8')
  const ui=readFileSync(new URL('../src/pages/app/diagnosticos/DiagnosticsUI.jsx',import.meta.url),'utf8')
  const page=readFileSync(new URL('../src/pages/app/diagnosticos/DiagnosticosSandbox.jsx',import.meta.url),'utf8')
  assert.ok(layout.includes('MedSyncSidebarIcon'))
  assert.ok(layout.includes('applyTheme'))
  assert.ok(layout.includes('DIAGNOSTICS_NAV'))
  assert.doesNotMatch(layout,/import.*(?:AppSidebar|AppHeader|AppLayout)/)
  assert.ok(ui.includes('ClinicPageHeader as DiagnosticsPageHeader'))
  assert.ok(ui.includes('ClinicMetricCard as DiagnosticsMetricCard'))
  assert.ok(page.includes('<DiagnosticsPageHeader'))
  assert.ok(page.includes('<DiagnosticsMetricCard'))
})
test('workspace filters payer, status and accent-insensitive search; priority sorts without mutation',async()=>{
  const {filterWorkspaceRows}=await import('../src/lib/diagnosticos/navigation.js')
  const base={requestId:'r',serviceDate:'2026-12-21',status:'received',payer:'SUS',patientRef:'p',exam:'Cardiologia',priority:'Rotina'}
  const rows=[{...base,itemId:'i1'},{...base,itemId:'i2',priority:'Prioritário'},{...base,itemId:'i3',status:'executed',payer:'CONVENIO',patientRef:'q'}]
  assert.deepEqual(filterWorkspaceRows(rows,{query:'joao',payer:'SUS',status:'received'},r=>r==='p'?'João':'Outro').map(i=>i.itemId),['i2','i1'])
  assert.deepEqual(filterWorkspaceRows(rows,{status:'executed'}).map(i=>i.itemId),['i3'])
  assert.equal(rows[0].itemId,'i1')
})
