import test from 'node:test'
import assert from 'node:assert/strict'
import { digest } from '../supabase/functions/_shared/tissArchiveBundle.ts'
import { encodeXmlPack, decodeXmlPack, packPath, readTissXml, XML_BUCKET } from '../supabase/functions/_shared/tissPackedXml.ts'
import { xmlPackJob } from '../supabase/functions/_shared/tissXmlPackWorker.ts'

async function fixture(n=3){
  const tenant_id=crypto.randomUUID()
  const p={tenant_id,id:crypto.randomUUID(),message_ids:[],state:'copying',lease:crypto.randomUUID(),approved:false}
  const parts=[], originals=new Map(), archive=new Map()
  for(let i=0;i<n;i++){
    const bytes=Buffer.concat([Buffer.from('<mensagem>'+i+'<guia/>'.repeat(600)+'</mensagem>'),Buffer.from([0xff,13,10])])
    const hash_sha256=await digest(bytes)
    const header={id:crypto.randomUUID(),tenant_id,hash_sha256,
      storage_path:tenant_id+(i?'/tiss-auto/':'/tiss-manual/')+'2026-10-01/'+hash_sha256+'.xml',
      object_id:crypto.randomUUID(),object_version:crypto.randomUUID(),mime:'application/xml',bytes:bytes.length}
    parts.push({header,bytes});originals.set(header.storage_path,new Blob([bytes]));p.message_ids.push(header.id)
  }
  const admin={
    from(){return {select(){return this},eq(){return this},contains(){return this},not(){return this},
      single:async()=>({data:p}),maybeSingle:async()=>({data:p.verified_at?p:null})}},
    rpc:async()=>({data:parts.map(({header})=>originals.has(header.storage_path)?
      {...header,can_replace:true}:{...header,object_id:null,object_version:null,bytes:null,can_replace:false})}),
    storage:{getBucket:async()=>({data:{public:false}}),from(name){
      assert.ok([XML_BUCKET,'anexos'].includes(name))
      return {download:async path=>({data:(name===XML_BUCKET?archive:originals).get(path)}),
        upload:async(path,gz,options)=>{
          assert.equal(name,XML_BUCKET);assert.equal(options.upsert,false)
          if(archive.has(path))return {error:{statusCode:409}}
          archive.set(path,new Blob([gz]));return {}},
        remove:async paths=>{assert.equal(name,'anexos');assert.equal(archive.size,2)
          for(const key of paths) originals.delete(key)
          return {}}}
    }}
  }
  const run=()=>xmlPackJob(admin,{pack_id:p.id,lease:p.lease})
  const copy=async()=>{const result=await run()
    assert.equal(result.state,'verified');assert.equal(originals.size,n)
    Object.assign(p,result,{state:'consolidating',approved:true,verified_at:new Date().toISOString()})}
  return {admin,archive,originals,p,parts,copy,run}
}
test('GZIP reads exact selected bytes, never returns neighbours and survives primary loss',async()=>{
  const {admin,archive,originals,p,parts,copy,run}=await fixture(160)
  await copy()
  assert.ok(p.gzip_bytes<p.raw_bytes)
  assert.equal((await run()).state,'packed')
  assert.equal(originals.size,0)
  for(const i of [0,70,159]){
    const result=await readTissXml(admin,parts[i].header)
    assert.equal(result.source,'main')
    assert.deepEqual(Buffer.from(await result.blob.arrayBuffer()),parts[i].bytes)
  }
  archive.set(packPath(p,'main'),new Blob(['bad']))
  assert.equal((await readTissXml(admin,parts[0].header)).source,'backup')
  archive.clear()
  await assert.rejects(readTissXml(admin,parts[0].header),/xml_unavailable/)
})
test('fail closed on different tenant, mismatched ID, wrong hash, duplicate IDs and modified container',async()=>{
  const {p,parts}=await fixture()
  const {gzip,manifest}=await encodeXmlPack(p,parts)
  for(const patch of [{id:crypto.randomUUID()},{tenant_id:crypto.randomUUID()},{hash_sha256:'0'.repeat(64)}]){
    await assert.rejects(decodeXmlPack(manifest,gzip,{...parts[0].header,...patch}),/xml_missing/)
  }
  await assert.rejects(decodeXmlPack({...manifest,tenant_id:crypto.randomUUID()},gzip))
  await assert.rejects(encodeXmlPack({...p,message_ids:[p.message_ids[0],p.message_ids[0]]},[parts[0],parts[0]]))
  gzip[1]^=1;await assert.rejects(decodeXmlPack(manifest,gzip),/gzip_hash/)
})
test('copy refuses wrong original and private path traversals',async()=>{
  const {parts,originals,archive,run}=await fixture()
  originals.set(parts[0].header.storage_path,new Blob([Buffer.alloc(parts[0].bytes.length)]))
  await assert.rejects(run(),/source_hash/)
  parts[0].header.storage_path=parts[0].header.storage_path.replace('tiss-manual','..')
  await assert.rejects(run(),/bad_entry/)
  assert.equal(archive.size,0)
})
test('no replacement without approval or when the source version changes',async()=>{
  const {copy,p,run,parts,originals}=await fixture()
  await copy();p.approved=false
  await assert.rejects(run(),/not_approved/)
  p.approved=true;parts[1].header.object_version=crypto.randomUUID()
  await assert.rejects(run(),/live_object_changed/)
  assert.equal(originals.size,3)
})
test('corrupt replica prevents cutover, legacy uncompressed files still open with hash validation',async()=>{
  const {parts,originals,admin,copy,p,archive,run}=await fixture()
  assert.equal((await readTissXml(admin,parts[0].header)).source,'original')
  await copy()
  archive.set(packPath(p,'backup'),new Blob(['damaged']))
  await assert.rejects(run(),/read_failed/)
  assert.equal(originals.size,3)
})
test('retry after partial cutover reuses only byte-verified copies',async()=>{
  const {parts,originals,copy,run}=await fixture()
  await copy()
  originals.delete(parts[0].header.storage_path)
  assert.equal((await run()).state,'packed')
  assert.equal(originals.size,0)
})

