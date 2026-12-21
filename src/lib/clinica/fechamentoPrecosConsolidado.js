// Blocos atômicos de leitura: cancelamento ou resposta incompleta não vira
// resultado parcial de um bloco nem crédito financeiro.
export const TAMANHO_BLOCO_PRECOS=100
const centavos=v=>v!=null&&String(v).trim()!==''&&Number.isFinite(Number(v))&&Number(v)>=0?Math.round(Number(v)*100):null
const chave=r=>JSON.stringify([r.guia.unidade_id,r.guia.convenio_id])
export const blocosPrecos=itens=>Array.from({length:Math.ceil(itens.length/TAMANHO_BLOCO_PRECOS)},(_,i)=>itens.slice(i*TAMANHO_BLOCO_PRECOS,(i+1)*TAMANHO_BLOCO_PRECOS))

export function validarBlocoPrecos(esperados,retorno){
 if(!Array.isArray(retorno)||retorno.length!==esperados.length)throw new Error('Resposta incompleta do bloco de preços.')
 const porId=new Map()
 for(const r of retorno){
   if(!r?.item?.id||porId.has(r.item.id))throw new Error('Resposta duplicada ou incompleta do bloco de preços.')
   porId.set(r.item.id,r)
 }
 return esperados.map(e=>{
   const r=porId.get(e.item.id)
   if(!r||r.guia?.id!==e.guia.id||r.guia?.tenant_id!==e.guia.tenant_id||r.guia?.unidade_id!==e.guia.unidade_id||r.guia?.convenio_id!==e.guia.convenio_id)throw new Error('Resposta fora do escopo do bloco de preços.')
   const cobrado=centavos(r.cobrado),referencia=centavos(r.esperado)
   const comparavel=['igual','divergente'].includes(r.situacao)&&cobrado!==null&&referencia!==null
   return {...e,cobrado:comparavel?cobrado/100:null,esperado:comparavel?referencia/100:null,
     situacao:comparavel?cobrado===referencia?'igual':'divergente':'inconclusivo',
     tabela:comparavel?r.tabela||'':null,motivo:comparavel?'':r.motivo||'Referência não confirmada.'}
 })
}

// Consulta um bloco por vez; o serviço limita cada bloco a três chamadas
// simultâneas. O callback recebe somente blocos íntegros, permitindo retomar.
export async function executarBlocosPrecos({blocos,indices,consultar,ativo,aoConcluir}){
 for(const i of [...new Set(indices)]){
   if(!ativo())return
   if(!Number.isInteger(i)||!blocos[i]?.length)throw new Error('Bloco de preços inválido.')
   const retorno=await consultar(blocos[i],ativo)
   if(!ativo())return
   aoConcluir(i,validarBlocoPrecos(blocos[i],retorno))
 }
}
const novo=()=>({itens:0,consultados:0,comparados:0,inconclusivos:0,divergentes:0,cobrado:0,referencia:0,abaixo:0,acima:0})
const formatar=r=>({...r,pendentes:r.itens-r.consultados,cobrado:r.cobrado/100,referencia:r.referencia/100,abaixo:r.abaixo/100,acima:r.acima/100})
function acumular(r,resultado){
 r.itens++
 if(!resultado)return
 r.consultados++
 const c=centavos(resultado.cobrado),e=centavos(resultado.esperado)
 if(resultado.situacao==='inconclusivo'||c===null||e===null){r.inconclusivos++;return}
 r.comparados++;r.cobrado+=c;r.referencia+=e
 if(c!==e)r.divergentes++
 r.abaixo+=Math.max(0,e-c);r.acima+=Math.max(0,c-e)
}
export function consolidarBlocosPrecos(itens,resultados){
 const porId=new Map()
 for(const r of Object.values(resultados).flat())if(r?.item?.id)porId.set(r.item.id,r)
 const total=novo(),grupos=new Map(),linhas=[]
 for(const e of itens){
   const r=porId.get(e.item.id),k=chave(e)
   if(!grupos.has(k))grupos.set(k,{id:k,unidade:e.unidade,convenio:e.convenio,...novo()})
   acumular(total,r);acumular(grupos.get(k),r)
   linhas.push(r||{...e,situacao:'nao_consultado'})
 }
 return {total:formatar(total),grupos:[...grupos.values()].map(formatar),linhas}
}
