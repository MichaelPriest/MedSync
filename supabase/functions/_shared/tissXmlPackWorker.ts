import { isUuid } from './tissArchiveBundle.ts'
import { XML_BUCKET, XML_TABLE, check, packPath, encodeXmlPack, loadPack,
  sameXml, validateHeaders, readTissXml, type Header, type Pack } from './tissPackedXml.ts'

type Job=Pack & {state:string; approved:boolean; lease:string; verified_at:string|null}
type Source=Header & { can_replace:boolean }
const directory=(s:Source):Header=>({
  id:s.id,tenant_id:s.tenant_id,storage_path:s.storage_path,hash_sha256:s.hash_sha256,
  object_id:s.object_id,object_version:s.object_version,bytes:Number(s.bytes),mime:s.mime||'application/xml'
})
async function sources(admin:any,p:Job):Promise<Source[]> {
  const r=await admin.rpc('medsync_tiss_xml_sources',{p_id:p.id,p_lease:p.lease})
  check(!r.error&&r.data?.length===p.message_ids.length,'source_snapshot')
  return r.data
}
async function storeVerified(admin:any,p:Pack,gzip:Uint8Array,copy:'main'|'backup'){
  const {error}=await admin.storage.from(XML_BUCKET).upload(packPath(p,copy),gzip,{contentType:'application/gzip',upsert:false})
  // A timed-out upload might already exist. It is never overwritten.
  if(error&&!/duplicate|already exists|409/i.test(String(error.message)+' '+String(error.statusCode)))throw Error('upload_failed')
  return await loadPack(admin,p,copy)
}

async function makeCopy(admin:any,p:Job){
  const rows=await sources(admin,p)
  const entries=rows.map(directory)
  validateHeaders(p,entries)
  const parts=Array<{header:Header;bytes:Uint8Array}>(entries.length)
  let cursor=0
  // Bound simultaneous downloads and total memory, including on manual imports.
  await Promise.all(Array.from({length:Math.min(10,entries.length)},async()=>{
    while(cursor<entries.length){
      const index=cursor++
      const header=entries[index]
      const {data,error}=await admin.storage.from('anexos').download(header.storage_path)
      check(!error&&data&&data.size===header.bytes,'source_download')
      parts[index]={header,bytes:new Uint8Array(await data.arrayBuffer())}
    }
  }))
  const {manifest,gzip}=await encodeXmlPack(p,parts)
  await storeVerified(admin,manifest,gzip,'main')
  return manifest
}

export function replacementPaths(p:Job,rows:Source[],headers:Header[]){
  check(p.approved===true&&p.state==='consolidating'&&p.verified_at&&rows.length===headers.length,'not_approved')
  validateHeaders(p,headers)
  const paths:string[]=[]
  for(const [i,row] of rows.entries()){
    const h=headers[i]
    check(sameXml(row,h),'live_message_changed')
    // Safe resume after a partial Storage response, only for the same verified manifest.
    if(row.object_id===null&&row.object_version===null&&row.bytes===null)continue
    check(row.can_replace===true&&row.object_id===h.object_id&&row.object_version===h.object_version
      &&Number(row.bytes)===h.bytes,'live_object_changed')
    paths.push(h.storage_path)
  }
  return paths
}
async function consolidate(admin:any,p:Job){
  check(p.approved===true&&p.verified_at,'not_approved')
  const main=await loadPack(admin,p,'main')
  // Exercise the same reader used by the application immediately before switching.
  check((await readTissXml(admin,main.parts[0].header)).source==='main','reader_failed')
  const backup=await storeVerified(admin,p,main.gzip,'backup')
  // Compare the live Storage version AND logical identity after both full downloads.
  const paths=replacementPaths(p,await sources(admin,p),backup.parts.map(e=>e.header))
  if(paths.length){
    const removed=await admin.storage.from('anexos').remove(paths)
    check(!removed.error,'cleanup_pending')
  }
  const after=await sources(admin,p)
  check(replacementPaths(p,after,main.parts.map(e=>e.header)).length===0,'cleanup_pending')
  return p
}

export async function xmlPackJob(admin:any,body:any){
  check(isUuid(body.pack_id)&&isUuid(body.lease),'bad_request')
  const result=await admin.from(XML_TABLE).select('*').eq('id',body.pack_id).eq('lease',body.lease).single()
  const p:Job=result.data
  check(!result.error&&p&&['copying','consolidating'].includes(p.state),'bad_lease')
  const bucket=await admin.storage.getBucket(XML_BUCKET)
  check(!bucket.error&&bucket.data?.public===false,'bucket_unsafe')
  const copying=p.state==='copying'
  const manifest=copying?await makeCopy(admin,p):await consolidate(admin,p)
  return {success:true,pack_id:p.id,state:copying?'verified':'packed',item_count:p.message_ids.length,
    raw_bytes:manifest.raw_bytes,gzip_bytes:manifest.gzip_bytes,archive_sha256:manifest.archive_sha256}
}

// Internal smoke test. Only aggregated results leave this function.
export async function probeXmlPack(admin:any,id:string){
  check(isUuid(id),'bad_request')
  const result=await admin.from(XML_TABLE).select('*').eq('id',id).not('verified_at','is',null).single()
  const p:Job=result.data
  check(!result.error&&p&&p.verified_at,'bad_pack')
  // The historical v1 worker may have already relocated some rows in a mixed pack.
  // Verify both complete packages first and exercise the live reader on remaining rows.
  await loadPack(admin,p,'main')
  if(p.state==='packed')await loadPack(admin,p,'backup')
  const rows=await admin.from('tiss_mensagens_recebidas').select('tenant_id,id,storage_path,hash_sha256')
    .eq('tenant_id',p.tenant_id).in('id',p.message_ids).order('id')
  check(!rows.error&&rows.data?.length>0,'source_snapshot')
  const n=rows.data.length
  const sample=[...new Set([0,Math.floor(n/2),n-1])]
  for(const index of sample)check((await readTissXml(admin,rows.data[index])).source==='main','reader_failed')
  return {success:true,checked:sample.length,live:n,entries:p.message_ids.length,replicas:p.state==='packed'?2:1,source:'main'}
}
