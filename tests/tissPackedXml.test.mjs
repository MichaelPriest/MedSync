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
