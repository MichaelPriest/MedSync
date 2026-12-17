import test from 'node:test'
import assert from 'node:assert/strict'
import { inputAuditoriaGlosa, referenciaContratual } from '../src/utils/auditoriaGlosaContrato.js'

const vigencia = { vigencia_inicio:'2025-06-10', vigencia_fim:null }
const tabela = { id:'t', nome:'Anexo V', status:'ativo', tipo:'PROPRIA', metodo_calculo:'valor_direto', ...vigencia, clinica_regras_precificacao:[] }
const contrato = { id:'c', nome:'Bradesco Tatuapé', convenio_id:'br', unidade_id:'tat', status:'ativo', ...vigencia, clinica_regras_precificacao:[], clinica_contrato_tabelas_precificacao:[{tabela_id:'t', escopo_categoria:'todos', ajuste_percentual:0, ...vigencia, clinica_tabelas_precificacao:tabela}] }
const mapping = { tabela_tuss:0, codigo_tuss:'84250895', ativo:true, ...vigencia }
const item = { id:'i', tabela_id:'t', codigo_origem:'84250895', ativo:true, categoria:'procedimento', valor_base:160, multiplicador_padrao:1, clinica_tabela_depara_tuss:[mapping] }
const conc = { convenio_id:'br', unidade_id:'tat' }
const glosa = { id:'g', valor:160, codigo_glosa:'1705', data_identificacao:'2026-12-17', metadata:{ codigo_procedimento:'0084250895', codigo_tabela:'00', valor_informado:160, valor_liberado:0, descricao_procedimento:'Psicologia' } }
const complete = inputAuditoriaGlosa({...glosa,metadata:{...glosa.metadata,data_realizacao:'2026-07-03',quantidade_executada:1,valores_demonstrativo_confirmados:true}},'2026-07-01')
const cmp = (input=complete, contracts=[contrato], items=[item]) => referenciaContratual(input,conc,contracts,items)
test('preserves original lot: reference only without real date and quantity', () => {
 const input = inputAuditoriaGlosa(glosa,'2026-07-01')
 assert.equal(input.dataRealizacao,null)
 assert.equal(cmp(input,[contrato],[{...item,clinica_tabela_depara_tuss:[]}]).status,'referencia')
 assert.equal(cmp(input).valorUnitario,160)
 assert.equal(cmp(input).valorContratado,undefined)
})
test('compares amounts by exact mapping and date', () => {
 const r = cmp()
 assert.equal(r.status,'comparado'); assert.equal(r.valorContratado,160);assert.equal(r.diferenca,0)
 assert.match(r.motivo,/Revisar glosa/)
})
test('quantity and overcharge correctly applied', () => {
 const r = cmp({...complete,quantidade:2,informado:360,liberado:320})
 assert.equal(r.valorContratado,320);assert.equal(r.diferenca,40)
})
test('code without explicit mapping is indicative only', () => {
 assert.equal(cmp(complete,[contrato],[{...item,clinica_tabela_depara_tuss:[]}]).status,'referencia')
})
test('never matches other unit, other convenio, expired or ambiguous contract', () => {
 assert.equal(cmp(complete,[{...contrato,unidade_id:'san'}]).status,'sem_referencia')
 assert.equal(cmp(complete,[{...contrato,convenio_id:'other'}]).status,'sem_referencia')
 assert.equal(cmp(complete,[{...contrato,vigencia_fim:'2026-06-30'}]).status,'sem_referencia')
 assert.equal(cmp(complete,[contrato,{...contrato,id:'c2'}]).status,'sem_referencia')
})
test('missing XML amounts or additional pricing rules are not definitive', () => {
 assert.equal(cmp({...complete,valoresConfirmados:false}).status,'referencia')
 assert.equal(cmp(complete,[{...contrato,clinica_regras_precificacao:[{ativo:true}]}]).status,'sem_referencia')
 assert.match(cmp({...complete,codigoGlosa:'1006'}).motivo,/motivo da glosa requer análise própria/)
})