test('JWT, RLS and active profile are required, even when selecting by hash',async t=>{
  const {registerHooks}=await import('node:module')
  const hooks=registerHooks({resolve(name,context,next){
    if(name.startsWith('https://esm.sh/@supabase/'))return {shortCircuit:true,url:'data:text/javascript,export const createClient=globalThis.fakeXmlClient'}
    return next(name,context)
  }})
  t.after(()=>{hooks.deregister();delete globalThis.Deno;delete globalThis.fakeXmlClient})
  const {admin,p,parts,copy,run}=await fixture()
  await copy();await run()
  const row=parts[1].header
  const calls=[]
  let handler,allowed=false,active=false,logged=false
  globalThis.Deno={serve(fn){handler=fn},env:{get:k=>k}}
  globalThis.fakeXmlClient=(url,key)=>{
    if(key==='SUPABASE_SERVICE_ROLE_KEY'){
      calls.push('admin')
      return {...admin,from(name){
        if(name!=='profiles')return admin.from(name)
        return {select(){return this},eq(){return this},maybeSingle:async()=>({data:{tenant_id:p.tenant_id,status:active?'ativo':'bloqueado'}})}
      }}
    }
    return {auth:{getUser:async()=>({data:{user:logged?{id:row.id}:null}})},from(name){
      assert.equal(name,'tiss_mensagens_recebidas')
      return {select(){return this},eq(k,v){this[k]=v;return this},async maybeSingle(){
        return {data:allowed&&this.tenant_id===p.tenant_id&&(this.id===row.id||this.hash_sha256===row.hash_sha256)?row:null}
      }}
    }}
  }
  await import('../supabase/functions/tiss-archive-read/index.ts')
  const call=(params={})=>handler(new Request('https://example.test',{method:'POST',
    headers:{authorization:'Bearer test'},body:JSON.stringify({mode:'live_xml',tenant_id:p.tenant_id,sha256:row.hash_sha256,...params})}))
  assert.equal((await call()).status,401)
  logged=true
  assert.equal((await call()).status,404)
  allowed=true
  assert.equal((await call({tenant_id:crypto.randomUUID()})).status,404)
  assert.deepEqual(calls,[])
  assert.equal((await call()).status,403)
  active=true
  for(const arg of [{},{message_id:row.id}]){
    const response=await call(arg)
    assert.equal(response.status,200)
    assert.equal(response.headers.get('Cache-Control'),'no-store')
    const data=await response.json()
    assert.deepEqual(Object.keys(data).sort(),['sha256','source','success','xml_base64','xml_bytes'])
    assert.equal(data.source,'main')
    assert.deepEqual(Buffer.from(data.xml_base64,'base64'),parts[1].bytes)
  }
})
test('the app displays a verified XML as text and retains the file bytes for download',async t=>{
  const {registerHooks}=await import('node:module')
  const {parts}=await fixture()
  const {bytes,header}=parts[0]
  let archive=false
  globalThis.xmlInvoke=async(name,{body})=>{
    assert.equal(name,'tiss-archive-read')
    assert.equal(body.mode,archive?'xml':'live_xml')
    return {data:{success:true,sha256:header.hash_sha256,xml_base64:bytes.toString('base64'),xml_bytes:bytes.length,source:archive?undefined:'main'}}
  }
  const hooks=registerHooks({resolve(name,context,next){
    if(name.includes('lib/supabase/client'))return {shortCircuit:true,url:'data:text/javascript,export const supabase={functions:{invoke:globalThis.xmlInvoke}}'}
    if(name.includes('tissFunctionError.js'))return {shortCircuit:true,url:'data:text/javascript,export const tissFunctionError=String'}
    return next(name,context)
  }})
  t.after(()=>{hooks.deregister();delete globalThis.xmlInvoke})
  const {abrirXmlMensagemTiss}=await import('../src/services/tissMensagensService.js')
  assert.deepEqual(Buffer.from((await abrirXmlMensagemTiss(header)).bytes),bytes)
  archive=true
  const archived={...header,arquivo_historico:true}
  assert.deepEqual(Buffer.from((await abrirXmlMensagemTiss(archived)).bytes),bytes)
  await assert.rejects(abrirXmlMensagemTiss({...archived,hash_sha256:'0'.repeat(64)}))
})

