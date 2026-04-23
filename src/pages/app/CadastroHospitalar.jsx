import { useEffect, useState } from 'react'
import { Building2, TableProperties, Plus, BadgeCheck } from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { useTenant } from '../../contexts/TenantContext'
import FluxoTissHeader from '../../components/hospitalar/FluxoTissHeader'

export default function CadastroHospitalar() {
  const { tenantAtual } = useTenant()
  const [convenios, setConvenios] = useState([])
  const [planos, setPlanos] = useState([])
  const [tabelas, setTabelas] = useState([])
  const [plano, setPlano] = useState({ convenioId: '', nome: '' })
  const [tabela, setTabela] = useState({ convenioId: '', descricao: '', vigencia: '' })

  const carregar = async () => {
    if (!tenantAtual?.id) return
    const [{ data: conv }, { data: pln }, { data: tbl }] = await Promise.all([
      supabase.from('convenios').select('id,nome').eq('tenant_id', tenantAtual.id).order('nome'),
      supabase.from('convenio_planos').select('id,nome,convenios(nome)').eq('tenant_id', tenantAtual.id).order('created_at', { ascending: false }),
      supabase.from('convenio_tabelas').select('id,descricao,vigencia_inicio,convenios(nome)').eq('tenant_id', tenantAtual.id).order('vigencia_inicio', { ascending: false })
    ])
    setConvenios(conv || [])
    setPlanos(pln || [])
    setTabelas(tbl || [])
  }

  useEffect(() => { carregar() }, [tenantAtual?.id])

  const addPlano = async (e) => {
    e.preventDefault()
    if (!tenantAtual?.id || !plano.nome || !plano.convenioId) return
    await supabase.from('convenio_planos').insert({ tenant_id: tenantAtual.id, convenio_id: plano.convenioId, nome: plano.nome })
    setPlano({ convenioId: '', nome: '' })
    carregar()
  }

  const addTabela = async (e) => {
    e.preventDefault()
    if (!tenantAtual?.id || !tabela.convenioId || !tabela.descricao || !tabela.vigencia) return
    await supabase.from('convenio_tabelas').insert({ tenant_id: tenantAtual.id, convenio_id: tabela.convenioId, descricao: tabela.descricao, vigencia_inicio: tabela.vigencia })
    setTabela({ convenioId: '', descricao: '', vigencia: '' })
    carregar()
  }

  return (
    <div className="p-6 bg-slate-50 min-h-screen space-y-5">
      <FluxoTissHeader etapa="cadastro" />
      <div className="grid lg:grid-cols-2 gap-5">
      <section className="bg-white rounded-2xl border p-5 shadow-sm space-y-4">
        <h1 className="font-bold text-lg flex items-center gap-2"><Building2 className="w-5 h-5 text-blue-600" />Planos por convênio</h1>
        <form onSubmit={addPlano} className="grid grid-cols-3 gap-2">
          <select className="border rounded-lg px-3 py-2" value={plano.convenioId} onChange={(e) => setPlano({ ...plano, convenioId: e.target.value })}><option value="">Convênio</option>{convenios.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
          <input className="border rounded-lg px-3 py-2" placeholder="Nome do plano" value={plano.nome} onChange={(e) => setPlano({ ...plano, nome: e.target.value })} />
          <button className="bg-blue-600 text-white rounded-lg px-3 py-2 inline-flex items-center justify-center gap-1"><Plus className="w-4 h-4" />Adicionar</button>
        </form>
        <div className="space-y-2">{planos.map((p) => <div key={p.id} className="border rounded-lg p-2 text-sm flex items-center justify-between"><span>{p.nome}</span><span className="text-gray-500">{p.convenios?.nome}</span></div>)}</div>
      </section>

      <section className="bg-white rounded-2xl border p-5 shadow-sm space-y-4">
        <h1 className="font-bold text-lg flex items-center gap-2"><TableProperties className="w-5 h-5 text-indigo-600" />Tabelas e vigências</h1>
        <form onSubmit={addTabela} className="grid grid-cols-4 gap-2">
          <select className="border rounded-lg px-3 py-2" value={tabela.convenioId} onChange={(e) => setTabela({ ...tabela, convenioId: e.target.value })}><option value="">Convênio</option>{convenios.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
          <input className="border rounded-lg px-3 py-2" placeholder="Descrição" value={tabela.descricao} onChange={(e) => setTabela({ ...tabela, descricao: e.target.value })} />
          <input type="date" className="border rounded-lg px-3 py-2" value={tabela.vigencia} onChange={(e) => setTabela({ ...tabela, vigencia: e.target.value })} />
          <button className="bg-indigo-600 text-white rounded-lg px-3 py-2 inline-flex items-center justify-center gap-1"><BadgeCheck className="w-4 h-4" />Salvar</button>
        </form>
        <div className="space-y-2">{tabelas.map((t) => <div key={t.id} className="border rounded-lg p-2 text-sm flex items-center justify-between"><span>{t.descricao}</span><span className="text-gray-500">{t.convenios?.nome} · {new Date(t.vigencia_inicio).toLocaleDateString('pt-BR')}</span></div>)}</div>
      </section>
      </div>
    </div>
  )
}
