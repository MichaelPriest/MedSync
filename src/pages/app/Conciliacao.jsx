import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'
import { 
  FileText, Search, Filter, ChevronDown, ChevronRight,
  Eye, Edit, Trash2, Download, CheckCircle, Clock,
  AlertCircle, DollarSign, Calendar, X,
  ChevronLeft, ChevronRight as ChevronRightIcon, RefreshCw,
  Plus, FileWarning, Check, Receipt, Hash, List, PieChart,
  FileCode, Upload, RefreshCw as RecursosIcon, Lock, HelpCircle,
  TrendingUp, TrendingDown, Wallet
} from 'lucide-react'

// =============================================
// COMPONENTE: Modal de Ajuda dos Botões
// =============================================
const AjudaBotoesModal = ({ isOpen, onClose }) => {
  if (!isOpen) return null

  const botoesInfo = [
    {
      icone: <Eye className="w-5 h-5" />,
      nome: "Visualizar",
      cor: "text-blue-600",
      descricao: "Exibe todos os detalhes da conciliação, incluindo valores, unidades, convênio e histórico.",
      quandoUsar: "Sempre disponível para consulta"
    },
    {
      icone: <DollarSign className="w-5 h-5" />,
      nome: "Registrar Recebimento",
      cor: "text-green-600",
      descricao: "Registra o valor efetivamente pago pela operadora.",
      quandoUsar: "Após receber o pagamento da operadora. Habilita a adição de glosas."
    },
    {
      icone: <FileText className="w-5 h-5" />,
      nome: "Adicionar Glosa",
      cor: "text-blue-600",
      descricao: "Registra valores que foram glosados (não pagos) pela operadora.",
      quandoUsar: "Quando o valor pago é menor que o valor cobrado. Habilita a criação de recurso."
    },
    {
      icone: <RecursosIcon className="w-5 h-5" />,
      nome: "Registrar Recurso",
      cor: "text-orange-600",
      descricao: "Cria um recurso contestando a glosa aplicada pela operadora.",
      quandoUsar: "Após uma glosa ser registrada. Permite contestar o valor não pago."
    },
    {
      icone: <CheckCircle className="w-5 h-5" />,
      nome: "Pagamento do Recurso",
      cor: "text-green-600",
      descricao: "Registra o recebimento do valor deferido do recurso.",
      quandoUsar: "Após a operadora aprovar o recurso e efetuar o pagamento."
    },
    {
      icone: <Receipt className="w-5 h-5" />,
      nome: "Nota Fiscal",
      cor: "text-blue-600",
      descricao: "Anexa a nota fiscal referente à conciliação.",
      quandoUsar: "Sempre que houver uma nota fiscal para documentar o processo."
    },
    {
      icone: <Hash className="w-5 h-5" />,
      nome: "Protocolo",
      cor: "text-purple-600",
      descricao: "Adiciona o número de protocolo da transação com a operadora.",
      quandoUsar: "Após receber o protocolo da operadora (XML de resposta)."
    },
    {
      icone: <FileCode className="w-5 h-5" />,
      nome: "Upload XML",
      cor: "text-indigo-600",
      descricao: "Faz o upload do arquivo XML TISS da conciliação.",
      quandoUsar: "Para importar automaticamente os dados do demonstrativo."
    },
    {
      icone: <CheckCircle className="w-5 h-5" />,
      nome: "Finalizar Conciliação",
      cor: "text-green-600",
      descricao: "Finaliza a conciliação, bloqueando edições futuras.",
      quandoUsar: "Após todas as glosas e recursos estarem resolvidos e pagos."
    },
    {
      icone: <Edit className="w-5 h-5" />,
      nome: "Editar",
      cor: "text-orange-600",
      descricao: "Edita os dados básicos da conciliação.",
      quandoUsar: "Antes de finalizar, para corrigir informações."
    },
    {
      icone: <Trash2 className="w-5 h-5" />,
      nome: "Excluir",
      cor: "text-red-600",
      descricao: "Remove permanentemente a conciliação.",
      quandoUsar: "Apenas em casos de erro ou conciliação cancelada."
    },
    {
      icone: <List className="w-5 h-5" />,
      nome: "Listar Conciliações",
      cor: "text-blue-600",
      descricao: "Lista todas as conciliações associadas a esta.",
      quandoUsar: "Para visualizar o histórico de conciliações relacionadas."
    },
    {
      icone: <PieChart className="w-5 h-5" />,
      nome: "Resumo Estatístico",
      cor: "text-blue-600",
      descricao: "Exibe gráficos e estatísticas da conciliação.",
      quandoUsar: "Para análise de valores e pendências."
    }
  ]

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:block sm:p-0">
        <div className="fixed inset-0 transition-opacity" aria-hidden="true">
          <div className="absolute inset-0 bg-gray-500 opacity-75"></div>
        </div>

        <span className="hidden sm:inline-block sm:align-middle sm:h-screen" aria-hidden="true">&#8203;</span>

        <div className="inline-block align-bottom bg-white rounded-2xl text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-4xl sm:w-full">
          <div className="bg-gradient-to-r from-blue-600 to-indigo-700 px-6 py-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xl font-bold text-white">📖 Guia dos Botões</h3>
                <p className="text-blue-100 text-sm mt-1">Entenda o que cada botão faz e quando utilizá-lo</p>
              </div>
              <button onClick={onClose} className="text-white hover:text-blue-200 transition">
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>

          <div className="p-6 max-h-[70vh] overflow-y-auto">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {botoesInfo.map((botao, idx) => (
                <div key={idx} className="border rounded-lg p-4 hover:shadow-md transition">
                  <div className="flex items-center gap-3 mb-2">
                    <div className={`p-2 rounded-lg bg-gray-100 ${botao.cor}`}>
                      {botao.icone}
                    </div>
                    <h4 className="font-semibold text-gray-900">{botao.nome}</h4>
                  </div>
                  <p className="text-sm text-gray-600 mb-2">{botao.descricao}</p>
                  <div className="mt-2 pt-2 border-t">
                    <p className="text-xs text-blue-600">
                      <span className="font-medium">💡 Quando usar:</span> {botao.quandoUsar}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
              <h4 className="font-semibold text-blue-900 mb-3 flex items-center gap-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Fluxo Recomendado
              </h4>
              <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
                <span className="px-2 py-1 bg-white rounded border">1. Criar</span>
                <span className="text-gray-400">→</span>
                <span className="px-2 py-1 bg-white rounded border">2. Upload XML</span>
                <span className="text-gray-400">→</span>
                <span className="px-2 py-1 bg-white rounded border">3. Recebimento</span>
                <span className="text-gray-400">→</span>
                <span className="px-2 py-1 bg-white rounded border">4. Glosa?</span>
                <span className="text-gray-400">→</span>
                <span className="px-2 py-1 bg-white rounded border">5. Recurso</span>
                <span className="text-gray-400">→</span>
                <span className="px-2 py-1 bg-white rounded border">6. Pagamento</span>
                <span className="text-gray-400">→</span>
                <span className="px-2 py-1 bg-green-100 rounded border text-green-700">7. Finalizar</span>
              </div>
            </div>
          </div>

          <div className="bg-gray-50 px-6 py-4 flex justify-end">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
            >
              Entendi
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: Tooltip
// =============================================
const Tooltip = ({ children, content }) => {
  const [show, setShow] = useState(false)
  
  return (
    <div className="relative inline-block">
      <span
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
        className="cursor-help"
      >
        {children}
      </span>
      {show && (
        <div className="absolute z-50 px-2 py-1 text-xs text-white bg-gray-900 rounded shadow-lg -top-8 left-1/2 transform -translate-x-1/2 whitespace-nowrap">
          {content}
          <div className="absolute w-2 h-2 bg-gray-900 transform rotate-45 -bottom-1 left-1/2 -translate-x-1/2"></div>
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: StatusBadge com Tooltip
// =============================================
const StatusBadge = ({ status }) => {
  const styles = {
    conciliada: 'bg-green-100 text-green-700 border-green-200',
    pendente: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    processada: 'bg-blue-100 text-blue-700 border-blue-200',
    cancelada: 'bg-red-100 text-red-700 border-red-200'
  }
  
  const labels = {
    conciliada: 'Conciliada',
    pendente: 'Pendente',
    processada: 'Processada',
    cancelada: 'Cancelada'
  }
  
  const tooltips = {
    conciliada: 'Conciliação finalizada - todos os valores foram pagos e conferidos',
    pendente: 'Aguardando processamento ou pagamento',
    processada: 'Já processada, aguardando pagamento ou tratamento de glosas',
    cancelada: 'Conciliação cancelada'
  }
  
  return (
    <Tooltip content={tooltips[status] || status}>
      <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${styles[status] || 'bg-gray-100 text-gray-700 border-gray-200'}`}>
        {labels[status] || status}
      </span>
    </Tooltip>
  )
}

// =============================================
// COMPONENTE: FilterDropdown
// =============================================
const FilterDropdown = ({ options, value, onChange, label }) => {
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef(null)
  
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setIsOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])
  
  const selected = options.find(o => o.value === value)
  
  return (
    <div className="relative" ref={dropdownRef}>
      <button onClick={() => setIsOpen(!isOpen)} className="flex items-center gap-2 px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm">
        <Filter className="w-4 h-4" />
        <span>{selected?.label || label || 'Filtrar'}</span>
        <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      {isOpen && (
        <div className="absolute left-0 mt-1 w-44 bg-white rounded-lg shadow-lg border py-1 z-50">
          {options.map((o) => (
            <button key={o.value} onClick={() => { onChange(o.value); setIsOpen(false) }} className="w-full px-3 py-1.5 text-left text-sm hover:bg-gray-50 flex items-center justify-between">
              {o.label}
              {value === o.value && <Check className="w-4 h-4 text-blue-600" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: StatCard com clique para filtrar
// =============================================
const StatCard = ({ title, value, icon: Icon, color, onClick, active }) => {
  const colors = {
    blue: 'border-blue-200 bg-blue-50',
    green: 'border-green-200 bg-green-50',
    yellow: 'border-yellow-200 bg-yellow-50',
    red: 'border-red-200 bg-red-50',
    orange: 'border-orange-200 bg-orange-50',
    purple: 'border-purple-200 bg-purple-50',
    gray: 'border-gray-200 bg-gray-50',
    teal: 'border-teal-200 bg-teal-50'
  }
  
  const textColors = {
    blue: 'text-blue-600',
    green: 'text-green-600',
    yellow: 'text-yellow-600',
    red: 'text-red-600',
    orange: 'text-orange-600',
    purple: 'text-purple-600',
    gray: 'text-gray-600',
    teal: 'text-teal-600'
  }
  
  return (
    <div 
      className={`bg-white rounded-lg border p-3 cursor-pointer transition-all duration-200 hover:shadow-md ${active ? 'ring-2 ring-blue-500 shadow-md' : ''}`}
      onClick={onClick}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-gray-500">{title}</p>
          <p className={`text-xl font-bold ${active ? textColors[color] : 'text-gray-900'}`}>{value}</p>
        </div>
        <div className={`p-2 rounded-lg ${colors[color]}`}>
          <Icon className={`w-4 h-4 ${textColors[color]}`} />
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: ActionButtons
// =============================================
const ActionButtons = ({ conciliacao, onRefresh, profile }) => {
  const [recursoRecebido, setRecursoRecebido] = useState(false)
  const [hasGlosa, setHasGlosa] = useState(false)
  const [hasRecurso, setHasRecurso] = useState(false)
  const [podeFinalizar, setPodeFinalizar] = useState(false)
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  const {
    id, valor_pago = 0, valor_glosa = 0,
    valor_cobrado = 0, protocolo, arquivo_xml_url, metadata = {},
    status
  } = conciliacao

  const nota_fiscal = metadata?.nota_fiscal?.numero || metadata?.nota_fiscal || null
  const recebido = valor_pago > 0
  const isConciliada = status === 'conciliada'
  const isCancelada = status === 'cancelada'

  useEffect(() => {
    if (id) {
      verificarDadosRelacionados()
      verificarPodeFinalizar()
    }
  }, [id])

  const verificarDadosRelacionados = async () => {
    setLoading(true)
    try {
      const { data: glosas } = await supabase
        .from('glosas')
        .select('id, status')
        .eq('conciliacao_id', id)
      
      const existeGlosa = glosas && glosas.length > 0
      setHasGlosa(existeGlosa)
      
      const { data: recursos } = await supabase
        .from('recursos')
        .select('id, status')
        .eq('conciliacao_id', id)
      
      const listaRecursos = recursos || []
      const recursosEmAberto = ['aberto', 'em_analise', 'parcialmente_deferido']
      const possuiRecursoPendente = listaRecursos.some(r => recursosEmAberto.includes(r.status))
      
      const existeRecurso = listaRecursos.length > 0
      setHasRecurso(existeRecurso)
      setRecursoRecebido(existeRecurso && !possuiRecursoPendente)
      
    } catch (error) {
      console.error('Erro:', error)
    } finally {
      setLoading(false)
    }
  }

  const verificarPodeFinalizar = async () => {
    if (!recebido) {
      setPodeFinalizar(false)
      return
    }
    
    try {
      const { data: glosasPendentes } = await supabase
        .from('glosas')
        .select('id')
        .eq('conciliacao_id', id)
        .in('status', ['pendente', 'em_recurso'])
      
      const { data: recursosData } = await supabase
        .from('recursos')
        .select('id, status')
        .eq('conciliacao_id', id)
      
      const recursosPendentes = recursosData?.filter(r =>
        ['aberto', 'em_analise', 'parcialmente_deferido'].includes(r.status)
      ) || []
      
      setPodeFinalizar(!(glosasPendentes?.length > 0) && !(recursosPendentes.length > 0))
    } catch (error) {
      setPodeFinalizar(false)
    }
  }

  const handleFinalizar = async () => {
    if (!podeFinalizar) {
      notify.error('Não é possível finalizar: Existem glosas ou recursos pendentes')
      return
    }
    if (!confirm('Confirmar finalização?')) return
    try {
      await supabase.from('conciliacoes').update({ status: 'conciliada' }).eq('id', id)
      notify.success('Conciliação finalizada!')
      onRefresh()
    } catch (error) {
      notify.error('Erro ao finalizar')
    }
  }

  const handleDelete = async () => {
    if (isConciliada) {
      notify.error('Não é possível excluir uma conciliação já finalizada')
      return
    }
    if (!confirm('Excluir conciliação?')) return
    try {
      await supabase.from('conciliacoes').delete().eq('id', id)
      onRefresh()
    } catch (error) {
      notify.error('Erro ao excluir')
    }
  }

  const isAdmin = profile?.role === 'admin_grupo' || profile?.role === 'financeiro'
  const getButtonClass = (ativo, corAtivo, corRegistrado, corDesabilitado = 'text-gray-300', registrado = false) => {
    if (registrado) return `${corRegistrado} opacity-40 saturate-50`
    if (ativo) return corAtivo
    return `${corDesabilitado} opacity-50 cursor-not-allowed`
  }

  if (loading) {
    return <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
  }

  return (
    <div className="flex items-center gap-0.5">
      <Tooltip content="Visualizar detalhes">
        <button onClick={() => navigate(`/conciliacao/detalhes/${id}`)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition">
          <Eye className="w-4 h-4" />
        </button>
      </Tooltip>

      <Tooltip content={recebido ? 'Recebimento já registrado (clique para visualizar)' : 'Registrar recebimento'}>
        <button onClick={() => navigate(`/conciliacao/recebimento/${id}`)} className={`p-1.5 rounded transition ${getButtonClass(!recebido, 'text-green-600 hover:bg-green-50', 'text-green-600 bg-green-50', 'text-gray-300', recebido)}`}>
          <DollarSign className="w-4 h-4" />
        </button>
      </Tooltip>

      <Tooltip content={!recebido ? '⚠️ Registrar recebimento primeiro' : hasGlosa ? 'Glosas já registradas (clique para visualizar)' : hasRecurso ? 'Glosas/Recurso já registrados (clique para visualizar)' : 'Adicionar glosa'}>
        <button
          onClick={() => {
            if (!recebido) return notify.error('Registre o recebimento antes de acessar glosas')
            navigate(`/conciliacao/glosas/${id}`)
          }}
          className={`p-1.5 rounded transition ${getButtonClass(recebido, 'text-blue-600 hover:bg-blue-50', 'text-green-600 bg-green-50', 'text-gray-300', hasGlosa || hasRecurso)}`}
        >
          <FileText className="w-4 h-4" />
        </button>
      </Tooltip>

      <Tooltip content={!hasGlosa ? '⚠️ Registrar glosa primeiro' : hasRecurso ? 'Recurso já registrado (clique para visualizar)' : 'Registrar recurso'}>
        <button
          onClick={() => {
            if (!hasGlosa) return notify.error('Registre uma glosa antes de acessar recursos')
            navigate(`/conciliacao/recursos/${id}`)
          }}
          className={`p-1.5 rounded transition ${getButtonClass(hasGlosa, 'bg-orange-100 text-orange-700 hover:bg-orange-200', 'text-green-600 bg-green-50', 'text-gray-300', hasRecurso)}`}
        >
          <RecursosIcon className="w-4 h-4" />
        </button>
      </Tooltip>

      <Tooltip content={!hasRecurso ? 'Nenhum recurso registrado' : recursoRecebido ? 'Pagamento do recurso já registrado (clique para visualizar)' : 'Registrar pagamento do recurso'}>
        <button
          onClick={() => {
            if (!hasRecurso) return notify.error('Nenhum recurso registrado para esta conciliação')
            navigate(`/conciliacao/recebimento-recurso/${id}`)
          }}
          className={`p-1.5 rounded transition ${getButtonClass(hasRecurso, 'text-green-600 hover:bg-green-50', 'text-green-600 bg-green-50', 'text-gray-300', recursoRecebido)}`}
        >
          <CheckCircle className="w-4 h-4" />
        </button>
      </Tooltip>

      <Tooltip content={nota_fiscal ? 'Nota fiscal já adicionada (clique para visualizar)' : 'Adicionar nota fiscal'}>
        <button onClick={() => navigate(`/conciliacao/upload-nota-fiscal/${id}`)} className={`p-1.5 rounded transition ${getButtonClass(!nota_fiscal, 'text-blue-600 hover:bg-blue-50', 'text-blue-600 bg-blue-50', 'text-gray-300', Boolean(nota_fiscal))}`}>
          <Receipt className="w-4 h-4" />
        </button>
      </Tooltip>

      <Tooltip content={protocolo ? 'Protocolo já adicionado (clique para visualizar)' : 'Adicionar protocolo'}>
        <button onClick={() => navigate(`/conciliacao/upload-protocolo/${id}`)} className={`p-1.5 rounded transition ${getButtonClass(!protocolo, 'text-purple-600 hover:bg-purple-50', 'text-purple-600 bg-purple-50', 'text-gray-300', Boolean(protocolo))}`}>
          <Hash className="w-4 h-4" />
        </button>
      </Tooltip>

      <Tooltip content={arquivo_xml_url ? 'XML já enviado (clique para visualizar)' : 'Upload XML'}>
        <button onClick={() => navigate(`/conciliacao/upload-xml/${id}`)} className={`p-1.5 rounded transition ${getButtonClass(!arquivo_xml_url, 'text-indigo-600 hover:bg-indigo-50', 'text-indigo-600 bg-indigo-50', 'text-gray-300', Boolean(arquivo_xml_url))}`}>
          <FileCode className="w-4 h-4" />
        </button>
      </Tooltip>

      {isAdmin && (
        <Tooltip content={isConciliada ? 'Conciliação já finalizada' : !recebido ? 'Registre o recebimento primeiro' : !podeFinalizar ? 'Existem pendências' : 'Finalizar conciliação'}>
          <button onClick={() => !isConciliada && podeFinalizar && handleFinalizar()} disabled={isConciliada || !podeFinalizar} className={`p-1.5 rounded transition ${getButtonClass(!isConciliada && podeFinalizar, 'text-green-600 hover:bg-green-50', isConciliada ? 'text-gray-300' : 'text-green-300')}`}>
            <CheckCircle className="w-4 h-4" />
          </button>
        </Tooltip>
      )}

      <Tooltip content="Listar conciliações associadas">
        <button onClick={() => navigate(`/conciliacao/listar/${id}`)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition">
          <List className="w-4 h-4" />
        </button>
      </Tooltip>

      <Tooltip content="Ver resumo estatístico">
        <button onClick={() => navigate(`/conciliacao/resumo/${id}`)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition">
          <PieChart className="w-4 h-4" />
        </button>
      </Tooltip>

      {isAdmin && (
        <>
          <Tooltip content={isConciliada ? 'Conciliação finalizada' : 'Editar'}>
            <button onClick={() => !isConciliada && navigate(`/conciliacao/editar/${id}`)} disabled={isConciliada} className={`p-1.5 rounded transition ${getButtonClass(!isConciliada, 'text-orange-600 hover:bg-orange-50', 'text-gray-300')}`}>
              <Edit className="w-4 h-4" />
            </button>
          </Tooltip>
          <Tooltip content={isConciliada ? 'Conciliação finalizada' : 'Excluir'}>
            <button onClick={() => !isConciliada && handleDelete()} disabled={isConciliada} className={`p-1.5 rounded transition ${getButtonClass(!isConciliada, 'text-red-600 hover:bg-red-50', 'text-gray-300')}`}>
              <Trash2 className="w-4 h-4" />
            </button>
          </Tooltip>
        </>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function Conciliacao() {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { tenantAtual, unidadeAtual } = useTenant()
  
  const [loading, setLoading] = useState(true)
  const [conciliacoes, setConciliacoes] = useState([])
  const [filteredConciliacoes, setFilteredConciliacoes] = useState([])
  const [stats, setStats] = useState({ 
    total: 0, 
    pendentes: 0, 
    processadas: 0,
    conciliadas: 0, 
    canceladas: 0,
    comGlosa: 0, 
    comRecurso: 0 
  })
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('todas')
  const [dateFilter, setDateFilter] = useState('todos')
  const [itemsPerPage, setItemsPerPage] = useState(25)
  const [currentPage, setCurrentPage] = useState(1)
  const [modalOpen, setModalOpen] = useState(false)
  const [conciliacaoSelecionada, setConciliacaoSelecionada] = useState(null)
  const [ajudaModalOpen, setAjudaModalOpen] = useState(false)

  // Filtro ativo para destacar o card
  const [activeFilter, setActiveFilter] = useState(null)

  useEffect(() => {
    if (tenantAtual?.id) carregarConciliacoes()
  }, [tenantAtual, unidadeAtual])

  useEffect(() => {
    filtrarConciliacoes()
  }, [conciliacoes, searchTerm, statusFilter, dateFilter])

  const carregarConciliacoes = async () => {
    setLoading(true)
    try {
      const tenantId = tenantAtual?.id
      const unidadeId = unidadeAtual?.id

      if (!tenantId) {
        setConciliacoes([])
        setStats({ total: 0, pendentes: 0, processadas: 0, conciliadas: 0, canceladas: 0, comGlosa: 0, comRecurso: 0 })
        setLoading(false)
        return
      }

      let query = supabase.from('conciliacoes').select('*').eq('tenant_id', tenantId).order('created_at', { ascending: false })
      if (unidadeId) query = query.eq('unidade_id', unidadeId)
      
      const { data: conciliacoesData, error } = await query
      if (error) throw error
      
      if (!conciliacoesData || conciliacoesData.length === 0) {
        setConciliacoes([])
        setStats({ total: 0, pendentes: 0, processadas: 0, conciliadas: 0, canceladas: 0, comGlosa: 0, comRecurso: 0 })
        setLoading(false)
        return
      }
      
      const unidadeIds = [...new Set(conciliacoesData.map(c => c.unidade_id).filter(Boolean))]
      const convenioIds = [...new Set(conciliacoesData.map(c => c.convenio_id).filter(Boolean))]
      
      const [unidadesResult, conveniosResult] = await Promise.all([
        unidadeIds.length > 0 ? supabase.from('unidades').select('id, nome').in('id', unidadeIds) : { data: [] },
        convenioIds.length > 0 ? supabase.from('convenios').select('id, nome').in('id', convenioIds) : { data: [] }
      ])
      
      const unidadesMap = (unidadesResult.data || []).reduce((acc, u) => ({ ...acc, [u.id]: u }), {})
      const conveniosMap = (conveniosResult.data || []).reduce((acc, c) => ({ ...acc, [c.id]: c }), {})
      
      const conciliacoesCompletas = conciliacoesData.map(c => ({
        ...c,
        unidades: unidadesMap[c.unidade_id] || { nome: 'N/A' },
        convenios: conveniosMap[c.convenio_id] || { nome: 'N/A' }
      }))
      
      setConciliacoes(conciliacoesCompletas)
      
      const total = conciliacoesCompletas.length
      const pendentes = conciliacoesCompletas.filter(c => c.status === 'pendente').length
      const processadas = conciliacoesCompletas.filter(c => c.status === 'processada').length
      const conciliadas = conciliacoesCompletas.filter(c => c.status === 'conciliada').length
      const canceladas = conciliacoesCompletas.filter(c => c.status === 'cancelada').length
      const comGlosa = conciliacoesCompletas.filter(c => c.valor_glosa > 0).length
      const comRecurso = conciliacoesCompletas.filter(c => c.valor_recurso > 0).length
      
      setStats({ total, pendentes, processadas, conciliadas, canceladas, comGlosa, comRecurso })
      
    } catch (error) {
      console.error('Erro ao carregar conciliações:', error)
    } finally {
      setLoading(false)
    }
  }

  // Função para filtrar por status (chamada ao clicar no card)
  const filtrarPorStatus = (statusKey, filterValue) => {
    if (activeFilter === statusKey) {
      // Se já está ativo, limpa o filtro
      setActiveFilter(null)
      setStatusFilter('todas')
    } else {
      setActiveFilter(statusKey)
      setStatusFilter(filterValue)
    }
  }

  const filtrarConciliacoes = () => {
    let filtered = [...conciliacoes]
    
    if (searchTerm) {
      filtered = filtered.filter(c => 
        c.numero_lote?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.unidades?.nome?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.convenios?.nome?.toLowerCase().includes(searchTerm.toLowerCase())
      )
    }
    
    if (statusFilter !== 'todas') {
      if (statusFilter === 'pendentes') filtered = filtered.filter(c => c.status === 'pendente')
      else if (statusFilter === 'processadas') filtered = filtered.filter(c => c.status === 'processada')
      else if (statusFilter === 'conciliadas') filtered = filtered.filter(c => c.status === 'conciliada')
      else if (statusFilter === 'canceladas') filtered = filtered.filter(c => c.status === 'cancelada')
      else if (statusFilter === 'com_glosa') filtered = filtered.filter(c => c.valor_glosa > 0)
      else if (statusFilter === 'com_recurso') filtered = filtered.filter(c => c.valor_recurso > 0)
      else filtered = filtered.filter(c => c.status === statusFilter)
    }
    
    if (dateFilter === 'hoje') {
      const hoje = new Date().toDateString()
      filtered = filtered.filter(c => new Date(c.created_at).toDateString() === hoje)
    } else if (dateFilter === 'semana') {
      const umaSemana = new Date(); umaSemana.setDate(umaSemana.getDate() - 7)
      filtered = filtered.filter(c => new Date(c.created_at) >= umaSemana)
    } else if (dateFilter === 'mes') {
      const umMes = new Date(); umMes.setMonth(umMes.getMonth() - 1)
      filtered = filtered.filter(c => new Date(c.created_at) >= umMes)
    }
    
    setFilteredConciliacoes(filtered)
    setCurrentPage(1)
  }

  const handleExport = () => {
    const headers = ['ID', 'Pré-Nota', 'Convênio', 'Valor Cobrado', 'Valor Pago', 'Glosa', 'Recurso', 'Apresentação', 'Pagamento', 'Competência', 'Status', 'Unidade']
    const rows = filteredConciliacoes.map(c => [
      c.id?.substring(0, 8), c.numero_lote || '', c.convenios?.nome || '',
      c.valor_cobrado?.toFixed(2) || '0.00', c.valor_pago?.toFixed(2) || '0.00',
      c.valor_glosa?.toFixed(2) || '0.00', c.valor_recurso?.toFixed(2) || '0.00',
      c.data_processamento ? new Date(c.data_processamento).toLocaleDateString('pt-BR') : '',
      c.data_pagamento ? new Date(c.data_pagamento).toLocaleDateString('pt-BR') : '',
      c.data_competencia ? new Date(c.data_competencia).toLocaleDateString('pt-BR') : '',
      c.status, c.unidades?.nome || ''
    ])
    const csv = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n')
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `conciliacoes_${new Date().toISOString().split('T')[0]}.csv`
    a.click()
  }

  const totalPages = Math.ceil(filteredConciliacoes.length / itemsPerPage)
  const paginatedConciliacoes = filteredConciliacoes.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)

  const statusOptions = [
    { value: 'todas', label: 'Todas' }, 
    { value: 'pendentes', label: 'Pendentes' },
    { value: 'processadas', label: 'Processadas' },
    { value: 'conciliadas', label: 'Conciliadas' },
    { value: 'canceladas', label: 'Canceladas' },
    { value: 'com_glosa', label: 'Com Glosa' }, 
    { value: 'com_recurso', label: 'Com Recurso' }
  ]
  const dateOptions = [
    { value: 'todos', label: 'Todos' }, { value: 'hoje', label: 'Hoje' },
    { value: 'semana', label: 'Esta Semana' }, { value: 'mes', label: 'Este Mês' }
  ]

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b px-4 py-3">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <FileText className="w-5 h-5 text-blue-600" />
              Conciliações
            </h1>
            <p className="text-sm text-gray-600">Total: {stats.total} conciliações</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={carregarConciliacoes} className="p-2 border rounded-lg hover:bg-gray-50" title="Atualizar">
              <RefreshCw className="w-4 h-4" />
            </button>
            <button onClick={handleExport} className="flex items-center gap-1.5 px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm">
              <Download className="w-4 h-4" /> Exportar
            </button>
            <button 
              onClick={() => setAjudaModalOpen(true)} 
              className="p-2 border rounded-lg hover:bg-gray-50 text-gray-600 hover:text-blue-600"
              title="Ajuda - O que cada botão faz"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            <button onClick={() => navigate('/conciliacao/nova')} className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm">
              <Plus className="w-4 h-4" /> Nova
            </button>
          </div>
        </div>
      </div>

      <div className="p-4">
        {/* Stats Cards - Com clique para filtrar */}
        <div className="grid grid-cols-2 lg:grid-cols-8 gap-2 mb-4">
          <StatCard 
            title="Total" 
            value={stats.total} 
            icon={FileText} 
            color="blue"
            active={activeFilter === 'total'}
            onClick={() => {
              if (activeFilter === 'total') {
                setActiveFilter(null)
                setStatusFilter('todas')
              } else {
                setActiveFilter('total')
                setStatusFilter('todas')
              }
            }}
          />
          <StatCard 
            title="Pendentes" 
            value={stats.pendentes} 
            icon={Clock} 
            color="yellow"
            active={activeFilter === 'pendentes'}
            onClick={() => filtrarPorStatus('pendentes', 'pendentes')}
          />
          <StatCard 
            title="Processadas" 
            value={stats.processadas} 
            icon={RefreshCw} 
            color="blue"
            active={activeFilter === 'processadas'}
            onClick={() => filtrarPorStatus('processadas', 'processadas')}
          />
          <StatCard 
            title="Finalizadas" 
            value={stats.conciliadas} 
            icon={CheckCircle} 
            color="green"
            active={activeFilter === 'conciliadas'}
            onClick={() => filtrarPorStatus('conciliadas', 'conciliadas')}
          />
          <StatCard 
            title="Canceladas" 
            value={stats.canceladas} 
            icon={X} 
            color="red"
            active={activeFilter === 'canceladas'}
            onClick={() => filtrarPorStatus('canceladas', 'canceladas')}
          />
          <StatCard 
            title="Com Glosa" 
            value={stats.comGlosa} 
            icon={AlertCircle} 
            color="orange"
            active={activeFilter === 'com_glosa'}
            onClick={() => filtrarPorStatus('com_glosa', 'com_glosa')}
          />
          <StatCard 
            title="Com Recurso" 
            value={stats.comRecurso} 
            icon={FileWarning} 
            color="purple"
            active={activeFilter === 'com_recurso'}
            onClick={() => filtrarPorStatus('com_recurso', 'com_recurso')}
          />
          <StatCard 
            title="% Conciliação" 
            value={`${stats.total > 0 ? ((stats.conciliadas / stats.total) * 100).toFixed(0) : 0}%`}
            icon={TrendingUp} 
            color="teal"
            active={false}
            onClick={() => {}}
          />
        </div>

        {/* Filtros */}
        <div className="bg-white rounded-lg border p-3 mb-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input type="text" placeholder="Buscar..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-9 pr-3 py-1.5 border rounded-lg text-sm" />
            </div>
            <FilterDropdown options={statusOptions} value={statusFilter} onChange={(val) => {
              setStatusFilter(val)
              setActiveFilter(val === 'todas' ? null : val)
            }} label="Status" />
            <FilterDropdown options={dateOptions} value={dateFilter} onChange={setDateFilter} label="Período" />
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <Calendar className="w-4 h-4" />
              {new Date().toLocaleDateString('pt-BR')}
            </div>
          </div>
        </div>

        {/* Tabela */}
        <div className="bg-white rounded-lg border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="text-left py-2.5 px-2 text-xs font-medium text-gray-500">ID</th>
                  <th className="text-left py-2.5 px-2 text-xs font-medium text-gray-500">Pré-Nota</th>
                  <th className="text-left py-2.5 px-2 text-xs font-medium text-gray-500">Convênio</th>
                  <th className="text-right py-2.5 px-2 text-xs font-medium text-gray-500">Valor</th>
                  <th className="text-left py-2.5 px-2 text-xs font-medium text-gray-500">Apresentação</th>
                  <th className="text-left py-2.5 px-2 text-xs font-medium text-gray-500">Previsão</th>
                  <th className="text-left py-2.5 px-2 text-xs font-medium text-gray-500">Competência</th>
                  <th className="text-center py-2.5 px-2 text-xs font-medium text-gray-500">Status</th>
                  <th className="text-left py-2.5 px-2 text-xs font-medium text-gray-500">Unidade</th>
                  <th className="text-center py-2.5 px-2 text-xs font-medium text-gray-500">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {paginatedConciliacoes.length === 0 ? (
                  <tr><td colSpan={10} className="text-center py-8 text-gray-500">Nenhuma conciliação encontrada</td></tr>
                ) : (
                  paginatedConciliacoes.map((conc) => (
                    <tr key={conc.id} className="hover:bg-gray-50">
                      <td className="py-2.5 px-2 text-xs font-mono text-gray-500">{conc.id?.substring(0, 8)}...</td>
                      <td className="py-2.5 px-2 text-sm">{conc.numero_lote || '-'}</td>
                      <td className="py-2.5 px-2 text-sm">{conc.convenios?.nome || '-'}</td>
                      <td className="py-2.5 px-2 text-sm text-right font-medium">R$ {(conc.valor_cobrado || 0).toLocaleString('pt-BR')}</td>
                      <td className="py-2.5 px-2 text-sm">{conc.data_processamento ? new Date(conc.data_processamento).toLocaleDateString('pt-BR') : '-'}</td>
                      <td className="py-2.5 px-2 text-sm">{conc.data_pagamento ? new Date(conc.data_pagamento).toLocaleDateString('pt-BR') : '-'}</td>
                      <td className="py-2.5 px-2 text-sm">{conc.data_competencia ? new Date(conc.data_competencia).toLocaleDateString('pt-BR') : '-'}</td>
                      <td className="py-2.5 px-2 text-center"><StatusBadge status={conc.status} /></td>
                      <td className="py-2.5 px-2 text-sm">{conc.unidades?.nome || '-'}</td>
                      <td className="py-2.5 px-2">
                        <ActionButtons conciliacao={conc} onRefresh={carregarConciliacoes} profile={profile} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          
          {filteredConciliacoes.length > 0 && (
            <div className="flex items-center justify-between px-4 py-2.5 border-t">
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <span>Mostrar</span>
                <select value={itemsPerPage} onChange={(e) => setItemsPerPage(Number(e.target.value))} className="px-2 py-1 border rounded">
                  <option value={10}>10</option><option value={25}>25</option><option value={50}>50</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1} className="p-1.5 border rounded disabled:opacity-50">
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-sm">{currentPage} / {totalPages || 1}</span>
                <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} className="p-1.5 border rounded disabled:opacity-50">
                  <ChevronRightIcon className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal Detalhes */}
      {modalOpen && conciliacaoSelecionada && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[85vh] overflow-hidden mx-4">
            <div className="flex items-center justify-between p-4 border-b">
              <h2 className="font-bold text-gray-900">Detalhes da Conciliação</h2>
              <button onClick={() => setModalOpen(false)} className="p-1.5 hover:bg-gray-100 rounded"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-4 overflow-y-auto max-h-[calc(85vh-70px)]">
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div className="bg-gray-50 p-3 rounded"><p className="text-xs text-gray-500">Unidade</p><p className="font-medium">{conciliacaoSelecionada.unidades?.nome || 'N/A'}</p></div>
                <div className="bg-gray-50 p-3 rounded"><p className="text-xs text-gray-500">Convênio</p><p className="font-medium">{conciliacaoSelecionada.convenios?.nome || 'N/A'}</p></div>
              </div>
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div className="bg-gray-50 p-3 rounded"><p className="text-xs text-gray-500">Pré-Nota</p><p className="font-medium">{conciliacaoSelecionada.numero_lote || 'N/A'}</p></div>
                <div className="bg-gray-50 p-3 rounded"><p className="text-xs text-gray-500">Protocolo</p><p className="font-medium">{conciliacaoSelecionada.protocolo || 'N/A'}</p></div>
              </div>
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-3 mb-4">
                <div className="grid grid-cols-2 gap-3">
                  <div><p className="text-xs text-gray-600">Valor Cobrado</p><p className="text-lg font-bold">R$ {(conciliacaoSelecionada.valor_cobrado || 0).toLocaleString('pt-BR')}</p></div>
                  <div><p className="text-xs text-gray-600">Valor Pago</p><p className="text-lg font-bold text-green-600">R$ {(conciliacaoSelecionada.valor_pago || 0).toLocaleString('pt-BR')}</p></div>
                  <div><p className="text-xs text-gray-600">Valor Glosa</p><p className="text-lg font-bold text-red-600">R$ {(conciliacaoSelecionada.valor_glosa || 0).toLocaleString('pt-BR')}</p></div>
                  <div><p className="text-xs text-gray-600">Valor Recurso</p><p className="text-lg font-bold text-purple-600">R$ {(conciliacaoSelecionada.valor_recurso || 0).toLocaleString('pt-BR')}</p></div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <p className="text-sm text-gray-600">Status:</p>
                <StatusBadge status={conciliacaoSelecionada.status} />
              </div>
            </div>
            <div className="p-4 border-t bg-gray-50 flex justify-end">
              <button onClick={() => setModalOpen(false)} className="px-4 py-1.5 border rounded-lg hover:bg-white text-sm">Fechar</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Ajuda dos Botões */}
      <AjudaBotoesModal isOpen={ajudaModalOpen} onClose={() => setAjudaModalOpen(false)} />
    </div>
  )
}
