import { useCallback, useEffect, useMemo, useState } from 'react'
import { Building2, Loader2, MapPin, Pencil, Plus, Search } from 'lucide-react'
import {
  ClinicFormField, ClinicFormGrid, ClinicFormHint, ClinicFormSection, ClinicMetricCard, ClinicPage, ClinicPageHeader, ClinicStatusBadge, clinicFieldClass, clinicPrimaryButtonClass, clinicSecondaryButtonClass
} from '../../../components/clinica/ClinicUI'
import { ClinicModal } from '../../../components/clinica/ClinicOverlay'
import ClinicCepInput from '../../../components/clinica/ClinicCepInput'
import ClinicDataTable from '../../../components/clinica/ClinicDataTable'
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
        <ClinicDataTable
          data={filtradas}
          loading={loading}
          loadingLabel="Carregando unidades..."
          emptyTitle="Nenhuma unidade"
          emptyDescription="Cadastre a primeira unidade assistencial."
          emptyIcon={Building2}
          minWidth="820px"
          pageSize={10}
          initialSort={{ key:'nome', direction:'asc' }}
          onRowClick={abrirEdicao}
          columns={[
            { key:'nome', header:'Unidade', cell:(u)=><div><p className="text-xs font-bold text-slate-900">{u.nome}</p><p className="text-[10px] text-slate-400">{u.logradouro || 'Endereço não informado'}</p></div> },
            { key:'cnes', header:'CNES', className:'text-xs font-semibold text-slate-700', cell:(u)=>u.cnes||'—' },
            { key:'cnpj', header:'CNPJ', className:'text-xs text-slate-600', cell:(u)=>u.cnpj||'—' },
            { key:'localizacao', header:'Localização', sortValue:(u)=>[u.cidade,u.uf].filter(Boolean).join(' '), className:'text-xs text-slate-600', cell:(u)=>[u.cidade,u.uf].filter(Boolean).join(' / ')||'—' },
            { key:'tiss', header:'TISS', sortValue:(u)=>/^\d{7}$/.test(u.cnes||'')?1:0, cell:(u)=><ClinicStatusBadge tone={/^\d{7}$/.test(u.cnes||'')?'emerald':'amber'}>{/^\d{7}$/.test(u.cnes||'')?'CNES OK':'CNES pendente'}</ClinicStatusBadge> },
            { key:'status', header:'Status', cell:(u)=><ClinicStatusBadge tone={u.status==='inativo'?'slate':'emerald'}>{u.status||'ativo'}</ClinicStatusBadge> },
            { key:'acoes', header:'Ações', sortable:false, headerClassName:'text-center', className:'text-center', cell:(u)=><button type="button" onClick={(event)=>{event.stopPropagation();abrirEdicao(u)}} className="inline-flex min-h-11 min-w-11 touch-manipulation items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-blue-200 hover:bg-blue-50 hover:text-[#0757f2]" title="Editar unidade"><Pencil className="h-4 w-4"/></button> },
          ]}
        />
      </section>

      <ClinicModal open={modal} onOpenChange={(open)=>{setModal(open);if(!open){setEditandoId(null);setForm(emptyForm)}}} title={editandoId ? "Editar unidade" : "Nova unidade"} description="Esse cadastro será compartilhado com os demais módulos do MedSync." size="xl"
        footer={<div className="flex justify-end gap-2"><button type="button" className={clinicSecondaryButtonClass} onClick={()=>setModal(false)}>Cancelar</button><button form="clinic-unit-form" type="submit" disabled={salvando} className={clinicPrimaryButtonClass}>{salvando?<Loader2 className="h-4 w-4 animate-spin"/>:<Plus className="h-4 w-4"/>}{editandoId ? 'Salvar alterações' : 'Salvar unidade'}</button></div>}>
        <form id="clinic-unit-form" onSubmit={salvar} className="space-y-4">
          <ClinicFormHint>
            Os dados desta unidade são compartilhados entre Clínica e Conciliação. Preencha CNES, CNPJ e contato para reduzir retrabalho no TISS.
          </ClinicFormHint>

          <ClinicFormSection title="Identificação da unidade" description="Dados usados na agenda, atendimento e faturamento TISS." icon={Building2} tone="blue">
            <ClinicFormGrid>
              <ClinicFormField label="Nome da unidade" required className="md:col-span-2">
                <input required autoFocus autoComplete="organization" className={clinicFieldClass} placeholder="Ex.: Unidade Tatuapé" value={form.nome} onChange={(e)=>setForm({...form,nome:e.target.value})}/>
              </ClinicFormField>
              <ClinicFormField label="CNPJ" hint="Use o CNPJ da unidade quando houver cadastro próprio.">
                <input inputMode="numeric" autoComplete="off" className={clinicFieldClass} placeholder="00.000.000/0000-00" value={form.cnpj} onChange={(e)=>setForm({...form,cnpj:e.target.value})}/>
              </ClinicFormField>
              <ClinicFormField label="CNES" hint={form.cnes && form.cnes.length !== 7 ? 'O CNES precisa ter 7 dígitos.' : 'Obrigatório para identificação do prestador em diversos fluxos TISS.'}>
                <input inputMode="numeric" maxLength={7} pattern="[0-9]{7}" className={clinicFieldClass} placeholder="7 dígitos" value={form.cnes} onChange={(e)=>setForm({...form,cnes:e.target.value.replace(/\D/g,'').slice(0,7)})}/>
              </ClinicFormField>
              <ClinicFormField label="Tipo de unidade">
                <select className={clinicFieldClass} value={form.tipo} onChange={(e)=>setForm({...form,tipo:e.target.value})}><option value="clinica">Clínica</option><option value="hospital">Hospital / unidade ambulatorial</option><option value="laboratorio">Laboratório</option><option value="consultorio">Consultório</option><option value="outro">Outro</option></select>
              </ClinicFormField>
              <ClinicFormField label="Status">
                <select className={clinicFieldClass} value={form.status} onChange={(e)=>setForm({...form,status:e.target.value})}><option value="ativo">Ativa</option><option value="inativo">Inativa</option></select>
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>

          <ClinicFormSection title="Endereço" description="O CEP pode preencher automaticamente os campos abaixo." icon={MapPin}>
            <ClinicFormGrid columns={4}>
              <ClinicFormField label="CEP">
                <ClinicCepInput value={form.cep} onChange={(cep)=>setForm((current)=>({...current,cep}))} onAddress={(address)=>setForm((current)=>({...current,cep:address.cep,logradouro:address.logradouro||current.logradouro,bairro:address.bairro||current.bairro,cidade:address.cidade||current.cidade,uf:address.uf||current.uf}))}/>
              </ClinicFormField>
              <ClinicFormField label="Logradouro" className="xl:col-span-2">
                <input autoComplete="street-address" className={clinicFieldClass} placeholder="Rua, avenida..." value={form.logradouro} onChange={(e)=>setForm({...form,logradouro:e.target.value})}/>
              </ClinicFormField>
              <ClinicFormField label="Número">
                <input autoComplete="address-line2" className={clinicFieldClass} placeholder="Número" value={form.numero} onChange={(e)=>setForm({...form,numero:e.target.value})}/>
              </ClinicFormField>
              <ClinicFormField label="Complemento">
                <input className={clinicFieldClass} placeholder="Sala, conjunto..." value={form.complemento} onChange={(e)=>setForm({...form,complemento:e.target.value})}/>
              </ClinicFormField>
              <ClinicFormField label="Bairro">
                <input className={clinicFieldClass} placeholder="Bairro" value={form.bairro} onChange={(e)=>setForm({...form,bairro:e.target.value})}/>
              </ClinicFormField>
              <ClinicFormField label="Cidade">
                <input autoComplete="address-level2" className={clinicFieldClass} placeholder="Cidade" value={form.cidade} onChange={(e)=>setForm({...form,cidade:e.target.value})}/>
              </ClinicFormField>
              <ClinicFormField label="UF">
                <input maxLength={2} autoComplete="address-level1" className={clinicFieldClass} placeholder="SP" value={form.uf} onChange={(e)=>setForm({...form,uf:e.target.value.replace(/[^a-z]/gi,'').slice(0,2).toUpperCase()})}/>
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>

          <ClinicFormSection title="Contato" description="Canais operacionais da unidade para recepção e faturamento.">
            <ClinicFormGrid>
              <ClinicFormField label="Telefone">
                <input type="tel" autoComplete="tel" className={clinicFieldClass} placeholder="(11) 0000-0000" value={form.telefone} onChange={(e)=>setForm({...form,telefone:e.target.value})}/>
              </ClinicFormField>
              <ClinicFormField label="E-mail">
                <input type="email" autoComplete="email" className={clinicFieldClass} placeholder="unidade@clinica.com.br" value={form.email} onChange={(e)=>setForm({...form,email:e.target.value})}/>
              </ClinicFormField>
            </ClinicFormGrid>
          </ClinicFormSection>
        </form>
      </ClinicModal>
    </ClinicPage>
  )
}
