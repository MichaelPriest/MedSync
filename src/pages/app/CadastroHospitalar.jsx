import { useEffect, useState } from 'react'
import { Building2, TableProperties, Plus, Trash2 } from 'lucide-react'
import { getPlanos, savePlanos, getTabelas, saveTabelas, uid } from '../../services/hospitalOpsStorage'

export default function CadastroHospitalar() {
  const [planos, setPlanos] = useState([])
  const [tabelas, setTabelas] = useState([])
  const [plano, setPlano] = useState({ nome: '', convenio: '' })
  const [tabela, setTabela] = useState({ descricao: '', vigencia: '' })

  useEffect(() => {
    setPlanos(getPlanos())
    setTabelas(getTabelas())
  }, [])

  const addPlano = (e) => {
    e.preventDefault()
    if (!plano.nome || !plano.convenio) return
    const lista = [{ id: uid('pln'), ...plano }, ...planos]
    setPlanos(lista)
    savePlanos(lista)
    setPlano({ nome: '', convenio: '' })
  }

  const addTabela = (e) => {
    e.preventDefault()
    if (!tabela.descricao || !tabela.vigencia) return
    const lista = [{ id: uid('tbl'), ...tabela }, ...tabelas]
    setTabelas(lista)
    saveTabelas(lista)
    setTabela({ descricao: '', vigencia: '' })
  }

  const delPlano = (id) => { const lista = planos.filter((p) => p.id !== id); setPlanos(lista); savePlanos(lista) }
  const delTabela = (id) => { const lista = tabelas.filter((t) => t.id !== id); setTabelas(lista); saveTabelas(lista) }

  return (
    <div className="p-6 bg-gray-50 min-h-screen grid lg:grid-cols-2 gap-5">
      <section className="bg-white border rounded-xl p-5 space-y-4">
        <h1 className="font-bold text-lg flex items-center gap-2"><Building2 className="w-5 h-5 text-blue-600" />Planos</h1>
        <form onSubmit={addPlano} className="grid grid-cols-3 gap-2">
          <input className="border rounded px-3 py-2" placeholder="Nome do plano" value={plano.nome} onChange={(e) => setPlano({ ...plano, nome: e.target.value })} />
          <input className="border rounded px-3 py-2" placeholder="Convênio" value={plano.convenio} onChange={(e) => setPlano({ ...plano, convenio: e.target.value })} />
          <button className="bg-blue-600 text-white rounded px-3 py-2 inline-flex items-center justify-center gap-1"><Plus className="w-4 h-4" />Adicionar</button>
        </form>
        {planos.map((p) => (
          <div key={p.id} className="border rounded p-2 flex items-center justify-between text-sm"><span>{p.nome} - {p.convenio}</span><button onClick={() => delPlano(p.id)} className="text-red-600"><Trash2 className="w-4 h-4" /></button></div>
        ))}
      </section>

      <section className="bg-white border rounded-xl p-5 space-y-4">
        <h1 className="font-bold text-lg flex items-center gap-2"><TableProperties className="w-5 h-5 text-blue-600" />Tabelas</h1>
        <form onSubmit={addTabela} className="grid grid-cols-3 gap-2">
          <input className="border rounded px-3 py-2" placeholder="Descrição" value={tabela.descricao} onChange={(e) => setTabela({ ...tabela, descricao: e.target.value })} />
          <input type="date" className="border rounded px-3 py-2" value={tabela.vigencia} onChange={(e) => setTabela({ ...tabela, vigencia: e.target.value })} />
          <button className="bg-blue-600 text-white rounded px-3 py-2 inline-flex items-center justify-center gap-1"><Plus className="w-4 h-4" />Adicionar</button>
        </form>
        {tabelas.map((t) => (
          <div key={t.id} className="border rounded p-2 flex items-center justify-between text-sm"><span>{t.descricao} - {new Date(t.vigencia).toLocaleDateString('pt-BR')}</span><button onClick={() => delTabela(t.id)} className="text-red-600"><Trash2 className="w-4 h-4" /></button></div>
        ))}
      </section>
    </div>
  )
}
