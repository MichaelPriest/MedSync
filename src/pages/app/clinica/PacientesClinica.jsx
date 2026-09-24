import { useCallback, useEffect, useMemo, useState } from 'react'
import { CreditCard, Loader2, Plus, Search, ShieldCheck, UserRound } from 'lucide-react'
import ClinicaTissNav from '../../../components/clinica/ClinicaTissNav'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { supabase } from '../../../lib/supabase/client'
import { integracaoTissService } from '../../../services/integracaoTissService'
import { criarPacienteClinica, listarPacientesClinica } from '../../../services/clinicaTissRuntimeService'

const vazio = {
  nome: '', cpf: '', cns: '', dataNascimento: '', sexo: '', telefone: '', email: '',
  convenioId: '', numeroCarteira: '', plano: '', validadeCarteira: '',
}

export default function PacientesClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [pacientes, setPacientes] = useState([])
  const [convenios, setConvenios] = useState([])
  const [busca, setBusca] = useState('')
  const [form, setForm] = useState(vazio)
  const [loading, setLoading] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [checando, setChecando] = useState(null)

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      const [lista, conv] = await Promise.all([
        listarPacientesClinica({ tenantId: tenantAtual.id }),
        supabase.from('convenios').select('id,nome,registro_ans,codigo_ans').eq('tenant_id', tenantAtual.id).eq('status', 'ativo').order('nome'),
      ])
      setPacientes(lista)
      if (conv.error) throw conv.error
      setConvenios(conv.data || [])
    } catch (error) {
      notify.error(error.message || 'Não foi possível carregar os pacientes.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id])

  useEffect(() => { void carregar() }, [carregar])

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    if (!termo) return pacientes
    return pacientes.filter((p) => [p.nome, p.nome_social, p.cpf, p.cns].filter(Boolean).join(' ').toLowerCase().includes(termo))
  }, [pacientes, busca])

  const salvar = async (event) => {
    event.preventDefault()
    setSalvando(true)
    try {
      const convenio = convenios.find((item) => item.id === form.convenioId)
      await criarPacienteClinica({
        tenantId: tenantAtual.id,
        unidadeId: unidadeAtual?.id || null,
        paciente: form,
        beneficiario: form.convenioId && form.numeroCarteira ? {
          convenioId: form.convenioId,
          numeroCarteira: form.numeroCarteira,
          plano: form.plano,
          validadeCarteira: form.validadeCarteira,
          registroAns: convenio?.registro_ans || convenio?.codigo_ans || null,
        } : null,
      })
      notify.success('Paciente cadastrado.')
      setForm(vazio)
      await carregar()
    } catch (error) {
      notify.error(error.message || 'Falha ao cadastrar paciente.')
    } finally {
      setSalvando(false)
    }
  }

  const verificarElegibilidade = async (paciente, beneficio) => {
    setChecando(beneficio.id)
    try {
      const resposta = await integracaoTissService.verificarElegibilidade(
        beneficio.convenio_id,
        beneficio.numero_carteira,
        {
          unidade_id: unidadeAtual?.id || undefined,
          nome_beneficiario: paciente.nome,
        },
      )
      if (resposta?.elegivel) notify.success('Beneficiário elegível na operadora.')
      else notify.error(resposta?.motivo_negativa || resposta?.resposta || 'Operadora não confirmou elegibilidade.')
    } catch (error) {
      notify.error(error.message || 'Falha ao verificar elegibilidade TISS.')
    } finally {
      setChecando(null)
    }
  }

  return (
    <div className="min-h-full bg-slate-50 p-4 md:p-6">
      <div className="mx-auto max-w-7xl space-y-5">
        <ClinicaTissNav />
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900"><UserRound className="h-5 w-5 text-sky-600" />Pacientes e beneficiários</h1>
              <p className="mt-1 text-sm text-slate-500">Cadastro clínico com vínculo de convênio e carteirinha para uso no fluxo TISS.</p>
            </div>
          </div>
          <form onSubmit={salvar} className="grid gap-3 md:grid-cols-4">
            <input required className="rounded-xl border px-3 py-2" placeholder="Nome completo *" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
            <input className="rounded-xl border px-3 py-2" placeholder="CPF" value={form.cpf} onChange={(e) => setForm({ ...form, cpf: e.target.value })} />
            <input className="rounded-xl border px-3 py-2" placeholder="CNS" value={form.cns} onChange={(e) => setForm({ ...form, cns: e.target.value })} />
            <input type="date" className="rounded-xl border px-3 py-2" value={form.dataNascimento} onChange={(e) => setForm({ ...form, dataNascimento: e.target.value })} />
            <select className="rounded-xl border px-3 py-2" value={form.sexo} onChange={(e) => setForm({ ...form, sexo: e.target.value })}><option value="">Sexo</option><option value="F">Feminino</option><option value="M">Masculino</option><option value="I">Ignorado/outro</option></select>
            <input className="rounded-xl border px-3 py-2" placeholder="Telefone" value={form.telefone} onChange={(e) => setForm({ ...form, telefone: e.target.value })} />
            <input type="email" className="rounded-xl border px-3 py-2" placeholder="E-mail" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <select className="rounded-xl border px-3 py-2" value={form.convenioId} onChange={(e) => setForm({ ...form, convenioId: e.target.value })}><option value="">Convênio</option>{convenios.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
            <input className="rounded-xl border px-3 py-2" placeholder="Nº carteirinha" value={form.numeroCarteira} onChange={(e) => setForm({ ...form, numeroCarteira: e.target.value })} />
            <input className="rounded-xl border px-3 py-2" placeholder="Plano" value={form.plano} onChange={(e) => setForm({ ...form, plano: e.target.value })} />
            <input type="date" className="rounded-xl border px-3 py-2" value={form.validadeCarteira} onChange={(e) => setForm({ ...form, validadeCarteira: e.target.value })} />
            <button disabled={salvando} className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2 font-medium text-white hover:bg-sky-700 disabled:opacity-60">{salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}Cadastrar</button>
          </form>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2 rounded-xl border bg-slate-50 px-3">
            <Search className="h-4 w-4 text-slate-400" />
            <input className="w-full bg-transparent py-2 outline-none" placeholder="Buscar por nome, CPF ou CNS" value={busca} onChange={(e) => setBusca(e.target.value)} />
          </div>
          {loading ? <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-sky-600" /></div> : (
            <div className="space-y-3">
              {filtrados.map((p) => (
                <div key={p.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-col justify-between gap-3 md:flex-row md:items-start">
                    <div>
                      <p className="font-semibold text-slate-900">{p.nome}</p>
                      <p className="text-sm text-slate-500">{p.cpf || 'CPF não informado'} · {p.cns ? `CNS ${p.cns}` : 'CNS não informado'}</p>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">{p.status}</span>
                  </div>
                  <div className="mt-3 grid gap-2 md:grid-cols-2">
                    {(p.clinica_beneficiarios || []).map((b) => (
                      <div key={b.id} className="flex flex-col justify-between gap-3 rounded-xl bg-slate-50 p-3 sm:flex-row sm:items-center">
                        <div className="flex items-start gap-2">
                          <CreditCard className="mt-0.5 h-4 w-4 text-violet-600" />
                          <div><p className="text-sm font-medium">{b.convenios?.nome || 'Convênio'}</p><p className="text-xs text-slate-500">Carteira {b.numero_carteira}{b.plano ? ` · ${b.plano}` : ''}</p></div>
                        </div>
                        <button type="button" disabled={checando === b.id} onClick={() => verificarElegibilidade(p, b)} className="inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-60">
                          {checando === b.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}Verificar elegibilidade
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              {!filtrados.length && <p className="py-10 text-center text-sm text-slate-500">Nenhum paciente cadastrado.</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
