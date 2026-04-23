import { Cpu, ShieldCheck } from 'lucide-react'

const blocos = [
  {
    titulo: 'Core',
    comandos: ['tasy.paciente.cadastrar()', 'tasy.paciente.atualizar()', 'tasy.paciente.consultar()', 'tasy.atendimento.abrir()', 'tasy.atendimento.encerrar()', 'tasy.atendimento.transferir()', 'tasy.atendimento.classificar_risco()']
  },
  {
    titulo: 'Assistencial',
    comandos: ['tasy.prontuario.visualizar()', 'tasy.prescricao.criar()', 'tasy.enfermagem.checar_medicacao()', 'tasy.protocolo.clinico.executar()', 'tasy.alerta.clinico.gerar()', 'tasy.diagnostico.registrar()', 'tasy.alergia.registrar()']
  },
  {
    titulo: 'Operacional e Financeiro',
    comandos: ['tasy.leito.consultar_disponibilidade()', 'tasy.agenda.criar()', 'tasy.exame.solicitar()', 'tasy.farmacia.dispensar()', 'tasy.faturamento.gerar_conta()', 'tasy.glosa.registrar()', 'tasy.financeiro.contas_receber()', 'tasy.relatorio.gerar()', 'tasy.integracao.tiss()']
  }
]

export default function HospitalarComandos() {
  return (
    <div className="p-6 bg-slate-50 min-h-screen space-y-5">
      <div className="bg-white border rounded-2xl p-5 shadow-sm">
        <h1 className="text-xl font-bold flex items-center gap-2"><Cpu className="w-5 h-5 text-blue-600" />Base de Funções Tasy/MV (Kernel)</h1>
        <p className="text-sm text-gray-600 mt-1">Mapa de comandos padrão que guia a implementação end-to-end hospitalar no MedSync.</p>
      </div>
      <div className="grid lg:grid-cols-3 gap-4">
        {blocos.map((b) => (
          <div key={b.titulo} className="bg-white border rounded-2xl p-4 shadow-sm">
            <h2 className="font-semibold mb-2 flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-emerald-600" />{b.titulo}</h2>
            <ul className="space-y-1 text-sm text-gray-700">{b.comandos.map((c) => <li key={c} className="font-mono text-xs bg-gray-50 border rounded px-2 py-1">{c}</li>)}</ul>
          </div>
        ))}
      </div>
    </div>
  )
}
