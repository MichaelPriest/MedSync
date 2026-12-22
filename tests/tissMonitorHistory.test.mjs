import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { loadTissMonitorDay } from '../src/services/tissMonitorHistoryService.js'
import { readVerifiedArchiveMessages, readArchivedDiagnostic } from '../supabase/functions/_shared/tissArchiveHistory.ts'
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0')
const tenant=id(1),convenio=id(2),batch=id(3),day='2026-10-01',now=Date.parse('2026-12-22T12:00:00Z')
const row=(i)=>({id:id(i),tenant_id:tenant,convenio_id:convenio,recebido_em:'2026-10-01T11:00:00Z',metadata:{aplicacao:{aplicacoes:[{valor_liberado:i}]}}})
const archived=i=>({...row(i),arquivo_historico:true})
function client(rows,fetch){
 const calls=[]
 return {calls,async rpc(name,args){assert.equal(name,'medsync_tiss_monitor_history');assert.equal(args.p_tenant,tenant);calls.push('rpc');return {data:rows,error:null}},
 functions:{async invoke(name,{body}){assert.equal(name,'tiss-archive-read');assert.equal(body.tenant_id,tenant);calls.push(body.message_ids.length);return fetch(body.message_ids)}}}
}
test('one historical page preserves order and full financial metadata across live + archived',async()=>{
 const c=client([{id:id(7),arquivo_historico:true},{id:id(6),mensagem:row(6),arquivo_historico:false}],
  ids=>({data:{success:true,mensagens:ids.map(()=>archived(7))}}))
 const result=await loadTissMonitorDay(c,{tenantId:tenant,convenioId:convenio,dia:day,now})
 assert.deepEqual(result,[archived(7),row(6)]);assert.deepEqual(c.calls,['rpc',1])
})
test('historical requests are bounded and incomplete or mismatched archive fails closed',async()=>{
 const ids=Array.from({length:41},(_,n)=>n+10)
 const rows=ids.map(i=>({id:id(i),arquivo_historico:true}))
 const c=client(rows,requested=>({data:{success:true,mensagens:requested.map(k=>archived(Number(k.slice(-12))))}}))
 assert.equal((await loadTissMonitorDay(c,{tenantId:tenant,convenioId:convenio,dia:day,now})).length,41)
 assert.deepEqual(c.calls,['rpc',40,1])
 const bad=client([{id:id(7),arquivo_historico:true}],()=>({data:{success:true,mensagens:[{...archived(7),tenant_id:id(9)}]}}))
 await assert.rejects(()=>loadTissMonitorDay(bad,{tenantId:tenant,convenioId:convenio,dia:day,now}),/Integridade/)
 const missing=client([{id:id(7),arquivo_historico:true}],()=>({data:{success:true,mensagens:[]}}))
 await assert.rejects(()=>loadTissMonitorDay(missing,{tenantId:tenant,convenioId:convenio,dia:day,now}),/incompleto/)
})
test('recent day uses only hot inbox, no extra archive requests',async()=>{
 const calls=[]
 const q={select(){calls.push('select');return this},eq(){return this},gte(){return this},lt(){return this},order(){return this},limit(n){assert.equal(n,500);return {data:[row(7)]}}}
 const client={from(name){assert.equal(name,'tiss_mensagens_recebidas');return q},rpc(){assert.fail('unexpected archive lookup')}}
 assert.equal((await loadTissMonitorDay(client,{tenantId:tenant,convenioId:convenio,dia:'2026-12-22',now})).length,1)
 assert.deepEqual(calls,['select'])
})
const record=n=>({message_id:id(n),attachment_id:id(n+100),hash_sha256:'a'.repeat(64),tenant_id:tenant,batch_id:batch,arquivo_estado:'arquivado'})
const bundle={items:[7,8].map(n=>({message:{...row(n),hash_sha256:'a'.repeat(64)},attachment:{id:id(n+100)},xml_base64:btoa('<mensagem/>')}))}
test('archive batch read loads each gzip once and returns exact IDs only',async()=>{
 const calls=[]
 const load=async(_a,b,t)=>{calls.push(b);assert.equal(t,tenant);return bundle}
 const result=await readVerifiedArchiveMessages({},tenant,[id(8),id(7)],[record(7),record(8)],load)
 assert.deepEqual(result.map(r=>r.id),[id(8),id(7)]);assert.deepEqual(calls,[batch]);assert.ok(result.every(r=>r.arquivo_historico&&!r.xml_base64))
 await assert.rejects(()=>readVerifiedArchiveMessages({},tenant,[id(7)],[{...record(7),tenant_id:id(9)}],load),/mismatch/)
 await assert.rejects(()=>readVerifiedArchiveMessages({},tenant,[id(7)],[{...record(7),hash_sha256:'b'.repeat(64)}],load),/missing/)
})
test('internal diagnostic reads exact archived XML without restore or mutation',async()=>{
 const q={select(){return this},eq(k,v){assert.equal(k,'message_id');assert.equal(v,id(7));return this},in(k,v){assert.deepEqual(v,['movendo','arquivado']);return this},maybeSingle(){return {data:record(7)}}}
 const result=await readArchivedDiagnostic({from(table){assert.equal(table,'medsync_tiss_archive_items');return q}},id(7),async()=>bundle)
 assert.equal(result.xml,'<mensagem/>');assert.equal(result.queue.id,id(7))
})
test('SQL page merges both tables before limit, read-only with tenant access and restricted grants',()=>{
 const sql=fs.readFileSync(new URL('../supabase/migrations/20261222214500_medsync_tiss_monitor_history.sql',import.meta.url),'utf8')
 assert.match(sql,/security invoker/i);assert.match(sql,/check_tenant_access\(p_tenant\)/)
 assert.match(sql,/select \* from live union all select \* from archived/)
 assert.match(sql,/order by x.recebido_em desc,x.id desc limit p_limit/)
 assert.match(sql,/revoke all .* from public,anon/)
 assert.doesNotMatch(sql,/delete from|insert into|update public/i)
 const page=fs.readFileSync(new URL('../src/pages/app/AtualizacaoTiss.jsx',import.meta.url),'utf8')
 assert.match(page,/autoMonitor && monitorHoje \? setInterval/)
 assert.match(page,/r.arquivo_historico \? '\?arquivo=1'/)
})
