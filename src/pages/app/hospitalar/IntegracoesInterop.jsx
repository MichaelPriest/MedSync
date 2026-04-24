import { useEffect, useState } from 'react'
import HospitalarModuloBase from '../../../components/hospitalar/HospitalarModuloBase'
import { useTenant } from '../../../contexts/TenantContext'
import { tasy } from '../../../services/hospitalarKernelService'

export default function IntegracoesInterop() {
  const { tenantAtual } = useTenant()
  const [lotes, setLotes] = useState([])
  useEffect(() => {
    const load = async () => { if (!tenantAtual?.id) return; const { data } = await tasy.integracao.tiss({ tenantId: tenantAtual.id }); setLotes(data || []) }
    load()
  }, [tenantAtual?.id])
  return <div className="space-y-4"><HospitalarModuloBase etapa="lotes" titulo="Integrações / Interoperabilidade" descricao="Monitoramento das integrações TISS e conectividade externa." comandos={['tasy.integracao.hl7()','tasy.integracao.tiss()','tasy.integracao.api()']} /><div className="bg-white border rounded-2xl p-5 mx-6 mb-6"><h3 className="font-semibold mb-2">Lotes disponíveis para integração TISS</h3><div className="space-y-2">{lotes.map((l) => <div key={l.id} className="border rounded p-2 text-sm">{l.numero_lote} · {l.status}</div>)}</div></div></div>
}
