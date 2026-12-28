import { digest, fromBase64, isUuid, transform } from './tissArchiveBundle.ts'
import { loadVerifiedArchive } from './tissArchiveRecovery.ts'

// XML-only layer. Business rows remain live; a package contains no database snapshots.
export const XML_BUCKET = 'medsync-tiss-archive'
export const XML_TABLE = 'medsync_tiss_xml_packs'
export const MAX_RAW = 8 * 1024 * 1024
export const MAX_SINGLE = 512 * 1024
export type XmlRef = { id:string; tenant_id:string; storage_path:string; hash_sha256:string }
export type Pack = {
  id:string; tenant_id:string; message_ids:string[]; archive_sha256:string;
  gzip_bytes:number; raw_bytes:number
}
export type Header = XmlRef & { bytes:number; object_id:string; object_version:string; mime:string }
type Part = { header:Header; bytes:Uint8Array }
export function check(ok:unknown,code:string):asserts ok {
  if (!ok) throw new Error(code)
}
export function canonical(m:XmlRef) {
  if (!isUuid(m?.id) || !isUuid(m.tenant_id) || !/^[0-9a-f]{64}$/.test(m.hash_sha256)) return false
  const parts=String(m.storage_path).split('/')
  return parts.length===4 && parts[0]===m.tenant_id && ['tiss-auto','tiss-manual'].includes(parts[1])
    && /^\d{4}-\d{2}-\d{2}$/.test(parts[2]) && parts[3]===m.hash_sha256+'.xml'
}
export function packPath(p:Pack,copy:'main'|'backup') {
  check(isUuid(p.id)&&isUuid(p.tenant_id),'bad_pack')
  return p.tenant_id+'/xml-v2/'+p.id+'.'+copy+'.gz'
}
export function sameXml(m:XmlRef,h:XmlRef) {
  return canonical(m) && m.id===h.id && m.tenant_id===h.tenant_id &&
    m.hash_sha256===h.hash_sha256 && m.storage_path===h.storage_path
}
export function validateHeaders(p:Pack,entries:Header[]) {
  check(isUuid(p.id)&&isUuid(p.tenant_id)&&Array.isArray(entries)&&entries.length>=1&&entries.length<=160
    &&p.message_ids.length===entries.length&&new Set(p.message_ids).size===entries.length,'bad_manifest')
  const paths=new Set<string>()
  let total=0
  for(const [i,h] of entries.entries()){
    check(canonical(h)&&h.tenant_id===p.tenant_id&&p.message_ids[i]===h.id&&!paths.has(h.storage_path)
      &&isUuid(h.object_id)&&typeof h.object_version==='string'&&h.object_version.length>0
      &&Number.isSafeInteger(h.bytes)&&h.bytes>0&&h.bytes<=MAX_SINGLE,'bad_entry')
    paths.add(h.storage_path)
    total+=h.bytes
  }
  check(total<=MAX_RAW,'payload_limit')
  return total
}

