import { FLUXO_TISS_ANS, REFERENCIAS_MERCADO } from '../../lib/tissFlow'

export default function FluxoTissHeader({ etapa }) {
  return (
    <div className="bg-white border rounded-2xl p-5 shadow-sm">
      <p className="text-xs font-semibold text-blue-600 uppercase tracking-wider">Sistema Hospitalar Secundário</p>
      <p className="text-sm text-gray-600 mt-1">Fluxo baseado em {REFERENCIAS_MERCADO.join(' · ')}.</p>
      <div className="grid md:grid-cols-3 lg:grid-cols-6 gap-2 mt-4">
        {FLUXO_TISS_ANS.map((item) => (
          <div key={item.chave} className={`border rounded-lg p-2 ${item.chave === etapa ? 'bg-blue-50 border-blue-200' : 'bg-gray-50'}`}>
            <p className="text-xs font-semibold text-gray-800">{item.titulo}</p>
            <p className="text-[11px] text-gray-500 mt-1">{item.descricao}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
