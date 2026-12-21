import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { criarMatrizLaboratorio, conferirCatalogoLaboratorio, conferirSimulacaoLaboratorio, executarMatrizLaboratorio, relatorioLaboratorio } from '../src/utils/tissLaboratorioMatriz.js'
import { TISS_CLINICAL_VERSIONS, tissServiceMatrix } from '../supabase/functions/_shared/tissWebserviceCatalog.mjs'
const capacidades=()=>({webservices:TISS_CLINICAL_VERSIONS.map(version=>({version,services:tissServiceMatrix(version)}))})
const resposta=(linha)=>({validated:true,version:linha.version,servico:linha.service,modo_teste:true,transmitido:false,root:'tiss:'+linha.metadata.requestRoot,schema:'tissWebServicesV'+linha.version.replaceAll('.','_')+'.xsd',source_manifest_sha256:'a'.repeat(64),xml:'SECRET_RAW_XML'})
test('matriz: três versões, 36 combinações, 30 simuláveis; catálogo não equivale a transmissão',()=>{
 const m=criarMatrizLaboratorio()
 assert.equal(m.length,36)
 assert.equal(m.filter(l=>l.metadata.localGeneration).length,30)
 assert.equal(criarMatrizLaboratorio(['4.01.00']).length,12)
 assert.equal(criarMatrizLaboratorio(['3.05.00']).length,0)
 assert.equal(m.filter(l=>conferirCatalogoLaboratorio(l,capacidades())==='somente_xml').length,6)
})
test('matriz: catálogo ausente, versões duplicadas e discrepâncias de implementação bloqueiam simulação',()=>{
 const l=criarMatrizLaboratorio()[0]
 for(const campo of ['wsdl','requestRoot','responseRoot','localGeneration','transportImplemented','wsdlVerified','xsdPackaged']){
  const c=capacidades();c.webservices[0].services[l.service][campo]='divergente'
  assert.equal(conferirCatalogoLaboratorio(l,c),'catalogo_divergente')
 }
 const c=capacidades();c.webservices.push(c.webservices[0])
 assert.equal(conferirCatalogoLaboratorio(l,c),'catalogo_divergente')
 assert.equal(conferirCatalogoLaboratorio(l,null),'catalogo_divergente')
})
test('matriz: valida metadados do servidor estritamente, incluindo versão e ausência de transporte',()=>{
 const l=criarMatrizLaboratorio()[0]
 assert.equal(conferirSimulacaoLaboratorio(l,resposta(l)).estado,'validado')
 for(const [field,value] of Object.entries({validated:1,version:'4.03.00',servico:'outro',modo_teste:false,transmitido:true,root:'outraRaiz',schema:'outro.xsd',source_manifest_sha256:'invalid'})){
  assert.equal(conferirSimulacaoLaboratorio(l,{...resposta(l),[field]:value}).estado,'resposta_invalida',field)
 }
})
test('matriz: executa somente simulações disponíveis, sequencial, sem repetição ou exportação de XML',async()=>{
 const linhas=criarMatrizLaboratorio();const chamadas=[]
 let concorrencia=0
 const r=await executarMatrizLaboratorio({linhas,obterCapacidades:async()=>capacidades(),simular:async args=>{
   assert.equal(concorrencia++,0);chamadas.push(args)
   await new Promise(resolve=>setTimeout(resolve,1));concorrencia--
   const l=linhas.find(l=>l.version===args.versao&&l.service===args.servico)
   if(chamadas.length===2)throw new Error('SECRET_ERROR')
   return resposta(l)
 }})
 assert.equal(chamadas.length,30)
 assert.equal(r.linhas.filter(l=>l.estado==='validado').length,29)
 assert.equal(r.linhas.filter(l=>l.estado==='somente_xml').length,6)
 assert.equal(r.linhas.filter(l=>l.estado==='falha').length,1)
 const out=JSON.stringify(relatorioLaboratorio(r.linhas))
 assert.doesNotMatch(out,/SECRET|<tiss:/)
 assert.match(out,/Pré-homologação técnica offline/)
})
test('matriz: um manifesto diferente invalida a evidência da mesma versão, sem contaminar outras versões',async()=>{
 const linhas=criarMatrizLaboratorio();let n=0
 const r=await executarMatrizLaboratorio({linhas,obterCapacidades:async()=>capacidades(),simular:async args=>{
  const l=linhas.find(l=>l.version===args.versao&&l.service===args.servico)
  return {...resposta(l),source_manifest_sha256:(++n===2?'b':'a').repeat(64)}
 }})
 assert.equal(r.linhas.filter(l=>l.estado==='manifesto_divergente').length,10)
 assert.equal(r.linhas.filter(l=>l.estado==='validado').length,20)
})
test('matriz: parada descarta consulta em curso, mantém resultados anteriores e não inicia nova',async()=>{
 const linhas=criarMatrizLaboratorio();let ativo=true;let n=0
 const r=await executarMatrizLaboratorio({linhas,obterCapacidades:async()=>capacidades(),ativo:()=>ativo,simular:async args=>{
  const l=linhas.find(l=>l.version===args.versao&&l.service===args.servico)
  if(++n===2)ativo=false
  return resposta(l)
 }})
 assert.equal(n,2);assert.equal(r.interrompido,true)
 assert.equal(r.linhas.filter(l=>l.estado==='validado').length,1)
 assert.equal(r.linhas.filter(l=>l.estado==='pendente').length,35)
})
test('matriz: falha ao consultar catálogo não simula e não converte em aprovação',async()=>{
 const r=await executarMatrizLaboratorio({linhas:criarMatrizLaboratorio(),obterCapacidades:async()=>{throw Error('offline')},simular:()=>assert.fail('não simular')})
 assert.equal(r.erroCatalogo,true);assert.ok(r.linhas.every(l=>l.estado==='pendente'))
})
test('matriz: conectada ao laboratório existente e invoca apenas ações offline',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
 const panel=read('src/components/clinica/ClinicTissWebservicePanel.jsx')
 const batch=read('src/components/clinica/ClinicTissMatrizLaboratorio.jsx')
 assert.match(panel,/<ClinicTissMatrizLaboratorio/)
 assert.match(panel,/busy \|\| batchBusy/)
 assert.match(batch,/integracaoTissService\.obterCapacidades\(null\)/)
 assert.match(batch,/integracaoTissService\.simularWebserviceClinica/)
 assert.doesNotMatch(batch,/enviarServicoClinica|\.from\(|fetch\(/)
})