// Four-byte big-endian directory length, UTF-8 directory, then unmodified, contiguous XML bytes.
export async function encodeXmlPack(p:Pack,parts:Part[]) {
  const entries=parts.map(x=>x.header)
  const raw_bytes=validateHeaders(p,entries)
  const directory=new TextEncoder().encode(JSON.stringify({format:'medsync-xml-v2',id:p.id,tenant:p.tenant_id,entries}))
  check(directory.length<=256*1024,'directory_limit')
  const plain=new Uint8Array(4+directory.length+raw_bytes)
  new DataView(plain.buffer).setUint32(0,directory.length)
  plain.set(directory,4)
  let start=4+directory.length
  for(const {header,bytes} of parts){
    check(bytes.length===header.bytes&&await digest(bytes)===header.hash_sha256,'source_hash')
    plain.set(bytes,start)
    start+=bytes.length
  }
  const gzip=await transform(plain,'compress')
  return {gzip,manifest:{...p,raw_bytes,gzip_bytes:gzip.length,archive_sha256:await digest(gzip)}}
}
export async function decodeXmlPack(p:Pack,gzip:Uint8Array,only?:XmlRef) {
  check(gzip.length===p.gzip_bytes&&gzip.length<=9*1024*1024&&await digest(gzip)===p.archive_sha256,'gzip_hash')
  const plain=await transform(gzip,'decompress')
  check(plain.length>=4&&plain.length<=MAX_RAW+256*1024+4,'payload_limit')
  const len=new DataView(plain.buffer,plain.byteOffset,4).getUint32(0)
  check(len<=256*1024&&4+len+p.raw_bytes===plain.length,'bad_size')
  const dir=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(plain.subarray(4,4+len)))
  check(dir.format==='medsync-xml-v2'&&dir.id===p.id&&dir.tenant===p.tenant_id
    &&validateHeaders(p,dir.entries)===p.raw_bytes,'bad_directory')
  const result:Part[]=[]
  let start=4+len
  for(const header of dir.entries as Header[]){
    const bytes=plain.subarray(start,start+header.bytes)
    start+=header.bytes
    if(only && !sameXml(only,header)) continue
    check(await digest(bytes)===header.hash_sha256,'xml_hash')
    result.push({header,bytes})
  }
  check(result.length===(only?1:p.message_ids.length),'xml_missing')
  return result
}
export async function loadPack(admin:any,p:Pack,copy:'main'|'backup',only?:XmlRef) {
  const {data,error}=await admin.storage.from(XML_BUCKET).download(packPath(p,copy))
  check(!error&&data&&data.size===p.gzip_bytes&&data.size<=9*1024*1024,'read_failed')
  const gzip=new Uint8Array(await data.arrayBuffer())
  return {gzip,parts:await decodeXmlPack(p,gzip,only)}
}

// The caller supplies a row obtained after tenant/RLS validation, never an arbitrary object path.
export async function readTissXml(admin:any,m:XmlRef,original?:()=>Promise<any>) {
  check(isUuid(m.tenant_id)&&isUuid(m.id)&&m.storage_path?.startsWith(m.tenant_id+'/'),'invalid_xml_scope')
  const packed=async()=>{
    const found=await admin.from(XML_TABLE).select('id,tenant_id,message_ids,archive_sha256,gzip_bytes,raw_bytes')
      .eq('tenant_id',m.tenant_id).contains('message_ids',[m.id]).not('verified_at','is',null).maybeSingle()
    check(!found.error,'lookup_failed')
    if(!found.data){
      // Some live returns already have a v1 snapshot, including restored messages.
      // Use only its verified XML. Never replace current business fields with a snapshot.
      const legacy=await admin.from('medsync_tiss_archive_items').select('batch_id,attachment_id')
        .eq('tenant_id',m.tenant_id).eq('message_id',m.id).eq('hash_sha256',m.hash_sha256).maybeSingle()
      if(legacy.error||!legacy.data)return null
      const bundle=await loadVerifiedArchive(admin,legacy.data.batch_id,m.tenant_id)
      const item=bundle.items.find(i=>i.attachment.id===legacy.data.attachment_id&&sameXml(m,i.message as XmlRef))
      if(!item)return null
      return {blob:new Blob([fromBase64(item.xml_base64).slice().buffer],{type:'application/xml'}),source:'historico' as const}
    }
    for(const copy of ['main','backup'] as const){
      try{
        const {parts}=await loadPack(admin,found.data,copy,m)
        return {blob:new Blob([parts[0].bytes.slice().buffer],{type:'application/xml'}),source:copy}
      }catch{ /* A replica must independently pass every integrity check. */ }
    }
    return null
  }
  const candidate=canonical(m)
  if(candidate){
    const result=await packed().catch(()=>null)
    if(result)return result
  }
  const {data,error}=await (original?original():admin.storage.from('anexos').download(m.storage_path))
  if(!error&&data){
    check(await digest(new Uint8Array(await data.arrayBuffer()))===m.hash_sha256,'original_hash')
    return {blob:data as Blob,source:'original' as const}
  }
  // Recheck the directory if a cutover occurred during an in-flight request.
  const retry=candidate?await packed():null
  check(retry,'xml_unavailable')
  return retry
}
