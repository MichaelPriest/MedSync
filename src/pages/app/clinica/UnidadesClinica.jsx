import { useCallback, useEffect, useMemo, useState } from 'react'
import { Building2, Loader2, MapPin, Pencil, Plus, Search } from 'lucide-react'
import {
  ClinicEmptyState, ClinicLoading, ClinicMetricCard, ClinicPage, ClinicPageHeader,
  ClinicStatusBadge, clinicFieldClass, clinicPrimaryButtonClass, clinicSecondaryButtonClass
} from '../../../components/clinica/ClinicUI'
import { ClinicModal } from '../../../components/clinica/ClinicOverlay'
import ClinicCepInput from '../../../components/clinica/ClinicCepInput'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { clinicSuccess } from '../../../lib/clinicFeedback'
import { listarUnidadesClinica, salvarUnidadeClinica } from '../../../services/clinicaCadastrosService'

const emptyForm = {
  nome:'', cnpj:'', cnes:'', tipo:'clinica', cep:'', logradouro:'', numero:'',
  complemento:'', bairro:'', cidade:'', uf:'', telefone:'', email:'', status:'ativo'
}

export default function UnidadesClinica() {
  const { tenantAtual } = useTenant()
  const [rows,setRows] = useState([])
  const [loading,setLoading] = useState(true)
  const [busca,setBusca] = useState('')
  const [modal,setModal] = useState(false)
  const [salvando,setSalvando] = useState(false)
  const [form,setForm] = useState(emptyForm)
  const [editandoId,setEditandoId] = useState(null)

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try { setRows(await listarUnidadesClinica({ tenantId:tenantAtual.id })) }
    catch (error) { notify.error(error.message || 'Falha ao carregar unidades.') }
    finally { setLoading(false) }
  },[tenantAtual?.id])

  useEffect(() => { void carregar() },[carregar])

  const filtradas = useMemo(() => {
    const t=busca.trim().toLowerCase()
    return rows.filter((row)=>!t || [row.nome,row.cnpj,row.cidade,row.uf].filter(Boolean).join(' ').toLowerCase().includes(t))
  },[rows,busca])

  const abrirNova = () => {
    setEditandoId(null)
    setForm(emptyForm)
    setModal(true)
  }

  const abrirEdicao = (unidade) => {
    setEditandoId(unidade.id)
    setForm({
      id: unidade.id,
      nome: unidade.nome || '',
      cnpj: unidade.cnpj || '',
      cnes: unidade.cnes || '',
      tipo: unidade.tipo || 'clinica',
      cep: unidade.cep || '',
      logradouro: unidade.logradouro || '',
      numero: unidade.numero || '',
      complemento: unidade.complemento || '',
      bairro: unidade.bairro || '',
      cidade: unidade.cidade || '',
      uf: unidade.uf || '',
      telefone: unidade.telefone || '',
      email: unidade.email || '',
      status: unidade.status || 'ativo',
    })
    setModal(true)
  }

  const salvar = async (event) => {
    event.preventDefault()
    setSalvando(true)
    try {
      await salvarUnidadeClinica({ tenantId:tenantAtual.id, unidade:form })
      setModal(false); setForm(emptyForm); setEditandoId(null); await carregar()
      await clinicSuccess(editandoId ? 'Unidade atualizada!' : 'Unidade salva!','O cadastro é compartilhado entre Clínica e Conciliação.')
    } catch(error) { notify.error(error.message || 'Falha ao salvar unidade.') }
    finally { setSalvando(false) }
  }

  return (
    <ClinicPage>
      <ClinicPageHeader title="Unidades da Clínica" description="Gerencie as unidades assistenciais usando o mesmo cadastro corporativo do MedSync." icon={Building2} eyebrow="Clínica › Unidades"
        actions={<button type="button" onClick={abrirNova} className={clinicPrimaryButtonClass}><Plus className="h-4 w-4"/>Nova unidade</button>} />

      <section className="grid gap-3 sm:grid-cols-3">
        <ClinicMetricCard label="Unidades" value={rows.length} hint="cadastradas no tenant" icon={Building2} tone="sky"/>
        <ClinicMetricCard label="Ativas" value={rows.filter((r)=>r.status!=='inativo').length} hint="disponíveis na Clínica" icon={MapPin} tone="emerald"/>
        <ClinicMetricCard label="Prontas para TISS" value={rows.filter((r)=>/^\d{7}$/.test(r.cnes||'')).length} hint="CNES válido com 7 dígitos" icon={Building2} tone="violet"/>
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_3px_16px_rgba(15,23,42,0.035)]">
        <div className="border-b border-slate-100 p-4">
          <label className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 px-3"><Search className="h-4 w-4 text-slate-400"/><input value={busca} onChange={(e)=>setBusca(e.target.value)} placeholder="Buscar unidade, CNPJ ou cidade..." className="min-w-0 flex-1 bg-transparent text-xs outline-none"/></label>
        </div>
        {loading ? <ClinicLoading label="Carregando unidades..."/> : filtradas.length ? (
          <div className="overflow-x-auto"><table className="w-full min-w-[820px] text-left">
            <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-400"><tr><th className="px-4 py-3">Unidade</th><th className="px-3 py-3">CNES</th><th className="px-3 py-3">CNPJ</th><th className="px-3 py-3">Localização</th><th className="px-3 py-3">TISS</th><th className="px-3 py-3">Status</th><th className="px-3 py-3 text-center">Ações</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{filtradas.map((u)=><tr key={u.id} className="hover:bg-blue-50/40">
              <td className="px-4 py-3"><p className="text-xs font-bold text-slate-900">{u.nome}</p><p className="text-[10px] text-slate-400">{u.logradouro || 'Endereço não informado'}</p></td>
              <td className="px-3 py-3 text-xs font-semibold text-slate-700">{u.cnes || '—'}</td>
              <td className="px-3 py-3 text-xs text-slate-600">{u.cnpj || '—'}</td>
              <td className="px-3 py-3 text-xs text-slate-600">{[u.cidade,u.uf].filter(Boolean).join(' / ') || '—'}</td>
              <td className="px-3 py-3"><ClinicStatusBadge tone={/^\d{7}$/.test(u.cnes||'')?'emerald':'amber'}>{/^\d{7}$/.test(u.cnes||'')?'CNES OK':'CNES pendente'}</ClinicStatusBadge></td>
              <td className="px-3 py-3"><ClinicStatusBadge tone={u.status==='inativo'?'slate':'emerald'}>{u.status || 'ativo'}</ClinicStatusBadge></td>
              <td className="px-3 py-3 text-center"><button type="button" onClick={()=>abrirEdicao(u)} className="inline-flex min-h-11 min-w-11 touch-manipulation items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-blue-200 hover:bg-blue-50 hover:text-[#0757f2]" title="Editar unidade"><Pencil className="h-4 w-4"/></button></td>
            </tr>)}</tbody>
          </table></div>
        ) : <ClinicEmptyState title="Nenhuma unidade" description="Cadastre a primeira unidade assistencial." icon={Building2}/>}
      </section>

      <ClinicModal open={modal} onOpenChange={(open)=>{setModal(open);if(!open){setEditandoId(null);setForm(emptyForm)}}} title={editandoId ? "Editar unidade" : "Nova unidade"} description="Esse cadastro será compartilhado com os demais módulos do MedSync." size="xl"
        footer={<div className="flex justify-end gap-2"><button type="button" className={clinicSecondaryButtonClass} onClick={()=>setModal(false)}>Cancelar</button><button form="clinic-unit-form" type="submit" disabled={salvando} className={clinicPrimaryButtonClass}>{salvando?<Loader2 className="h-4 w-4 animate-spin"/>:<Plus className="h-4 w-4"/>}{editandoId ? 'Salvar alterações' : 'Salvar unidade'}</button></div>}>
        <form id="clinic-unit-form" onSubmit={salvar} className="grid gap-3 md:grid-cols-2">
          <input required className={`${clinicFieldClass} md:col-span-2`} placeholder="Nome da unidade *" value={form.nome} onChange={(e)=>setForm({...form,nome:e.target.value})}/>
          <input className={clinicFieldClass} placeholder="CNPJ" value={form.cnpj} onChange={(e)=>setForm({...form,cnpj:e.target.value})}/>
          <input inputMode="numeric" maxLength={7} className={clinicFieldClass} placeholder="CNES (7 dígitos)" value={form.cnes} onChange={(e)=>setForm({...form,cnes:e.target.value.replace(/\D/g,'').slice(0,7)})}/>
          <select className={clinicFieldClass} value={form.tipo} onChange={(e)=>setForm({...form,tipo:e.target.value})}><option value="clinica">Clínica</option><option value="hospital">Hospital</option><option value="laboratorio">Laboratório</option><option value="consultorio">Consultório</option><option value="outro">Outro</option></select>
          <ClinicCepInput value={form.cep} onChange={(cep)=>setForm((current)=>({...current,cep}))} onAddress={(address)=>setForm((current)=>({...current,cep:address.cep,logradouro:address.logradouro||current.logradouro,bairro:address.bairro||current.bairro,cidade:address.cidade||current.cidade,uf:address.uf||current.uf}))}/>
          <input className={clinicFieldClass} placeholder="Logradouro" value={form.logradouro} onChange={(e)=>setForm({...form,logradouro:e.target.value})}/>
          <input className={clinicFieldClass} placeholder="Número" value={form.numero} onChange={(e)=>setForm({...form,numero:e.target.value})}/>
          <input className={clinicFieldClass} placeholder="Complemento" value={form.complemento} onChange={(e)=>setForm({...form,complemento:e.target.value})}/>
          <input className={clinicFieldClass} placeholder="Bairro" value={form.bairro} onChange={(e)=>setForm({...form,bairro:e.target.value})}/>
          <input className={clinicFieldClass} placeholder="Cidade" value={form.cidade} onChange={(e)=>setForm({...form,cidade:e.target.value})}/>
          <input maxLength={2} className={clinicFieldClass} placeholder="UF" value={form.uf} onChange={(e)=>setForm({...form,uf:e.target.value.toUpperCase()})}/>
          <input className={clinicFieldClass} placeholder="Telefone" value={form.telefone} onChange={(e)=>setForm({...form,telefone:e.target.value})}/>
          <input type="email" className={clinicFieldClass} placeholder="E-mail" value={form.email} onChange={(e)=>setForm({...form,email:e.target.value})}/>
          <select className={clinicFieldClass} value={form.status} onChange={(e)=>setForm({...form,status:e.target.value})}><option value="ativo">Ativa</option><option value="inativo">Inativa</option></select>
        </form>
      </ClinicModal>
    </ClinicPage>
  )
}
