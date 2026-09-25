import { useCallback, useEffect, useMemo, useState } from 'react'
import { Building2, Loader2, Plus, Search, ShieldCheck } from 'lucide-react'
import {
  ClinicEmptyState, ClinicLoading, ClinicMetricCard, ClinicPage, ClinicPageHeader,
  ClinicStatusBadge, clinicFieldClass, clinicPrimaryButtonClass, clinicSecondaryButtonClass
} from '../../../components/clinica/ClinicUI'
import { ClinicDrawer, ClinicModal } from '../../../components/clinica/ClinicOverlay'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { clinicSuccess } from '../../../lib/clinicFeedback'
import {
  listarConveniosClinica, listarUnidadesClinica, salvarConvenioClinica,
  vincularConvenioUnidadeClinica
} from '../../../services/clinicaCadastrosService'
import { integracaoTissService } from '../../../services/integracaoTissService'
import { obterDefinicaoVersaoTiss } from '../../../utils/tissVersionRegistry'

const emptyForm={nome:'',codigoAns:'',registroAns:'',cnpj:'',tipo:'operadora',status:'ativo',telefone:'',email:'',site:''}

export default function ConveniosClinica() {
  const { tenantAtual, unidadeAtual }=useTenant()
  const [rows,setRows]=useState([])
  const [unidades,setUnidades]=useState([])
  const [loading,setLoading]=useState(true)
  const [busca,setBusca]=useState('')
  const [modal,setModal]=useState(false)
  const [salvando,setSalvando]=useState(false)
  const [form,setForm]=useState(emptyForm)
  const [selecionado,setSelecionado]=useState(null)
  const [parametros,setParametros]=useState(null)
  const [paramLoading,setParamLoading]=useState(false)
  const [vinculo,setVinculo]=useState({unidadeId:'',codigoPrestador:''})

  const carregar=useCallback(async()=>{
    if(!tenantAtual?.id)return
    setLoading(true)
    try{
      const [c,u]=await Promise.all([
        listarConveniosClinica({tenantId:tenantAtual.id}),
        listarUnidadesClinica({tenantId:tenantAtual.id})
      ])
      setRows(c);setUnidades(u)
    }catch(error){notify.error(error.message||'Falha ao carregar convênios.')}
    finally{setLoading(false)}
  },[tenantAtual?.id])

  useEffect(()=>{void carregar()},[carregar])

  const filtrados=useMemo(()=>{
    const t=busca.trim().toLowerCase()
    return rows.filter((r)=>!t||[r.nome,r.codigo_ans,r.registro_ans,r.cnpj].filter(Boolean).join(' ').toLowerCase().includes(t))
  },[rows,busca])

  const abrirDetalhe=async(convenio)=>{
    setSelecionado(convenio);setParametros(null);setParamLoading(true)
    try{
      const data=await integracaoTissService.obterParametros(convenio.id,unidadeAtual?.id||null)
      setParametros(data||null)
    }catch{setParametros(null)}
    finally{setParamLoading(false)}
  }

  const salvar=async(event)=>{
    event.preventDefault();setSalvando(true)
    try{
      await salvarConvenioClinica({tenantId:tenantAtual.id,convenio:form})
      setModal(false);setForm(emptyForm);await carregar()
      await clinicSuccess('Convênio salvo!','O cadastro é compartilhado e já pode ser usado no fluxo clínico.')
    }catch(error){notify.error(error.message||'Falha ao salvar convênio.')}
    finally{setSalvando(false)}
  }

  const salvarVinculo=async()=>{
    if(!selecionado||!vinculo.unidadeId)return
    try{
      await vincularConvenioUnidadeClinica({tenantId:tenantAtual.id,convenioId:selecionado.id,unidadeId:vinculo.unidadeId,codigoPrestador:vinculo.codigoPrestador})
      setVinculo({unidadeId:'',codigoPrestador:''});await carregar()
      notify.success('Convênio vinculado à unidade.')
    }catch(error){notify.error(error.message||'Falha ao vincular unidade.')}
  }

  return <ClinicPage>
    <ClinicPageHeader title="Convênios da Clínica" description="Cadastros ANS, vínculos por unidade e parâmetros TISS usados no atendimento clínico." icon={ShieldCheck} eyebrow="Clínica › Convênios"
      actions={<button type="button" onClick={()=>{setForm(emptyForm);setModal(true)}} className={clinicPrimaryButtonClass}><Plus className="h-4 w-4"/>Novo convênio</button>}/>

    <section className="grid gap-3 sm:grid-cols-3">
      <ClinicMetricCard label="Convênios" value={rows.length} hint="cadastrados no tenant" icon={ShieldCheck} tone="sky"/>
      <ClinicMetricCard label="Prontos para TISS" value={rows.filter((r)=>/^\d{6}$/.test(r.registro_ans||'')).length} hint="registro ANS válido com 6 dígitos" icon={Building2} tone="emerald"/>
      <ClinicMetricCard label="Vínculos por unidade" value={rows.reduce((n,r)=>n+(r.unidades_vinculadas?.length||0),0)} hint="configurações prestador/unidade" icon={Building2} tone="violet"/>
    </section>

    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_3px_16px_rgba(15,23,42,0.035)]">
      <div className="border-b border-slate-100 p-4"><label className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 px-3"><Search className="h-4 w-4 text-slate-400"/><input value={busca} onChange={(e)=>setBusca(e.target.value)} placeholder="Buscar operadora, ANS ou CNPJ..." className="min-w-0 flex-1 bg-transparent text-xs outline-none"/></label></div>
      {loading?<ClinicLoading label="Carregando convênios..."/>:filtrados.length?(
        <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left">
          <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-400"><tr><th className="px-4 py-3">Operadora</th><th className="px-3 py-3">Registro ANS</th><th className="px-3 py-3">CNPJ</th><th className="px-3 py-3">Unidades</th><th className="px-3 py-3">Prontidão TISS</th><th className="px-3 py-3">Status</th></tr></thead>
          <tbody className="divide-y divide-slate-100">{filtrados.map((c)=><tr key={c.id} onClick={()=>void abrirDetalhe(c)} className="cursor-pointer hover:bg-blue-50/40">
            <td className="px-4 py-3"><p className="text-xs font-bold text-slate-900">{c.nome}</p><p className="text-[10px] text-slate-400">{c.tipo||'operadora'}</p></td>
            <td className="px-3 py-3 text-xs text-slate-600">{c.registro_ans||c.codigo_ans||'—'}</td>
            <td className="px-3 py-3 text-xs text-slate-600">{c.cnpj||'—'}</td>
            <td className="px-3 py-3 text-xs text-slate-600">{c.unidades_vinculadas?.length||0}</td>
            <td className="px-3 py-3"><ClinicStatusBadge tone={/^\d{6}$/.test(c.registro_ans||'')?'emerald':'amber'}>{/^\d{6}$/.test(c.registro_ans||'')?'ANS OK':'ANS pendente'}</ClinicStatusBadge></td>
            <td className="px-3 py-3"><ClinicStatusBadge tone={c.status==='inativo'?'slate':'emerald'}>{c.status||'ativo'}</ClinicStatusBadge></td>
          </tr>)}</tbody>
        </table></div>
      ):<ClinicEmptyState title="Nenhum convênio" description="Cadastre a primeira operadora para o fluxo TISS." icon={ShieldCheck}/>}
    </section>

    <ClinicDrawer open={Boolean(selecionado)} onOpenChange={(open)=>!open&&setSelecionado(null)} title="Convênio e TISS" description={selecionado?.nome||''} width="max-w-xl">
      {selecionado&&<div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-slate-200 p-3"><p className="text-[10px] text-slate-400">Registro ANS</p><p className="mt-1 text-xs font-bold text-slate-800">{selecionado.registro_ans||selecionado.codigo_ans||'—'}</p></div>
          <div className="rounded-lg border border-slate-200 p-3"><p className="text-[10px] text-slate-400">CNPJ</p><p className="mt-1 text-xs font-bold text-slate-800">{selecionado.cnpj||'—'}</p></div>
        </div>

        <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-4">
          <p className="text-sm font-bold text-slate-900">Integração TISS</p>
          {paramLoading?<div className="mt-3 flex items-center gap-2 text-xs text-slate-500"><Loader2 className="h-4 w-4 animate-spin"/>Consultando configuração segura...</div>:parametros?(()=>{
            const d=obterDefinicaoVersaoTiss(parametros.versao_padrao)
            return <div className="mt-3 grid gap-2 text-xs text-slate-600"><p><strong>Versão:</strong> {parametros.versao_padrao||'—'}</p><p><strong>Schema efetivo:</strong> {d?.schemaVersion||'—'}</p><p><strong>Ambiente:</strong> {parametros.integration_environment||parametros.ambiente||'—'}</p><p><strong>Provider:</strong> {parametros.integration_provider||parametros.provider||'—'}</p></div>
          })():<p className="mt-3 text-xs leading-5 text-slate-500">Ainda não há parâmetros TISS seguros disponíveis para esta combinação de operadora/unidade.</p>}
        </div>

        <div className="rounded-xl border border-slate-200 p-4">
          <p className="text-sm font-bold text-slate-900">Vincular unidade</p>
          <div className="mt-3 space-y-2">
            <select className={clinicFieldClass} value={vinculo.unidadeId} onChange={(e)=>setVinculo({...vinculo,unidadeId:e.target.value})}><option value="">Selecione a unidade</option>{unidades.map((u)=><option key={u.id} value={u.id}>{u.nome}</option>)}</select>
            <input className={clinicFieldClass} placeholder="Código do prestador na operadora" value={vinculo.codigoPrestador} onChange={(e)=>setVinculo({...vinculo,codigoPrestador:e.target.value})}/>
            <button type="button" onClick={salvarVinculo} className={clinicPrimaryButtonClass}>Salvar vínculo</button>
          </div>
        </div>
      </div>}
    </ClinicDrawer>

    <ClinicModal open={modal} onOpenChange={setModal} title="Novo convênio" description="Cadastro corporativo compartilhado; uso e navegação próprios da Clínica." size="xl"
      footer={<div className="flex justify-end gap-2"><button type="button" onClick={()=>setModal(false)} className={clinicSecondaryButtonClass}>Cancelar</button><button type="submit" form="clinic-convenio-form" disabled={salvando} className={clinicPrimaryButtonClass}>{salvando?<Loader2 className="h-4 w-4 animate-spin"/>:<Plus className="h-4 w-4"/>}Salvar convênio</button></div>}>
      <form id="clinic-convenio-form" onSubmit={salvar} className="grid gap-3 md:grid-cols-2">
        <input required className={`${clinicFieldClass} md:col-span-2`} placeholder="Nome da operadora *" value={form.nome} onChange={(e)=>setForm({...form,nome:e.target.value})}/>
        <input inputMode="numeric" maxLength={6} className={clinicFieldClass} placeholder="Registro ANS (6 dígitos)" value={form.registroAns} onChange={(e)=>setForm({...form,registroAns:e.target.value.replace(/\D/g,'').slice(0,6)})}/>
        <input className={clinicFieldClass} placeholder="Código ANS" value={form.codigoAns} onChange={(e)=>setForm({...form,codigoAns:e.target.value})}/>
        <input className={clinicFieldClass} placeholder="CNPJ" value={form.cnpj} onChange={(e)=>setForm({...form,cnpj:e.target.value})}/>
        <input className={clinicFieldClass} placeholder="Telefone" value={form.telefone} onChange={(e)=>setForm({...form,telefone:e.target.value})}/>
        <input type="email" className={clinicFieldClass} placeholder="E-mail" value={form.email} onChange={(e)=>setForm({...form,email:e.target.value})}/>
        <input className={clinicFieldClass} placeholder="Site" value={form.site} onChange={(e)=>setForm({...form,site:e.target.value})}/>
      </form>
    </ClinicModal>
  </ClinicPage>
}
