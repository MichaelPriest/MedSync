import { useEffect, useState } from 'react'
import { ClinicLoading, ClinicStatusBadge, clinicSecondaryButtonClass } from './ClinicUI'
import ClinicDataTable from './ClinicDataTable'
import { consultarLotesFechamentoClinica } from '../../services/clinicaFechamentoService'
import { montarWorkbookAuditoria } from '../../lib/clinica/auditoriaPreFaturamento.js'

const moeda=v=>v===null?'Não confirmado':v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const labels={historico:'Histórico / fora dos estados ativos',conferir:'A conferir',coerente:'Coerência numérica'}
export default function ConferenciaLotesFechamento({tenantId,unidadeId,pacienteId,competencia}){
  const [pedido,setPedido]=useState(0)
  const [res,setRes]=useState(null)
  const [erro,setErro]=useState('')
  const [exportando,setExportando]=useState(false)
  const loading=pedido>0&&res?.pedido!==pedido&&!erro
  const rows=res?.pedido===pedido?res.rows:null
  useEffect(()=>{
    if(!pedido||pacienteId)return
    let ativo=true
    consultarLotesFechamentoClinica({tenantId,unidadeId,competencia,ativo:()=>ativo})
      .then(rows=>{if(ativo&&rows)setRes({pedido,rows})})
      .catch(e=>{if(ativo)setErro(e.message||'Falha na conferência dos lotes.')})
    return()=>{ativo=false}
  },[pedido,tenantId,unidadeId,competencia,pacienteId])
  const exportar=async()=>{
    setExportando(true)
    try{
      const XLSX=await import('xlsx')
      XLSX.writeFile(montarWorkbookAuditoria(XLSX,{
        Lotes:[['Competência fiscal','Lote','Unidade','Convênio','Status','Conferência','Guias declaradas','Vínculos visíveis','Valor declarado (R$)','Valor dos vínculos (R$)','Observações'],...rows.map(r=>[competencia,r.numero,r.unidade,r.convenio,r.status,labels[r.situacao],r.quantidade,r.vinculos,r.valor,r.registrado,r.motivos.join('; ')])],
        Notas:[['Conferência consultiva','Não confirma XML transmitido, pagamento ou encerramento. Lotes históricos não são comparados aos itens atuais. Dados atuais visíveis ao usuário.']]
      }),'MedSync_Lotes_Competencia_'+competencia+'.xlsx')
    }catch(e){setErro(e.message||'Falha ao exportar.')}
    finally{setExportando(false)}
  }
  return <section className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-700">
    <h3 className="font-semibold">Conferência dos lotes por competência fiscal</h3>
    <p className="text-xs text-slate-500">Compara quantidade e valor declarado com os vínculos e, para lotes ativos, com guias e itens atuais. Independente dos filtros de origem e convênio. Não confirma XML ou pagamento.</p>
    {pacienteId?<p className="text-xs">Disponível no escopo da unidade ou organização, sem filtro de paciente.</p>:<>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={clinicSecondaryButtonClass} disabled={loading||!tenantId||!competencia} onClick={()=>{setErro('');setPedido(p=>p+1)}}>Conferir lotes</button>
        <button type="button" className={clinicSecondaryButtonClass} disabled={!rows?.length||loading||exportando} onClick={exportar}>Exportar lotes</button>
      </div>
      {loading&&<ClinicLoading label="Conferindo composição dos lotes..."/>}
      {erro&&<p role="alert" className="text-sm text-rose-700">{erro}</p>}
      {rows&&<><p className="text-sm">{rows.length} lote(s) · {rows.filter(r=>r.situacao==='conferir').length} ativo(s) a conferir · {rows.filter(r=>r.situacao==='coerente').length} com coerência numérica · {rows.filter(r=>r.situacao==='historico').length} histórico(s)</p>
        <ClinicDataTable data={rows} getRowId={r=>r.id} minWidth="960px" pageSize={10} emptyTitle="Nenhum lote visível na competência fiscal" columns={[
          {key:'numero',header:'Lote / status',cell:r=><div>{r.numero}<p className="text-xs">{r.status}</p></div>},
          {key:'convenio',header:'Convênio / unidade',cell:r=><div>{r.convenio}<p className="text-xs">{r.unidade}</p></div>},
          {key:'quantidade',header:'Guias / vínculos',cell:r=>String(r.quantidade??'—')+' / '+r.vinculos},
          {key:'valor',header:'Valor declarado',cell:r=>moeda(r.valor)},
          {key:'registrado',header:'Valor dos vínculos',cell:r=>moeda(r.registrado)},
          {key:'situacao',header:'Conferência',cell:r=><div><ClinicStatusBadge tone={r.situacao==='coerente'?'emerald':r.situacao==='conferir'?'amber':'slate'}>{labels[r.situacao]}</ClinicStatusBadge>{r.motivos.map(m=><p key={m} className="text-xs">{m}</p>)}</div>},
        ]}/>
      </>}
    </>}
  </section>
}