test('clinic and legacy locators expose only the requested XML as inert text',async t=>{
  const {ehCaminhoRetornoTiss,urlTemporariaRetornoTiss}=await import('../src/lib/supabase/xmlTiss.js')
  const {parts}=await fixture()
  const {header:h,bytes}=parts[0]
  assert.equal(ehCaminhoRetornoTiss(h.storage_path),true)
  assert.equal(ehCaminhoRetornoTiss(h.storage_path.replace('tiss-manual','tiss-clinica-lotes')),false)
  const api={functions:{invoke:async(name,{body})=>{
    assert.deepEqual(body,{mode:'live_xml',tenant_id:h.tenant_id,sha256:h.hash_sha256})
    return {data:{success:true,xml_base64:bytes.toString('base64'),sha256:h.hash_sha256,xml_bytes:bytes.length}}
  }}}
  const clock=t.mock.method(globalThis,'setTimeout',()=>{})
  const link=await urlTemporariaRetornoTiss(api,h.storage_path)
  clock.mock.restore()
  try{
    const response=await fetch(link)
    assert.match(response.headers.get('content-type'),/^text\/plain/)
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes)
  }finally{URL.revokeObjectURL(link)}
  bytes[0]^=1
  await assert.rejects(urlTemporariaRetornoTiss(api,h.storage_path),/verificação/)
})

test('job coordination reserves v2 messages and never schedules a second move for v1 history',async()=>{
  const {readFileSync}=await import('node:fs')
  const sql=readFileSync(new URL('../supabase/migrations/20261228113500_medsync_xml_archive_coordination.sql',import.meta.url),'utf8')
  assert.equal((sql.match(/pg_(?:try_)?advisory_xact_lock\(hashtextextended\('medsync-tiss-archive-start'/g)||[]).length,2)
  assert.match(sql,/not exists\(select 1 from reserved p where p.mid=m.id\)/)
  assert.match(sql,/medsync_tiss_archive_maintenance where state<>'complete'/)
  assert.match(sql,/c.finished_at is not null/)
  assert.match(sql,/i.arquivo_estado='arquivado'/)
  assert.match(sql,/not exists\(select from storage.objects o where o.bucket_id='anexos'/)
  assert.doesNotMatch(sql,/delete from|truncate table|update storage\./i)
})

test('maintenance accounts for active requests and yields to interactive queries before dispatch',async()=>{
  const {readFileSync}=await import('node:fs')
  const sql=readFileSync(new URL('../supabase/migrations/20261228120000_medsync_xml_load_guard.sql',import.meta.url),'utf8')
  assert.match(sql,/pg_stat_progress_vacuum/)
  assert.match(sql,/last_autovacuum/)
  assert.match(sql,/wait_event_type='Lock'/)
  assert.match(sql,/least\(p_parallel,2\)/)
  assert.ok(sql.indexOf('net._http_response')<sql.indexOf("return 'yield_to_app'"))
  assert.ok(sql.indexOf("return 'yield_to_app'")<sql.indexOf('net.http_post'))
})
