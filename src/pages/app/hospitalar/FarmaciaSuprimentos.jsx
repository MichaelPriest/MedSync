import { useEffect, useState } from 'react'
import HospitalarModuloBase from '../../../components/hospitalar/HospitalarModuloBase'
import { useTenant } from '../../../contexts/TenantContext'
import { tasy } from '../../../services/hospitalarKernelService'

export default function FarmaciaSuprimentos() {
  const { tenantAtual } = useTenant()
  const [estoque, setEstoque] = useState([])
  const [item, setItem] = useState({ nome: '', lote: '', quantidade: '' })
  const carregar = async () => { if (!tenantAtual?.id) return; const { data } = await tasy.farmacia.controlar_estoque({ tenantId: tenantAtual.id }); setEstoque(data || []) }
  useEffect(() => { carregar() }, [tenantAtual?.id])
  const entrada = async () => { if (!tenantAtual?.id || !item.nome) return; await tasy.estoque.entrada({ payload: { tenant_id: tenantAtual.id, item: item.nome, quantidade: Number(item.quantidade || 0) } }); await tasy.farmacia.dispensar({ payload: { tenant_id: tenantAtual.id, item: item.nome, quantidade: 0 } }); carregar() }
  return <div className="space-y-4"><HospitalarModuloBase etapa="atendimento" titulo="Farmácia / Suprimentos" descricao="Controle de estoque, lotes e movimentações." comandos={['tasy.farmacia.controlar_estoque()','tasy.estoque.entrada()','tasy.estoque.saida()']} /><div className="bg-white border rounded-2xl p-5 mx-6 mb-6"><div className="grid md:grid-cols-4 gap-2"><input className="border rounded px-3 py-2" placeholder="Item" value={item.nome} onChange={(e) => setItem({ ...item, nome: e.target.value })} /><input className="border rounded px-3 py-2" placeholder="Lote" value={item.lote} onChange={(e) => setItem({ ...item, lote: e.target.value })} /><input type="number" className="border rounded px-3 py-2" placeholder="Quantidade" value={item.quantidade} onChange={(e) => setItem({ ...item, quantidade: e.target.value })} /><button className="bg-blue-600 text-white rounded px-3 py-2" onClick={entrada}>Registrar</button></div><div className="mt-3 space-y-2">{estoque.map((s) => <div key={s.id} className="border rounded p-2 text-sm">{s.item} · Lote {s.lote || '-'} · Qtd {s.quantidade || 0}</div>)}</div></div></div>
}
