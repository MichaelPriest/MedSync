import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const source=readFileSync(new URL('../supabase/functions/integracao-tiss/index.ts',import.meta.url),'utf8')
test('recuperação usa referências originais, não reenvia e confirma em RPC restrito',()=>{
 const block=source.split("if (action === 'recuperar_operacao_clinica' || action === 'listar_operacoes_clinica')")[1].split("if (['preparar_documento_clinica'")[0]
 assert.match(block,/requireRole\(profile, ADMIN_ROLES\)/)
 assert.match(block,/body\?\.ambiente!==op\.ambiente/)
 assert.match(block,/parseClinicalDocumentReceipt\(xml,op\.versao_tiss/)
 assert.match(block,/parseClinicalCancellationReceipt\(xml,op\.versao_tiss/)
 assert.match(block,/clinica_confirmar_operacao_tiss/)
 assert.doesNotMatch(block,/fetchTiss\(|loadOperationalConfig\(/)
})
test('consulta clínica usa versão histórica e confere vínculo antes de chamar operadora',()=>{
 const block=source.split("if (action === 'consultar_status_protocolo')")[1].split("if (action === 'consultar_status_autorizacao')")[0]
 assert.match(block,/assertTissVersion\(clinicaLote\.versao_tiss\)/)
 assert.ok(block.indexOf('Conciliação informada não pertence')<block.indexOf('await fetchTiss'))
 assert.match(block,/versao_padrao: version/)
 assert.match(block,/alteracao_financeira: false/)
})
