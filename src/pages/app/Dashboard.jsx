// =============================================
// ARQUIVO COMPLETO: Dashboard.jsx
// =============================================
import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { 
  DollarSign, FileText, AlertCircle, PieChart,
  Clock, TrendingUp, Calendar, Download, Eye,
  ChevronRight, Building2, CheckCircle, BarChart3,
  Upload, Filter, RefreshCw, TrendingDown, Wallet,
  CreditCard, FileWarning, Receipt, Hash, X, Edit,
  ExternalLink, List, Printer, Sparkles, Shield, Zap,
  Layers, FileSpreadsheet, ClipboardList, Loader
} from 'lucide-react'
import { PrintPDFButton } from '../../components/PrintPDFButton'
import { getPeriodoData } from '../../utils/pdfUtils'

// =============================================
// CONSTANTES
// =============================================
const meses = [
  { value: 0, label: 'Janeiro' },
  { value: 1, label: 'Fevereiro' },
  { value: 2, label: 'Março' },
  { value: 3, label: 'Abril' },
  { value: 4, label: 'Maio' },
  { value: 5, label: 'Junho' },
  { value: 6, label: 'Julho' },
  { value: 7, label: 'Agosto' },
  { value: 8, label: 'Setembro' },
  { value: 9, label: 'Outubro' },
  { value: 10, label: 'Novembro' },
  { value: 11, label: 'Dezembro' }
]

// =============================================
// COMPONENTE: MonthYearFilter
// =============================================
const MonthYearFilter = ({ mesSelecionado, anoSelecionado, setMesSelecionado, setAnoSelecionado, onFilter, anosDisponiveis, loadingAnos }) => {
  return (
    <div className="flex flex-wrap items-center gap-3 bg-white p-2 rounded-xl border border-gray-200 shadow-sm">
      <div className="flex items-center gap-2 px-3">
        <Calendar className="w-4 h-4 text-sky-500" />
        <span className="text-sm font-medium text-gray-700">Período:</span>
      </div>
      
      <select
        value={mesSelecionado}
        onChange={(e) => setMesSelecionado(parseInt(e.target.value))}
        className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-sky-500"
      >
        {meses.map(mes => (
          <option key={mes.value} value={mes.value}>{mes.label}</option>
        ))}
      </select>
      
      <select
        value={anoSelecionado}
        onChange={(e) => setAnoSelecionado(parseInt(e.target.value))}
        className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-sky-500"
        disabled={loadingAnos}
      >
        {loadingAnos ? (
          <option value="">Carregando...</option>
        ) : (
          anosDisponiveis.map(ano => (
            <option key={ano} value={ano}>{ano}</option>
          ))
        )}
      </select>
      
      <button
        onClick={onFilter}
        className="px-4 py-1.5 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-lg text-sm hover:from-sky-600 hover:to-indigo-600 flex items-center gap-2 transition shadow-sm"
      >
        <Filter className="w-3 h-3" />
        Filtrar
      </button>
    </div>
  )
}

