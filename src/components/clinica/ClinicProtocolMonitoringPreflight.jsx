import { useEffect,useRef,useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { clinicSecondaryButtonClass } from './ClinicUI'
import { integracaoTissService } from '../../services/integracaoTissService'

export default function ClinicProtocolMonitoringPreflight({lote}) {
 const [busy,setBusy]=useState(false),[result,setResult]=useState(null),[error,setError]=useState(false)
 const current=useRef(0)
 useEffect(()=>()=>{current.current++},[])
 const run=async()=>{
   const id=++current.current
   setBusy(true);setResult(null);setError(false)
   try{
     const data=await integracaoTissService.diagnosticarMonitoramentoLoteClinica(lote)
     if(current.current!==id)return
     if(data?.modo!=='diagnostico_local'||typeof data.apto_tecnicamente!=='boolean'||data.monitoramento_habilitado!==false||data.transmitido!==false||data.alteracao_financeira!==false||typeof data.mensagem!=='string')throw new Error('Resposta incompatível')
     setResult(data)
   }catch{if(current.current===id)setError(true)}
   finally{if(current.current===id)setBusy(false)}
 }
 return <div className="mt-3 space-y-2 rounded-lg border border-slate-200 bg-white p-3">
   <p className="text-xs font-bold text-slate-800">Preparação do monitoramento de protocolo</p>
   <p className="text-[11px] text-slate-600">Conferência local do recibo, versão histórica e configuração do lote, sem chamada à operadora. O agendamento ainda não está habilitado.</p>
   <button type="button" className={clinicSecondaryButtonClass} disabled={busy||!lote.unidade_id||!lote.convenio_id} onClick={()=>void run()}><ShieldCheck className="h-4 w-4"/>{busy?'Conferindo…':'Verificar pré-requisitos'}</button>
   {error&&<p role="alert" className="text-xs text-amber-700">Diagnóstico indisponível. Confira a publicação do serviço e tente novamente.</p>}
   {result&&<div role="status" className={'rounded-lg border p-2 text-xs '+(result.apto_tecnicamente?'border-emerald-200 bg-emerald-50 text-emerald-800':'border-amber-200 bg-amber-50 text-amber-900')}>
     <strong>{result.apto_tecnicamente?'Pré-requisitos locais atendidos':'Requer conferência ou fora da fila'}</strong><p className="mt-1">{result.mensagem}</p><p className="mt-1">Sem transmissão, agendamento ou alteração financeira.</p>
   </div>}
 </div>
}
