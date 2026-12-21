import { useEffect, useRef, useState } from 'react'
import { Download, ListChecks, Play, Square } from 'lucide-react'
import { clinicFieldClass, clinicSecondaryButtonClass } from './ClinicUI'
import { integracaoTissService } from '../../services/integracaoTissService'
import { criarMatrizLaboratorio, executarMatrizLaboratorio, ESTADOS_LABORATORIO, relatorioLaboratorio } from '../../utils/tissLaboratorioMatriz.js'

export default function ClinicTissMatrizLaboratorio({ labels, bloqueado, onBusyChange }) {
  const [versao,setVersao]=useState('todas')
  const [linhas,setLinhas]=useState([])
  const [busy,setBusy]=useState(false)
  const [aviso,setAviso]=useState('')
  const [iniciado,setIniciado]=useState(false)
  const execucao=useRef(0)
  const montado=useRef(false)
  useEffect(()=>{montado.current=true;return()=>{montado.current=false;execucao.current++}},[])
  const executar=async()=>{
    const id=++execucao.current
    const ativo=()=>montado.current&&execucao.current===id
    const inicial=criarMatrizLaboratorio(versao==='todas'?undefined:[versao])
    setLinhas(inicial);setIniciado(true);setAviso('');setBusy(true);onBusyChange(true)
    try {
      const resposta=await executarMatrizLaboratorio({
        linhas:inicial, ativo, atualizar:setLinhas,
        obterCapacidades:()=>integracaoTissService.obterCapacidades(null),
        simular:args=>integracaoTissService.simularWebserviceClinica(args),
      })
      if(!montado.current)return
      if(ativo()) {
        setLinhas(resposta.linhas)
        setAviso(resposta.erroCatalogo?'Não foi possível verificar o catálogo publicado. Nenhum resultado foi presumido.':'Conferência técnica concluída. A aceitação pela operadora não foi testada.')
      } else { setAviso('Execução interrompida. Os resultados concluídos foram mantidos.') }
    } finally {
      // The in-flight call is allowed to settle before another batch can start.
      if(montado.current){setBusy(false);onBusyChange(false)}
    }
  }
  const parar=()=>{execucao.current++;setAviso('Interrupção solicitada. Aguardando a consulta em andamento; resultados concluídos serão mantidos.')}
  const alterar=e=>{setVersao(e.target.value);setLinhas([]);setIniciado(false);setAviso('')}
  const baixar=()=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify(relatorioLaboratorio(linhas),null,2)],{type:'application/json'}))
    const a=document.createElement('a');a.href=url;a.download='medsync-tiss-pre-homologacao.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
  }
  const concluidas=linhas.filter(l=>l.estado!=='pendente').length
  const validadas=linhas.filter(l=>l.estado==='validado').length
  const alertas=linhas.filter(l=>['falha','resposta_invalida','catalogo_divergente','schema_indisponivel','manifesto_divergente'].includes(l.estado)).length
  return <section className="mt-5 space-y-3 border-t border-slate-200 pt-4">
    <div className="flex items-center gap-2"><ListChecks className="h-5 w-5 text-blue-600"/><h3 className="text-sm font-bold text-slate-900">Matriz de pré-homologação offline</h3></div>
    <p className="text-xs text-slate-600">Compara o catálogo publicado com o da interface e executa simulações sequenciais com dados fictícios. Não consulta operadoras, não envia documentos e não comprova homologação de endpoints.</p>
    <div className="flex flex-wrap items-end gap-2">
      <label className="text-xs font-semibold text-slate-600">Versões
        <select className={clinicFieldClass+' mt-1 block'} value={versao} onChange={alterar} disabled={busy||bloqueado}>
          <option value="todas">Todas as versões 4.x empacotadas</option>{['4.01.00','4.02.00','4.03.00'].map(v=><option key={v}>{v}</option>)}
        </select>
      </label>
      <button type="button" className={clinicSecondaryButtonClass} disabled={busy||bloqueado} onClick={()=>void executar()}><Play className="h-4 w-4"/>Executar matriz</button>
      {busy&&<button type="button" className={clinicSecondaryButtonClass} onClick={parar}><Square className="h-4 w-4"/>Interromper</button>}
      {iniciado&&!busy&&<button type="button" className={clinicSecondaryButtonClass} onClick={baixar}><Download className="h-4 w-4"/>Exportar relatório JSON</button>}
    </div>
    {iniciado&&<>
      <div role="status" className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700">
        <span>{concluidas}/{linhas.length} verificadas</span><span>{validadas} XMLs validados</span><span>{alertas} alertas</span>
      </div>
      <progress className="h-2 w-full" value={concluidas} max={linhas.length||1} aria-label="Progresso da matriz de pré-homologação"/>
      {aviso&&<p role="status" className="text-xs text-slate-600">{aviso}</p>}
      <div className="max-h-96 overflow-auto rounded-xl border border-slate-200">
        <table className="w-full text-left text-xs"><thead className="sticky top-0 bg-slate-50 text-slate-600"><tr><th className="p-2">Versão</th><th className="p-2">Serviço</th><th className="p-2">Resultado local</th></tr></thead>
          <tbody className="divide-y divide-slate-100">{linhas.map(l=><tr key={l.version+':'+l.service}>
            <td className="whitespace-nowrap p-2">{l.version}</td><td className="p-2">{labels[l.service]||l.service}</td><td className={'p-2 font-semibold '+(l.estado==='validado'?'text-emerald-700':l.estado==='pendente'||l.estado==='somente_xml'?'text-slate-600':'text-amber-700')}>{ESTADOS_LABORATORIO[l.estado]}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </>}
  </section>
}
