import test from 'node:test'
import assert from 'node:assert/strict'
import {archiveSummary} from '../supabase/functions/_shared/tissArchiveSummary.ts'

function fixture(total=5) {
 const user={from(table){
  assert.equal(table,'medsync_tiss_archive_items')
  return {select(){return this},eq(key,value){
    if(key==='tenant_id'){assert.equal(value,'A');this.count=total}
    else this.count={copiado:1,arquivado:2,restaurado:1}[value]
    return this
  }}
 }}
 const admin=()=>({from(table){
   assert.equal(table,'medsync_tiss_archive_batches')
   return {select(){return this},eq(k,v){assert.equal(k,'tenant_id');assert.equal(v,'A');return this},
    not(k,op,value){assert.deepEqual([k,op,value],['verified_at','is',null]);return this},
    order(){return this},limit(){return this},gt(k,v){this.after=v;return this},
    get data(){
     if(this.after==='b')return []
     return [{id:this.after?'b':'a',item_count:this.after?3:2,uncompressed_bytes:500,compressed_bytes:80,verified_at:'2026-12-22'}]
    }}
 }})
 return {user,admin}
}
test('empty RLS result never opens privileged client',async()=>{
 const r=await archiveSummary(fixture(0).user,()=>assert.fail(),'A')
 assert.equal(r.total,0)
})
test('tenant summary uses all pages and exposes aggregates only',async()=>{
 const {user,admin}=fixture()
 assert.deepEqual(await archiveSummary(user,admin,'A'),
  {total:5,copied:1,archived:2,restored:1,pending:1,batches:2,raw:1000,gzip:160,latest:'2026-12-22'})
})
test('a partial archive index is not presented as verified savings',async()=>{
 for(const n of [4,6]){
  const {user,admin}=fixture(n)
  await assert.rejects(archiveSummary(user,admin,'A'),/archive_index_mismatch/)
 }
})
