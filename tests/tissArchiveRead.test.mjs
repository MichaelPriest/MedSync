import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const read=path=>fs.readFileSync(new URL('../'+path,import.meta.url),'utf8')
test('archive read verifies user JWT and tenant RLS before privileged Storage access',()=>{
 const source=read('supabase/functions/tiss-archive-read/index.ts')
 assert.match(read('supabase/config.toml'),/\[functions\.tiss-archive-read\]\s*verify_jwt = true/)
 assert.match(source,/user\.auth\.getUser/)
 assert.match(source,/user\.from\('medsync_tiss_archive_items'\).*eq\('tenant_id',body\.tenant_id\)/)
 assert.ok(source.indexOf("if(!lookup.data)")<source.indexOf("SUPABASE_SERVICE_ROLE_KEY"))
 assert.match(source,/decodeBundle\(/)
 assert.match(source,/i\.message\.tenant_id===record\.tenant_id/)
 assert.doesNotMatch(source,/\.update\(|\.delete\(|\.remove\(|body\.archive_path/)
})
test('archive index applies the existing TISS tenant access policy',()=>{
 const s=read('supabase/migrations/20261222120712_medsync_tiss_archive_tenant_lookup.sql')
 assert.match(s,/enable row level security/i)
 assert.match(s,/for select to authenticated using \(public\.check_tenant_access\(tenant_id\)\)/i)
 assert.match(s,/revoke all .*from public, anon, authenticated, service_role/i)
 assert.match(s,/grant select on table public\.medsync_tiss_archive_items to authenticated/i)
 assert.doesNotMatch(s,/delete from|truncate|drop table/i)
})
test('UI opens verified archive in read-only mode and downloads original bytes',()=>{
 const service=read('src/services/tissMensagensService.js'),list=read('src/pages/app/RetornosTiss.jsx'),detail=read('src/pages/app/DetalheRetornoTiss.jsx')
 assert.match(list,/Arquivo histórico/)
 assert.match(list,/\?arquivo=1/)
 assert.match(service,/consultarArquivoTiss\(mensagem.id, mensagem.tenant_id, 'xml'\)/)
 assert.match(service,/atob\(arquivo.xml_base64\)/)
 assert.match(detail,/!mensagem.arquivo_historico && \['pendente', 'erro'\]/)
 assert.match(detail,/!mensagem.arquivo_historico && mensagem.status_processamento === 'ignorado'/)
 assert.match(detail,/if \(mensagem\?\.arquivo_historico\) return/)
})
