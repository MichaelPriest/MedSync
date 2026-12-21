import test from 'node:test'
import assert from 'node:assert/strict'
import { validarPrazoInterno,classificarPrazoInterno,resumirPrazosInternos } from '../src/lib/clinica/auditoriaPrazoInterno.js'
const row=(id,prazo,estado='em_tratamento',status='rascunho',consultado=true)=>({guia:{id,status},tratamentoConsultado:consultado,tratamento:{prazo_ate:prazo,situacao:estado}})
const hoje='2026-12-21'
test('data-alvo opcional e data civil válida, inclusive ano bissexto',()=>{
 assert.equal(validarPrazoInterno(''),null);assert.equal(validarPrazoInterno('2028-02-29'),'2028-02-29')
 for(const d of ['2026-02-29','2026-04-31','invalid','2200-01-01','2026-12-21T00:00:00Z'])assert.throws(()=>validarPrazoInterno(d))
})
test('classifica prazo em dias corridos, mantendo revisado e guia fechada fora das pendências',()=>{
 assert.equal(classificarPrazoInterno(row('1','2026-12-20'),hoje),'vencido')
 assert.equal(classificarPrazoInterno(row('1',hoje),hoje),'hoje')
 assert.equal(classificarPrazoInterno(row('1','2026-12-24'),hoje),'proximo')
 assert.equal(classificarPrazoInterno(row('1','2026-12-25'),hoje),'no_prazo')
 assert.equal(classificarPrazoInterno(row('1','2026-12-20','revisado'),hoje),'revisado')
 assert.equal(classificarPrazoInterno(row('1','2026-12-20','pendente','enviada'),hoje),'fora')
 assert.equal(classificarPrazoInterno(row('1',null),hoje),'sem_prazo')
 assert.equal(classificarPrazoInterno(row('1',null,'pendente','rascunho',false),hoje),'indisponivel')
 assert.equal(classificarPrazoInterno(row('1','inválida'),hoje),'indisponivel')
})
test('contagem única por guia sem transformar consulta ausente em prazo vencido',()=>{
 const r=row('1','2026-12-20')
 const s=resumirPrazosInternos([r,r,row('2',null),row('3',null,'pendente','rascunho',false)],hoje)
 assert.equal(s.vencido,1);assert.equal(s.sem_prazo,1);assert.equal(s.indisponivel,1)
 assert.equal(Object.values(s).reduce((a,b)=>a+b,0),3)
})
