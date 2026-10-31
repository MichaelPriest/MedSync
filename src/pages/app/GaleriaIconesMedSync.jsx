import { useMemo, useState } from 'react'
import { Search, Palette, Monitor, Moon, Sun } from 'lucide-react'
import MedSyncIcon, { medsyncIconKey } from '../../components/ui/MedSyncIcon'

const CATEGORIAS = [
  { id: 'navegacao', titulo: 'Navegação principal', cor: 'blue',
    itens: ['Dashboard','Pacientes','Médicos','Agenda','Unidades','Convênios','Faturamento','Relatórios','Configurações','Usuários','Internações','Pronto Atendimento'] },
  { id: 'financeiro', titulo: 'Conciliação e financeiro', cor: 'indigo',
    itens: ['Conciliações','Glosas','Recursos','Réplica','Tréplica','Fechamento Mensal','Pagamentos','NF x Pré-Notas','Exportações','Importação CSV','Auditoria','Indicadores/KPIs'] },
  { id: 'tiss', titulo: 'TISS e integrações', cor: 'teal',
    itens: ['Guias TISS','Lotes','XML Importar','XML Exportar','Retornos TISS','Demonstrativos','Protocolos','Senhas','Operadoras','Beneficiários','Integrações/API','Validação XML'] },
  { id: 'acoes', titulo: 'Ações e utilidades', cor: 'blue',
    itens: ['Novo','Editar','Excluir','Salvar','Buscar','Filtrar','Atualizar','Upload','Download','Aprovar','Indeferir','Permissões/Segurança'] },
  { id: 'acoes_conciliacoes', titulo: 'Ações da página Conciliações', cor: 'indigo',
    itens: ['Detalhes','Visualização rápida','Recebimento','Glosas','Recursos',
      'Pagamento de recurso','Nota fiscal','Protocolo','XML','Conciliações associadas',
      'Resumo estatístico','Finalizar','Editar','Excluir'] },
]

const ESPECIAIS = {
  'nf_x_pre_notas': 'notas_fiscais',
  'indicadores_kpis': 'indicadores',
  'integracoes_api': 'integracoes_api',
  'permissoes_seguranca': 'permissoes',
  'pronto_atendimento': 'pronto_atendimento',
  'fechamento_mensal': 'fechamento_mensal',
  'importacao_csv': 'importacao_csv',
  'validacao_xml': 'validacao_xml',
}

export default function GaleriaIconesMedSync() {
  const [busca, setBusca] = useState('')
  const [escala, setEscala] = useState('xl')
  const [tema, setTema] = useState('claro')
  const categorias = useMemo(() => CATEGORIAS.map(grupo => ({
    ...grupo,
    itens: grupo.itens.filter(nome => medsyncIconKey(nome).includes(medsyncIconKey(busca))),
  })).filter(grupo => grupo.itens.length), [busca])
  const quantidade = categorias.reduce((count, group) => count + group.itens.length, 0)

  return (
    <div className={`min-h-full rounded-2xl p-4 md:p-6 ${tema === 'escuro' ? 'bg-slate-950 text-white' : 'bg-slate-50 text-slate-900'}`}>
      <div className={`mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5 shadow-sm ${tema === 'escuro' ? 'border-slate-800 bg-slate-900' : 'border-sky-100 bg-white'}`}>
        <div className="flex items-center gap-3">
          <MedSyncIcon name="conciliacoes" size="lg" variant="blue" />
          <div>
            <h1 className="text-xl font-bold md:text-2xl">Biblioteca de ícones MedSync</h1>
            <p className={`text-xs md:text-sm ${tema === 'escuro' ? 'text-slate-300' : 'text-slate-500'}`}>
              {CATEGORIAS.reduce((soma, grupo) => soma + grupo.itens.length, 0)} ícones semânticos · Navegação, clínica, financeiro, TISS e ações · identidade azul, ciano e turquesa
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setTema(t => t === 'claro' ? 'escuro' : 'claro')}
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm ${tema === 'escuro' ? 'border-slate-700 bg-slate-800' : 'border-slate-200 bg-white'}`}>
            {tema === 'escuro' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}{tema === 'escuro' ? 'Tema claro' : 'Tema escuro'}
          </button>
          <select aria-label="Tamanho de prévia" value={escala} onChange={e => setEscala(e.target.value)}
            className={`rounded-xl border px-3 py-2 text-sm ${tema === 'escuro' ? 'border-slate-700 bg-slate-800' : 'border-slate-200 bg-white'}`}>
            <option value="sm">Pequeno (24px)</option><option value="md">Menu (30px)</option>
            <option value="lg">Grande (42px)</option><option value="xl">Mostruário (72px)</option>
          </select>
        </div>
      </div>
      <div className="relative mb-5">
        <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
        <input value={busca} onChange={e=>setBusca(e.target.value)}
          placeholder="Buscar por módulo ou funcionalidade..."
          className={`w-full rounded-xl border py-2.5 pl-10 pr-4 text-sm ${tema === 'escuro' ? 'border-slate-700 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-900'}`} />
        <span className="absolute right-3 top-3 text-xs text-slate-400">{quantidade} resultados</span>
      </div>
      {categorias.map(grupo => (
        <section key={grupo.id} className="mb-7">
          <div className="mb-3 flex items-center gap-2">
            <Palette className="h-4 w-4 text-sky-500" />
            <h2 className="font-semibold">{grupo.titulo}</h2>
            <span className={`rounded-full px-2 py-0.5 text-xs ${tema==='escuro'?'bg-slate-800 text-slate-300':'bg-sky-100 text-sky-700'}`}>{grupo.itens.length}</span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {grupo.itens.map(nome => {
              const chave = medsyncIconKey(nome)
              return <div key={chave} className={`flex min-h-[150px] flex-col items-center justify-center gap-3 rounded-2xl border px-2 py-4 text-center transition-shadow hover:shadow-lg ${tema === 'escuro' ? 'border-slate-700 bg-slate-900' : 'border-sky-100 bg-white'}`}>
                <MedSyncIcon name={ESPECIAIS[chave] || chave} size={escala} variant={['Glosas','Indeferir','Excluir'].includes(nome) ? 'alert' : grupo.cor} />
                <span className="text-sm font-semibold">{nome}</span>
                <code className={`text-[10px] ${tema==='escuro'?'text-slate-400':'text-slate-500'}`}>{ESPECIAIS[chave] || chave}</code>
              </div>
            })}
          </div>
        </section>
      ))}
      {!quantidade && <p className="rounded-xl border p-6 text-center text-sm">Nenhum ícone corresponde à busca.</p>}
      <p className={`mt-3 flex items-center gap-2 text-xs ${tema==='escuro'?'text-slate-400':'text-slate-500'}`}>
        <Monitor className="h-4 w-4" />Prévia exclusiva da homologação. Os atalhos mantêm suas permissões e rotas originais.
      </p>
    </div>
  )
}
