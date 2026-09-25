import { useEffect, useMemo, useState } from 'react'
import { BookOpen, FileCode2, Search, ShieldCheck, Table2 } from 'lucide-react'
import {
  ClinicEmptyState, ClinicLoading, ClinicMetricCard, ClinicPage, ClinicPageHeader,
  ClinicStatusBadge
} from '../../../components/clinica/ClinicUI'
import { ClinicTabs } from '../../../components/clinica/ClinicOverlay'
import { notify } from '../../../lib/notify'
import { listarDiariasTaxasTussClinica, listarGlosasAnsClinica } from '../../../services/clinicaCadastrosService'
import {
  TISS_VERSION_DEFINITIONS,
  TISS_VERSAO_PREFERENCIAL_ATUAL,
} from '../../../utils/tissVersionRegistry'

export default function TabelasClinica() {
  const [tab,setTab]=useState('versoes')
  const [busca,setBusca]=useState('')
  const [glosas,setGlosas]=useState([])
  const [diariasTaxas,setDiariasTaxas]=useState([])
  const [loading,setLoading]=useState(false)

  useEffect(()=>{
    if(!['glosas','diarias_taxas'].includes(tab))return
    let active=true
    setLoading(true)
    const timer=setTimeout(()=>{
      const request=tab==='glosas'
        ? listarGlosasAnsClinica({busca,limit:250})
        : listarDiariasTaxasTussClinica({busca,limit:1000})
      request
        .then((rows)=>{
          if(!active)return
          if(tab==='glosas')setGlosas(rows)
          else setDiariasTaxas(rows)
        })
        .catch((error)=>notify.error(error.message||'Falha ao carregar catálogo TISS.'))
        .finally(()=>active&&setLoading(false))
    },200)
    return()=>{active=false;clearTimeout(timer)}
  },[tab,busca])

  const xsdCount=useMemo(()=>new Set(TISS_VERSION_DEFINITIONS.flatMap((v)=>v.xsdFiles)).size,[])

  return <ClinicPage>
    <ClinicPageHeader title="Tabelas e Padrões TISS" description="Catálogo técnico da Clínica para versões de Comunicação, schemas XSD e tabelas auxiliares ANS." icon={Table2} eyebrow="Clínica › Tabelas TISS"/>

    <section className="grid gap-3 sm:grid-cols-3">
      <ClinicMetricCard label="Versões suportadas" value={TISS_VERSION_DEFINITIONS.length} hint="3.05.00 até 4.03.00" icon={FileCode2} tone="sky"/>
      <ClinicMetricCard label="XSDs catalogados" value={xsdCount} hint="artefatos efetivos por pacote" icon={ShieldCheck} tone="emerald"/>
      <ClinicMetricCard label="Versão preferencial" value={TISS_VERSAO_PREFERENCIAL_ATUAL} hint="Comunicação prestador-operadora" icon={BookOpen} tone="violet"/>
    </section>

    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_3px_16px_rgba(15,23,42,0.035)]">
      <div className="border-b border-slate-100 p-4">
        <ClinicTabs value={tab} onChange={setTab} items={[
          {value:'versoes',label:'Versões e XSD'},
          {value:'diarias_taxas',label:'Diárias e taxas TUSS'},
          {value:'glosas',label:'Glosas ANS'},
        ]}/>
      </div>

      {tab==='versoes'?(
        <div className="p-4">
          <div className="mb-4 rounded-xl border border-blue-100 bg-blue-50/60 p-4 text-xs leading-5 text-slate-600">
            <strong className="text-slate-900">Regra de compatibilidade:</strong> a versão do pacote de Comunicação não deve ser usada para montar nomes de XSD automaticamente. O MedSync mantém um mapa explícito pacote → schema/WSDL para cada versão.
          </div>
          <div className="space-y-3">
            {TISS_VERSION_DEFINITIONS.map((version)=>(
              <article key={version.version} className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2"><h3 className="text-sm font-extrabold text-slate-950">TISS Comunicação {version.version}</h3>{version.version===TISS_VERSAO_PREFERENCIAL_ATUAL&&<ClinicStatusBadge tone="emerald">Atual</ClinicStatusBadge>}</div>
                    <p className="mt-1 text-xs text-slate-500">Pacote ANS {version.ansCommunicationCode} · schema efetivo {version.schemaVersion}</p>
                  </div>
                  <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-600">{version.schemaToken}</span>
                </div>
                <div className="mt-3 grid gap-2 md:grid-cols-2">
                  {version.xsdFiles.map((file)=><div key={file} className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2"><FileCode2 className="h-3.5 w-3.5 text-[#0757f2]"/><code className="text-[10px] text-slate-600">{file}</code></div>)}
                </div>
              </article>
            ))}
          </div>
        </div>
      ):tab==='diarias_taxas'?(
        <div>
          <div className="border-b border-slate-100 p-4">
            <div className="mb-3 rounded-xl border border-amber-100 bg-amber-50/60 p-3 text-[11px] leading-5 text-slate-600">
              Catálogo TUSS de referência para diárias e taxas. A presença de códigos hospitalares na terminologia não habilita internação, leitos, UTI ou centro cirúrgico no MedSync Clínica.
            </div>
            <label className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 px-3"><Search className="h-4 w-4 text-slate-400"/><input value={busca} onChange={(e)=>setBusca(e.target.value)} placeholder="Buscar código ou descrição TUSS..." className="min-w-0 flex-1 bg-transparent text-xs outline-none"/></label>
          </div>
          {loading?<ClinicLoading label="Carregando diárias e taxas TUSS..."/>:diariasTaxas.length?(
            <div className="max-h-[620px] overflow-auto"><table className="w-full min-w-[760px] text-left">
              <thead className="sticky top-0 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-400"><tr><th className="px-4 py-3">Tabela</th><th className="px-3 py-3">Código</th><th className="px-3 py-3">Descrição</th><th className="px-3 py-3">Fonte</th></tr></thead>
              <tbody className="divide-y divide-slate-100">{diariasTaxas.map((item)=><tr key={item.id} className="hover:bg-blue-50/30"><td className="px-4 py-3"><ClinicStatusBadge tone="sky">{item.tabela_tuss}</ClinicStatusBadge></td><td className="px-3 py-3 text-xs font-bold text-slate-900">{item.codigo}</td><td className="px-3 py-3 text-xs text-slate-600">{item.descricao}</td><td className="px-3 py-3 text-[10px] text-slate-500">{item.fonte_documento||'Catálogo TUSS'}</td></tr>)}</tbody>
            </table></div>
          ):<ClinicEmptyState title="Nenhum código encontrado" description="Ajuste a busca no catálogo de diárias e taxas TUSS." icon={Table2}/>}
        </div>
      ):(
        <div>
          <div className="border-b border-slate-100 p-4"><label className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 px-3"><Search className="h-4 w-4 text-slate-400"/><input value={busca} onChange={(e)=>setBusca(e.target.value)} placeholder="Buscar código ou descrição de glosa..." className="min-w-0 flex-1 bg-transparent text-xs outline-none"/></label></div>
          {loading?<ClinicLoading label="Carregando tabela ANS..."/>:glosas.length?(
            <div className="max-h-[620px] overflow-auto"><table className="w-full min-w-[760px] text-left">
              <thead className="sticky top-0 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-400"><tr><th className="px-4 py-3">Código</th><th className="px-3 py-3">Descrição</th><th className="px-3 py-3">Início vigência</th><th className="px-3 py-3">Fim vigência</th></tr></thead>
              <tbody className="divide-y divide-slate-100">{glosas.map((g)=><tr key={g.id} className="hover:bg-blue-50/30"><td className="px-4 py-3 text-xs font-bold text-slate-900">{g.codigo}</td><td className="px-3 py-3 text-xs text-slate-600">{g.descricao}</td><td className="px-3 py-3 text-xs text-slate-500">{g.data_inicio_vigencia||'—'}</td><td className="px-3 py-3 text-xs text-slate-500">{g.data_fim_vigencia||'—'}</td></tr>)}</tbody>
            </table></div>
          ):<ClinicEmptyState title="Nenhum código encontrado" description="Ajuste a busca na tabela de glosas ANS." icon={Table2}/>}
        </div>
      )}
    </section>
  </ClinicPage>
}
