import { useMemo, useState } from 'react'
import { Search, Users, ClipboardList, DollarSign, AlertCircle, Activity } from 'lucide-react'

const moeda = (valor) => `R$ ${(Number(valor) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
const dataBR = (valor) => {
  if (!valor) return 'N/A'
  const data = new Date(String(valor).includes('T') ? valor : `${valor}T00:00:00`)
  return Number.isNaN(data.getTime()) ? 'N/A' : data.toLocaleDateString('pt-BR')
}

const Card = ({ titulo, valor, icon: _Icon }) => (
  <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
    <div className="flex items-center justify-between gap-3">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-gray-500">{titulo}</p>
        <p className="mt-1 text-xl font-bold text-gray-900">{valor}</p>
      </div>
      <div className="rounded-lg bg-gray-50 p-2"><Icon className="h-5 w-5 text-gray-600" /></div>
    </div>
  </div>
)

export default function RelatorioAtendimentosBeneficiario({ data }) {
  const [busca, setBusca] = useState('')
  const atendimentos = data?.atendimentos || []
  const totais = data?.totais || {}

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    if (!termo) return atendimentos
    return atendimentos.filter(item => [
      item.carteira,
      item.beneficiario,
      item.numeroGuiaPrestador,
      item.numeroGuiaOperadora,
      item.senha,
      item.lote,
      item.protocolo,
      item.procedimento,
      item.convenio,
      item.unidade
    ].some(valor => String(valor || '').toLowerCase().includes(termo)))
  }, [atendimentos, busca])

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Relatório por Atendimento / Beneficiário</h2>
        <p className="mt-1 text-sm text-gray-500">Histórico longitudinal completo agrupado pela carteira do beneficiário.</p>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-6">
        <Card titulo="Beneficiários" valor={totais.beneficiarios || 0} icon={Users} />
        <Card titulo="Atendimentos" valor={totais.atendimentos || 0} icon={ClipboardList} />
        <Card titulo="Apresentado" valor={moeda(totais.valorApresentado)} icon={DollarSign} />
        <Card titulo="Pago" valor={moeda(totais.valorPago)} icon={DollarSign} />
        <Card titulo="Glosado" valor={moeda(totais.valorGlosa)} icon={AlertCircle} />
        <Card titulo="Recursado" valor={moeda(totais.valorRecursado)} icon={Activity} />
      </div>

      <div className="mb-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="relative max-w-xl">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            value={busca}
            onChange={(event) => setBusca(event.target.value)}
            placeholder="Buscar carteira, beneficiário, guia, senha, lote, protocolo ou procedimento..."
            className="w-full rounded-lg border border-gray-200 py-2 pl-9 pr-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-[1900px] w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-3 py-3">Carteira</th>
                <th className="px-3 py-3">Beneficiário</th>
                <th className="px-3 py-3">Data Atendimento</th>
                <th className="px-3 py-3">Unidade</th>
                <th className="px-3 py-3">Convênio</th>
                <th className="px-3 py-3">Lote</th>
                <th className="px-3 py-3">Protocolo</th>
                <th className="px-3 py-3">Guia Prestador</th>
                <th className="px-3 py-3">Guia Operadora</th>
                <th className="px-3 py-3">Senha</th>
                <th className="px-3 py-3">Procedimento</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Valor Apresentado</th>
                <th className="px-3 py-3 text-right">Valor Pago</th>
                <th className="px-3 py-3 text-right">Valor Glosado</th>
                <th className="px-3 py-3 text-right">Glosa Aceita</th>
                <th className="px-3 py-3 text-right">Valor Recursado</th>
                <th className="px-3 py-3 text-right">Recurso Deferido</th>
                <th className="px-3 py-3 text-right">Recurso Indeferido</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtrados.map(item => (
                <tr key={item.id} className="hover:bg-gray-50/70">
                  <td className="px-3 py-3 font-mono text-xs">{item.carteira}</td>
                  <td className="px-3 py-3 font-medium text-gray-900">{item.beneficiario}</td>
                  <td className="px-3 py-3 whitespace-nowrap">{dataBR(item.dataAtendimento)}</td>
                  <td className="px-3 py-3">{item.unidade}</td>
                  <td className="px-3 py-3">{item.convenio}</td>
                  <td className="px-3 py-3">{item.lote}</td>
                  <td className="px-3 py-3 font-mono text-xs">{item.protocolo}</td>
                  <td className="px-3 py-3 font-mono text-xs">{item.numeroGuiaPrestador}</td>
                  <td className="px-3 py-3 font-mono text-xs">{item.numeroGuiaOperadora}</td>
                  <td className="px-3 py-3 font-mono text-xs">{item.senha}</td>
                  <td className="px-3 py-3 max-w-[260px] truncate" title={item.procedimento}>{item.procedimento}</td>
                  <td className="px-3 py-3">{item.status}</td>
                  <td className="px-3 py-3 text-right">{moeda(item.valorApresentado)}</td>
                  <td className="px-3 py-3 text-right">{moeda(item.valorPago)}</td>
                  <td className="px-3 py-3 text-right">{moeda(item.valorGlosa)}</td>
                  <td className="px-3 py-3 text-right">{moeda(item.valorGlosaAceita)}</td>
                  <td className="px-3 py-3 text-right">{moeda(item.valorRecursado)}</td>
                  <td className="px-3 py-3 text-right">{moeda(item.valorRecursoDeferido)}</td>
                  <td className="px-3 py-3 text-right">{moeda(item.valorRecursoIndeferido)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtrados.length === 0 && (
          <div className="p-10 text-center text-sm text-gray-500">Nenhum atendimento encontrado para o filtro informado.</div>
        )}
      </div>
    </div>
  )
}
