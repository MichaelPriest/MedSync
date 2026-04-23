import { Link } from 'react-router-dom'
import {
  Stethoscope,
  Building2,
  Receipt,
  Wallet,
  Layers,
  FileSpreadsheet,
  CheckCircle2,
  Circle,
  ArrowRight,
  BadgeCheck
} from 'lucide-react'

const modulos = [
  {
    titulo: 'Atendimento',
    descricao: 'Fluxo assistencial desde a abertura do atendimento até o fechamento da conta hospitalar.',
    icone: Stethoscope,
    entregas: [
      'Abertura de atendimento por paciente, unidade e convênio',
      'Registro de procedimentos, materiais e medicamentos',
      'Validação pré-faturamento por regras do convênio'
    ],
    links: [
      { label: 'Abrir módulo de atendimento', to: '/atendimento' }
    ]
  },
  {
    titulo: 'Cadastro Hospitalar',
    descricao: 'Estrutura mestre para convênios, planos, tabelas e parametrizações assistenciais.',
    icone: Building2,
    entregas: [
      'Cadastro e vigência de convênios e planos',
      'Tabelas de preço, pacotes e regras de cobertura',
      'Vínculo por unidade, especialidade e prestador'
    ],
    links: [
      { label: 'Abrir cadastro hospitalar', to: '/cadastro-hospitalar' },
      { label: 'Convênios já existentes', to: '/convenios' }
    ]
  },
  {
    titulo: 'Faturamento (TISS)',
    descricao: 'Motor de faturamento padronizado em TISS para guias, lotes e rastreabilidade.',
    icone: Receipt,
    entregas: [
      'Geração de contas e itens faturáveis por competência',
      'Validação de consistência por layout TISS',
      'Preparação de lotes para envio e auditoria'
    ],
    links: [
      { label: 'Abrir faturamento TISS', to: '/faturamento-tiss' },
      { label: 'Conciliação e guias', to: '/conciliacao' }
    ]
  },
  {
    titulo: 'Baixa de Contas',
    descricao: 'Conciliação de recebimentos e baixas com status financeiro e pendências.',
    icone: CheckCircle2,
    entregas: [
      'Baixa parcial e total por conta/lote',
      'Controle de glosas, reenvios e reapresentações',
      'Trilha de auditoria com data, usuário e origem'
    ],
    links: [
      { label: 'Abrir baixa de contas', to: '/baixa-contas' },
      { label: 'Recebimentos e recursos', to: '/relatorios' }
    ]
  },
  {
    titulo: 'Lotes e Relações de Contas',
    descricao: 'Agrupamento operacional para envio, conferência e rastreamento por operadora.',
    icone: Layers,
    entregas: [
      'Geração da relação de contas por período e convênio',
      'Montagem de lotes com protocolo e histórico de versões',
      'Indicadores de lote aceito, pendente e devolvido'
    ],
    links: [
      { label: 'Abrir lotes TISS', to: '/lotes-tiss' }
    ]
  },
  {
    titulo: 'Financeiro',
    descricao: 'Visão financeira integrada com faturamento para projeção, caixa e inadimplência.',
    icone: Wallet,
    entregas: [
      'Contas a receber por convênio e unidade',
      'Provisões e previsão de recebimento',
      'KPIs financeiros com margem e perdas por glosa'
    ],
    links: [
      { label: 'Abrir financeiro', to: '/financeiro' },
      { label: 'Painel de relatórios', to: '/relatorios' }
    ]
  }
]

const faseAtual = [
  'Mapeamento do fluxo fim a fim (atendimento > faturamento > financeiro)',
  'Modelagem de dados inicial para convênios, planos, tabelas, contas e lotes',
  'Entrega incremental com reaproveitamento dos módulos já disponíveis'
]

export default function OperacoesHospitalares() {
  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="bg-white rounded-2xl border shadow-sm p-6">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <p className="text-xs uppercase tracking-wider text-blue-600 font-semibold">Roadmap Operacional</p>
              <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mt-1">Módulos Hospitalares Integrados</h1>
              <p className="text-gray-600 mt-2 max-w-3xl">
                Estrutura inicial dos módulos de atendimento, cadastro, faturamento TISS, baixa de contas,
                geração de relações/lotes e financeiro, aproveitando o que já foi construído no MedSync.
              </p>
            </div>
            <div className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-blue-50 text-blue-700 text-sm font-medium">
              <BadgeCheck className="w-4 h-4" />
              Baseado no escopo atual do sistema
            </div>
          </div>

          <div className="mt-6 grid md:grid-cols-3 gap-3">
            {faseAtual.map((item) => (
              <div key={item} className="border rounded-xl p-3 bg-gray-50">
                <div className="flex items-start gap-2">
                  <Circle className="w-4 h-4 mt-0.5 text-blue-500" />
                  <p className="text-sm text-gray-700">{item}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-5">
          {modulos.map((modulo) => {
            const Icone = modulo.icone
            return (
              <article key={modulo.titulo} className="bg-white rounded-2xl border shadow-sm p-5">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-xl bg-blue-50 text-blue-700">
                    <Icone className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-semibold text-gray-900 text-lg">{modulo.titulo}</h2>
                    <p className="text-sm text-gray-600 mt-1">{modulo.descricao}</p>
                  </div>
                </div>

                <ul className="mt-4 space-y-2">
                  {modulo.entregas.map((entrega) => (
                    <li key={entrega} className="flex items-start gap-2 text-sm text-gray-700">
                      <CheckCircle2 className="w-4 h-4 mt-0.5 text-green-600" />
                      <span>{entrega}</span>
                    </li>
                  ))}
                </ul>

                {modulo.links?.length ? (
                  <div className="mt-4 pt-4 border-t space-y-2">
                    {modulo.links.map((link) => (
                      <Link
                        key={link.to}
                        to={link.to}
                        className="inline-flex items-center gap-1 text-sm text-blue-600 hover:text-blue-700 font-medium"
                      >
                        <FileSpreadsheet className="w-4 h-4" />
                        {link.label}
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    ))}
                  </div>
                ) : null}
              </article>
            )
          })}
        </div>
      </div>
    </div>
  )
}
