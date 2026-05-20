import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'
import {  
  FileText, Search, Filter, ChevronDown, ChevronRight, ChevronUp,
  Eye, Edit, Trash2, Download, CheckCircle, Clock,
  AlertCircle, DollarSign, Calendar, X,
  ChevronLeft, ChevronRight as ChevronRightIcon, RefreshCw,
  Plus, FileWarning, Check, Receipt, Hash, List, PieChart,
  FileCode, Upload, RefreshCw as RecursosIcon, HelpCircle,
  TrendingUp, TrendingDown, Grid, LayoutGrid, AlertTriangle,
  Info, Bell, Columns, Layout, Archive, Loader,
  Palette, Lightbulb, Sparkles, Shield, Zap, Save, FilterX,
  Keyboard, MousePointer, BarChart3, Users, GitBranch,
  Thermometer, History, Lock, Share2, Star, Bookmark,
  Sliders, Target, Activity, Box, Layers, GitMerge
} from 'lucide-react'

// =============================================
// FUNÇÃO AUXILIAR: formatar data sem fuso horário
// =============================================
const formatarDataLocal = (dataString) => {
  if (!dataString) return '-'
  if (typeof dataString === 'string' && dataString.match(/^\d{4}-\d{2}-\d{2}/)) {
    const [ano, mes, dia] = dataString.split('T')[0].split('-')
    return `${dia}/${mes}/${ano}`
  }
  try {
    const data = new Date(dataString)
    if (isNaN(data.getTime())) return '-'
    return data.toLocaleDateString('pt-BR')
  } catch {
    return '-'
  }
}

// =============================================
// FUNÇÕES AUXILIARES: Verificar Nota e Protocolo
// =============================================
const temNotaFiscal = (conciliacao) => {
  const notaFiscal = conciliacao.metadata?.nota_fiscal
  if (!notaFiscal) return false
  const temNumero = notaFiscal.numero && notaFiscal.numero.toString().trim() !== '' && notaFiscal.numero !== '0'
  const temUrl = notaFiscal.url_arquivo && notaFiscal.url_arquivo.toString().trim() !== ''
  const temDataEmissao = notaFiscal.data_emissao && notaFiscal.data_emissao !== ''
  return temNumero || temUrl || temDataEmissao
}

const temProtocolo = (conciliacao) => {
  return conciliacao.protocolo && conciliacao.protocolo.toString().trim() !== ''
}

