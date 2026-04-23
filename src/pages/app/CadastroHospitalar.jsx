import { Building2, CreditCard, TableProperties, ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function CadastroHospitalar() {
  const blocos = [
    { titulo: 'Convênios', detalhe: 'Operadoras e regras de vínculo por unidade.', icon: CreditCard, to: '/convenios' },
    { titulo: 'Planos', detalhe: 'Planos por convênio com vigência e segmentação.', icon: Building2, to: '/operacoes-hospitalares' },
    { titulo: 'Tabelas', detalhe: 'Tabela de preços, pacotes e parâmetros de cobrança.', icon: TableProperties, to: '/operacoes-hospitalares' }
  ]

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="bg-white border rounded-2xl p-6">
          <h1 className="text-2xl font-bold text-gray-900">Cadastro Hospitalar</h1>
          <p className="text-sm text-gray-600">Base cadastral de convênios, planos e tabelas para sustentar o faturamento.</p>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          {blocos.map((bloco) => {
            const Icon = bloco.icon
            return (
              <div key={bloco.titulo} className="bg-white border rounded-xl p-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold">{bloco.titulo}</h2>
                  <Icon className="w-4 h-4 text-blue-600" />
                </div>
                <p className="text-sm text-gray-600 mt-2">{bloco.detalhe}</p>
                <Link to={bloco.to} className="inline-flex items-center gap-1 text-sm text-blue-600 font-medium mt-3">
                  Abrir <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
