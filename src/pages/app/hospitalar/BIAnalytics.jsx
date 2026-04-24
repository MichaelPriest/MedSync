import { useEffect, useState } from 'react'
import HospitalarModuloBase from '../../../components/hospitalar/HospitalarModuloBase'
import { useTenant } from '../../../contexts/TenantContext'
import { tasy } from '../../../services/hospitalarKernelService'

export default function BIAnalytics() {
  const { tenantAtual } = useTenant()
  const [kpi, setKpi] = useState({ faturado: 0, contas: 0 })
  useEffect(() => {
    const load = async () => {
      if (!tenantAtual?.id) return
      const { data } = await tasy.indicador.kpi({ tenantId: tenantAtual.id })
      const faturado = (data || []).reduce((a, c) => a + Number(c.valor_bruto || 0), 0)
      setKpi({ faturado, contas: (data || []).length })
    }
    load()
  }, [tenantAtual?.id])

  return <div className="space-y-4"><HospitalarModuloBase etapa="financeiro" titulo="BI / Analytics" descricao="Indicadores em tempo real e apoio à decisão." comandos={['tasy.relatorio.gerar()','tasy.indicador.kpi()','tasy.dashboard.visualizar()']} /><div className="bg-white border rounded-2xl p-5 mx-6 mb-6 grid md:grid-cols-2 gap-3"><div className="border rounded p-3"><p className="text-sm text-gray-500">Contas</p><p className="text-2xl font-bold">{kpi.contas}</p></div><div className="border rounded p-3"><p className="text-sm text-gray-500">Faturado</p><p className="text-2xl font-bold">R$ {kpi.faturado.toFixed(2)}</p></div></div></div>
}