// =============================================
// COMPONENTE: Filtros Avançados
// =============================================
const FiltrosAvancados = ({ filters, onFilterChange, onClearFilters, isOpen, onToggle }) => {
  if (!isOpen) return null

  return (
    <div className="bg-white rounded-xl border border-gray-100 p-4 mb-4 shadow-sm animate-fadeIn">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-gray-900 flex items-center gap-2">
          <Sliders className="w-4 h-4 text-sky-600" />
          Filtros Avançados
        </h3>
        <button onClick={onClearFilters} className="text-sm text-rose-600 hover:text-rose-700 flex items-center gap-1">
          <FilterX className="w-3 h-3" /> Limpar todos
        </button>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Faixa de Valor */}
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Valor (R$)</label>
          <div className="flex gap-2">
            <input
              type="number"
              placeholder="Mínimo"
              value={filters.valorMin || ''}
              onChange={(e) => onFilterChange('valorMin', e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
            />
            <input
              type="number"
              placeholder="Máximo"
              value={filters.valorMax || ''}
              onChange={(e) => onFilterChange('valorMax', e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
            />
          </div>
        </div>

        {/* Dias em Aberto */}
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Dias em Aberto</label>
          <select
            value={filters.diasAberto || ''}
            onChange={(e) => onFilterChange('diasAberto', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
          >
            <option value="">Todos</option>
            <option value="0-30">0-30 dias</option>
            <option value="30-60">30-60 dias</option>
            <option value="60-90">60-90 dias</option>
            <option value="90+">90+ dias</option>
          </select>
        </div>

        {/* Tipo de Atendimento */}
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Tipo de Atendimento</label>
          <select
            value={filters.tipoAtendimento || ''}
            onChange={(e) => onFilterChange('tipoAtendimento', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
          >
            <option value="">Todos</option>
            <option value="Ambulatorial">Ambulatorial</option>
            <option value="Internação">Internação</option>
            <option value="Urgência">Urgência/Emergência</option>
          </select>
        </div>

        {/* Com Glosa Acima de */}
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Glosa Acima de (R$)</label>
          <input
            type="number"
            placeholder="Valor mínimo da glosa"
            value={filters.glosaAcima || ''}
            onChange={(e) => onFilterChange('glosaAcima', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
        {/* Data Competência */}
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Data Competência</label>
          <div className="flex gap-2">
            <input
              type="date"
              value={filters.competenciaInicio || ''}
              onChange={(e) => onFilterChange('competenciaInicio', e.target.value)}
              className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm"
              placeholder="Início"
            />
            <input
              type="date"
              value={filters.competenciaFim || ''}
              onChange={(e) => onFilterChange('competenciaFim', e.target.value)}
              className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm"
              placeholder="Fim"
            />
          </div>
        </div>

        {/* Data Pagamento Prevista */}
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Previsão Pagamento</label>
          <div className="flex gap-2">
            <input
              type="date"
              value={filters.previsaoInicio || ''}
              onChange={(e) => onFilterChange('previsaoInicio', e.target.value)}
              className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm"
              placeholder="Início"
            />
            <input
              type="date"
              value={filters.previsaoFim || ''}
              onChange={(e) => onFilterChange('previsaoFim', e.target.value)}
              className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm"
              placeholder="Fim"
            />
          </div>
        </div>

        {/* Status de Pagamento */}
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Status de Pagamento</label>
          <select
            value={filters.statusPagamento || ''}
            onChange={(e) => onFilterChange('statusPagamento', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
          >
            <option value="">Todos</option>
            <option value="pago">Pago</option>
            <option value="parcial">Parcial</option>
            <option value="nao_pago">Não Pago</option>
          </select>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: Ações em Lote Avançadas
// =============================================
const MassActionsBar = ({ selectedCount, selectedItems, onExport, onDelete, onArchive, onClear, onMarkAsProcessed, onSendReminder, onBatchUpdate, onGenerateReport }) => {
  const [showBatchModal, setShowBatchModal] = useState(false)
  const [batchAction, setBatchAction] = useState('')
  const [batchValue, setBatchValue] = useState('')

  const handleBatchAction = () => {
    onBatchUpdate(batchAction, batchValue)
    setShowBatchModal(false)
    setBatchValue('')
  }

  return (
    <>
      <div className="fixed bottom-6 left-1/2 transform -translate-x-1/2 bg-white rounded-2xl shadow-2xl p-3 flex items-center gap-3 z-50 animate-slideIn border border-gray-100">
        <div className="flex items-center gap-2 px-2">
          <CheckCircle className="w-5 h-5 text-emerald-500" />
          <span className="font-medium text-gray-900">{selectedCount} selecionada(s)</span>
        </div>
        <div className="w-px h-6 bg-gray-200"></div>
        
        <div className="flex items-center gap-1">
          <button onClick={onExport} className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl text-sm hover:from-sky-600 hover:to-indigo-600 transition font-medium shadow-sm">
            <Download className="w-3.5 h-3.5" /> Exportar
          </button>
          <button onClick={onArchive} className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-xl text-sm hover:from-amber-600 hover:to-orange-600 transition font-medium shadow-sm">
            <Archive className="w-3.5 h-3.5" /> Arquivar
          </button>
          <button onClick={onMarkAsProcessed} className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl text-sm hover:from-emerald-600 hover:to-teal-600 transition font-medium shadow-sm">
            <Check className="w-3.5 h-3.5" /> Processar
          </button>
          <button onClick={onSendReminder} className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-purple-500 to-indigo-500 text-white rounded-xl text-sm hover:from-purple-600 hover:to-indigo-600 transition font-medium shadow-sm">
            <Bell className="w-3.5 h-3.5" /> Lembrete
          </button>
          <button onClick={() => { setBatchAction('status'); setShowBatchModal(true) }} className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl text-sm hover:from-sky-600 hover:to-indigo-600 transition font-medium shadow-sm">
            <GitMerge className="w-3.5 h-3.5" /> Atualizar
          </button>
          <button onClick={onGenerateReport} className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-xl text-sm hover:from-amber-600 hover:to-orange-600 transition font-medium shadow-sm">
            <FileText className="w-3.5 h-3.5" /> Relatório
          </button>
          <button onClick={onDelete} className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-rose-500 to-red-500 text-white rounded-xl text-sm hover:from-rose-600 hover:to-red-600 transition font-medium shadow-sm">
            <Trash2 className="w-3.5 h-3.5" /> Excluir
          </button>
          <button onClick={onClear} className="p-1.5 hover:bg-gray-100 rounded-lg transition">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>
      </div>

      {/* Modal de Atualização em Lote */}
      {showBatchModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full mx-4 p-6">
            <h3 className="font-bold text-lg mb-4">Atualizar em Lote</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Campo</label>
                <select
                  value={batchAction}
                  onChange={(e) => setBatchAction(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
                >
                  <option value="">Selecione</option>
                  <option value="status">Status</option>
                  <option value="prioridade">Prioridade</option>
                  <option value="observacao">Observação</option>
                </select>
              </div>
              {batchAction === 'status' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Novo Status</label>
                  <select
                    value={batchValue}
                    onChange={(e) => setBatchValue(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
                  >
                    <option value="">Selecione</option>
                    <option value="pendente">Pendente</option>
                    <option value="processada">Processada</option>
                    <option value="conciliada">Conciliada</option>
                    <option value="cancelada">Cancelada</option>
                  </select>
                </div>
              )}
              {batchAction === 'observacao' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Observação</label>
                  <textarea
                    value={batchValue}
                    onChange={(e) => setBatchValue(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
                    rows={3}
                    placeholder="Digite a observação..."
                  />
                </div>
              )}
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button onClick={() => setShowBatchModal(false)} className="px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 text-sm">
                Cancelar
              </button>
              <button onClick={handleBatchAction} className="px-4 py-2 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-lg hover:from-sky-600 hover:to-indigo-600 text-sm">
                Aplicar em {selectedCount} itens
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

// =============================================
// COMPONENTE: Tour/Guia Tutorial
// =============================================
const TourGuide = ({ isOpen, onClose, steps, currentStep, onNext, onPrev }) => {
  if (!isOpen || !steps[currentStep]) return null

  const step = steps[currentStep]
  const element = document.querySelector(step.target)
  const rect = element?.getBoundingClientRect()

  if (!rect) return null

  return (
    <div className="fixed inset-0 z-[100] pointer-events-none">
      <div className="fixed inset-0 bg-black/50 pointer-events-auto" onClick={onClose} />
      <div 
        className="absolute bg-white rounded-2xl shadow-2xl p-5 pointer-events-auto animate-fadeIn"
        style={{
          top: rect.bottom + 10,
          left: rect.left + rect.width / 2 - 150,
          width: 300
        }}
      >
        <div className="flex items-center gap-2 mb-3">
          <Lightbulb className="w-5 h-5 text-amber-500" />
          <h4 className="font-bold text-gray-900">{step.title}</h4>
        </div>
        <p className="text-sm text-gray-600 mb-4">{step.description}</p>
        <div className="flex items-center justify-between">
          <div className="flex gap-1">
            {steps.map((_, idx) => (
              <div key={idx} className={`w-1.5 h-1.5 rounded-full ${idx === currentStep ? 'bg-sky-600' : 'bg-gray-300'}`} />
            ))}
          </div>
          <div className="flex gap-2">
            {currentStep > 0 && (
              <button onClick={onPrev} className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg hover:bg-gray-50">
                Anterior
              </button>
            )}
            <button onClick={onNext} className="px-3 py-1.5 text-sm bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-lg hover:from-sky-600 hover:to-indigo-600">
              {currentStep === steps.length - 1 ? 'Concluir' : 'Próximo'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: Visão por Convênio
// =============================================
const VisaoPorConvenio = ({ conciliacoes, onViewDetails }) => {
  const [expandedConvenio, setExpandedConvenio] = useState(null)
  
  const conveniosMap = conciliacoes.reduce((acc, conc) => {
    const nome = conc.convenios?.nome || 'Outros'
    if (!acc[nome]) {
      acc[nome] = {
        nome,
        total: 0,
        quantidade: 0,
        valorPago: 0,
        valorGlosa: 0,
        items: []
      }
    }
    acc[nome].total += conc.valor_cobrado || 0
    acc[nome].quantidade++
    acc[nome].valorPago += conc.valor_pago || 0
    acc[nome].valorGlosa += conc.valor_glosa || 0
    acc[nome].items.push(conc)
    return acc
  }, {})

  const conveniosList = Object.values(conveniosMap).sort((a, b) => b.total - a.total)

  return (
    <div className="space-y-4">
      {conveniosList.map((convenio) => (
        <div key={convenio.nome} className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm">
          <div 
            className="p-4 bg-gradient-to-r from-gray-50 to-white cursor-pointer hover:bg-gray-50 transition flex items-center justify-between"
            onClick={() => setExpandedConvenio(expandedConvenio === convenio.nome ? null : convenio.nome)}
          >
            <div className="flex-1">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-purple-100 rounded-xl">
                  <Building2 className="w-5 h-5 text-purple-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900">{convenio.nome}</h3>
                  <p className="text-xs text-gray-500">{convenio.quantidade} conciliação(ões)</p>
                </div>
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm text-gray-500">Total Faturado</p>
              <p className="text-lg font-bold text-sky-600">R$ {convenio.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
            </div>
            <ChevronRight className={`w-5 h-5 text-gray-400 transition-transform ml-4 ${expandedConvenio === convenio.nome ? 'rotate-90' : ''}`} />
          </div>
          
          {expandedConvenio === convenio.nome && (
            <div className="border-t border-gray-100 p-4 space-y-3">
              <div className="grid grid-cols-3 gap-4 mb-4 pb-4 border-b border-gray-100">
                <div className="text-center">
                  <p className="text-xs text-gray-500">Total Pago</p>
                  <p className="text-lg font-bold text-emerald-600">R$ {convenio.valorPago.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                  <p className="text-xs text-gray-400">{convenio.total > 0 ? ((convenio.valorPago / convenio.total) * 100).toFixed(1) : 0}%</p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-gray-500">Total Glosa</p>
                  <p className="text-lg font-bold text-rose-600">R$ {convenio.valorGlosa.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                  <p className="text-xs text-gray-400">{convenio.total > 0 ? ((convenio.valorGlosa / convenio.total) * 100).toFixed(1) : 0}%</p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-gray-500">Taxa de Conciliação</p>
                  <p className="text-lg font-bold text-sky-600">{convenio.total > 0 ? ((convenio.valorPago / convenio.total) * 100).toFixed(1) : 0}%</p>
                </div>
              </div>
              
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {convenio.items.map((conc) => (
                  <div 
                    key={conc.id}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-xl cursor-pointer hover:bg-gray-100 transition"
                    onClick={() => onViewDetails(conc)}
                  >
                    <div>
                      <p className="font-medium text-sm text-gray-900">{conc.numero_lote || 'N/A'}</p>
                      <p className="text-xs text-gray-500">{conc.unidades?.nome}</p>
                      <p className="text-xs text-gray-400">{formatarDataLocal(conc.data_competencia)}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-gray-900">R$ {(conc.valor_cobrado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                      <StatusBadge status={conc.status} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

// =============================================
// COMPONENTE: Timeline Interativa
// =============================================
const TimelineInterativa = ({ conciliacoes, onViewDetails }) => {
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth())
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear())
  
  const anos = [...new Set(conciliacoes.map(c => new Date(c.data_competencia).getFullYear()).filter(Boolean))].sort((a, b) => b - a)
  const meses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
  
  const conciliacoesFiltradas = conciliacoes.filter(c => {
    if (!c.data_competencia) return false
    const data = new Date(c.data_competencia)
    return data.getMonth() === selectedMonth && data.getFullYear() === selectedYear
  })
  
  const timelineEvents = conciliacoesFiltradas.map(c => ({
    id: c.id,
    title: c.numero_lote,
    subtitle: `${c.convenios?.nome} - ${c.unidades?.nome}`,
    date: c.data_competencia,
    type: c.status,
    value: c.valor_cobrado,
    status: c.status
  })).sort((a, b) => new Date(b.date) - new Date(a.date))
  
  const getStatusColor = (status) => {
    const colors = {
      conciliada: 'border-emerald-500 bg-emerald-50',
      pendente: 'border-amber-500 bg-amber-50',
      processada: 'border-sky-500 bg-sky-50',
      cancelada: 'border-rose-500 bg-rose-50'
    }
    return colors[status] || 'border-gray-500 bg-gray-50'
  }
  
  const getStatusIcon = (status) => {
    const icons = {
      conciliada: <CheckCircle className="w-4 h-4 text-emerald-600" />,
      pendente: <Clock className="w-4 h-4 text-amber-600" />,
      processada: <RefreshCw className="w-4 h-4 text-sky-600" />,
      cancelada: <X className="w-4 h-4 text-rose-600" />
    }
    return icons[status] || <AlertCircle className="w-4 h-4 text-gray-600" />
  }
  
  return (
    <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm">
      <div className="p-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
        <h3 className="font-semibold text-gray-900 flex items-center gap-2">
          <GitBranch className="w-4 h-4 text-sky-600" />
          Timeline de Conciliações
        </h3>
        <div className="flex gap-2">
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
            className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm"
          >
            {meses.map((mes, idx) => (
              <option key={idx} value={idx}>{mes}</option>
            ))}
          </select>
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(parseInt(e.target.value))}
            className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm"
          >
            {anos.map(ano => (
              <option key={ano} value={ano}>{ano}</option>
            ))}
          </select>
        </div>
      </div>
      
      <div className="p-4 space-y-4 max-h-[500px] overflow-y-auto">
        {timelineEvents.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <p>Nenhuma conciliação encontrada para {meses[selectedMonth]}/{selectedYear}</p>
          </div>
        ) : (
          timelineEvents.map((event, idx) => (
            <div key={event.id} className="relative pl-6 pb-4">
              {idx < timelineEvents.length - 1 && (
                <div className="absolute left-2 top-6 bottom-0 w-px bg-gray-200"></div>
              )}
              <div className={`absolute left-0 top-1 w-4 h-4 rounded-full border-2 ${getStatusColor(event.type)}`}>
                <div className="absolute -left-1 top-0.5">{getStatusIcon(event.type)}</div>
              </div>
              <div 
                className="bg-gray-50 rounded-xl p-3 ml-4 cursor-pointer hover:bg-gray-100 transition"
                onClick={() => onViewDetails({ id: event.id })}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-gray-900">{event.title}</p>
                      <StatusBadge status={event.status} />
                    </div>
                    <p className="text-xs text-gray-500 mt-1">{event.subtitle}</p>
                    <p className="text-xs text-gray-400 mt-1">{formatarDataLocal(event.date)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-gray-900">R$ {event.value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: Mapa de Calor
// =============================================
const MapaCalor = ({ conciliacoes }) => {
  const [tipo, setTipo] = useState('faturamento')
  
  // Preparar dados para o heatmap por dia da semana e hora
  const diasSemana = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
  
  const dadosHeatmap = diasSemana.map((dia, diaIdx) => {
    const total = conciliacoes.reduce((sum, c) => {
      if (c.data_pagamento) {
        const data = new Date(c.data_pagamento)
        if (data.getDay() === diaIdx) {
          return sum + (tipo === 'faturamento' ? (c.valor_cobrado || 0) : 1)
        }
      }
      return sum
    }, 0)
    return { dia, total, diaIdx }
  })
  
  const maxTotal = Math.max(...dadosHeatmap.map(d => d.total), 1)
  
  const getIntensidade = (valor) => {
    const percent = (valor / maxTotal) * 100
    if (percent >= 75) return 'bg-red-500'
    if (percent >= 50) return 'bg-orange-500'
    if (percent >= 25) return 'bg-yellow-500'
    return 'bg-green-500'
  }
  
  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-gray-900 flex items-center gap-2">
          <Thermometer className="w-4 h-4 text-sky-600" />
          Mapa de Calor - Pagamentos por Dia da Semana
        </h3>
        <select
          value={tipo}
          onChange={(e) => setTipo(e.target.value)}
          className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm"
        >
          <option value="faturamento">Por Faturamento (R$)</option>
          <option value="quantidade">Por Quantidade</option>
        </select>
      </div>
      
      <div className="grid grid-cols-7 gap-2">
        {dadosHeatmap.map((item) => (
          <div key={item.dia} className="text-center">
            <div className={`${getIntensidade(item.total)} rounded-xl p-3 text-white transition-all hover:scale-105`}>
              <p className="text-lg font-bold">{item.total.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}</p>
              <p className="text-xs font-medium">{item.dia}</p>
            </div>
          </div>
        ))}
      </div>
      
      <div className="mt-4 pt-3 border-t border-gray-100">
        <div className="flex items-center justify-center gap-2 text-xs text-gray-500">
          <div className="flex items-center gap-1"><div className="w-3 h-3 bg-green-500 rounded"></div><span>Baixo</span></div>
          <div className="flex items-center gap-1"><div className="w-3 h-3 bg-yellow-500 rounded"></div><span>Médio</span></div>
          <div className="flex items-center gap-1"><div className="w-3 h-3 bg-orange-500 rounded"></div><span>Alto</span></div>
          <div className="flex items-center gap-1"><div className="w-3 h-3 bg-red-500 rounded"></div><span>Muito Alto</span></div>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: Log de Auditoria
// =============================================
const LogAuditoria = ({ isOpen, onClose, conciliacaoId }) => {
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  
  useEffect(() => {
    if (isOpen && conciliacaoId) {
      carregarLogs()
    }
  }, [isOpen, conciliacaoId])
  
  const carregarLogs = async () => {
    setLoading(true)
    try {
      // Simular logs - na prática, viria do banco
      const logsSimulados = [
        { id: 1, usuario: 'Admin', acao: 'Criação', descricao: 'Conciliação criada', data: new Date(), detalhes: { valor: 10000 } },
        { id: 2, usuario: 'Financeiro', acao: 'Atualização', descricao: 'Valor atualizado', data: new Date(), detalhes: { valorAntigo: 10000, valorNovo: 10500 } },
        { id: 3, usuario: 'Admin', acao: 'Status', descricao: 'Status alterado para Processada', data: new Date(), detalhes: { statusAntigo: 'pendente', statusNovo: 'processada' } }
      ]
      setLogs(logsSimulados)
    } catch (error) {
      console.error('Erro ao carregar logs:', error)
    } finally {
      setLoading(false)
    }
  }
  
  if (!isOpen) return null
  
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fadeIn">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[85vh] overflow-hidden mx-4">
        <div className="flex items-center justify-between p-5 border-b bg-gradient-to-r from-sky-500 to-indigo-500">
          <div>
            <h3 className="font-bold text-xl text-white flex items-center gap-2">
              <History className="w-5 h-5" />
              Log de Auditoria
            </h3>
            <p className="text-white/80 text-sm mt-1">Histórico completo de alterações</p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/20 rounded-xl transition">
            <X className="w-5 h-5 text-white" />
          </button>
        </div>
        
        <div className="p-5 overflow-y-auto max-h-[calc(85vh-120px)]">
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader className="w-8 h-8 animate-spin text-sky-600" />
            </div>
          ) : logs.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <History className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p>Nenhum log encontrado</p>
            </div>
          ) : (
            <div className="space-y-3">
              {logs.map((log) => (
                <div key={log.id} className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl">
                  <div className="p-2 bg-white rounded-lg">
                    <Shield className="w-4 h-4 text-sky-600" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <p className="font-medium text-gray-900">{log.acao}</p>
                      <p className="text-xs text-gray-400">{new Date(log.data).toLocaleString('pt-BR')}</p>
                    </div>
                    <p className="text-sm text-gray-600">{log.descricao}</p>
                    <p className="text-xs text-gray-500 mt-1">Usuário: {log.usuario}</p>
                    {log.detalhes && (
                      <pre className="mt-2 text-xs bg-white p-2 rounded-lg overflow-x-auto">
                        {JSON.stringify(log.detalhes, null, 2)}
                      </pre>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        
        <div className="p-5 border-t bg-gray-50 flex justify-end rounded-b-2xl">
          <button onClick={onClose} className="px-5 py-2 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl hover:from-sky-600 hover:to-indigo-600 transition font-medium">
            Fechar
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// CONSTANTES
// =============================================
const STORAGE_KEYS = {
  VIEW_MODE: 'conciliacao_view_mode',
  VISIBLE_COLUMNS: 'conciliacao_visible_columns',
  COLUMN_WIDTHS: 'conciliacao_column_widths',
  SORT_FIELD: 'conciliacao_sort_field',
  SORT_DIRECTION: 'conciliacao_sort_direction',
  SAVED_FILTERS: 'conciliacao_saved_filters'
}

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function Conciliacao() {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { tenantAtual, unidadeAtual } = useTenant()
  
  // Estados existentes...
  const [loading, setLoading] = useState(true)
  const [conciliacoes, setConciliacoes] = useState([])
  const [filteredConciliacoes, setFilteredConciliacoes] = useState([])
  const [stats, setStats] = useState({})
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('todas')
  const [notaFilter, setNotaFilter] = useState('todas')
  const [protocoloFilter, setProtocoloFilter] = useState('todas')
  const [dateFilter, setDateFilter] = useState('todos')
  const [activeFilter, setActiveFilter] = useState(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [conciliacaoSelecionada, setConciliacaoSelecionada] = useState(null)
  const [selectedRows, setSelectedRows] = useState(new Set())
  const [selectAll, setSelectAll] = useState(false)
  const [viewMode, setViewMode] = useState(() => localStorage.getItem(STORAGE_KEYS.VIEW_MODE) || 'table')
  const [visibleColumns, setVisibleColumns] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.VISIBLE_COLUMNS)
    return saved ? JSON.parse(saved) : DEFAULT_VISIBLE_COLUMNS
  })
  const [columnWidths, setColumnWidths] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.COLUMN_WIDTHS)
    return saved ? JSON.parse(saved) : DEFAULT_COLUMN_WIDTHS
  })
  const [sortField, setSortField] = useState(() => localStorage.getItem(STORAGE_KEYS.SORT_FIELD) || 'created_at')
  const [sortDirection, setSortDirection] = useState(() => localStorage.getItem(STORAGE_KEYS.SORT_DIRECTION) || 'desc')
  const [itemsPerPage, setItemsPerPage] = useState(25)
  const [currentPage, setCurrentPage] = useState(1)
  
  // Novos estados
  const [mostrarFiltrosAvancados, setMostrarFiltrosAvancados] = useState(false)
  const [filters, setFilters] = useState({})
  const [filtrosSalvos, setFiltrosSalvos] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.SAVED_FILTERS)
    return saved ? JSON.parse(saved) : []
  })
  const [tourAberto, setTourAberto] = useState(false)
  const [tourStep, setTourStep] = useState(0)
  const [logAuditoriaAberto, setLogAuditoriaAberto] = useState(false)
  const [conciliacaoLogId, setConciliacaoLogId] = useState(null)
  
  // Atalhos de teclado
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Ctrl/Cmd + N: Nova conciliação
      if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
        e.preventDefault()
        navigate('/conciliacao/nova')
      }
      // Ctrl/Cmd + F: Focar busca
      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        e.preventDefault()
        document.getElementById('search-input')?.focus()
      }
      // Ctrl/Cmd + R: Recarregar
      if ((e.ctrlKey || e.metaKey) && e.key === 'r') {
        e.preventDefault()
        carregarConciliacoes()
      }
      // Ctrl/Cmd + A: Selecionar todos
      if ((e.ctrlKey || e.metaKey) && e.key === 'a') {
        e.preventDefault()
        if (filteredConciliacoes.length > 0) {
          setSelectedRows(new Set(filteredConciliacoes.map(c => c.id)))
        }
      }
      // Esc: Limpar seleção
      if (e.key === 'Escape') {
        setSelectedRows(new Set())
        setSearchTerm('')
      }
      // Ctrl/Cmd + E: Exportar
      if ((e.ctrlKey || e.metaKey) && e.key === 'e') {
        e.preventDefault()
        handleExport()
      }
    }
    
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [filteredConciliacoes])
  
  // Dicas de atalhos
  useEffect(() => {
    const tourVisto = localStorage.getItem('tour_visto')
    if (!tourVisto) {
      setTimeout(() => setTourAberto(true), 1000)
    }
  }, [])
  
  const tourSteps = [
    { target: '.stats-cards', title: 'Dashboard de Métricas', description: 'Acompanhe os principais indicadores da sua conciliação' },
    { target: '.search-bar', title: 'Busca Rápida', description: 'Use Ctrl+F para focar rapidamente na busca' },
    { target: '.filter-buttons', title: 'Filtros Avançados', description: 'Filtre por status, período, valores e muito mais' },
    { target: '.view-mode-buttons', title: 'Modos de Visualização', description: 'Alterne entre Tabela, Kanban, Calendário, Gantt e Visão por Convênio' },
    { target: '.mass-actions', title: 'Ações em Massa', description: 'Selecione múltiplas conciliações e aplique ações em lote' },
    { target: '.action-buttons', title: 'Botões de Ação', description: 'Cada botão tem uma função específica. Passe o mouse para ver dicas' }
  ]
  
  const handleNextTour = () => {
    if (tourStep === tourSteps.length - 1) {
      setTourAberto(false)
      localStorage.setItem('tour_visto', 'true')
    } else {
      setTourStep(tourStep + 1)
    }
  }
  
  const handlePrevTour = () => {
    if (tourStep > 0) setTourStep(tourStep - 1)
  }
  
  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }))
  }
  
  const handleClearFilters = () => {
    setFilters({})
    setSearchTerm('')
    setStatusFilter('todas')
    setNotaFilter('todas')
    setProtocoloFilter('todas')
    setDateFilter('todos')
    setActiveFilter(null)
  }
  
  const handleSalvarFiltro = () => {
    const nome = prompt('Nome do filtro:')
    if (nome) {
      const novoFiltro = {
        id: Date.now(),
        nome,
        filters: { searchTerm, statusFilter, notaFilter, protocoloFilter, dateFilter, ...filters }
      }
      const novos = [...filtrosSalvos, novoFiltro]
      setFiltrosSalvos(novos)
      localStorage.setItem(STORAGE_KEYS.SAVED_FILTERS, JSON.stringify(novos))
      notify.success('Filtro salvo com sucesso!')
    }
  }
  
  const handleCarregarFiltro = (filtro) => {
    setSearchTerm(filtro.filters.searchTerm || '')
    setStatusFilter(filtro.filters.statusFilter || 'todas')
    setNotaFilter(filtro.filters.notaFilter || 'todas')
    setProtocoloFilter(filtro.filters.protocoloFilter || 'todas')
    setDateFilter(filtro.filters.dateFilter || 'todos')
    setFilters(filtro.filters.filters || {})
    notify.success(`Filtro "${filtro.nome}" aplicado!`)
  }
  
  const handleRemoverFiltroSalvo = (id) => {
    const novos = filtrosSalvos.filter(f => f.id !== id)
    setFiltrosSalvos(novos)
    localStorage.setItem(STORAGE_KEYS.SAVED_FILTERS, JSON.stringify(novos))
    notify.success('Filtro removido!')
  }
  
  const handleBatchUpdate = async (campo, valor) => {
    const ids = Array.from(selectedRows)
    if (ids.length === 0) return
    
    try {
      let updateData = {}
      if (campo === 'status') updateData = { status: valor }
      else if (campo === 'observacao') updateData = { observacoes: valor }
      
      const { error } = await supabase
        .from('conciliacoes')
        .update({ ...updateData, updated_at: new Date() })
        .in('id', ids)
      
      if (error) throw error
      notify.success(`${ids.length} conciliação(ões) atualizada(s) com sucesso!`)
      setSelectedRows(new Set())
      carregarConciliacoes()
    } catch (error) {
      notify.error('Erro ao atualizar conciliações')
    }
  }
  
  const handleMarkAsProcessed = async () => {
    const ids = Array.from(selectedRows)
    if (ids.length === 0) return
    
    try {
      const { error } = await supabase
        .from('conciliacoes')
        .update({ status: 'processada', updated_at: new Date() })
        .in('id', ids)
      
      if (error) throw error
      notify.success(`${ids.length} conciliação(ões) marcada(s) como processada(s)!`)
      setSelectedRows(new Set())
      carregarConciliacoes()
    } catch (error) {
      notify.error('Erro ao processar conciliações')
    }
  }
  
  const handleSendReminder = async () => {
    const ids = Array.from(selectedRows)
    if (ids.length === 0) return
    
    // Simular envio de lembretes
    notify.success(`Lembrete enviado para ${ids.length} conciliação(ões)!`)
  }
  
  const handleGenerateReport = async () => {
    const ids = Array.from(selectedRows)
    if (ids.length === 0) {
      notify.error('Selecione pelo menos uma conciliação')
      return
    }
    
    try {
      const selected = conciliacoes.filter(c => ids.includes(c.id))
      const totalValor = selected.reduce((sum, c) => sum + (c.valor_cobrado || 0), 0)
      const totalGlosa = selected.reduce((sum, c) => sum + (c.valor_glosa || 0), 0)
      
      const report = `Relatório de Conciliações Selecionadas
Data: ${new Date().toLocaleString('pt-BR')}
Total de conciliações: ${selected.length}
Valor total: R$ ${totalValor.toLocaleString('pt-BR')}
Valor total glosa: R$ ${totalGlosa.toLocaleString('pt-BR')}
Taxa de glosa: ${totalValor > 0 ? ((totalGlosa / totalValor) * 100).toFixed(2) : 0}%
`
      const blob = new Blob([report], { type: 'text/plain' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `relatorio_conciliacoes_${new Date().toISOString().split('T')[0]}.txt`
      a.click()
      URL.revokeObjectURL(url)
      notify.success('Relatório gerado com sucesso!')
    } catch (error) {
      notify.error('Erro ao gerar relatório')
    }
  }
  
  // Funções existentes...
  const carregarConciliacoes = async () => {
    // ... manter a implementação existente ...
  }
  
  const handleExport = () => {
    // ... manter a implementação existente ...
  }
  
  // ... resto das funções existentes ...
  
  if (loading) return <div className="flex items-center justify-center h-screen"><div className="w-12 h-12 border-3 border-sky-500 border-t-transparent rounded-full animate-spin"></div></div>
  
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header com indicador de atalhos */}
      <div className="bg-white border-b border-gray-100 px-6 py-4 sticky top-0 z-10 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-sky-700 to-indigo-700 bg-clip-text text-transparent flex items-center gap-2">
              <div className="p-2 bg-gradient-to-r from-sky-500 to-indigo-500 rounded-xl shadow-md">
                <FileText className="w-5 h-5 text-white" />
              </div>
              Conciliações
            </h1>
            <p className="text-sm text-gray-500 mt-1 flex items-center gap-2">
              <Keyboard className="w-3 h-3" />
              Atalhos: Ctrl+N (nova) | Ctrl+F (buscar) | Ctrl+R (recarregar) | Ctrl+A (selecionar) | Esc (limpar)
            </p>
          </div>
          <div className="flex items-center gap-3">
            {/* Botões existentes... */}
            <button onClick={() => setTourAberto(true)} className="p-2 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition shadow-sm">
              <HelpCircle className="w-4 h-4 text-gray-600" />
            </button>
          </div>
        </div>
      </div>
      
      <div className="p-6">
        {/* Stats Cards - com classe para tour */}
        <div className="stats-cards grid grid-cols-2 lg:grid-cols-8 gap-3 mb-6">
          {/* ... stats cards existentes ... */}
        </div>
        
        {/* Barra de Busca e Filtros */}
        <div className="search-bar bg-white rounded-xl border border-gray-100 p-4 mb-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[250px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input 
                id="search-input"
                type="text" 
                placeholder="Buscar... (Ctrl+F)" 
                value={searchTerm} 
                onChange={(e) => setSearchTerm(e.target.value)} 
                className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm bg-gray-50 focus:bg-white focus:ring-2 focus:ring-sky-500 transition" 
              />
            </div>
            
            <div className="filter-buttons flex flex-wrap gap-2">
              <button
                onClick={() => setMostrarFiltrosAvancados(!mostrarFiltrosAvancados)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm transition ${mostrarFiltrosAvancados ? 'bg-sky-600 text-white' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'}`}
              >
                <Sliders className="w-4 h-4" />
                Filtros Avançados
              </button>
              <button onClick={handleSalvarFiltro} className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 text-gray-700 text-sm">
                <Save className="w-4 h-4" /> Salvar Filtro
              </button>
              {filtrosSalvos.length > 0 && (
                <div className="relative group">
                  <button className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 text-gray-700 text-sm">
                    <Bookmark className="w-4 h-4" /> Filtros Salvos
                  </button>
                  <div className="absolute top-full left-0 mt-2 w-64 bg-white rounded-xl shadow-lg border border-gray-100 py-2 hidden group-hover:block z-50">
                    {filtrosSalvos.map(filtro => (
                      <div key={filtro.id} className="flex items-center justify-between px-4 py-2 hover:bg-gray-50">
                        <button onClick={() => handleCarregarFiltro(filtro)} className="text-sm text-gray-700 flex-1 text-left">
                          {filtro.nome}
                        </button>
                        <button onClick={() => handleRemoverFiltroSalvo(filtro.id)} className="text-rose-500 hover:text-rose-700">
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            
            {/* ... outros filtros ... */}
          </div>
        </div>
        
        {/* Filtros Avançados */}
        <FiltrosAvancados 
          filters={filters}
          onFilterChange={handleFilterChange}
          onClearFilters={handleClearFilters}
          isOpen={mostrarFiltrosAvancados}
          onToggle={() => setMostrarFiltrosAvancados(!mostrarFiltrosAvancados)}
        />
        
        {/* Botões de visualização */}
        <div className="view-mode-buttons flex gap-2 mb-4">
          <button onClick={() => setViewMode('table')} className={`p-2 px-4 rounded-xl text-sm transition ${viewMode === 'table' ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white' : 'bg-white border border-gray-200 text-gray-600'}`}>
            <List className="w-4 h-4 inline mr-1" /> Tabela
          </button>
          <button onClick={() => setViewMode('kanban')} className={`p-2 px-4 rounded-xl text-sm transition ${viewMode === 'kanban' ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white' : 'bg-white border border-gray-200 text-gray-600'}`}>
            <LayoutGrid className="w-4 h-4 inline mr-1" /> Kanban
          </button>
          <button onClick={() => setViewMode('calendar')} className={`p-2 px-4 rounded-xl text-sm transition ${viewMode === 'calendar' ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white' : 'bg-white border border-gray-200 text-gray-600'}`}>
            <Calendar className="w-4 h-4 inline mr-1" /> Calendário
          </button>
          <button onClick={() => setViewMode('gantt')} className={`p-2 px-4 rounded-xl text-sm transition ${viewMode === 'gantt' ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white' : 'bg-white border border-gray-200 text-gray-600'}`}>
            <Layout className="w-4 h-4 inline mr-1" /> Gantt
          </button>
          <button onClick={() => setViewMode('convenio')} className={`p-2 px-4 rounded-xl text-sm transition ${viewMode === 'convenio' ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white' : 'bg-white border border-gray-200 text-gray-600'}`}>
            <Users className="w-4 h-4 inline mr-1" /> Por Convênio
          </button>
          <button onClick={() => setViewMode('timeline')} className={`p-2 px-4 rounded-xl text-sm transition ${viewMode === 'timeline' ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white' : 'bg-white border border-gray-200 text-gray-600'}`}>
            <GitBranch className="w-4 h-4 inline mr-1" /> Timeline
          </button>
          <button onClick={() => setViewMode('heatmap')} className={`p-2 px-4 rounded-xl text-sm transition ${viewMode === 'heatmap' ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white' : 'bg-white border border-gray-200 text-gray-600'}`}>
            <Thermometer className="w-4 h-4 inline mr-1" /> Mapa de Calor
          </button>
        </div>
        
        {/* Conteúdo da visualização */}
        {viewMode === 'table' && (
          <TableView 
            conciliacoes={filteredConciliacoes}
            onViewDetails={(conc) => {
              setConciliacaoSelecionada(conc)
              setModalOpen(true)
            }}
            onRefresh={carregarConciliacoes}
            profile={profile}
            // ... outras props
          />
        )}
        
        {viewMode === 'kanban' && (
          <KanbanView 
            conciliacoes={filteredConciliacoes}
            onViewDetails={(conc) => {
              setConciliacaoSelecionada(conc)
              setModalOpen(true)
            }}
            onRefresh={carregarConciliacoes}
            profile={profile}
          />
        )}
        
        {viewMode === 'calendar' && (
          <CalendarView 
            conciliacoes={filteredConciliacoes}
            onViewDetails={(conc) => {
              setConciliacaoSelecionada(conc)
              setModalOpen(true)
            }}
          />
        )}
        
        {viewMode === 'gantt' && (
          <GanttView 
            conciliacoes={filteredConciliacoes}
            onViewDetails={(conc) => {
              setConciliacaoSelecionada(conc)
              setModalOpen(true)
            }}
          />
        )}
        
        {viewMode === 'convenio' && (
          <VisaoPorConvenio 
            conciliacoes={filteredConciliacoes}
            onViewDetails={(conc) => {
              setConciliacaoSelecionada(conc)
              setModalOpen(true)
            }}
          />
        )}
        
        {viewMode === 'timeline' && (
          <TimelineInterativa 
            conciliacoes={filteredConciliacoes}
            onViewDetails={(conc) => {
              setConciliacaoSelecionada(conc)
              setModalOpen(true)
            }}
          />
        )}
        
        {viewMode === 'heatmap' && (
          <MapaCalor conciliacoes={filteredConciliacoes} />
        )}
      </div>
      
      {/* Mass Actions Bar */}
      {selectedRows.size > 0 && (
        <MassActionsBar 
          selectedCount={selectedRows.size}
          selectedItems={Array.from(selectedRows)}
          onExport={() => {}}
          onDelete={() => {}}
          onArchive={() => {}}
          onClear={() => setSelectedRows(new Set())}
          onMarkAsProcessed={handleMarkAsProcessed}
          onSendReminder={handleSendReminder}
          onBatchUpdate={handleBatchUpdate}
          onGenerateReport={handleGenerateReport}
        />
      )}
      
      {/* Modal de Detalhes com botão de Log */}
      {modalOpen && conciliacaoSelecionada && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[85vh] overflow-hidden mx-4">
            <div className="flex items-center justify-between p-5 border-b bg-gradient-to-r from-sky-500 to-indigo-500">
              <h2 className="font-bold text-xl text-white">Detalhes da Conciliação</h2>
              <div className="flex gap-2">
                <button 
                  onClick={() => {
                    setModalOpen(false)
                    setConciliacaoLogId(conciliacaoSelecionada.id)
                    setLogAuditoriaAberto(true)
                  }}
                  className="p-1.5 hover:bg-white/20 rounded-lg transition"
                >
                  <History className="w-5 h-5 text-white" />
                </button>
                <button onClick={() => setModalOpen(false)} className="p-1.5 hover:bg-white/20 rounded-lg transition">
                  <X className="w-5 h-5 text-white" />
                </button>
              </div>
            </div>
            {/* ... resto do modal ... */}
          </div>
        </div>
      )}
      
      {/* Tour Guide */}
      <TourGuide 
        isOpen={tourAberto}
        onClose={() => {
          setTourAberto(false)
          localStorage.setItem('tour_visto', 'true')
        }}
        steps={tourSteps}
        currentStep={tourStep}
        onNext={handleNextTour}
        onPrev={handlePrevTour}
      />
      
      {/* Log de Auditoria */}
      <LogAuditoria 
        isOpen={logAuditoriaAberto}
        onClose={() => {
          setLogAuditoriaAberto(false)
          setConciliacaoLogId(null)
        }}
        conciliacaoId={conciliacaoLogId}
      />
    </div>
  )
}
