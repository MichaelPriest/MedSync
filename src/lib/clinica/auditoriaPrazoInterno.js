import { diaClinica } from './consultasClinica.js'
export const PRAZOS_INTERNOS={vencido:'Vencido',hoje:'Vence hoje',proximo:'Próximos 3 dias',no_prazo:'No prazo',sem_prazo:'Sem data-alvo',revisado:'Tratamento revisado',fora:'Guia fora das situações abertas',indisponivel:'Não consultado'}
const abertos=new Set(['rascunho','pendencia','pronta_envio'])
const dataValida=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&v>='2000-01-01'&&v<='2100-12-31'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v
export function validarPrazoInterno(v){
 if(v==null||v==='')return null
 if(!dataValida(v))throw new Error('Informe uma data-alvo válida entre 2000 e 2100.')
 return v
}
export function classificarPrazoInterno(r,hoje=diaClinica(new Date())){
 if(!abertos.has(r?.guia?.status))return 'fora'
 if(!r.tratamentoConsultado)return 'indisponivel'
 if(r.tratamento?.situacao==='revisado')return 'revisado'
 const prazo=r.tratamento?.prazo_ate
 if(!prazo)return 'sem_prazo'
 if(!dataValida(prazo)||!dataValida(hoje))return 'indisponivel'
 const dias=(Date.parse(prazo)-Date.parse(hoje))/86400000
 return dias<0?'vencido':dias===0?'hoje':dias<=3?'proximo':'no_prazo'
}
export function resumirPrazosInternos(registros,hoje=diaClinica(new Date())){
 const totais=Object.fromEntries(Object.keys(PRAZOS_INTERNOS).map(k=>[k,0])),ids=new Set()
 for(const r of registros){
   if(!r.guia?.id||ids.has(r.guia.id))continue
   ids.add(r.guia.id);totais[classificarPrazoInterno(r,hoje)]++
 }
 return totais
}
export const rotuloPrazoInterno=(r,hoje)=>PRAZOS_INTERNOS[classificarPrazoInterno(r,hoje)]