// =============================================
// COMPONENTE: ModalDetalhesGlosa
// =============================================
const ModalDetalhesGlosa = ({ isOpen, onClose, glosa, navigate, tenantAtual, unidadeAtual }) => {
  const [guiaInfo, setGuiaInfo] = useState(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (isOpen && glosa?.guia_tiss_id) {
      carregarInfoGuia()
    }
  }, [isOpen, glosa])

  const carregarInfoGuia = async () => {
    setLoading(true)
    try {
      const { data: guia, error } = await supabase
        .from('guias_tiss')
        .select(`
          id,
          numero_guia,
          numero_guia_prestador,
          valor_total_guia,
          valor_pago_guia,
          valor_glosa_guia,
          status,
          data_realizacao,
          procedimentos,
          itens
        `)
        .eq('id', glosa.guia_tiss_id)
        .single()

      if (error) throw error
      setGuiaInfo(guia)
    } catch (error) {
      console.error('Erro ao carregar informações da guia:', error)
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen || !glosa) return null

  const itensGlosados = []
  
  if (glosa.metadata?.itens && Array.isArray(glosa.metadata.itens)) {
    itensGlosados.push(...glosa.metadata.itens)
  }
  
  if (guiaInfo?.itens && Array.isArray(guiaInfo.itens)) {
    const itensComGlosa = guiaInfo.itens.filter(item => item.valor_glosa > 0)
    itensGlosados.push(...itensComGlosa)
  }
  
  if (guiaInfo?.procedimentos && Array.isArray(guiaInfo.procedimentos)) {
    const procedimentosComGlosa = guiaInfo.procedimentos.filter(proc => proc.valor_glosa > 0)
    itensGlosados.push(...procedimentosComGlosa)
  }

  const itensUnicos = itensGlosados.reduce((acc, item) => {
    const key = item.sequencial_item || item.codigo_procedimento
    if (!acc.find(i => (i.sequencial_item || i.codigo_procedimento) === key)) {
      acc.push(item)
    }
    return acc
  }, [])

  const periodo = {
    inicio: new Date().toISOString().split('T')[0],
    fim: new Date().toISOString().split('T')[0]
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden mx-4 animate-scaleIn">
        <div className="flex items-center justify-between p-5 border-b bg-gradient-to-r from-amber-500 to-orange-500">
          <div>
            <h3 className="font-bold text-xl text-white flex items-center gap-2">
              <AlertCircle className="w-5 h-5" />
              Detalhes da Glosa
            </h3>
            <p className="text-white/80 text-sm mt-0.5">
              {glosa.unidades?.nome || 'N/A'} • {glosa.convenios?.nome || 'N/A'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <PrintPDFButton
              template="glosas"
              data={[glosa]}
              periodo={periodo}
              tenant={tenantAtual}
              unidade={unidadeAtual}
              title="Relatório de Glosa"
            />
            <button onClick={onClose} className="p-1.5 hover:bg-white/20 rounded-xl transition">
              <X className="w-5 h-5 text-white" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto max-h-[calc(90vh-100px)]">
          <div className="p-5 bg-gradient-to-r from-amber-50 to-orange-50 border-b">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="text-center">
                <p className="text-xs text-gray-500">Valor da Glosa</p>
                <p className="text-2xl font-bold text-rose-600">
                  R$ {(glosa.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </p>
              </div>
              <div className="text-center">
                <p className="text-xs text-gray-500">Código da Glosa</p>
                <p className="text-lg font-bold text-gray-900">{glosa.codigo_glosa || 'N/A'}</p>
              </div>
              <div className="text-center">
                <p className="text-xs text-gray-500">Data de Cadastro</p>
                <p className="text-lg font-bold text-gray-900">
                  {glosa.created_at ? new Date(glosa.created_at).toLocaleDateString('pt-BR') : 'N/A'}
                </p>
              </div>
              <div className="text-center">
                <p className="text-xs text-gray-500">Número da Guia</p>
                <p className="text-lg font-bold text-gray-900">
                  {guiaInfo?.numero_guia || glosa.metadata?.numero_guia || 'N/A'}
                </p>
              </div>
            </div>
          </div>

          <div className="p-5 border-b">
            <h4 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
              <FileText className="w-4 h-4 text-amber-600" />
              Descrição
            </h4>
            <p className="text-gray-700 bg-gray-50 p-3 rounded-lg">
              {glosa.descricao || glosa.motivo || 'Sem descrição'}
            </p>
          </div>

          <div className="p-5">
            <h4 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Layers className="w-5 h-5 text-amber-600" />
              Itens Glosados
              <span className="px-2 py-0.5 bg-amber-100 text-amber-700 rounded-full text-xs">
                {itensUnicos.length} itens
              </span>
            </h4>

            {loading ? (
              <div className="flex justify-center py-8">
                <Loader className="w-8 h-8 animate-spin text-amber-600" />
              </div>
            ) : itensUnicos.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-gray-500">Nenhum item glosado encontrado</p>
              </div>
            ) : (
              <div className="space-y-3">
                {itensUnicos.map((item, idx) => (
                  <div key={idx} className="border border-gray-200 rounded-xl overflow-hidden hover:bg-gray-50 transition">
                    <div className="bg-gray-50 p-3 flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-2">
                        <FileSpreadsheet className="w-4 h-4 text-gray-500" />
                        <span className="font-mono text-sm font-medium text-gray-900">
                          {item.codigo_procedimento || 'N/A'}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-gray-500">
                          {item.descricao_procedimento || item.descricao || 'Procedimento'}
                        </span>
                      </div>
                    </div>
                    
                    <div className="p-3">
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                        <div>
                          <p className="text-xs text-gray-500">Data</p>
                          <p className="font-medium">
                            {item.data_realizacao ? new Date(item.data_realizacao).toLocaleDateString('pt-BR') : 'N/A'}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Quantidade</p>
                          <p className="font-medium">{item.quantidade || 1}</p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Valor Informado</p>
                          <p className="font-medium">
                            R$ {(item.valor_informado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Valor Glosado</p>
                          <p className="font-medium text-rose-600">
                            R$ {(item.valor_glosa || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </p>
                        </div>
                      </div>
                      {item.codigo_glosa && (
                        <div className="mt-2 text-xs text-gray-500">
                          Código da Glosa: {item.codigo_glosa}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="p-5 border-t bg-gray-50 flex justify-end gap-3 rounded-b-2xl">
          <button
            onClick={() => {
              onClose()
              if (glosa?.conciliacao_id) {
                navigate(`/conciliacao/glosas/${glosa.conciliacao_id}`)
              }
            }}
            className="px-4 py-2 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-xl hover:from-amber-600 hover:to-orange-600 transition flex items-center gap-2 shadow-sm"
          >
            <ExternalLink className="w-4 h-4" /> Ver Todas as Glosas
          </button>
          <button onClick={onClose} className="px-4 py-2 border border-gray-200 text-gray-700 rounded-xl hover:bg-white transition">
            Fechar
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: GlosasRecentes
// =============================================
const GlosasRecentes = ({ data, onViewGlosa }) => {
  const [modalGuiasAberto, setModalGuiasAberto] = useState(false)
  const [loteSelecionado, setLoteSelecionado] = useState(null)
  const [guiasGlosadas, setGuiasGlosadas] = useState([])
  const [loadingGuias, setLoadingGuias] = useState(false)
  const navigate = useNavigate()

  const glosasPorLote = data.reduce((acc, glosa) => {
    const loteId = glosa.conciliacao_id
    if (!acc[loteId]) {
      acc[loteId] = {
        conciliacao_id: loteId,
        unidade: glosa.unidades?.nome || 'N/A',
        convenio: glosa.convenios?.nome || 'N/A',
        numero_lote: glosa.numero_lote || loteId?.slice(-8) || 'N/A',
        valor_cobrado: glosa.valor_cobrado || 0,
        total_glosa: 0,
        quantidade: 0,
        glosas: [],
        data_mais_recente: glosa.created_at
      }
    }
    acc[loteId].total_glosa += (glosa.valor || 0)
    acc[loteId].quantidade += 1
    acc[loteId].glosas.push(glosa)
    return acc
  }, {})

  const lotesComGlosas = Object.values(glosasPorLote).sort((a, b) => 
    new Date(b.data_mais_recente) - new Date(a.data_mais_recente)
  )

  const getStatusBadge = (status) => {
    const config = {
      pendente: { bg: 'bg-amber-100', text: 'text-amber-700' },
      em_recurso: { bg: 'bg-sky-100', text: 'text-sky-700' },
      deferida: { bg: 'bg-emerald-100', text: 'text-emerald-700' },
      indeferida: { bg: 'bg-rose-100', text: 'text-rose-700' },
      cancelada: { bg: 'bg-gray-100', text: 'text-gray-700' }
    }
    
    const labels = {
      pendente: 'Pendente',
      em_recurso: 'Em Recurso',
      deferida: 'Deferida',
      indeferida: 'Indeferida',
      cancelada: 'Cancelada'
    }
    
    const style = config[status] || { bg: 'bg-gray-100', text: 'text-gray-700' }
    
    return (
      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${style.bg} ${style.text}`}>
        {labels[status] || status}
      </span>
    )
  }

  const carregarGuiasGlosadas = async (conciliacaoId) => {
    setLoadingGuias(true)
    try {
      const { data: guias, error } = await supabase
        .from('guias_tiss')
        .select(`
          id,
          numero_guia,
          valor_total_guia,
          valor_pago_guia,
          valor_glosa_guia,
          status,
          glosas:glosas (
            id,
            valor,
            descricao,
            codigo_glosa,
            tipo_glosa,
            status
          )
        `)
        .eq('conciliacao_id', conciliacaoId)
        .gt('valor_glosa_guia', 0)

      if (error) throw error
      setGuiasGlosadas(guias || [])
    } catch (error) {
      console.error('Erro ao carregar guias glosadas:', error)
    } finally {
      setLoadingGuias(false)
    }
  }

  const handleAbrirModalGuias = async (lote) => {
    setLoteSelecionado(lote)
    setModalGuiasAberto(true)
    await carregarGuiasGlosadas(lote.conciliacao_id)
  }

  if (lotesComGlosas.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500">Nenhuma glosa encontrada</p>
      </div>
    )
  }

  return (
    <>
      <div className="space-y-4 max-h-[500px] overflow-y-auto">
        {lotesComGlosas.map((lote) => (
          <div 
            key={lote.conciliacao_id}
            className="border border-gray-100 rounded-xl overflow-hidden hover:shadow-md transition-all cursor-pointer bg-white"
            onClick={() => handleAbrirModalGuias(lote)}
          >
            <div className="bg-gradient-to-r from-gray-50 to-white p-4 border-b border-gray-100">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-gray-900">
                      {lote.unidade}
                    </span>
                    <span className="text-xs text-gray-400">•</span>
                    <span className="text-sm text-gray-600">
                      {lote.convenio}
                    </span>
                    <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">
                      {lote.quantidade} glosa{lote.quantidade !== 1 ? 's' : ''}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Lote: {lote.numero_lote}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-gray-500 line-through">
                    R$ {lote.valor_cobrado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </p>
                  <p className="text-xl font-bold text-rose-600">
                    R$ {lote.total_glosa.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white p-3 space-y-2 max-h-[200px] overflow-y-auto">
              {lote.glosas.slice(0, 3).map((glosa, idx) => (
                <div key={glosa.id} className="flex items-start justify-between text-sm border-l-2 border-amber-400 pl-3 py-1 hover:bg-gray-50 rounded-r">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs text-gray-500">
                        Cód: {glosa.codigo_glosa || 'N/A'}
                      </span>
                      <span className="text-xs text-gray-400">•</span>
                      <span className="text-xs text-gray-600 line-clamp-1">
                        {glosa.descricao || glosa.motivo || 'Sem descrição'}
                      </span>
                    </div>
                  </div>
                  <div className="text-right ml-3">
                    <p className="font-semibold text-rose-600 text-sm">
                      R$ {(glosa.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                </div>
              ))}
              
              {lote.glosas.length > 3 && (
                <div className="text-center pt-1">
                  <span className="text-xs text-sky-600">
                    + {lote.glosas.length - 3} outra{lote.glosas.length - 3 !== 1 ? 's' : ''} glosa(s)
                  </span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Modal de Guias Glosadas */}
      {modalGuiasAberto && loteSelecionado && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden mx-4 animate-scaleIn">
            <div className="flex items-center justify-between p-5 border-b bg-gradient-to-r from-amber-500 to-orange-500">
              <div>
                <h3 className="font-bold text-xl text-white flex items-center gap-2">
                  <Layers className="w-5 h-5" />
                  Guias Glosadas
                </h3>
                <p className="text-white/80 text-sm mt-0.5">
                  {loteSelecionado.unidade} • {loteSelecionado.convenio} • Lote: {loteSelecionado.numero_lote}
                </p>
              </div>
              <button onClick={() => setModalGuiasAberto(false)} className="p-1.5 hover:bg-white/20 rounded-xl transition">
                <X className="w-5 h-5 text-white" />
              </button>
            </div>

            <div className="overflow-y-auto max-h-[calc(90vh-100px)]">
              <div className="p-5 bg-gradient-to-r from-amber-50 to-orange-50 border-b">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="text-center">
                    <p className="text-xs text-gray-500">Total de Glosas</p>
                    <p className="text-2xl font-bold text-rose-600">
                      R$ {loteSelecionado.total_glosa.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-gray-500">Quantidade de Glosas</p>
                    <p className="text-2xl font-bold text-gray-900">{loteSelecionado.quantidade}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-gray-500">Guias Glosadas</p>
                    <p className="text-2xl font-bold text-gray-900">{guiasGlosadas.length}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-gray-500">Valor Apresentado</p>
                    <p className="text-2xl font-bold text-gray-900">
                      R$ {loteSelecionado.valor_cobrado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-5 border-b">
                <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-600" />
                  Glosas do Lote
                  <span className="px-2 py-0.5 bg-amber-100 text-amber-700 rounded-full text-xs">
                    {loteSelecionado.quantidade}
                  </span>
                </h4>
                <div className="space-y-2">
                  {loteSelecionado.glosas.map((glosa) => (
                    <div key={glosa.id} className="flex items-start justify-between text-sm border-l-2 border-amber-400 pl-3 py-2 hover:bg-gray-50 rounded-r">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs text-gray-500">
                            Cód: {glosa.codigo_glosa || 'N/A'}
                          </span>
                          <span className="text-xs text-gray-400">•</span>
                          <span className="text-xs text-gray-600">
                            {glosa.descricao || glosa.motivo || 'Sem descrição'}
                          </span>
                        </div>
                      </div>
                      <div className="text-right ml-3">
                        <p className="font-semibold text-rose-600 text-sm">
                          R$ {(glosa.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-5">
                <h4 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  <FileSpreadsheet className="w-5 h-5 text-amber-600" />
                  Guias com Glosa
                  <span className="px-2 py-0.5 bg-amber-100 text-amber-700 rounded-full text-xs">
                    {guiasGlosadas.length} guias
                  </span>
                </h4>

                {loadingGuias ? (
                  <div className="flex justify-center py-8">
                    <Loader className="w-8 h-8 animate-spin text-amber-600" />
                  </div>
                ) : guiasGlosadas.length === 0 ? (
                  <div className="text-center py-8">
                    <p className="text-gray-500">Nenhuma guia glosada encontrada</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {guiasGlosadas.map((guia) => (
                      <div key={guia.id} className="border border-gray-200 rounded-xl overflow-hidden">
                        <div className="bg-gray-50 p-3 flex items-center justify-between flex-wrap gap-2">
                          <div className="flex items-center gap-2">
                            <FileSpreadsheet className="w-4 h-4 text-gray-500" />
                            <span className="font-mono text-sm font-medium text-gray-900">
                              Guia: {guia.numero_guia || 'N/A'}
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-xs text-gray-500">
                              Valor: R$ {(guia.valor_total_guia || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            </span>
                            <span className="text-xs font-semibold text-rose-600">
                              Glosa: R$ {(guia.valor_glosa_guia || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            </span>
                          </div>
                        </div>
                        
                        <div className="p-3 space-y-2">
                          {guia.glosas?.map((g) => (
                            <div key={g.id} className="flex items-start justify-between text-sm border-l-2 border-amber-400 pl-3 py-1 hover:bg-gray-50 rounded-r">
                              <div className="flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-mono text-xs text-gray-500">
                                    Cód: {g.codigo_glosa || 'N/A'}
                                  </span>
                                  <span className="text-xs text-gray-400">•</span>
                                  <span className="text-xs text-gray-600 line-clamp-1">
                                    {g.descricao || 'Sem descrição'}
                                  </span>
                                </div>
                              </div>
                              <div className="text-right ml-3">
                                <p className="font-semibold text-rose-600 text-sm">
                                  R$ {(g.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="p-5 border-t bg-gray-50 flex justify-end gap-3 rounded-b-2xl">
              <button
                onClick={() => {
                  setModalGuiasAberto(false)
                  navigate(`/conciliacao/glosas/${loteSelecionado.conciliacao_id}`)
                }}
                className="px-4 py-2 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-xl hover:from-amber-600 hover:to-orange-600 transition flex items-center gap-2 shadow-sm"
              >
                <ExternalLink className="w-4 h-4" /> Ver Todas as Glosas
              </button>
              <button onClick={() => setModalGuiasAberto(false)} className="px-4 py-2 border border-gray-200 text-gray-700 rounded-xl hover:bg-white transition">
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

// =============================================
// COMPONENTE: QuickStatCard
// =============================================
const QuickStatCard = ({ title, value, subtitle, icon: Icon, color, onClick }) => {
  const gradients = {
    yellow: 'from-amber-500 to-orange-500',
    blue: 'from-sky-500 to-indigo-500',
    green: 'from-emerald-500 to-teal-500',
    red: 'from-rose-500 to-red-500',
    purple: 'from-purple-500 to-indigo-500',
    orange: 'from-orange-500 to-amber-500',
    gray: 'from-gray-500 to-gray-600',
    indigo: 'from-indigo-500 to-purple-500',
    teal: 'from-teal-500 to-emerald-500'
  }
  
  const bgColors = {
    yellow: 'bg-amber-50',
    blue: 'bg-sky-50',
    green: 'bg-emerald-50',
    red: 'bg-rose-50',
    purple: 'bg-purple-50',
    orange: 'bg-orange-50',
    gray: 'bg-gray-50',
    indigo: 'bg-indigo-50',
    teal: 'bg-teal-50'
  }
  
  const gradient = gradients[color] || gradients.blue
  const bgColor = bgColors[color] || bgColors.blue

  return (
    <div 
      className={`${bgColor} border border-${color}-200 rounded-xl p-5 cursor-pointer transition-all duration-200 transform hover:scale-[1.02] hover:shadow-lg`}
      onClick={onClick}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <p className="text-3xl font-bold text-gray-900 mt-2">{value}</p>
          <p className="text-xs text-gray-500 mt-1">{subtitle}</p>
        </div>
        <div className={`p-3 rounded-xl bg-gradient-to-r ${gradient} shadow-md`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: MetricCard
// =============================================
const MetricCard = ({ title, value, icon: Icon, color, change, prefix = '', suffix = '' }) => {
  const gradients = {
    blue: 'from-sky-500 to-indigo-500',
    green: 'from-emerald-500 to-teal-500',
    yellow: 'from-amber-500 to-orange-500',
    red: 'from-rose-500 to-red-500',
    purple: 'from-purple-500 to-indigo-500',
    indigo: 'from-indigo-500 to-purple-500',
    orange: 'from-orange-500 to-amber-500',
    teal: 'from-teal-500 to-emerald-500'
  }
  
  const gradient = gradients[color] || gradients.blue

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-all">
      <div className="flex items-center justify-between mb-4">
        <div className={`p-3 rounded-xl bg-gradient-to-r ${gradient} shadow-md`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
        {change !== undefined && (
          <span className={`text-xs font-medium flex items-center gap-1 ${change > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
            {change > 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
            {change > 0 ? '+' : ''}{change}%
          </span>
        )}
      </div>
      <h3 className="text-sm font-medium text-gray-500">{title}</h3>
      <p className="text-2xl font-bold text-gray-900 mt-1">
        {prefix}{typeof value === 'number' ? value.toLocaleString('pt-BR') : value}{suffix}
      </p>
    </div>
  )
}

// =============================================
// COMPONENTE: SimpleBarChart
// =============================================
const SimpleBarChart = ({ data }) => {
  const maxValue = Math.max(...data.map(d => d.valor || 0), 1)
  
  if (data.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500">Nenhum dado disponível para o período selecionado</p>
      </div>
    )
  }
  
  return (
    <div className="space-y-3">
      {data.map((item, index) => (
        <div key={index}>
          <div className="flex justify-between text-sm mb-1">
            <span className="text-gray-600 truncate max-w-[150px]">{item.nome || item.label}</span>
            <span className="font-semibold text-gray-900">
              R$ {(item.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </span>
          </div>
          <div className="w-full bg-gray-100 rounded-full h-2.5">
            <div 
              className="h-2.5 rounded-full bg-gradient-to-r from-sky-500 to-indigo-500 transition-all duration-500"
              style={{ width: `${((item.valor || 0) / maxValue) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

// =============================================
// COMPONENTE: LineChart MELHORADO
// =============================================
const LineChart = ({ data, title, onDataPointClick }) => {
  const [hoveredIndex, setHoveredIndex] = useState(null)
  const [tooltipPosition, setTooltipPosition] = useState({ x: 0, y: 0 })
  const chartRef = useRef(null)

  if (!data || data.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <BarChart3 className="w-8 h-8 text-gray-400" />
        </div>
        <p className="text-gray-500">Nenhum dado disponível para o período</p>
        <p className="text-xs text-gray-400 mt-1">Selecione outro período ou verifique os dados</p>
      </div>
    )
  }

  // Calcular valores para o gráfico
  const maxValue = Math.max(...data.map(d => d.valor || 0), 1)
  const minValue = Math.min(...data.map(d => d.valor || 0), 0)
  const range = maxValue - minValue || 1
  const padding = range * 0.1

  // Preparar dados para o gráfico
  const chartData = data.map((item, index) => ({
    ...item,
    x: (index / (data.length - 1 || 1)) * 100,
    y: 100 - (((item.valor || 0) - minValue + padding) / (range + padding * 2)) * 100,
    displayValue: `R$ ${(item.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
  }))

  // Calcular pontos para a linha
  const points = chartData.map(d => `${d.x},${d.y}`).join(' ')

  // Calcular área sob a curva
  const areaPoints = chartData.map(d => `${d.x},${d.y}`).join(' ') + ` 100,100 0,100`

  // Calcular estatísticas
  const total = data.reduce((sum, d) => sum + (d.valor || 0), 0)
  const media = total / data.length
  const max = Math.max(...data.map(d => d.valor || 0))
  const min = Math.min(...data.map(d => d.valor || 0))
  const tendencia = data.length > 1 ? 
    ((data[data.length - 1].valor || 0) - (data[0].valor || 0)) / (data[0].valor || 1) * 100 : 0

  // Encontrar índices para máximo e mínimo
  const maxIndex = data.findIndex(d => d.valor === max)
  const minIndex = data.findIndex(d => d.valor === min)

  // Formatar valor para tooltip
  const formatValue = (value) => {
    return `R$ ${value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  }

  // Handler para hover nos pontos
  const handlePointHover = (index, event) => {
    const rect = event.currentTarget.getBoundingClientRect()
    setHoveredIndex(index)
    setTooltipPosition({
      x: event.clientX - rect.left + 10,
      y: event.clientY - rect.top - 10
    })
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-all">
      {/* Cabeçalho com estatísticas */}
      <div className="flex flex-wrap items-start justify-between mb-6 gap-4">
        <div>
          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-sky-500" />
            {title || 'Evolução do Faturamento'}
          </h3>
          <p className="text-xs text-gray-500 mt-1">
            Período: {data[0]?.mes} a {data[data.length - 1]?.mes}
          </p>
        </div>
        <div className="flex flex-wrap gap-4 bg-gray-50 rounded-xl p-3">
          <div className="text-center">
            <p className="text-xs text-gray-500">Total</p>
            <p className="text-sm font-bold text-gray-900">{formatValue(total)}</p>
          </div>
          <div className="text-center">
            <p className="text-xs text-gray-500">Média</p>
            <p className="text-sm font-bold text-gray-900">{formatValue(media)}</p>
          </div>
          <div className="text-center">
            <p className="text-xs text-gray-500">Tendência</p>
            <p className={`text-sm font-bold flex items-center gap-1 ${tendencia >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
              {tendencia >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              {tendencia >= 0 ? '+' : ''}{tendencia.toFixed(1)}%
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-gray-500">Períodos</p>
            <p className="text-sm font-bold text-gray-900">{data.length}</p>
          </div>
        </div>
      </div>

      {/* Gráfico */}
      <div className="relative" ref={chartRef}>
        <svg 
          className="w-full h-64" 
          viewBox="0 0 100 100" 
          preserveAspectRatio="none"
          style={{ backgroundColor: 'transparent' }}
        >
          {/* Grid lines */}
          {[0, 25, 50, 75, 100].map((y) => (
            <line
              key={y}
              x1="0"
              y1={y}
              x2="100"
              y2={y}
              stroke="#f3f4f6"
              strokeWidth="0.5"
              strokeDasharray="2,2"
            />
          ))}

          {/* Área sob a curva com gradiente */}
          <defs>
            <linearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.3" />
              <stop offset="50%" stopColor="#3b82f6" stopOpacity="0.1" />
              <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.02" />
            </linearGradient>
            <linearGradient id="areaGradientHover" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6366f1" stopOpacity="0.4" />
              <stop offset="50%" stopColor="#6366f1" stopOpacity="0.15" />
              <stop offset="100%" stopColor="#6366f1" stopOpacity="0.05" />
            </linearGradient>
            <filter id="shadow">
              <feDropShadow dx="0" dy="2" stdDeviation="3" floodOpacity="0.15" />
            </filter>
          </defs>

          {/* Área sob a curva */}
          <polygon
            fill="url(#areaGradient)"
            points={areaPoints}
            opacity="0.8"
          />

          {/* Linha do gráfico */}
          <polyline
            fill="none"
            stroke="#3b82f6"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={points}
            className="transition-all duration-300"
            filter="url(#shadow)"
          />

          {/* Pontos do gráfico */}
          {chartData.map((item, index) => {
            const isMax = index === maxIndex
            const isMin = index === minIndex
            const isHovered = hoveredIndex === index

            return (
              <g key={index}>
                {/* Círculo do ponto */}
                <circle
                  cx={item.x}
                  cy={item.y}
                  r={isHovered ? 6 : isMax || isMin ? 5 : 3.5}
                  fill={isMax ? '#10b981' : isMin ? '#ef4444' : '#3b82f6'}
                  stroke="white"
                  strokeWidth={isHovered ? 2.5 : isMax || isMin ? 2 : 1.5}
                  className="transition-all duration-200 cursor-pointer hover:scale-125"
                  onMouseEnter={(e) => handlePointHover(index, e)}
                  onMouseLeave={() => setHoveredIndex(null)}
                  onClick={() => {
                    if (onDataPointClick) {
                      onDataPointClick(item)
                    }
                  }}
                />

                {/* Anel pulsante para ponto mais alto */}
                {isMax && (
                  <circle
                    cx={item.x}
                    cy={item.y}
                    r="8"
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="1.5"
                    opacity="0.4"
                  >
                    <animate
                      attributeName="r"
                      from="8"
                      to="14"
                      dur="1.5s"
                      repeatCount="indefinite"
                    />
                    <animate
                      attributeName="opacity"
                      from="0.4"
                      to="0"
                      dur="1.5s"
                      repeatCount="indefinite"
                    />
                  </circle>
                )}

                {/* Label do valor máximo */}
                {isMax && (
                  <text
                    x={item.x}
                    y={item.y - 12}
                    textAnchor="middle"
                    fontSize="3.5"
                    fill="#10b981"
                    fontWeight="bold"
                    className="select-none"
                  >
                    ▲
                  </text>
                )}

                {/* Label do valor mínimo */}
                {isMin && (
                  <text
                    x={item.x}
                    y={item.y + 14}
                    textAnchor="middle"
                    fontSize="3.5"
                    fill="#ef4444"
                    fontWeight="bold"
                    className="select-none"
                  >
                    ▼
                  </text>
                )}
              </g>
            )
          })}

          {/* Tooltip personalizado */}
          {hoveredIndex !== null && chartData[hoveredIndex] && (
            <g transform={`translate(${chartData[hoveredIndex].x}, ${chartData[hoveredIndex].y - 15})`}>
              <rect
                x="-25"
                y="-30"
                width="50"
                height="25"
                rx="4"
                fill="white"
                stroke="#e5e7eb"
                strokeWidth="1"
                filter="url(#shadow)"
              />
              <text
                x="0"
                y="-15"
                textAnchor="middle"
                fontSize="3.5"
                fill="#1f2937"
                fontWeight="bold"
              >
                {chartData[hoveredIndex].mes}
              </text>
              <text
                x="0"
                y="-3"
                textAnchor="middle"
                fontSize="3.8"
                fill="#3b82f6"
                fontWeight="bold"
              >
                {chartData[hoveredIndex].displayValue}
              </text>
            </g>
          )}
        </svg>

        {/* Legendas dos meses */}
        <div className="flex justify-between mt-2 px-1">
          {data.map((item, index) => (
            <span 
              key={index} 
              className={`text-xs font-medium transition-colors ${
                index === maxIndex ? 'text-emerald-600' : 
                index === minIndex ? 'text-rose-500' : 
                'text-gray-500'
              } hover:text-gray-700 cursor-pointer`}
              onClick={() => {
                if (onDataPointClick) {
                  onDataPointClick(item)
                }
              }}
            >
              {item.mes}
            </span>
          ))}
        </div>
      </div>

      {/* Estatísticas detalhadas */}
      <div className="grid grid-cols-3 gap-4 mt-6 pt-4 border-t border-gray-100">
        <div className="flex items-center gap-3">
          <div className="w-3 h-3 rounded-full bg-emerald-500"></div>
          <div>
            <p className="text-xs text-gray-500">Maior valor</p>
            <p className="text-sm font-semibold text-gray-900">{formatValue(max)}</p>
            <p className="text-xs text-gray-400">{data[maxIndex]?.mes}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-3 h-3 rounded-full bg-rose-500"></div>
          <div>
            <p className="text-xs text-gray-500">Menor valor</p>
            <p className="text-sm font-semibold text-gray-900">{formatValue(min)}</p>
            <p className="text-xs text-gray-400">{data[minIndex]?.mes}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-3 h-3 rounded-full bg-sky-500"></div>
          <div>
            <p className="text-xs text-gray-500">Variação</p>
            <p className="text-sm font-semibold text-gray-900">
              {formatValue(max - min)}
            </p>
            <p className="text-xs text-gray-400">
              {((max - min) / (min || 1) * 100).toFixed(1)}% de variação
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: ChartControls
// =============================================
const ChartControls = ({ onPeriodChange, onExport, periods }) => {
  const [selectedPeriod, setSelectedPeriod] = useState('6')

  const handlePeriodChange = (period) => {
    setSelectedPeriod(period)
    if (onPeriodChange) {
      onPeriodChange(parseInt(period))
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
        {periods?.map((p) => (
          <button
            key={p.value}
            onClick={() => handlePeriodChange(p.value)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
              selectedPeriod === p.value
                ? 'bg-white shadow-sm text-sky-600'
                : 'text-gray-600 hover:text-gray-900 hover:bg-white/50'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>
      <button
        onClick={onExport}
        className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition"
        title="Exportar dados do gráfico"
      >
        <Download className="w-4 h-4" />
      </button>
    </div>
  )
}

// =============================================
// COMPONENTE: ChartPlaceholder
// =============================================
const ChartPlaceholder = ({ onRefresh }) => {
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 text-center">
      <div className="flex flex-col items-center justify-center">
        <div className="w-20 h-20 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full flex items-center justify-center mb-4">
          <BarChart3 className="w-10 h-10 text-gray-400" />
        </div>
        <h4 className="text-lg font-semibold text-gray-700 mb-2">Nenhum dado disponível</h4>
        <p className="text-sm text-gray-500 max-w-md mb-4">
          Não encontramos dados de faturamento para o período selecionado. 
          Tente alterar o filtro de mês/ano ou verifique se há conciliações registradas.
        </p>
        <div className="flex gap-3">
          <button
            onClick={onRefresh}
            className="px-4 py-2 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-lg hover:from-sky-600 hover:to-indigo-600 transition flex items-center gap-2 shadow-sm"
          >
            <RefreshCw className="w-4 h-4" />
            Atualizar dados
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: MultiLineChart (Gráfico com múltiplas séries)
// =============================================
const MultiLineChart = ({ data, title, colors = ['#3b82f6', '#8b5cf6', '#10b981'] }) => {
  if (!data || data.length === 0 || !data[0]?.series) {
    return (
      <div className="text-center py-12 bg-white rounded-2xl shadow-sm border border-gray-100">
        <p className="text-gray-500">Nenhum dado disponível para comparação</p>
      </div>
    )
  }

  // Encontrar o valor máximo entre todas as séries
  const allValues = data.flatMap(d => d.series.map(s => s.valor || 0))
  const maxValue = Math.max(...allValues, 1)
  const minValue = Math.min(...allValues, 0)
  const range = maxValue - minValue || 1
  const padding = range * 0.1

  // Preparar dados para o gráfico
  const chartData = data.map((item, index) => {
    const x = (index / (data.length - 1 || 1)) * 100
    return {
      ...item,
      x,
      series: item.series.map(s => ({
        ...s,
        y: 100 - (((s.valor || 0) - minValue + padding) / (range + padding * 2)) * 100
      }))
    }
  })

  // Gerar pontos para cada série
  const seriesLines = chartData[0]?.series.map((_, seriesIndex) => {
    return chartData.map(d => {
      const y = d.series[seriesIndex]?.y || 0
      return `${d.x},${y}`
    }).join(' ')
  }) || []

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
        <div className="flex gap-4">
          {data[0]?.series.map((s, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <div 
                className="w-3 h-3 rounded-full" 
                style={{ backgroundColor: colors[idx % colors.length] }}
              />
              <span className="text-xs text-gray-600">{s.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="relative">
        <svg className="w-full h-56" viewBox="0 0 100 100" preserveAspectRatio="none">
          {/* Grid lines */}
          {[0, 25, 50, 75, 100].map((y) => (
            <line
              key={y}
              x1="0"
              y1={y}
              x2="100"
              y2={y}
              stroke="#f3f4f6"
              strokeWidth="0.5"
              strokeDasharray="2,2"
            />
          ))}

          {/* Linhas de cada série */}
          {seriesLines.map((points, idx) => (
            <polyline
              key={idx}
              fill="none"
              stroke={colors[idx % colors.length]}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={points}
              className="transition-all duration-300"
            />
          ))}

          {/* Pontos do gráfico */}
          {chartData.map((item, index) => (
            <g key={index}>
              {item.series.map((s, sIdx) => (
                <circle
                  key={sIdx}
                  cx={item.x}
                  cy={s.y}
                  r="3"
                  fill={colors[sIdx % colors.length]}
                  stroke="white"
                  strokeWidth="1.5"
                  className="transition-all duration-200 cursor-pointer hover:r-5"
                >
                  <title>{`${item.label}: ${s.label} - R$ ${(s.valor || 0).toLocaleString('pt-BR')}`}</title>
                </circle>
              ))}
            </g>
          ))}
        </svg>

        <div className="flex justify-between mt-2 px-1">
          {data.map((item, index) => (
            <span key={index} className="text-xs text-gray-500 font-medium">
              {item.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: UltimasConciliacoes
// =============================================
const UltimasConciliacoes = ({ data, onView }) => {
  const getStatusBadge = (status) => {
    const config = {
      conciliada: { bg: 'bg-emerald-100', text: 'text-emerald-700', border: 'border-emerald-200' },
      pendente: { bg: 'bg-amber-100', text: 'text-amber-700', border: 'border-amber-200' },
      processada: { bg: 'bg-sky-100', text: 'text-sky-700', border: 'border-sky-200' },
      em_andamento: { bg: 'bg-sky-100', text: 'text-sky-700', border: 'border-sky-200' },
      cancelada: { bg: 'bg-rose-100', text: 'text-rose-700', border: 'border-rose-200' }
    }
    
    const labels = {
      conciliada: 'Conciliada',
      pendente: 'Pendente',
      processada: 'Processada',
      em_andamento: 'Em Andamento',
      cancelada: 'Cancelada'
    }
    
    const style = config[status] || { bg: 'bg-gray-100', text: 'text-gray-700', border: 'border-gray-200' }
    
    return (
      <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${style.bg} ${style.text} border ${style.border}`}>
        {labels[status] || status}
      </span>
    )
  }
  
  if (data.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500">Nenhuma conciliação encontrada</p>
      </div>
    )
  }
  
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b border-gray-100">
            <th className="text-left py-3 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">UNIDADE</th>
            <th className="text-left py-3 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">CONVÊNIO</th>
            <th className="text-right py-3 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">VALOR</th>
            <th className="text-center py-3 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">STATUS</th>
            <th className="text-right py-3 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">AÇÕES</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {data.map((item) => (
            <tr key={item.id} className="hover:bg-gray-50 transition-colors">
              <td className="py-3 px-3 text-sm font-medium text-gray-900">{item.unidades?.nome || 'N/A'}</td>
              <td className="py-3 px-3 text-sm text-gray-600">{item.convenios?.nome || 'N/A'}</td>
              <td className="py-3 px-3 text-sm text-right font-semibold text-gray-900">
                R$ {(item.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </td>
              <td className="py-3 px-3 text-center">
                {getStatusBadge(item.status)}
              </td>
              <td className="py-3 px-3 text-right">
                <button 
                  onClick={() => onView && onView(item)}
                  className="p-1.5 text-sky-600 hover:text-sky-800 hover:bg-sky-50 rounded-lg transition"
                  title="Ver detalhes"
                >
                  <Eye className="w-4 h-4" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// =============================================
// COMPONENTE: ModalDetalhes
// =============================================
const ModalDetalhes = ({ isOpen, onClose, title, children, onNavigate, printButton }) => {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden mx-4 animate-scaleIn">
        <div className="flex items-center justify-between p-5 border-b bg-gradient-to-r from-sky-500 to-indigo-500">
          <h2 className="text-xl font-bold text-white">{title}</h2>
          <div className="flex items-center gap-2">
            {printButton && printButton}
            {onNavigate && (
              <button
                onClick={onNavigate}
                className="p-2 text-white hover:bg-white/20 rounded-lg transition"
                title="Ver todos"
              >
                <ExternalLink className="w-5 h-5" />
              </button>
            )}
            <button onClick={onClose} className="p-2 text-white hover:bg-white/20 rounded-lg transition">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-80px)]">
          {children}
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: ModalDetalhesConciliacao
// =============================================
const ModalDetalhesConciliacao = ({ isOpen, onClose, conciliacao, onNavigate, tenantAtual, unidadeAtual }) => {
  const [detalhesCompletos, setDetalhesCompletos] = useState(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (isOpen && conciliacao) {
      carregarDetalhesCompletos()
    }
  }, [isOpen, conciliacao])

  const carregarDetalhesCompletos = async () => {
    setLoading(true)
    try {
      const { data: glosas } = await supabase
        .from('glosas')
        .select('*')
        .eq('conciliacao_id', conciliacao.id)
      
      const { data: recursos } = await supabase
        .from('recursos')
        .select('*')
        .eq('conciliacao_id', conciliacao.id)
      
      const { data: guias } = await supabase
        .from('guias_tiss')
        .select('*')
        .eq('conciliacao_id', conciliacao.id)
      
      setDetalhesCompletos({
        glosas: glosas || [],
        recursos: recursos || [],
        guias: guias || [],
        total_glosas: (glosas || []).reduce((sum, g) => sum + (g.valor || 0), 0),
        total_recursos: (recursos || []).reduce((sum, r) => sum + (r.valor_solicitado || 0), 0),
        total_pago_guias: (guias || []).reduce((sum, g) => sum + (g.valor_pago_guia || 0), 0),
        qtd_guias: guias?.length || 0,
        qtd_glosas_pendentes: (glosas || []).filter(g => g.status === 'pendente').length,
        qtd_recursos_abertos: (recursos || []).filter(r => r.status === 'aberto').length
      })
    } catch (error) {
      console.error('Erro ao carregar detalhes:', error)
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen || !conciliacao) return null

  const getStatusBadge = (status) => {
    const config = {
      conciliada: { bg: 'bg-emerald-100', text: 'text-emerald-700' },
      pendente: { bg: 'bg-amber-100', text: 'text-amber-700' },
      processada: { bg: 'bg-sky-100', text: 'text-sky-700' },
      em_andamento: { bg: 'bg-sky-100', text: 'text-sky-700' },
      cancelada: { bg: 'bg-rose-100', text: 'text-rose-700' }
    }
    
    const labels = {
      conciliada: 'Conciliada',
      pendente: 'Pendente',
      processada: 'Processada',
      em_andamento: 'Em Andamento',
      cancelada: 'Cancelada'
    }
    
    const style = config[status] || { bg: 'bg-gray-100', text: 'text-gray-700' }
    
    return (
      <span className={`px-3 py-1 rounded-full text-xs font-medium ${style.bg} ${style.text}`}>
        {labels[status] || status}
      </span>
    )
  }

  const valorLiquido = (conciliacao.valor_cobrado || 0) - (conciliacao.valor_glosa || 0)
  const saldoPendente = (conciliacao.valor_cobrado || 0) - (conciliacao.valor_pago || 0)

  const periodo = {
    inicio: new Date().toISOString().split('T')[0],
    fim: new Date().toISOString().split('T')[0]
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden mx-4 animate-scaleIn">
        <div className="flex items-center justify-between p-5 border-b bg-gradient-to-r from-sky-500 to-indigo-500">
          <div>
            <h2 className="text-xl font-bold text-white">Detalhes da Conciliação</h2>
            <p className="text-sm text-white/80 mt-0.5">Lote: {conciliacao.numero_lote || 'N/A'}</p>
          </div>
          <div className="flex items-center gap-2">
            <PrintPDFButton
              template="pagamentos"
              data={[conciliacao]}
              periodo={periodo}
              tenant={tenantAtual}
              unidade={unidadeAtual}
              title="Relatório da Conciliação"
            />
            <button
              onClick={() => onNavigate && onNavigate(`/conciliacao/resumo/${conciliacao.id}`)}
              className="p-2 text-white hover:bg-white/20 rounded-lg transition"
              title="Ver resumo completo"
            >
              <PieChart className="w-5 h-5" />
            </button>
            <button
              onClick={() => onNavigate && onNavigate(`/conciliacao/guias/${conciliacao.id}`)}
              className="p-2 text-white hover:bg-white/20 rounded-lg transition"
              title="Ver guias"
            >
              <List className="w-5 h-5" />
            </button>
            <button onClick={onClose} className="p-2 text-white hover:bg-white/20 rounded-lg transition">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-100px)]">
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader className="w-8 h-8 animate-spin text-sky-600" />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-gray-50 p-4 rounded-xl">
                  <p className="text-xs text-gray-500 mb-1">Unidade</p>
                  <p className="font-medium text-gray-900">{conciliacao.unidades?.nome || 'N/A'}</p>
                </div>
                <div className="bg-gray-50 p-4 rounded-xl">
                  <p className="text-xs text-gray-500 mb-1">Convênio</p>
                  <p className="font-medium text-gray-900">{conciliacao.convenios?.nome || 'N/A'}</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 mb-6">
                <div className="bg-gray-50 p-3 rounded-xl">
                  <p className="text-xs text-gray-500 mb-1">Competência</p>
                  <p className="font-medium text-gray-900">
                    {conciliacao.data_competencia ? new Date(conciliacao.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}
                  </p>
                </div>
                <div className="bg-gray-50 p-3 rounded-xl">
                  <p className="text-xs text-gray-500 mb-1">Processamento</p>
                  <p className="font-medium text-gray-900">
                    {conciliacao.data_processamento ? new Date(conciliacao.data_processamento).toLocaleDateString('pt-BR') : 'N/A'}
                  </p>
                </div>
                <div className="bg-gray-50 p-3 rounded-xl">
                  <p className="text-xs text-gray-500 mb-1">Previsão Pagamento</p>
                  <p className="font-medium text-gray-900">
                    {conciliacao.data_pagamento ? new Date(conciliacao.data_pagamento).toLocaleDateString('pt-BR') : 'N/A'}
                  </p>
                </div>
              </div>

              <div className="bg-gradient-to-r from-sky-50 to-indigo-50 rounded-xl p-5 mb-6">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Valor Cobrado</p>
                    <p className="text-2xl font-bold text-gray-900">
                      R$ {(conciliacao.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Valor Pago</p>
                    <p className="text-2xl font-bold text-emerald-600">
                      R$ {(conciliacao.valor_pago || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Valor Líquido</p>
                    <p className="text-lg font-bold text-sky-600">
                      R$ {valorLiquido.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Saldo Pendente</p>
                    <p className="text-lg font-bold text-amber-600">
                      R$ {saldoPendente.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-amber-50 p-4 rounded-xl border border-amber-200">
                  <p className="text-xs text-amber-700 mb-1">Valor em Glosa</p>
                  <p className="text-xl font-bold text-amber-800">
                    R$ {(conciliacao.valor_glosa || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </p>
                  {detalhesCompletos?.qtd_glosas_pendentes > 0 && (
                    <button 
                      onClick={() => onNavigate && onNavigate(`/conciliacao/glosas/${conciliacao.id}`)}
                      className="mt-2 text-xs text-amber-700 hover:text-amber-900 underline flex items-center gap-1"
                    >
                      {detalhesCompletos.qtd_glosas_pendentes} glosa(s) pendente(s) →
                    </button>
                  )}
                </div>
                <div className="bg-purple-50 p-4 rounded-xl border border-purple-200">
                  <p className="text-xs text-purple-700 mb-1">Valor em Recurso</p>
                  <p className="text-xl font-bold text-purple-800">
                    R$ {(conciliacao.valor_recurso || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </p>
                  {detalhesCompletos?.qtd_recursos_abertos > 0 && (
                    <button 
                      onClick={() => onNavigate && onNavigate(`/conciliacao/recursos/${conciliacao.id}`)}
                      className="mt-2 text-xs text-purple-700 hover:text-purple-900 underline flex items-center gap-1"
                    >
                      {detalhesCompletos.qtd_recursos_abertos} recurso(s) aberto(s) →
                    </button>
                  )}
                </div>
              </div>

              {detalhesCompletos && (
                <div className="bg-gray-50 rounded-xl p-4 mb-6">
                  <h4 className="font-medium text-sm mb-3 text-gray-900">Resumo das Guias</h4>
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div>
                      <p className="text-xs text-gray-500">Total de Guias</p>
                      <p className="text-lg font-bold text-gray-900">{detalhesCompletos.qtd_guias}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Valor Pago nas Guias</p>
                      <p className="text-lg font-bold text-emerald-600">
                        R$ {detalhesCompletos.total_pago_guias.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Valor Total Glosas</p>
                      <p className="text-lg font-bold text-rose-600">
                        R$ {detalhesCompletos.total_glosas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                  </div>
                  <button 
                    onClick={() => onNavigate && onNavigate(`/conciliacao/guias/${conciliacao.id}`)}
                    className="mt-3 w-full text-center text-sm text-sky-600 hover:text-sky-800 flex items-center justify-center gap-1"
                  >
                    <List className="w-4 h-4" /> Ver todas as guias
                  </button>
                </div>
              )}

              <div className="border-t border-gray-100 pt-4">
                <div className="flex items-center justify-between mb-4">
                  <p className="text-sm font-medium text-gray-700">Status</p>
                  {getStatusBadge(conciliacao.status)}
                </div>
                
                {conciliacao.observacoes && (
                  <div className="bg-gray-50 p-4 rounded-xl">
                    <p className="text-xs text-gray-500 mb-1">Observações</p>
                    <p className="text-sm text-gray-700">{conciliacao.observacoes}</p>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
        
        <div className="p-5 border-t bg-gray-50 flex justify-end gap-3 rounded-b-2xl">
          <button
            onClick={() => onNavigate && onNavigate(`/conciliacao/detalhes/${conciliacao.id}`)}
            className="px-4 py-2 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl hover:from-sky-600 hover:to-indigo-600 transition flex items-center gap-2 shadow-sm"
          >
            <ExternalLink className="w-4 h-4" /> Ver Conciliação Completa
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2 border border-gray-200 text-gray-700 rounded-xl hover:bg-white transition"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL: Dashboard
// =============================================
export default function Dashboard() {
  const navigate = useNavigate()
  const { tenantAtual, unidadeAtual, unidades } = useTenant()
  
  const [loading, setLoading] = useState(true)
  const [loadingAnos, setLoadingAnos] = useState(true)
  const [anosDisponiveis, setAnosDisponiveis] = useState([])
  const [mesSelecionado, setMesSelecionado] = useState(new Date().getMonth())
  const [anoSelecionado, setAnoSelecionado] = useState(new Date().getFullYear())
  
  const [conciliacoesPendentesData, setConciliacoesPendentesData] = useState([])
  const [conciliacoesSemProtocoloData, setConciliacoesSemProtocoloData] = useState([])
  const [conciliacoesSemNotaData, setConciliacoesSemNotaData] = useState([])
  const [todasGlosasData, setTodasGlosasData] = useState([])
  const [recursosData, setRecursosData] = useState([])
  
  const [stats, setStats] = useState({
    total_conciliado: 0,
    total_cobrado: 0,
    total_glosas: 0,
    total_recursos: 0,
    qtd_conciliacoes: 0,
    qtd_conciliacoes_pendentes: 0,
    qtd_conciliacoes_concluidas: 0,
    taxa_glosa: 0
  })
  
  const [quickStats, setQuickStats] = useState({
    glosas_abertas: 0,
    pagamentos_pendentes: 0,
    recursos_abertos: 0,
    notas_fiscais: 0,
    sem_protocolo: 0
  })
  
  const [conciliacoesRecentes, setConciliacoesRecentes] = useState([])
  const [glosasRecentes, setGlosasRecentes] = useState([])
  const [faturamentoConvenio, setFaturamentoConvenio] = useState([])
  const [faturamentoUnidade, setFaturamentoUnidade] = useState([])
  const [evolucaoMensal, setEvolucaoMensal] = useState([])
  const [modalConciliacaoOpen, setModalConciliacaoOpen] = useState(false)
  const [conciliacaoSelecionada, setConciliacaoSelecionada] = useState(null)
  
  const [modalOpen, setModalOpen] = useState(false)
  const [modalTitle, setModalTitle] = useState('')
  const [modalContent, setModalContent] = useState(null)
  const [modalNavigateTo, setModalNavigateTo] = useState(null)
  const [modalPrintButton, setModalPrintButton] = useState(null)
  const [modalGlosaOpen, setModalGlosaOpen] = useState(false)
  const [glosaSelecionada, setGlosaSelecionada] = useState(null)

  // =============================================
  // FUNÇÕES DE BUSCA
  // =============================================
  
  const getPeriodo = () => {
    const inicio = new Date(anoSelecionado, mesSelecionado, 1)
    const fim = new Date(anoSelecionado, mesSelecionado + 1, 0)
    return {
      inicio: inicio.toISOString().split('T')[0],
      fim: fim.toISOString().split('T')[0]
    }
  }

  const buscarAnosDisponiveis = async () => {
    if (!tenantAtual?.id) return []
    
    setLoadingAnos(true)
    try {
      let query = supabase
        .from('conciliacoes')
        .select('data_competencia')
        .eq('tenant_id', tenantAtual.id)
        .not('data_competencia', 'is', null)
      
      if (unidadeAtual?.id) {
        query = query.eq('unidade_id', unidadeAtual.id)
      }
      
      const { data, error } = await query
      if (error) throw error
      
      const anos = new Set()
      data?.forEach(item => {
        if (item.data_competencia) {
          const ano = new Date(item.data_competencia).getFullYear()
          anos.add(ano)
        }
      })
      
      const anosArray = Array.from(anos).sort((a, b) => b - a)
      if (anosArray.length === 0) anosArray.push(new Date().getFullYear())
      
      setAnosDisponiveis(anosArray)
      if (!anosArray.includes(anoSelecionado) && anosArray.length > 0) {
        setAnoSelecionado(anosArray[0])
      }
      return anosArray
    } catch (error) {
      console.error('Erro ao buscar anos:', error)
      return [new Date().getFullYear()]
    } finally {
      setLoadingAnos(false)
    }
  }

  const buscarConciliacoesPorPeriodo = async (tenantId, unidadeId) => {
    const { inicio, fim } = getPeriodo()
    
    let query = supabase
      .from('conciliacoes')
      .select(`
        id,
        numero_lote,
        valor_cobrado,
        valor_pago,
        valor_glosa,
        valor_recurso,
        data_competencia,
        data_processamento,
        data_pagamento,
        status,
        observacoes,
        protocolo,
        metadata,
        created_at,
        unidades (id, nome),
        convenios (id, nome)
      `)
      .eq('tenant_id', tenantId)
      .gte('data_competencia', inicio)
      .lte('data_competencia', fim)
    
    if (unidadeId) {
      query = query.eq('unidade_id', unidadeId)
    }
    
    const { data, error } = await query
    if (error) throw error
    return data || []
  }

  const buscarNotasFiscaisPendentes = async (tenantId, unidadeId) => {
    const conciliacoesPeriodo = await buscarConciliacoesPorPeriodo(tenantId, unidadeId)
    
    const semNota = conciliacoesPeriodo.filter(conc => {
      if (!['processada', 'conciliada', 'pendente'].includes(conc.status)) return false
      
      let metadata = conc.metadata
      if (typeof metadata === 'string') {
        try {
          metadata = JSON.parse(metadata)
        } catch (e) {
          metadata = {}
        }
      }
      
      const notaFiscal = metadata?.nota_fiscal
      
      if (!notaFiscal) return true
      
      const temNumero = notaFiscal.numero && notaFiscal.numero.toString().trim() !== ''
      const temUrl = notaFiscal.url_arquivo && notaFiscal.url_arquivo.toString().trim() !== ''
      const temDataEmissao = notaFiscal.data_emissao && notaFiscal.data_emissao.toString().trim() !== ''
      const temNotaFiscal = temNumero || temUrl || temDataEmissao
      
      return !temNotaFiscal
    })
    
    return semNota
  }

  const buscarSemProtocolo = async (tenantId, unidadeId) => {
    const conciliacoesPeriodo = await buscarConciliacoesPorPeriodo(tenantId, unidadeId)
    return conciliacoesPeriodo.filter(conc => !conc.protocolo || conc.protocolo.trim() === '')
  }

  const buscarStats = async (tenantId, unidadeId) => {
    const conciliacoesPeriodo = await buscarConciliacoesPorPeriodo(tenantId, unidadeId)
    
    const total_cobrado = conciliacoesPeriodo.reduce((sum, c) => sum + (c.valor_cobrado || 0), 0)
    const total_conciliado = conciliacoesPeriodo.reduce((sum, c) => sum + (c.valor_pago || 0), 0)
    const total_glosas = conciliacoesPeriodo.reduce((sum, c) => sum + (c.valor_glosa || 0), 0)
    const qtd_conciliacoes = conciliacoesPeriodo.length
    const qtd_conciliacoes_pendentes = conciliacoesPeriodo.filter(c => c.status === 'pendente').length
    const qtd_conciliacoes_concluidas = conciliacoesPeriodo.filter(c => c.status === 'conciliada').length
    const taxa_glosa = total_cobrado > 0 ? (total_glosas / total_cobrado) * 100 : 0
    
    return {
      total_conciliado,
      total_cobrado,
      total_glosas,
      total_recursos: 0,
      qtd_conciliacoes,
      qtd_conciliacoes_pendentes,
      qtd_conciliacoes_concluidas,
      taxa_glosa: taxa_glosa.toFixed(1)
    }
  }

  const buscarConciliacoesRecentes = async (tenantId, unidadeId, limit = 5) => {
    const conciliacoesPeriodo = await buscarConciliacoesPorPeriodo(tenantId, unidadeId)
    return conciliacoesPeriodo.slice(0, limit)
  }

  const buscarGlosasRecentes = async (tenantId, unidadeId, limit = 10) => {
    const { inicio, fim } = getPeriodo()
    
    let query = supabase
      .from('glosas')
      .select(`
        id,
        valor,
        descricao,
        motivo,
        codigo_glosa,
        status,
        created_at,
        conciliacao_id,
        unidades (id, nome),
        convenios (id, nome)
      `)
      .eq('tenant_id', tenantId)
      .gte('created_at', inicio)
      .lte('created_at', fim)
      .order('created_at', { ascending: false })
      .limit(limit)
    
    if (unidadeId) {
      query = query.eq('unidade_id', unidadeId)
    }
    
    const { data, error } = await query
    if (error) throw error
    return data || []
  }

  const buscarRecursos = async (tenantId, unidadeId, statusList) => {
    const { inicio, fim } = getPeriodo()
    
    let query = supabase
      .from('recursos')
      .select(`
        id,
        valor_solicitado,
        status,
        numero_protocolo,
        justificativa,
        created_at,
        conciliacao_id,
        unidades (id, nome),
        glosas (valor, descricao)
      `)
      .eq('tenant_id', tenantId)
      .in('status', statusList)
      .gte('created_at', inicio)
      .lte('created_at', fim)
    
    if (unidadeId) {
      query = query.eq('unidade_id', unidadeId)
    }
    
    const { data, error } = await query
    if (error) throw error
    return data || []
  }

  const buscarConciliacoesPendentes = async (tenantId, unidadeId, statusList) => {
    const conciliacoesPeriodo = await buscarConciliacoesPorPeriodo(tenantId, unidadeId)
    return conciliacoesPeriodo.filter(c => statusList.includes(c.status))
  }

  const buscarTodasGlosas = async (tenantId, unidadeId, status) => {
    const { inicio, fim } = getPeriodo()
    
    let query = supabase
      .from('glosas')
      .select(`
        id,
        valor,
        descricao,
        codigo_glosa,
        status,
        created_at,
        conciliacao_id,
        unidades (id, nome),
        convenios (id, nome)
      `)
      .eq('tenant_id', tenantId)
      .eq('status', status)
      .gte('created_at', inicio)
      .lte('created_at', fim)
    
    if (unidadeId) {
      query = query.eq('unidade_id', unidadeId)
    }
    
    const { data, error } = await query
    if (error) throw error
    return data || []
  }

  const buscarFaturamentoPorConvenio = async (tenantId, unidadeId) => {
    const conciliacoesPeriodo = await buscarConciliacoesPorPeriodo(tenantId, unidadeId)
    
    const conveniosMap = new Map()
    conciliacoesPeriodo.forEach(item => {
      const nome = item.convenios?.nome || 'Outros'
      const valor = item.valor_cobrado || 0
      conveniosMap.set(nome, (conveniosMap.get(nome) || 0) + valor)
    })
    
    return Array.from(conveniosMap.entries())
      .map(([nome, valor]) => ({ nome, valor }))
      .sort((a, b) => b.valor - a.valor)
      .slice(0, 5)
  }

  const buscarFaturamentoPorUnidade = async (tenantId) => {
    const { inicio, fim } = getPeriodo()
    
    let query = supabase
      .from('conciliacoes')
      .select(`
        valor_cobrado,
        unidade_id,
        unidades!inner (
          id,
          nome,
          cidade,
          uf
        )
      `)
      .eq('tenant_id', tenantId)
      .gte('data_competencia', inicio)
      .lte('data_competencia', fim)
    
    const { data, error } = await query
    
    if (error) {
      console.error('Erro ao buscar faturamento por unidade:', error)
      return []
    }
    
    const unidadesMap = new Map()
    
    data?.forEach(item => {
      if (item.unidades && item.unidades.nome) {
        const unidadeNome = item.unidades.nome
        const valor = item.valor_cobrado || 0
        
        if (!unidadesMap.has(unidadeNome)) {
          unidadesMap.set(unidadeNome, {
            nome: unidadeNome,
            valor: 0,
            cidade: item.unidades.cidade,
            uf: item.unidades.uf,
            id: item.unidade_id
          })
        }
        unidadesMap.get(unidadeNome).valor += valor
      }
    })
    
    return Array.from(unidadesMap.values())
      .sort((a, b) => b.valor - a.valor)
  }

  const buscarEvolucaoMensal = async (tenantId, unidadeId, meses = 6) => {
    const mesesNomes = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
    
    const mesesMap = new Map()
    for (let i = 0; i < meses; i++) {
      const data = new Date(anoSelecionado, mesSelecionado - i, 1)
      const ano = data.getFullYear()
      const mes = data.getMonth()
      
      if (mes >= 0) {
        const inicio = new Date(ano, mes, 1).toISOString().split('T')[0]
        const fim = new Date(ano, mes + 1, 0).toISOString().split('T')[0]
        
        let query = supabase
          .from('conciliacoes')
          .select('valor_cobrado')
          .eq('tenant_id', tenantId)
          .gte('data_competencia', inicio)
          .lte('data_competencia', fim)
        
        if (unidadeId) {
          query = query.eq('unidade_id', unidadeId)
        }
        
        const { data: conciliacoesMes } = await query
        const total = (conciliacoesMes || []).reduce((sum, c) => sum + (c.valor_cobrado || 0), 0)
        
        mesesMap.set(`${ano}-${mes}`, {
          mes: `${mesesNomes[mes]}/${ano.toString().slice(-2)}`,
          valor: total,
          ordem: data.getTime()
        })
      }
    }
    
    return Array.from(mesesMap.values()).sort((a, b) => a.ordem - b.ordem)
  }

  // =============================================
  // CARREGAR DADOS
  // =============================================
  const carregarDados = async () => {
    setLoading(true)
    try {
      const tenantId = tenantAtual.id
      const unidadeId = unidadeAtual?.id

      const [
        statsData,
        conciliacoes,
        glosas,
        recursos,
        fatConv,
        fatUnid,
        evolucao,
        conciliacoesPendentes,
        notasFiscaisPendentes,
        semProtocolo,
        todasGlosas
      ] = await Promise.all([
        buscarStats(tenantId, unidadeId),
        buscarConciliacoesRecentes(tenantId, unidadeId, 5),
        buscarGlosasRecentes(tenantId, unidadeId, 10),
        buscarRecursos(tenantId, unidadeId, ['aberto', 'em_analise']),
        buscarFaturamentoPorConvenio(tenantId, unidadeId),
        buscarFaturamentoPorUnidade(tenantId),
        buscarEvolucaoMensal(tenantId, unidadeId, 6),
        buscarConciliacoesPendentes(tenantId, unidadeId, ['pendente', 'processada']),
        buscarNotasFiscaisPendentes(tenantId, unidadeId),
        buscarSemProtocolo(tenantId, unidadeId),
        buscarTodasGlosas(tenantId, unidadeId, 'pendente')
      ])

      if (statsData) setStats(statsData)
      
      const quickStatsCalculated = {
        glosas_abertas: (todasGlosas || []).length,
        pagamentos_pendentes: (conciliacoesPendentes || []).filter(c => c.status === 'pendente').length,
        recursos_abertos: (recursos || []).filter(r => r.status === 'aberto').length,
        notas_fiscais: (notasFiscaisPendentes || []).length,
        sem_protocolo: (semProtocolo || []).length
      }
      
      setQuickStats(quickStatsCalculated)
      
      setConciliacoesRecentes(conciliacoes || [])
      setGlosasRecentes(glosas || [])
      setFaturamentoConvenio(fatConv || [])
      setFaturamentoUnidade(fatUnid || [])
      setEvolucaoMensal(evolucao || [])
      
      setConciliacoesPendentesData(conciliacoesPendentes || [])
      setConciliacoesSemProtocoloData(semProtocolo || [])
      setConciliacoesSemNotaData(notasFiscaisPendentes || [])
      setTodasGlosasData(todasGlosas || [])
      setRecursosData(recursos || [])

    } catch (error) {
      console.error('Erro ao carregar dados:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleRefresh = () => {
    carregarDados()
  }

  const handleExportar = () => {
    console.log('Exportando relatório...')
    alert('Relatório exportado com sucesso!')
  }

  const handleViewConciliacao = (conciliacao) => {
    setConciliacaoSelecionada(conciliacao)
    setModalConciliacaoOpen(true)
  }

  const handleViewGlosa = (glosa) => {
    setGlosaSelecionada(glosa)
    setModalGlosaOpen(true)
  }

  const handleNavigate = (path) => {
    setModalOpen(false)
    setModalConciliacaoOpen(false)
    setModalGlosaOpen(false)
    navigate(path)
  }

  const handleQuickStatClick = (type) => {
    const periodo = getPeriodo()
    
    switch(type) {
      case 'glosas': {
        const printButton = (
          <PrintPDFButton
            template="glosas"
            data={todasGlosasData}
            periodo={periodo}
            tenant={tenantAtual}
            unidade={unidadeAtual}
            title="Relatório de Glosas em Aberto"
          />
        )
        
        setModalTitle(`Glosas em Aberto (${todasGlosasData.length})`)
        setModalNavigateTo('/conciliacao')
        setModalPrintButton(printButton)
        setModalContent(
          <GlosasRecentes 
            data={todasGlosasData} 
            onViewGlosa={(item) => {
              if (item.conciliacao_id) {
                setModalOpen(false)
                navigate(`/conciliacao/glosas/${item.conciliacao_id}`)
              }
            }}
          />
        )
        break
      }
        
      case 'pagamentos': {
        const printButton = (
          <PrintPDFButton
            template="pagamentos"
            data={conciliacoesPendentesData}
            periodo={periodo}
            tenant={tenantAtual}
            unidade={unidadeAtual}
            title="Relatório de Pagamentos Pendentes"
          />
        )
        
        setModalTitle(`Pagamentos Pendentes (${conciliacoesPendentesData.length})`)
        setModalNavigateTo('/conciliacao')
        setModalPrintButton(printButton)
        setModalContent(
          <div className="space-y-3">
            {conciliacoesPendentesData.map((conc) => {
              const dataPrevisao = conc.data_pagamento ? new Date(conc.data_pagamento) : null
              const hoje = new Date()
              let statusPagamento = ''
              let statusColor = ''
              
              if (dataPrevisao) {
                const diffTime = dataPrevisao - hoje
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
                
                if (diffDays < 0) {
                  statusPagamento = `Atrasado há ${Math.abs(diffDays)} dias`
                  statusColor = 'text-rose-600'
                } else if (diffDays === 0) {
                  statusPagamento = 'Vence hoje!'
                  statusColor = 'text-amber-600 font-bold'
                } else if (diffDays <= 5) {
                  statusPagamento = `Vence em ${diffDays} dias`
                  statusColor = 'text-amber-500'
                } else {
                  statusPagamento = `Previsão: ${dataPrevisao.toLocaleDateString('pt-BR')}`
                  statusColor = 'text-gray-500'
                }
              } else {
                statusPagamento = 'Sem previsão'
                statusColor = 'text-gray-400'
              }
              
              return (
                <div 
                  key={conc.id} 
                  className="flex items-start justify-between p-3 border border-gray-100 rounded-xl hover:bg-gray-50 cursor-pointer transition"
                  onClick={() => {
                    setModalOpen(false)
                    navigate(`/conciliacao/detalhes/${conc.id}`)
                  }}
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium text-gray-900">{conc.unidades?.nome || 'N/A'}</span>
                      <span className="text-xs text-gray-400">•</span>
                      <span className="text-xs text-gray-500">{conc.convenios?.nome || 'N/A'}</span>
                    </div>
                    <p className="text-xs text-gray-500">Lote: {conc.numero_lote || 'Não informado'}</p>
                    <p className="text-xs text-gray-500">Competência: {conc.data_competencia ? new Date(conc.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}</p>
                    {conc.data_pagamento && (
                      <p className={`text-xs font-medium ${statusColor} mt-1 flex items-center gap-1`}>
                        <Calendar className="w-3 h-3" />
                        {statusPagamento}
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-amber-600">
                      R$ {conc.valor_cobrado?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </p>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      conc.status === 'pendente' ? 'bg-amber-100 text-amber-700' : 'bg-sky-100 text-sky-700'
                    }`}>
                      {conc.status === 'pendente' ? 'Aguardando' : 'Em processamento'}
                    </span>
                  </div>
                </div>
              )
            })}
            {conciliacoesPendentesData.length === 0 && (
              <p className="text-center text-gray-500 py-8">Nenhum pagamento pendente</p>
            )}
          </div>
        )
        break
      }
        
      case 'recursos': {
        const printButton = (
          <PrintPDFButton
            template="recursos"
            data={recursosData}
            periodo={periodo}
            tenant={tenantAtual}
            unidade={unidadeAtual}
            title="Relatório de Recursos em Aberto"
          />
        )
        
        setModalTitle(`Recursos em Aberto (${recursosData.length})`)
        setModalNavigateTo('/conciliacao')
        setModalPrintButton(printButton)
        setModalContent(
          <div className="space-y-3">
            {recursosData.map((recurso) => {
              const dataAbertura = recurso.created_at ? new Date(recurso.created_at) : null
              let diasAberto = ''
              if (dataAbertura) {
                const diffTime = new Date() - dataAbertura
                const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))
                diasAberto = `Aberto há ${diffDays} dias`
              }
              
              return (
                <div 
                  key={recurso.id} 
                  className="p-3 border border-gray-100 rounded-xl hover:bg-gray-50 cursor-pointer transition"
                  onClick={() => {
                    setModalOpen(false)
                    if (recurso.conciliacao_id) {
                      navigate(`/conciliacao/recursos/${recurso.conciliacao_id}`)
                    }
                  }}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <p className="font-medium text-gray-900">{recurso.unidades?.nome || 'N/A'}</p>
                      <p className="text-xs text-gray-500">Protocolo: {recurso.numero_protocolo || 'N/A'}</p>
                      {diasAberto && <p className="text-xs text-gray-400 mt-1">📅 {diasAberto}</p>}
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      recurso.status === 'aberto' ? 'bg-amber-100 text-amber-700' : 'bg-sky-100 text-sky-700'
                    }`}>
                      {recurso.status === 'aberto' ? 'Aberto' : 'Em Análise'}
                    </span>
                  </div>
                  <div className="bg-gray-50 p-2 rounded-lg text-sm mb-2">
                    <p className="text-gray-600 line-clamp-2">{recurso.justificativa || 'Sem justificativa'}</p>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">
                      Glosa original: R$ {recurso.glosas?.valor?.toLocaleString('pt-BR') || '0'}
                    </span>
                    <p className="font-semibold text-emerald-600">
                      Solicitação: R$ {recurso.valor_solicitado?.toLocaleString('pt-BR') || '0'}
                    </p>
                  </div>
                </div>
              )
            })}
            {recursosData.length === 0 && (
              <p className="text-center text-gray-500 py-8">Nenhum recurso em aberto</p>
            )}
          </div>
        )
        break
      }
        
      case 'notas': {
        const printButton = (
          <PrintPDFButton
            template="notas"
            data={conciliacoesSemNotaData}
            periodo={periodo}
            tenant={tenantAtual}
            unidade={unidadeAtual}
            title="Relatório de Notas Fiscais Pendentes"
          />
        )
        
        setModalTitle(`Notas Fiscais Pendentes (${conciliacoesSemNotaData.length})`)
        setModalNavigateTo('/conciliacao')
        setModalPrintButton(printButton)
        setModalContent(
          <div className="space-y-3">
            {conciliacoesSemNotaData.map((conc) => {
              return (
                <div key={conc.id} className="flex items-center justify-between p-3 border border-gray-100 rounded-xl hover:bg-gray-50 transition">
                  <div>
                    <p className="font-medium text-gray-900">{conc.unidades?.nome || 'N/A'}</p>
                    <p className="text-sm text-gray-500">{conc.convenios?.nome || 'N/A'}</p>
                    <p className="text-xs text-gray-400">Competência: {conc.data_competencia ? new Date(conc.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}</p>
                    <p className="text-xs text-gray-400">Lote: {conc.numero_lote || 'N/A'}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-gray-700 mb-2">
                      R$ {(conc.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </p>
                    <button 
                      onClick={() => {
                        setModalOpen(false)
                        navigate(`/conciliacao/upload-nota-fiscal/${conc.id}`)
                      }}
                      className="text-xs bg-gradient-to-r from-sky-500 to-indigo-500 text-white px-3 py-1.5 rounded-lg hover:from-sky-600 hover:to-indigo-600 transition shadow-sm"
                    >
                      Adicionar Nota Fiscal
                    </button>
                  </div>
                </div>
              )
            })}
            {conciliacoesSemNotaData.length === 0 && (
              <p className="text-center text-gray-500 py-8">Nenhuma nota fiscal pendente</p>
            )}
          </div>
        )
        break
      }
        
      case 'protocolos': {
        const printButton = (
          <PrintPDFButton
            template="protocolos"
            data={conciliacoesSemProtocoloData}
            periodo={periodo}
            tenant={tenantAtual}
            unidade={unidadeAtual}
            title="Relatório de Protocolos Pendentes"
          />
        )
        
        setModalTitle(`Registros sem Protocolo (${conciliacoesSemProtocoloData.length})`)
        setModalNavigateTo('/conciliacao')
        setModalPrintButton(printButton)
        setModalContent(
          <div className="space-y-3">
            {conciliacoesSemProtocoloData.map((conc) => {
              return (
                <div key={conc.id} className="flex items-center justify-between p-3 border border-gray-100 rounded-xl hover:bg-gray-50 transition">
                  <div>
                    <p className="font-medium text-gray-900">{conc.unidades?.nome || 'N/A'}</p>
                    <p className="text-sm text-gray-500">{conc.convenios?.nome || 'N/A'}</p>
                    <p className="text-xs text-gray-400">Competência: {conc.data_competencia ? new Date(conc.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}</p>
                    <p className="text-xs text-gray-400">Lote: {conc.numero_lote || 'N/A'}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-gray-700 mb-2">
                      R$ {(conc.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </p>
                    <button 
                      onClick={() => {
                        setModalOpen(false)
                        navigate(`/conciliacao/upload-protocolo/${conc.id}`)
                      }}
                      className="text-xs bg-gradient-to-r from-sky-500 to-indigo-500 text-white px-3 py-1.5 rounded-lg hover:from-sky-600 hover:to-indigo-600 transition shadow-sm"
                    >
                      Adicionar Protocolo
                    </button>
                  </div>
                </div>
              )
            })}
            {conciliacoesSemProtocoloData.length === 0 && (
              <p className="text-center text-gray-500 py-8">Nenhum registro sem protocolo</p>
            )}
          </div>
        )
        break
      }
    }
    
    setModalOpen(true)
  }

  // =============================================
  // INICIALIZAÇÃO
  // =============================================
  useEffect(() => {
    if (tenantAtual?.id) {
      const init = async () => {
        await buscarAnosDisponiveis()
        await carregarDados()
      }
      init()
    }
  }, [tenantAtual, unidadeAtual])

  useEffect(() => {
    if (tenantAtual?.id && !loadingAnos) {
      carregarDados()
    }
  }, [mesSelecionado, anoSelecionado])

  const saldoReceber = (stats.total_cobrado || 0) - (stats.total_conciliado || 0)
  const mesAtual = meses.find(m => m.value === mesSelecionado)?.label || ''

  if (loading && loadingAnos) {
    return (
      <div className="flex items-center justify-center h-screen bg-gradient-to-br from-gray-50 to-gray-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-sky-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Carregando dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 lg:p-8 bg-gradient-to-br from-gray-50 to-gray-100 min-h-screen">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-3xl lg:text-4xl font-bold bg-gradient-to-r from-sky-700 to-indigo-700 bg-clip-text text-transparent flex items-center gap-2">
              Dashboard Financeiro
              <Sparkles className="w-6 h-6 text-amber-500" />
            </h1>
            <p className="text-gray-600 mt-1 flex items-center gap-2 flex-wrap">
              <Shield className="w-4 h-4 text-sky-500" />
              {tenantAtual?.nome || 'Grupo Hospitalar'} • 
              {unidadeAtual ? unidadeAtual.nome : `${unidades.length} unidade${unidades.length !== 1 ? 's' : ''}`}
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            <button 
              onClick={handleRefresh}
              className="p-2 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition shadow-sm"
              title="Atualizar dados"
            >
              <RefreshCw className="w-4 h-4 text-gray-600" />
            </button>
            
            <button 
              onClick={handleExportar}
              className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl hover:from-sky-600 hover:to-indigo-600 transition shadow-md font-medium"
            >
              <Download className="w-4 h-4" />
              <span className="text-sm">Exportar</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filtro de Mês/Ano */}
      <div className="mb-6">
        <MonthYearFilter 
          mesSelecionado={mesSelecionado}
          anoSelecionado={anoSelecionado}
          setMesSelecionado={setMesSelecionado}
          setAnoSelecionado={setAnoSelecionado}
          onFilter={carregarDados}
          anosDisponiveis={anosDisponiveis}
          loadingAnos={loadingAnos}
        />
      </div>

      {/* Quick Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <QuickStatCard
          title="Glosas em Aberto"
          value={quickStats.glosas_abertas}
          subtitle="pendentes"
          icon={AlertCircle}
          color="yellow"
          onClick={() => handleQuickStatClick('glosas')}
        />
        <QuickStatCard
          title="Pagamentos Pendentes"
          value={quickStats.pagamentos_pendentes}
          subtitle="em aberto"
          icon={CreditCard}
          color="orange"
          onClick={() => handleQuickStatClick('pagamentos')}
        />
        <QuickStatCard
          title="Recursos em Aberto"
          value={quickStats.recursos_abertos}
          subtitle="aguardando"
          icon={FileWarning}
          color="purple"
          onClick={() => handleQuickStatClick('recursos')}
        />
        <QuickStatCard
          title="Notas Fiscais"
          value={quickStats.notas_fiscais}
          subtitle="para emissão"
          icon={Receipt}
          color="blue"
          onClick={() => handleQuickStatClick('notas')}
        />
        <QuickStatCard
          title="Sem Protocolos"
          value={quickStats.sem_protocolo}
          subtitle="registros"
          icon={Hash}
          color="gray"
          onClick={() => handleQuickStatClick('protocolos')}
        />
      </div>

      {/* Resumo Financeiro */}
      <div className="bg-gradient-to-r from-sky-600 to-indigo-700 rounded-2xl shadow-lg p-6 mb-6 text-white">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <p className="text-sky-100 text-sm mb-1">Saldo a Receber</p>
            <p className="text-3xl font-bold">
              R$ {saldoReceber.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </p>
            <p className="text-sky-200 text-xs mt-1">
              {stats.total_cobrado > 0 ? ((saldoReceber / stats.total_cobrado) * 100).toFixed(1) : 0}% do total faturado
            </p>
          </div>
          <div>
            <p className="text-sky-100 text-sm mb-1">Total Faturado</p>
            <p className="text-2xl font-semibold">
              R$ {(stats.total_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </p>
            <p className="text-sky-200 text-xs mt-1">
              {mesAtual}/{anoSelecionado}
            </p>
          </div>
          <div className="flex items-center justify-end">
            <div className="text-right">
              <p className="text-sky-100 text-sm mb-1">Taxa de Glosa</p>
              <p className="text-2xl font-bold">{stats.taxa_glosa}%</p>
              <p className="text-sky-200 text-xs mt-1">R$ {(stats.total_glosas || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} em glosas</p>
            </div>
          </div>
        </div>
      </div>

      {/* Cards de Métricas */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-6">
        <MetricCard 
          title="Total Faturado"
          value={stats.total_cobrado || 0}
          icon={DollarSign}
          color="blue"
          prefix="R$ "
        />
        <MetricCard 
          title="Total Conciliado"
          value={stats.total_conciliado || 0}
          icon={CheckCircle}
          color="green"
          prefix="R$ "
        />
        <MetricCard 
          title="Total em Glosas"
          value={stats.total_glosas || 0}
          icon={AlertCircle}
          color="yellow"
          prefix="R$ "
        />
        <MetricCard 
          title="Conciliações"
          value={stats.qtd_conciliacoes || 0}
          icon={FileText}
          color="purple"
        />
      </div>

      {/* Gráficos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Faturamento por Convênio</h3>
            <span className="text-xs text-gray-500">{mesAtual}/{anoSelecionado}</span>
          </div>
          {faturamentoConvenio.length > 0 ? (
            <SimpleBarChart data={faturamentoConvenio} />
          ) : (
            <p className="text-gray-500 text-center py-8">Nenhum dado disponível</p>
          )}
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Faturamento por Unidade</h3>
            <span className="text-xs text-gray-500">{mesAtual}/{anoSelecionado}</span>
          </div>
          {faturamentoUnidade.length > 0 ? (
            <SimpleBarChart data={faturamentoUnidade} />
          ) : (
            <p className="text-gray-500 text-center py-8">Nenhum dado disponível</p>
          )}
        </div>
      </div>

      {/* Evolução Mensal */}
      <div className="mb-6">
        <LineChart 
          data={evolucaoMensal} 
          title="Evolução do Faturamento"
          onDataPointClick={(item) => {
            // Ação ao clicar em um ponto do gráfico
            console.log('Ponto selecionado:', item)
            // Pode navegar para detalhes ou abrir modal
          }}
        />
      </div>

      {/* Tabelas: Conciliações e Glosas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Últimas Conciliações</h3>
            <button 
              onClick={() => navigate('/conciliacao')}
              className="text-sm text-sky-600 hover:text-sky-700 flex items-center gap-1 font-medium"
            >
              Ver todas <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          {conciliacoesRecentes.length > 0 ? (
            <UltimasConciliacoes 
              data={conciliacoesRecentes} 
              onView={handleViewConciliacao}
            />
          ) : (
            <p className="text-gray-500 text-center py-8">Nenhuma conciliação encontrada</p>
          )}
        </div>
        
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Glosas Recentes</h3>
            <button 
              onClick={() => handleQuickStatClick('glosas')}
              className="text-sm text-sky-600 hover:text-sky-700 flex items-center gap-1 font-medium"
            >
              Ver todas <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <GlosasRecentes 
            data={glosasRecentes} 
            onViewGlosa={(item) => {
              if (item.conciliacao_id) {
                navigate(`/conciliacao/glosas/${item.conciliacao_id}`)
              }
            }}
          />
        </div>
      </div>

      {/* Modais */}
      <ModalDetalhesConciliacao 
        isOpen={modalConciliacaoOpen}
        onClose={() => setModalConciliacaoOpen(false)}
        conciliacao={conciliacaoSelecionada}
        onNavigate={handleNavigate}
        tenantAtual={tenantAtual}
        unidadeAtual={unidadeAtual}
      />

      <ModalDetalhes 
        isOpen={modalOpen} 
        onClose={() => setModalOpen(false)} 
        title={modalTitle}
        onNavigate={modalNavigateTo ? () => handleNavigate(modalNavigateTo) : null}
        printButton={modalPrintButton}
      >
        {modalContent}
      </ModalDetalhes>

      {/* Modal de Detalhes da Glosa */}
      <ModalDetalhesGlosa 
        isOpen={modalGlosaOpen} 
        onClose={() => setModalGlosaOpen(false)} 
        glosa={glosaSelecionada} 
        navigate={navigate}
        tenantAtual={tenantAtual}
        unidadeAtual={unidadeAtual}
      />
    </div>
  )
}
