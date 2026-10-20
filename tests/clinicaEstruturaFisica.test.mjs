import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
const migration=fs.readFileSync(new URL('../supabase/migrations/20261020100000_clinica_estrutura_fisica.sql',import.meta.url),'utf8')
const page=fs.readFileSync(new URL('../src/pages/app/clinica/EstruturaFisicaClinica.jsx',import.meta.url),'utf8')
test('estrutura física possui prédio, andar, setor e sala com unidade e tenant',()=>{
 for(const table of ['clinica_predios','clinica_andares','clinica_setores_fisicos','clinica_salas']) assert.match(migration,new RegExp('create table if not exists public\\.'+table))
 assert.match(migration,/unidade_id uuid not null/)
 assert.match(migration,/tenant_id uuid not null/)
})
test('vínculos físicos são validados no banco e agenda aceita sala compatível',()=>{
 assert.match(migration,/clinica_validar_estrutura_fisica/)
 assert.match(migration,/p\.tenant_id=%I\.tenant_id/)
 assert.match(migration,/alter table public\.clinica_agenda add column if not exists sala_id/)
 assert.match(migration,/s\.unidade_id=new\.unidade_id and s\.ativo/)
})
test('alterações da estrutura geram auditoria e RLS',()=>{
 assert.match(migration,/clinica_estrutura_auditoria/)
 assert.match(migration,/clinica_auditar_estrutura_fisica/)
 assert.match(migration,/enable row level security/)
 assert.match(migration,/grant select on table public\.clinica_estrutura_auditoria to authenticated/)
})
test('interface permite cadastrar e editar os quatro níveis físicos',()=>{
 for(const term of ['Prédios e blocos','Andares','Setores','Salas e consultórios','Equipamentos','Acessível']) assert.ok(page.includes(term))
})
