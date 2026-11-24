import { swalInfo } from '../../lib/swal'
import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { buscarTodasPaginas } from '../../lib/supabase/queryAllPages'
import { recalcularFinanceiroConciliacao } from '../../services/conciliacaoFinanceiroService'
import { Search, Eye, ChevronLeft, Download, Filter, ChevronDown, Check, AlertCircle, CheckCircle, Clock, RefreshCw, Hash, User, Package, X, TrendingUp, TrendingDown, HelpCircle, Printer, Copy, ExternalLink, Edit, Save, Loader } from 'lucide-react'
import { DocumentoClinicoIcon as FileText, AgendaClinicaIcon as Calendar, UnidadeClinicaIcon as Building2, FinanceiroClinicoIcon as DollarSign, NotaFiscalIcon as Receipt, FinanceiroClinicoIcon as Wallet } from '../../components/layout/MedSyncCoreIcons'
import { ConvenioCardIcon as CreditCard, GuiaFaturamentoIcon as FileCode } from '../../components/layout/MedSyncTissIcons'

// =============================================
// COMPONENTE: StatusBadge
// =============================================
const StatusBadge = ({ status, valorGlosa, valorPago }) => {
  let finalStatus = status
  let tooltip = ''
  
  if (status === 'conciliada' || (valorPago && valorPago > 0)) {
    finalStatus = 'conciliada'
    tooltip = 'Guia conciliada - pagamento confirmado'
  } else if (valorGlosa && valorGlosa > 0) {
    finalStatus = 'com_glosa'
    tooltip = 'Guia com glosa - valor não pago'
  } else if (status === 'pendente') {
    finalStatus = 'pendente'
    tooltip = 'Aguardando processamento'
  } else if (status === 'em_analise') {
    finalStatus = 'em_analise'
    tooltip = 'Em análise pela operadora'
  } else if (status === 'cancelada') {
    finalStatus = 'cancelada'
    tooltip = 'Guia cancelada'
  }
  
  const styles = {
    pendente: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    com_glosa: 'bg-red-100 text-red-700 border-red-200',
    conciliada: 'bg-green-100 text-green-700 border-green-200',
    em_analise: 'bg-blue-100 text-blue-700 border-blue-200',
    cancelada: 'bg-gray-100 text-gray-700 border-gray-200'
  }
  
  const labels = {
    pendente: 'Pendente',
    com_glosa: 'Com Glosa',
    conciliada: 'Conciliada',
    em_analise: 'Em Análise',
    cancelada: 'Cancelada'
  }
  
  const icons = {
    pendente: <Clock className="w-3 h-3" />,
    com_glosa: <AlertCircle className="w-3 h-3" />,
    conciliada: <CheckCircle className="w-3 h-3" />,
    em_analise: <Clock className="w-3 h-3" />,
    cancelada: <X className="w-3 h-3" />
  }
  
  return (
    <span 
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${styles[finalStatus] || 'bg-gray-100 text-gray-700 border-gray-200'}`}
      title={tooltip}
    >
      {icons[finalStatus]}
      {labels[finalStatus] || finalStatus}
    </span>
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
// COMPONENTE: FilterDropdown
// =============================================
const FilterDropdown = ({ options, value, onChange }) => {
  const [isOpen, setIsOpen] = useState(false)
  const selected = options.find(o => o.value === value)
  
  return (
    <div className="relative">
      <button 
        onClick={() => setIsOpen(!isOpen)} 
        className="flex items-center gap-2 px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm"
      >
        <Filter className="w-4 h-4" />
        <span>{selected?.label || 'Status'}</span>
        <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      {isOpen && (
        <div className="absolute left-0 mt-1 w-44 bg-white rounded-lg shadow-lg border py-1 z-50">
          {options.map((o) => (
            <button 
              key={o.value} 
              onClick={() => { onChange(o.value); setIsOpen(false) }} 
              className="w-full px-3 py-1.5 text-left text-sm hover:bg-gray-50 flex items-center justify-between"
            >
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
// COMPONENTE: ModalBaixaParcial
// =============================================
const ModalBaixaParcial = ({ isOpen, onClose, onConfirm, guia, loading }) => {
  const [valorPago, setValorPago] = useState('')
  const [observacao, setObservacao] = useState('')
  
  if (!isOpen || !guia) return null
  
  const _valorMaximo = (guia.valor_informado_guia || 0) - (guia.valor_glosa_guia || 0)
  const valorPendente = (guia.valor_informado_guia || 0) - (guia.valor_pago_guia || 0) - (guia.valor_glosa_guia || 0)
  
  const handleConfirm = () => {
    const valor = parseFloat(valorPago)
    if (isNaN(valor) || valor <= 0) {
      void swalInfo('Aviso', 'Informe um valor válido')
      return
    }
    if (valor > valorPendente) {
      void swalInfo('Aviso', `Valor não pode ser maior que o pendente (R$ ${valorPendente.toLocaleString('pt-BR')})`)
      return
    }
    onConfirm(guia.id, valor, observacao)
  }
  
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4">
      <div className="max-h-[calc(100dvh-1rem)] w-full overflow-y-auto rounded-xl bg-white shadow-2xl sm:max-w-md">
        <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-orange-50 to-yellow-50">
          <div>
            <h3 className="font-bold text-gray-900">Baixa Parcial</h3>
            <p className="text-sm text-gray-600">Guia: {guia.numero_guia_prestador || guia.numero_guia_operadora}</p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/50 rounded">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <div className="p-4 space-y-4">
          <div className="bg-gray-50 p-3 rounded-lg">
            <div className="flex justify-between mb-2">
              <span className="text-sm text-gray-600">Valor Informado:</span>
              <span className="font-bold">R$ {guia.valor_informado_guia?.toLocaleString('pt-BR') || '0,00'}</span>
            </div>
            {guia.valor_glosa_guia > 0 && (
              <div className="flex justify-between mb-2">
                <span className="text-sm text-gray-600">Valor Glosa:</span>
                <span className="font-bold text-red-600">R$ {guia.valor_glosa_guia?.toLocaleString('pt-BR')}</span>
              </div>
            )}
            {guia.valor_pago_guia > 0 && (
              <div className="flex justify-between mb-2">
                <span className="text-sm text-gray-600">Valor já Pago:</span>
                <span className="font-bold text-green-600">R$ {guia.valor_pago_guia?.toLocaleString('pt-BR')}</span>
              </div>
            )}
            <div className="flex justify-between pt-2 border-t">
              <span className="text-sm text-gray-600">Valor Pendente:</span>
              <span className="font-bold text-orange-600">R$ {valorPendente.toLocaleString('pt-BR')}</span>
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-1">Valor a Pagar (R$)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              max={valorPendente}
              value={valorPago}
              onChange={(e) => setValorPago(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg"
              placeholder="Digite o valor do pagamento parcial"
              autoFocus
            />
            <p className="text-xs text-gray-500 mt-1">Valor máximo: R$ {valorPendente.toLocaleString('pt-BR')}</p>
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-1">Observação (opcional)</label>
            <textarea
              rows={2}
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg resize-none"
              placeholder="Motivo do pagamento parcial..."
            />
          </div>
        </div>
        
        <div className="p-4 border-t bg-gray-50 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 border rounded-lg hover:bg-white text-sm">
            Cancelar
          </button>
          <button onClick={handleConfirm} disabled={loading} className="px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 text-sm flex items-center gap-2">
            {loading ? <Loader className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            Registrar Baixa Parcial
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: ModalDetalhesGuia
// =============================================
const ModalDetalhesGuia = ({ isOpen, onClose, guia, conciliacao, onBaixaParcial }) => {
  const [copied, setCopied] = useState(false)
  const [showBaixaParcial, setShowBaixaParcial] = useState(false)
  const [loading, _setLoading] = useState(false)
  
  if (!isOpen || !guia) return null

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  
  const valorPendente = (guia.valor_informado_guia || 0) - (guia.valor_pago_guia || 0) - (guia.valor_glosa_guia || 0)
  const isParcialPendente = valorPendente > 0 && guia.valor_pago_guia > 0 && guia.valor_glosa_guia === 0
  const isComGlosa = guia.valor_glosa_guia > 0

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4">
      <div className="flex max-h-[calc(100dvh-1rem)] w-full flex-col overflow-hidden rounded-xl bg-white shadow-2xl sm:max-h-[85vh] sm:max-w-4xl">
        <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50">
          <div>
            <h3 className="font-bold text-gray-900">Detalhes da Guia TISS</h3>
            <p className="text-sm text-gray-600">{guia.numero_guia_prestador || guia.numero_guia_operadora}</p>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={() => copyToClipboard(guia.numero_guia_prestador || guia.numero_guia_operadora)}
              className="p-1.5 hover:bg-white/50 rounded transition"
              title="Copiar número da guia"
            >
              <Copy className="w-4 h-4" />
            </button>
            <button 
              onClick={() => window.print()} 
              className="p-1.5 hover:bg-white/50 rounded transition"
              title="Imprimir"
            >
              <Printer className="w-4 h-4" />
            </button>
            <button onClick={onClose} className="p-1.5 hover:bg-white/50 rounded">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        
        {copied && (
          <div className="absolute top-20 left-1/2 transform -translate-x-1/2 bg-green-500 text-white px-3 py-1 rounded-lg text-xs z-50">
            Copiado!
          </div>
        )}
        
        <div className="p-4 overflow-y-auto max-h-[calc(85vh-120px)]">
          {/* Informações Básicas */}
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 mb-4">
            <div className="bg-gray-50 p-3 rounded-lg">
              <p className="text-xs text-gray-500">Guia Prestador</p>
              <p className="font-medium font-mono text-sm">{guia.numero_guia_prestador || '-'}</p>
            </div>
            <div className="bg-gray-50 p-3 rounded-lg">
              <p className="text-xs text-gray-500">Guia Operadora</p>
              <p className="font-medium font-mono text-sm">{guia.numero_guia_operadora || '-'}</p>
            </div>
            <div className="bg-gray-50 p-3 rounded-lg">
              <p className="text-xs text-gray-500">Senha</p>
              <p className="font-medium font-mono text-sm">{guia.senha || '-'}</p>
            </div>
            <div className="bg-gray-50 p-3 rounded-lg">
              <p className="text-xs text-gray-500">Número Carteira</p>
              <p className="font-medium">{guia.numero_carteira || '-'}</p>
            </div>
            <div className="bg-gray-50 p-3 rounded-lg">
              <p className="text-xs text-gray-500">Data Início Faturamento</p>
              <p className="font-medium">
                {guia.data_inicio_fat ? new Date(guia.data_inicio_fat).toLocaleDateString('pt-BR') : '-'}
              </p>
            </div>
            <div className="bg-gray-50 p-3 rounded-lg">
              <p className="text-xs text-gray-500">Situação Guia</p>
              <p className="font-medium">{guia.situacao_guia || '-'}</p>
            </div>
            <div className="bg-gray-50 p-3 rounded-lg">
              <p className="text-xs text-gray-500">Protocolo</p>
              <p className="font-medium font-mono text-xs">{guia.numero_protocolo || conciliacao?.protocolo || '-'}</p>
            </div>
            <div className="bg-gray-50 p-3 rounded-lg">
              <p className="text-xs text-gray-500">Data Protocolo</p>
              <p className="font-medium">
                {guia.data_protocolo ? new Date(guia.data_protocolo).toLocaleDateString('pt-BR') : '-'}
              </p>
            </div>
            <div className="bg-gray-50 p-3 rounded-lg">
              <p className="text-xs text-gray-500">Demonstrativo</p>
              <p className="font-medium">{guia.numero_demonstrativo || '-'}</p>
            </div>
          </div>

          {/* Valores */}
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-4 mb-4">
            <h4 className="font-medium text-sm mb-3 flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-blue-600" />
              Valores da Guia
            </h4>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-white/50 rounded-lg p-2 text-center">
                <p className="text-xs text-gray-500">Valor Informado</p>
                <p className="text-lg font-bold">R$ {(guia.valor_informado_guia || 0).toLocaleString('pt-BR')}</p>
              </div>
              <div className="bg-white/50 rounded-lg p-2 text-center">
                <p className="text-xs text-gray-500">Valor Processado</p>
                <p className="text-lg font-bold">R$ {(guia.valor_processado_guia || 0).toLocaleString('pt-BR')}</p>
              </div>
              <div className="bg-green-50 rounded-lg p-2 text-center">
                <p className="text-xs text-gray-500">Valor Liberado</p>
                <p className="text-lg font-bold text-green-600">R$ {(guia.valor_liberado_guia || 0).toLocaleString('pt-BR')}</p>
              </div>
              <div className="bg-red-50 rounded-lg p-2 text-center">
                <p className="text-xs text-gray-500">Valor Glosa</p>
                <p className="text-lg font-bold text-red-600">R$ {(guia.valor_glosa_guia || 0).toLocaleString('pt-BR')}</p>
              </div>
            </div>
          </div>

          {/* Status de Pagamento */}
          <div className="bg-gray-50 rounded-lg p-4 mb-4">
            <h4 className="font-medium text-sm mb-3 flex items-center gap-2">
              <Receipt className="w-4 h-4 text-green-600" />
              Status de Pagamento
            </h4>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="bg-white rounded-lg p-2">
                <p className="text-xs text-gray-500">Valor Pago</p>
                <p className="text-lg font-bold text-green-600">R$ {(guia.valor_pago_guia || 0).toLocaleString('pt-BR')}</p>
              </div>
              <div className="bg-white rounded-lg p-2">
                <p className="text-xs text-gray-500">Valor Pendente</p>
                <p className="text-lg font-bold text-orange-600">R$ {valorPendente.toLocaleString('pt-BR')}</p>
              </div>
              <div className="bg-white rounded-lg p-2">
                <p className="text-xs text-gray-500">Percentual Pago</p>
                <p className="text-lg font-bold text-blue-600">
                  {guia.valor_informado_guia > 0 
                    ? (((guia.valor_pago_guia || 0) / guia.valor_informado_guia) * 100).toFixed(1) 
                    : 0}%
                </p>
              </div>
            </div>
            
            {isParcialPendente && (
              <div className="mt-3 p-2 bg-orange-50 border border-orange-200 rounded text-center">
                <p className="text-sm text-orange-700 flex items-center justify-center gap-2">
                  <AlertCircle className="w-4 h-4" />
                  <strong>Pagamento Parcial Realizado!</strong> 
                  Aguardando complemento de R$ {valorPendente.toLocaleString('pt-BR')}
                </p>
              </div>
            )}
          </div>

          {/* Glosa Detalhada */}
          {(guia.codigo_glosa || guia.descricao_glosa) && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
              <h4 className="font-medium text-sm text-red-800 mb-3 flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                Glosa Identificada
              </h4>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs text-gray-600">Código da Glosa</p>
                  <p className="font-medium font-mono text-red-700">{guia.codigo_glosa || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-600">Valor Glosado</p>
                  <p className="font-medium text-red-600">R$ {(guia.valor_glosa_guia || 0).toLocaleString('pt-BR')}</p>
                </div>
              </div>
              {guia.descricao_glosa && (
                <div className="mt-3">
                  <p className="text-xs text-gray-600">Descrição</p>
                  <p className="text-sm text-gray-700">{guia.descricao_glosa}</p>
                </div>
              )}
              {guia.motivo_glosa && (
                <div className="mt-2">
                  <p className="text-xs text-gray-600">Motivo</p>
                  <p className="text-sm text-gray-700">{guia.motivo_glosa}</p>
                </div>
              )}
              {/* Indicador de Glosa Parcial */}
              {isComGlosa && (
                <div className="mt-2 p-2 bg-orange-50 border border-orange-200 rounded text-xs">
                  <p className="text-orange-700 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />
                    <strong>Glosa Parcial:</strong> Esta guia possui glosa. 
                    {guia.status_conciliacao === 'com_glosa' ? ' Aguardando definição (recurso ou aceite).' : 
                     guia.status_conciliacao === 'em_recurso' ? ' Recurso em andamento.' : 
                     ' Glosa já processada.'}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Totais do Protocolo */}
          <div className="bg-gray-50 rounded-lg p-4 mb-4">
            <h4 className="font-medium text-sm mb-3 flex items-center gap-2">
              <Package className="w-4 h-4 text-purple-600" />
              Totais do Protocolo
            </h4>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <p className="text-xs text-gray-500">Total Informado</p>
                <p className="font-medium">R$ {(guia.valor_informado_protocolo || 0).toLocaleString('pt-BR')}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Total Processado</p>
                <p className="font-medium">R$ {(guia.valor_processado_protocolo || 0).toLocaleString('pt-BR')}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Total Liberado</p>
                <p className="font-medium text-green-600">R$ {(guia.valor_liberado_protocolo || 0).toLocaleString('pt-BR')}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Total Glosa</p>
                <p className="font-medium text-red-600">R$ {(guia.valor_glosa_protocolo || 0).toLocaleString('pt-BR')}</p>
              </div>
            </div>
          </div>

          {/* Procedimentos */}
          {guia.procedimentos?.length > 0 && (
            <div>
              <h4 className="font-medium text-sm mb-2 flex items-center gap-2">
                <Package className="w-4 h-4 text-blue-600" />
                Procedimentos ({guia.procedimentos.length})
              </h4>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {guia.procedimentos.map((proc, idx) => (
                  <div key={idx} className="bg-gray-50 p-3 rounded-lg">
                    <p className="font-medium text-sm">{proc.descricaoProcedimento}</p>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 mt-2 text-xs">
                      <div>
                        <span className="text-gray-500">Código:</span>
                        <span className="ml-1 font-mono">{proc.codigoProcedimento}</span>
                      </div>
                      <div>
                        <span className="text-gray-500">Tabela:</span>
                        <span className="ml-1">{proc.codigoTabela}</span>
                      </div>
                      <div>
                        <span className="text-gray-500">Quantidade:</span>
                        <span className="ml-1">{proc.qtdExecutada}</span>
                      </div>
                      <div>
                        <span className="text-gray-500">Valor:</span>
                        <span className="ml-1">R$ {proc.valorInformado?.toLocaleString('pt-BR')}</span>
                      </div>
                      <div>
                        <span className="text-gray-500">Data Realização:</span>
                        <span className="ml-1">{proc.dataRealizacao ? new Date(proc.dataRealizacao).toLocaleDateString('pt-BR') : '-'}</span>
                      </div>
                      <div>
                        <span className="text-gray-500">Valor Liberado:</span>
                        <span className="ml-1 text-green-600">R$ {proc.valorLiberado?.toLocaleString('pt-BR')}</span>
                      </div>
                      {proc.valorGlosa > 0 && (
                        <div>
                          <span className="text-gray-500">Valor Glosa:</span>
                          <span className="ml-1 text-red-600">R$ {proc.valorGlosa?.toLocaleString('pt-BR')}</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Informações da Operadora */}
          {guia.nome_operadora && (
            <div className="mt-4 p-3 bg-gray-50 rounded-lg">
              <h4 className="font-medium text-sm mb-2 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-gray-600" />
                Operadora
              </h4>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <p className="text-xs text-gray-500">Nome</p>
                  <p className="font-medium">{guia.nome_operadora}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Registro ANS</p>
                  <p className="font-medium font-mono">{guia.registro_ans || '-'}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">CNPJ</p>
                  <p className="font-medium font-mono">{guia.cnpj_operadora || '-'}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Data Emissão</p>
                  <p className="font-medium">{guia.data_emissao ? new Date(guia.data_emissao).toLocaleDateString('pt-BR') : '-'}</p>
                </div>
              </div>
            </div>
          )}
        </div>
        
        <div className="p-4 border-t bg-gray-50 flex justify-end gap-2">
          {isParcialPendente && (
            <button
              onClick={() => setShowBaixaParcial(true)}
              className="px-4 py-1.5 bg-orange-600 text-white rounded-lg hover:bg-orange-700 text-sm flex items-center gap-1.5"
            >
              <Edit className="w-4 h-4" /> Complementar Pagamento
            </button>
          )}
          <Link
            to={`/conciliacao/guia/${guia.id}`}
            className="px-4 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm flex items-center gap-1.5"
          >
            <ExternalLink className="w-4 h-4" />
            Abrir Guia Completa
          </Link>
          <button onClick={onClose} className="px-4 py-1.5 border rounded-lg hover:bg-white text-sm">
            Fechar
          </button>
        </div>
      </div>
      
      {/* Modal de Baixa Parcial */}
      <ModalBaixaParcial
        isOpen={showBaixaParcial}
        onClose={() => setShowBaixaParcial(false)}
        onConfirm={(guiaId, valor, observacao) => {
          setShowBaixaParcial(false)
          onBaixaParcial(guiaId, valor, observacao)
        }}
        guia={guia}
        loading={loading}
      />
    </div>
  )
}

// =============================================
// COMPONENTE: EspelhoConta
// =============================================
const EspelhoConta = ({ conciliacao, guias, glosas, recursos, onClose }) => {
  const handlePrint = () => {
    window.print()
  }

  const valorTotalGuias = guias.reduce((sum, g) => sum + (g.valor_informado_guia || 0), 0)
  const valorTotalPago = guias.reduce((sum, g) => sum + (g.valor_pago_guia || 0), 0)
  const valorTotalGlosa = guias.reduce((sum, g) => sum + (g.valor_glosa_guia || 0), 0)

  return (
    <div className="espelho-conta p-8 max-w-5xl mx-auto bg-white" style={{ width: '210mm' }}>
      {/* Cabeçalho */}
      <div className="text-center mb-6 pb-4 border-b-2 border-gray-300">
        <h1 className="text-2xl font-bold text-gray-900">ESPELHO DA CONTA - CONCILIAÇÃO HOSPITALAR</h1>
        <p className="text-sm text-gray-600 mt-1">MedSync Tecnologia em Saúde Ltda</p>
        <p className="text-xs text-gray-500">CNPJ: 54.321.098/0001-77</p>
      </div>

      {/* Informações da Conciliação */}
      <div className="mb-6">
        <h2 className="text-lg font-semibold bg-gray-100 p-2 mb-3">DADOS DA CONCILIAÇÃO</h2>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="flex">
            <span className="w-32 font-medium">Nº Lote/Pré-Nota:</span>
            <span>{conciliacao?.numero_lote || 'N/A'}</span>
          </div>
          <div className="flex">
            <span className="w-32 font-medium">Protocolo:</span>
            <span>{conciliacao?.protocolo || 'N/A'}</span>
          </div>
          <div className="flex">
            <span className="w-32 font-medium">Unidade:</span>
            <span>{conciliacao?.unidades?.nome || 'N/A'}</span>
          </div>
          <div className="flex">
            <span className="w-32 font-medium">Convênio:</span>
            <span>{conciliacao?.convenios?.nome || 'N/A'}</span>
          </div>
          <div className="flex">
            <span className="w-32 font-medium">Competência:</span>
            <span>{conciliacao?.data_competencia ? new Date(conciliacao.data_competencia).toLocaleDateString('pt-BR') : 'N/A'}</span>
          </div>
          <div className="flex">
            <span className="w-32 font-medium">Data Apresentação:</span>
            <span>{conciliacao?.data_processamento ? new Date(conciliacao.data_processamento).toLocaleDateString('pt-BR') : 'N/A'}</span>
          </div>
          <div className="flex">
            <span className="w-32 font-medium">Data Pagamento:</span>
            <span>{conciliacao?.data_pagamento ? new Date(conciliacao.data_pagamento).toLocaleDateString('pt-BR') : 'N/A'}</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-gray-500">Tributos:</span>
            <span className="font-medium text-amber-600">R$ {(conciliacao?.valor_tributos || 0).toLocaleString('pt-BR')}</span>
          </div>
          <div className="flex">
            <span className="w-32 font-medium">Status:</span>
            <span className="capitalize">{conciliacao?.status || 'Pendente'}</span>
          </div>
        </div>
      </div>

      {/* Resumo Financeiro */}
      <div className="mb-6">
        <h2 className="text-lg font-semibold bg-gray-100 p-2 mb-3">RESUMO FINANCEIRO</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="text-center p-3 bg-blue-50 rounded">
            <p className="text-xs text-gray-500">Valor Cobrado</p>
            <p className="text-xl font-bold text-blue-600">R$ {(conciliacao?.valor_cobrado || 0).toLocaleString('pt-BR')}</p>
          </div>
          <div className="text-center p-3 bg-green-50 rounded">
            <p className="text-xs text-gray-500">Valor Pago</p>
            <p className="text-xl font-bold text-green-600">R$ {(conciliacao?.valor_pago || 0).toLocaleString('pt-BR')}</p>
          </div>
          <div className="bg-amber-50 rounded-xl p-4 border border-amber-100">
            <p className="text-xs text-gray-500">Tributos/Retenções</p>
            <p className="text-xl font-bold text-amber-600">R$ {(conciliacao?.valor_tributos || 0).toLocaleString('pt-BR')}</p>
          </div>
          <div className="text-center p-3 bg-red-50 rounded">
            <p className="text-xs text-gray-500">Valor Glosa</p>
            <p className="text-xl font-bold text-red-600">R$ {(conciliacao?.valor_glosa || 0).toLocaleString('pt-BR')}</p>
          </div>
          <div className="text-center p-3 bg-orange-50 rounded">
            <p className="text-xs text-gray-500">Glosa Aceita</p>
            <p className="text-xl font-bold text-orange-600">R$ {(Number(conciliacao?.valor_glosa_aceito) || 0).toLocaleString('pt-BR')}</p>
          </div>
          <div className="text-center p-3 bg-purple-50 rounded">
            <p className="text-xs text-gray-500">Valor Recurso</p>
            <p className="text-xl font-bold text-purple-600">R$ {(conciliacao?.valor_recurso || 0).toLocaleString('pt-BR')}</p>
          </div>
        </div>
      </div>

      {/* Guias TISS */}
      <div className="mb-6">
        <h2 className="text-lg font-semibold bg-gray-100 p-2 mb-3">GUIAS TISS ({guias.length})</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead className="bg-gray-50">
              <tr>
                <th className="border p-2 text-left">Guia</th>
                <th className="border p-2 text-left">Senha</th>
                <th className="border p-2 text-left">Carteira</th>
                <th className="border p-2 text-right">Valor Informado</th>
                <th className="border p-2 text-right">Valor Pago</th>
                <th className="border p-2 text-right">Valor Glosa</th>
                <th className="border p-2 text-center">% Pago</th>
                <th className="border p-2 text-center">Status</th>
              </tr>
            </thead>
            <tbody>
              {guias.map((guia, _idx) => {
                const percentualPago = guia.valor_informado_guia > 0 
                  ? ((guia.valor_pago_guia || 0) / guia.valor_informado_guia * 100).toFixed(1)
                  : 0
                return (
                  <tr key={guia.id} className="hover:bg-gray-50">
                    <td className="border p-2 font-mono text-xs">{guia.numero_guia_prestador || guia.numero_guia_operadora}</td>
                    <td className="border p-2">{guia.senha || '-'}</td>
                    <td className="border p-2">{guia.numero_carteira || '-'}</td>
                    <td className="border p-2 text-right">R$ {(guia.valor_informado_guia || 0).toLocaleString('pt-BR')}</td>
                    <td className="border p-2 text-right text-green-600">R$ {(guia.valor_pago_guia || 0).toLocaleString('pt-BR')}</td>
                    <td className="border p-2 text-right text-red-600">R$ {(guia.valor_glosa_guia || 0).toLocaleString('pt-BR')}</td>
                    <td className="border p-2 text-center font-medium">{percentualPago}%</td>
                    <td className="border p-2 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-xs ${
                        guia.valor_pago_guia >= guia.valor_informado_guia ? 'bg-green-100 text-green-700' :
                        guia.valor_pago_guia > 0 ? 'bg-orange-100 text-orange-700' :
                        guia.valor_glosa_guia > 0 ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'
                      }`}>
                        {guia.valor_pago_guia >= guia.valor_informado_guia ? 'Paga' : 
                         guia.valor_pago_guia > 0 ? 'Parcial' :
                         guia.valor_glosa_guia > 0 ? 'Com Glosa' : 'Pendente'}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot className="bg-gray-50 font-bold">
              <tr>
                <td colSpan="3" className="border p-2 text-right">TOTAIS:</td>
                <td className="border p-2 text-right">R$ {valorTotalGuias.toLocaleString('pt-BR')}</td>
                <td className="border p-2 text-right text-green-600">R$ {valorTotalPago.toLocaleString('pt-BR')}</td>
                <td className="border p-2 text-right text-red-600">R$ {valorTotalGlosa.toLocaleString('pt-BR')}</td>
                <td className="border p-2 text-center font-bold">
                  {valorTotalGuias > 0 ? ((valorTotalPago / valorTotalGuias) * 100).toFixed(1) : 0}%
                </td>
                <td className="border p-2"></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Glosas Detalhadas */}
      {glosas.length > 0 && (
        <div className="mb-6">
          <h2 className="text-lg font-semibold bg-gray-100 p-2 mb-3">GLOSAS DETALHADAS ({glosas.length})</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead className="bg-red-50">
                <tr>
                  <th className="border p-2 text-left">Código</th>
                  <th className="border p-2 text-left">Descrição</th>
                  <th className="border p-2 text-left">Motivo</th>
                  <th className="border p-2 text-right">Valor</th>
                  <th className="border p-2 text-center">Status</th>
                  <th className="border p-2 text-center">Recurso</th>
                </tr>
              </thead>
              <tbody>
                {glosas.map((glosa, _idx) => (
                  <tr key={glosa.id} className="hover:bg-gray-50">
                    <td className="border p-2 font-mono">{glosa.codigo_glosa || 'N/A'}</td>
                    <td className="border p-2">{glosa.descricao || '-'}</td>
                    <td className="border p-2">{glosa.motivo || '-'}</td>
                    <td className="border p-2 text-right text-red-600">R$ {(glosa.valor || 0).toLocaleString('pt-BR')}</td>
                    <td className="border p-2 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-xs ${
                        ['aceito', 'aceita', 'deferida'].includes(glosa.status) ? 'bg-green-100 text-green-700' :
                        glosa.status === 'em_recurso' ? 'bg-blue-100 text-blue-700' : 'bg-yellow-100 text-yellow-700'
                      }`}>
                        {['aceito', 'aceita', 'deferida'].includes(glosa.status) ? 'Aceita' : glosa.status === 'em_recurso' ? 'Em Recurso' : 'Pendente'}
                      </span>
                    </td>
                    <td className="border p-2 text-center">
                      {glosa.status === 'em_recurso' || glosa.possui_recurso ? (
                        <span className="text-blue-600 text-xs">✓ Recurso</span>
                      ) : ['aceito', 'aceita', 'deferida'].includes(glosa.status) ? (
                        <span className="text-green-600 text-xs">Glosa Aceita</span>
                      ) : (
                        <span className="text-orange-600 text-xs">Aguardando</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-red-50 font-bold">
                <tr>
                  <td colSpan="3" className="border p-2 text-right">TOTAL GLOSAS:</td>
                  <td className="border p-2 text-right text-red-600">R$ {glosas.reduce((sum, g) => sum + (g.valor || 0), 0).toLocaleString('pt-BR')}</td>
                  <td colSpan="2" className="border p-2"></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* Recursos */}
      {recursos.length > 0 && (
        <div className="mb-6">
          <h2 className="text-lg font-semibold bg-gray-100 p-2 mb-3">RECURSOS ({recursos.length})</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead className="bg-purple-50">
                <tr>
                  <th className="border p-2 text-left">Protocolo</th>
                  <th className="border p-2 text-left">Justificativa</th>
                  <th className="border p-2 text-right">Valor Solicitado</th>
                  <th className="border p-2 text-right">Valor Deferido</th>
                  <th className="border p-2 text-center">Status</th>
                  <th className="border p-2 text-center">Data Resposta</th>
                </tr>
              </thead>
              <tbody>
                {recursos.map((recurso, _idx) => (
                  <tr key={recurso.id} className="hover:bg-gray-50">
                    <td className="border p-2 font-mono">{recurso.numero_protocolo || 'N/A'}</td>
                    <td className="border p-2">{recurso.justificativa || '-'}</td>
                    <td className="border p-2 text-right">R$ {(recurso.valor_solicitado || 0).toLocaleString('pt-BR')}</td>
                    <td className="border p-2 text-right text-green-600">R$ {(recurso.valor_deferido || 0).toLocaleString('pt-BR')}</td>
                    <td className="border p-2 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-xs ${
                        recurso.status === 'deferido' ? 'bg-green-100 text-green-700' :
                        recurso.status === 'indeferido' ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'
                      }`}>
                        {recurso.status === 'deferido' ? 'Deferido' : recurso.status === 'indeferido' ? 'Indeferido' : 'Em Análise'}
                      </span>
                    </td>
                    <td className="border p-2 text-center">{recurso.data_resposta ? new Date(recurso.data_resposta).toLocaleDateString('pt-BR') : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Observações */}
      {conciliacao?.observacoes && (
        <div className="mb-6">
          <h2 className="text-lg font-semibold bg-gray-100 p-2 mb-3">OBSERVAÇÕES</h2>
          <div className="p-3 bg-gray-50 rounded border">
            <p className="text-sm whitespace-pre-wrap">{conciliacao.observacoes}</p>
          </div>
        </div>
      )}

      {/* Rodapé */}
      <div className="mt-8 pt-4 border-t text-center text-xs text-gray-500">
        <p>Documento gerado por MedSync - Sistema de Conciliação Hospitalar</p>
        <p>Data de emissão: {new Date().toLocaleDateString('pt-BR')} às {new Date().toLocaleTimeString('pt-BR')}</p>
      </div>

      {/* Botões de ação */}
      <div className="print:hide fixed bottom-4 right-4 flex gap-2">
        <button
          onClick={handlePrint}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2"
        >
          <Printer className="w-4 h-4" /> Imprimir
        </button>
        <button
          onClick={onClose}
          className="px-4 py-2 border rounded-lg hover:bg-gray-50"
        >
          Fechar
        </button>
      </div>

      <style jsx>{`
        @media print {
          .print\\:hide {
            display: none !important;
          }
          body {
            margin: 0;
            padding: 0;
          }
          .espelho-conta {
            margin: 0;
            padding: 0.5cm;
          }
          table {
            page-break-inside: avoid;
          }
          tr {
            page-break-inside: avoid;
          }
        }
      `}</style>
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function ListarConciliacoes() {
  const { id } = useParams()
  const [loading, setLoading] = useState(true)
  const [_processing, setProcessing] = useState(false)
  const [conciliacao, setConciliacao] = useState(null)
  const [guias, setGuias] = useState([])
  const [filteredGuias, setFilteredGuias] = useState([])
  const [glosas, setGlosas] = useState([])
  const [recursos, setRecursos] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('todas')
  const [modalOpen, setModalOpen] = useState(false)
  const [showEspelho, setShowEspelho] = useState(false)
  const [guiaSelecionada, setGuiaSelecionada] = useState(null)
  const [stats, setStats] = useState({ 
    total: 0, 
    totalValor: 0,
    totalPago: 0,
    totalGlosa: 0,
    pendentes: 0,
    conciliadas: 0,
    comGlosa: 0,
    pagas: 0,
    parciais: 0
  })

  useEffect(() => {
    carregarDados()
  }, [id])

  useEffect(() => {
    filtrarGuias()
  }, [searchTerm, statusFilter, guias])

  const carregarDados = async () => {
    setLoading(true)
    try {
      // Carregar conciliação
      const { data: conc, error: concError } = await supabase
        .from('conciliacoes')
        .select('*, unidades(nome), convenios(nome)')
        .eq('id', id)
        .single()
      
      if (concError) throw concError
      setConciliacao(conc)

      // Carregar GUIAS TISS da conciliação
      const { data: guiasData, error: guiasError } = await buscarTodasPaginas(() => supabase
        .from('guias_tiss')
        .select('*')
        .eq('conciliacao_id', id)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false }))

      if (guiasError) throw guiasError
      
      const guiasList = guiasData || []
      setGuias(guiasList)
      setFilteredGuias(guiasList)
      
      // Carregar glosas
      const { data: glosasData } = await supabase
        .from('glosas')
        .select('*')
        .eq('conciliacao_id', id)
      setGlosas(glosasData || [])
      
      // Carregar recursos
      const { data: recursosData } = await supabase
        .from('recursos')
        .select('*')
        .eq('conciliacao_id', id)
      setRecursos(recursosData || [])
      
      // Calcular estatísticas detalhadas
      const total = guiasList.length
      const totalValor = guiasList.reduce((sum, g) => sum + (g.valor_informado_guia || 0), 0)
      const totalPago = guiasList.reduce((sum, g) => sum + (g.valor_pago_guia || 0), 0)
      const totalGlosa = guiasList.reduce((sum, g) => sum + (g.valor_glosa_guia || 0), 0)
      const pendentes = guiasList.filter(g => (g.status_conciliacao === 'pendente' || !g.status_conciliacao) && (g.valor_glosa_guia === 0 || !g.valor_glosa_guia) && (!g.valor_pago_guia || g.valor_pago_guia === 0)).length
      const conciliadas = guiasList.filter(g => g.status_conciliacao === 'conciliada' || g.valor_pago_guia >= g.valor_informado_guia).length
      const comGlosa = guiasList.filter(g => g.valor_glosa_guia > 0).length
      const pagas = guiasList.filter(g => g.valor_pago_guia >= g.valor_informado_guia).length
      const parciais = guiasList.filter(g => g.valor_pago_guia > 0 && g.valor_pago_guia < g.valor_informado_guia && g.valor_glosa_guia === 0).length
      
      setStats({ total, totalValor, totalPago, totalGlosa, pendentes, conciliadas, comGlosa, pagas, parciais })
      
    } catch (error) {
      console.error('Erro ao carregar:', error)
    } finally {
      setLoading(false)
    }
  }

  const filtrarGuias = () => {
    let filtered = [...guias]
    
    if (searchTerm) {
      filtered = filtered.filter(g => 
        (g.numero_guia_prestador || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (g.numero_guia_operadora || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (g.senha || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (g.numero_carteira || '').toLowerCase().includes(searchTerm.toLowerCase())
      )
    }
    
    if (statusFilter !== 'todas') {
      if (statusFilter === 'pendente') {
        filtered = filtered.filter(g => (g.status_conciliacao === 'pendente' || !g.status_conciliacao) && (g.valor_glosa_guia === 0 || !g.valor_glosa_guia) && (!g.valor_pago_guia || g.valor_pago_guia === 0))
      } else if (statusFilter === 'com_glosa') {
        filtered = filtered.filter(g => g.valor_glosa_guia > 0)
      } else if (statusFilter === 'conciliada') {
        filtered = filtered.filter(g => g.status_conciliacao === 'conciliada' || g.valor_pago_guia >= g.valor_informado_guia)
      } else if (statusFilter === 'paga') {
        filtered = filtered.filter(g => g.valor_pago_guia >= g.valor_informado_guia)
      } else if (statusFilter === 'parcial') {
        filtered = filtered.filter(g => g.valor_pago_guia > 0 && g.valor_pago_guia < g.valor_informado_guia && g.valor_glosa_guia === 0)
      } else {
        filtered = filtered.filter(g => g.status_conciliacao === statusFilter)
      }
    }
    
    setFilteredGuias(filtered)
  }

  const handleViewGuia = (guia) => {
    setGuiaSelecionada(guia)
    setModalOpen(true)
  }
  
  const handleBaixaParcial = async (guiaId, valor, observacao) => {
    setProcessing(true)
    try {
      const guia = guias.find(g => g.id === guiaId)
      const novoValorPago = (guia.valor_pago_guia || 0) + valor
      const estaPaga = novoValorPago >= guia.valor_informado_guia
      
      await supabase
        .from('guias_tiss')
        .update({
          valor_pago_guia: novoValorPago,
          status_conciliacao: estaPaga ? 'conciliada' : 'pendente',
          data_pagamento: new Date().toISOString().split('T')[0],
          updated_at: new Date(),
          observacoes_pagamento: observacao || null
        })
        .eq('id', guiaId)
      
      await recalcularFinanceiroConciliacao(supabase, id)
      
      await carregarDados()
      void swalInfo('Aviso', `Baixa parcial de R$ ${valor.toLocaleString('pt-BR')} registrada com sucesso!${estaPaga ? ' Guia totalmente paga.' : ''}`)
    } catch (error) {
      console.error('Erro ao registrar baixa parcial:', error)
      void swalInfo('Aviso', 'Erro ao registrar baixa parcial')
    } finally {
      setProcessing(false)
    }
  }

  const handleExport = () => {
    const headers = ['Guia Prestador', 'Guia Operadora', 'Senha', 'Carteira', 'Data Início', 'Valor Informado', 'Valor Pago', 'Valor Glosa', '% Pago', 'Status', 'Código Glosa', 'Protocolo']
    const rows = filteredGuias.map(g => {
      const percentualPago = g.valor_informado_guia > 0 ? ((g.valor_pago_guia || 0) / g.valor_informado_guia * 100).toFixed(1) : 0
      return [
        g.numero_guia_prestador || '',
        g.numero_guia_operadora || '',
        g.senha || '',
        g.numero_carteira || '',
        g.data_inicio_fat || '',
        g.valor_informado_guia?.toFixed(2) || '0.00',
        g.valor_pago_guia?.toFixed(2) || '0.00',
        g.valor_glosa_guia?.toFixed(2) || '0.00',
        `${percentualPago}%`,
        g.status_conciliacao || (g.valor_glosa_guia > 0 ? 'com_glosa' : 'pendente'),
        g.codigo_glosa || '',
        g.numero_protocolo || ''
      ]
    })
    const csv = [headers, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n')
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `guias_${conciliacao?.numero_lote}_${new Date().toISOString().split('T')[0]}.csv`
    a.click()
  }

  const statusOptions = [
    { value: 'todas', label: 'Todas as Guias' },
    { value: 'pendente', label: 'Pendentes' },
    { value: 'conciliada', label: 'Conciliadas' },
    { value: 'com_glosa', label: 'Com Glosa' },
    { value: 'paga', label: 'Pagas' },
    { value: 'parcial', label: 'Pagamento Parcial' }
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
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <Link to="/conciliacao" className="p-1.5 hover:bg-gray-100 rounded-lg">
              <ChevronLeft className="w-5 h-5 text-gray-600" />
            </Link>
            <div>
              <h1 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <FileCode className="w-5 h-5 text-blue-600" />
                Guias TISS da Conciliação
              </h1>
              <p className="text-sm text-gray-600">
                {conciliacao?.numero_lote} • {conciliacao?.unidades?.nome} • {conciliacao?.convenios?.nome}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowEspelho(true)}
              className="px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" /> Imprimir Espelho
            </button>
            <button
              onClick={handleExport}
              className="flex items-center gap-1.5 px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm"
            >
              <Download className="w-4 h-4" /> Exportar
            </button>
          </div>
        </div>
      </div>

      <div className="p-4">
        <div className="max-w-full mx-auto">
          {/* Stats Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-9 gap-3 mb-4">
            <div className="bg-white rounded-lg border p-3">
              <div className="flex items-center gap-2">
                <FileCode className="w-4 h-4 text-blue-500" />
                <p className="text-xs text-gray-500">Total Guias</p>
              </div>
              <p className="text-xl font-bold">{stats.total}</p>
            </div>
            <div className="bg-white rounded-lg border p-3">
              <div className="flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-blue-500" />
                <p className="text-xs text-gray-500">Valor Total</p>
              </div>
              <p className="text-xl font-bold text-blue-600">R$ {stats.totalValor.toLocaleString('pt-BR')}</p>
            </div>
            <div className="bg-white rounded-lg border p-3">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" />
                <p className="text-xs text-gray-500">Valor Pago</p>
              </div>
              <p className="text-xl font-bold text-green-600">R$ {stats.totalPago.toLocaleString('pt-BR')}</p>
            </div>
            <div className="bg-white rounded-lg border p-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-500" />
                <p className="text-xs text-gray-500">Valor Glosa</p>
              </div>
              <p className="text-xl font-bold text-red-600">R$ {stats.totalGlosa.toLocaleString('pt-BR')}</p>
            </div>
            <div className="bg-white rounded-lg border p-3">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-yellow-500" />
                <p className="text-xs text-gray-500">Pendentes</p>
              </div>
              <p className="text-xl font-bold text-yellow-600">{stats.pendentes}</p>
            </div>
            <div className="bg-white rounded-lg border p-3">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" />
                <p className="text-xs text-gray-500">Conciliadas</p>
              </div>
              <p className="text-xl font-bold text-green-600">{stats.conciliadas}</p>
            </div>
            <div className="bg-white rounded-lg border p-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-500" />
                <p className="text-xs text-gray-500">Com Glosa</p>
              </div>
              <p className="text-xl font-bold text-red-600">{stats.comGlosa}</p>
            </div>
            <div className="bg-white rounded-lg border p-3">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-green-500" />
                <p className="text-xs text-gray-500">Pagas</p>
              </div>
              <p className="text-xl font-bold text-green-600">{stats.pagas}</p>
            </div>
            <div className="bg-white rounded-lg border p-3">
              <div className="flex items-center gap-2">
                <Edit className="w-4 h-4 text-orange-500" />
                <p className="text-xs text-gray-500">Pagto Parcial</p>
              </div>
              <p className="text-xl font-bold text-orange-600">{stats.parciais}</p>
            </div>
          </div>

          {/* Resumo Financeiro */}
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-3 mb-4">
            <div className="grid grid-cols-4 gap-4 text-center">
              <div>
                <p className="text-xs text-gray-500">Total Informado</p>
                <p className="text-lg font-bold text-blue-600">R$ {stats.totalValor.toLocaleString('pt-BR')}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Total Pago</p>
                <p className="text-lg font-bold text-green-600">R$ {stats.totalPago.toLocaleString('pt-BR')}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Total Glosa</p>
                <p className="text-lg font-bold text-red-600">R$ {stats.totalGlosa.toLocaleString('pt-BR')}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Saldo Pendente</p>
                <p className="text-lg font-bold text-orange-600">R$ {(stats.totalValor - stats.totalPago).toLocaleString('pt-BR')}</p>
              </div>
            </div>
          </div>

          {/* Filtros */}
          <div className="bg-white rounded-lg border p-3 mb-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative w-full min-w-0 flex-1 sm:min-w-[250px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Buscar por guia, senha ou carteira..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 border rounded-lg text-sm bg-white"
                />
              </div>
              <FilterDropdown 
                options={statusOptions} 
                value={statusFilter} 
                onChange={setStatusFilter} 
              />
              <button 
                onClick={carregarDados} 
                className="p-2 border rounded-lg hover:bg-gray-50"
                title="Atualizar"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Tabela de Guias */}
          <div className="bg-white rounded-lg border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th className="text-left py-2.5 px-3 text-xs font-medium text-gray-500">Guia Prestador</th>
                    <th className="text-left py-2.5 px-3 text-xs font-medium text-gray-500">Guia Operadora</th>
                    <th className="text-left py-2.5 px-3 text-xs font-medium text-gray-500">Senha</th>
                    <th className="text-left py-2.5 px-3 text-xs font-medium text-gray-500">Carteira</th>
                    <th className="text-left py-2.5 px-3 text-xs font-medium text-gray-500">Data Início</th>
                    <th className="text-right py-2.5 px-3 text-xs font-medium text-gray-500">Valor Informado</th>
                    <th className="text-right py-2.5 px-3 text-xs font-medium text-gray-500">Valor Pago</th>
                    <th className="text-right py-2.5 px-3 text-xs font-medium text-gray-500">Valor Glosa</th>
                    <th className="text-right py-2.5 px-3 text-xs font-medium text-gray-500">Glosa Aceita</th>
                    <th className="text-center py-2.5 px-3 text-xs font-medium text-gray-500">% Pago</th>
                    <th className="text-center py-2.5 px-3 text-xs font-medium text-gray-500">Status</th>
                    <th className="text-center py-2.5 px-3 text-xs font-medium text-gray-500">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredGuias.length === 0 ? (
                    <tr>
                      <td colSpan={12} className="text-center py-8 text-gray-500">Nenhuma guia encontrada</td>
                    </tr>
                  ) : (
                    filteredGuias.map((guia) => {
                      const percentualPago = guia.valor_informado_guia > 0 
                        ? ((guia.valor_pago_guia || 0) / guia.valor_informado_guia * 100).toFixed(1)
                        : 0
                      const isParcial = guia.valor_pago_guia > 0 && guia.valor_pago_guia < guia.valor_informado_guia && guia.valor_glosa_guia === 0
                      
                      return (
                        <tr key={guia.id} className="hover:bg-gray-50">
                          <td className="py-2.5 px-3 text-sm font-mono">{guia.numero_guia_prestador || '-'}</td>
                          <td className="py-2.5 px-3 text-sm">{guia.numero_guia_operadora || '-'}</td>
                          <td className="py-2.5 px-3 text-sm">{guia.senha || '-'}</td>
                          <td className="py-2.5 px-3 text-sm">{guia.numero_carteira || '-'}</td>
                          <td className="py-2.5 px-3 text-sm">
                            {guia.data_inicio_fat ? new Date(guia.data_inicio_fat).toLocaleDateString('pt-BR') : '-'}
                          </td>
                          <td className="py-2.5 px-3 text-sm text-right font-medium">
                            R$ {(guia.valor_informado_guia || 0).toLocaleString('pt-BR')}
                          </td>
                          <td className="py-2.5 px-3 text-sm text-right">
                            <span className={guia.valor_pago_guia > 0 ? 'text-green-600 font-medium' : ''}>
                              R$ {(guia.valor_pago_guia || 0).toLocaleString('pt-BR')}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-sm text-right">
                            <span className={guia.valor_glosa_guia > 0 ? 'text-red-600 font-medium' : ''}>
                              R$ {(guia.valor_glosa_guia || 0).toLocaleString('pt-BR')}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-sm text-right font-medium text-orange-600">
                            R$ {(Number(guia.valor_glosa_aceito) || 0).toLocaleString('pt-BR')}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span className={`font-medium ${percentualPago >= 100 ? 'text-green-600' : percentualPago > 0 ? 'text-orange-600' : 'text-gray-500'}`}>
                              {percentualPago}%
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <StatusBadge 
                              status={guia.status_conciliacao} 
                              valorGlosa={guia.valor_glosa_guia}
                              valorPago={guia.valor_pago_guia}
                            />
                            {isParcial && (
                              <span className="ml-1 text-xs text-orange-600">(Parcial)</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                onClick={() => handleViewGuia(guia)}
                                className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition"
                                title="Visualizar detalhes"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              {(!guia.valor_pago_guia || guia.valor_pago_guia < guia.valor_informado_guia) && guia.valor_glosa_guia === 0 && (
                                <button
                                  onClick={() => {
                                    setGuiaSelecionada(guia)
                                    setModalOpen(true)
                                  }}
                                  className="p-1.5 text-orange-600 hover:bg-orange-50 rounded transition"
                                  title="Baixa Parcial"
                                >
                                  <Edit className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
                {filteredGuias.length > 0 && (
                  <tfoot className="bg-gray-50 border-t">
                    <tr>
                      <td colSpan={5} className="py-2 px-3 text-right text-sm font-medium">Totais:</td>
                      <td className="py-2 px-3 text-right text-sm font-medium text-blue-600">
                        R$ {filteredGuias.reduce((sum, g) => sum + (g.valor_informado_guia || 0), 0).toLocaleString('pt-BR')}
                      </td>
                      <td className="py-2 px-3 text-right text-sm font-medium text-green-600">
                        R$ {filteredGuias.reduce((sum, g) => sum + (g.valor_pago_guia || 0), 0).toLocaleString('pt-BR')}
                      </td>
                      <td className="py-2 px-3 text-right text-sm font-medium text-red-600">
                        R$ {filteredGuias.reduce((sum, g) => sum + (g.valor_glosa_guia || 0), 0).toLocaleString('pt-BR')}
                      </td>
                      <td className="py-2 px-3 text-center text-sm font-medium">
                        {filteredGuias.reduce((sum, g) => sum + (g.valor_pago_guia || 0), 0) > 0 
                          ? ((filteredGuias.reduce((sum, g) => sum + (g.valor_pago_guia || 0), 0) / 
                             filteredGuias.reduce((sum, g) => sum + (g.valor_informado_guia || 0), 0)) * 100).toFixed(1)
                          : 0}%
                      </td>
                      <td colSpan={2}></td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Modal de Detalhes da Guia */}
      <ModalDetalhesGuia 
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        guia={guiaSelecionada}
        conciliacao={conciliacao}
        onBaixaParcial={handleBaixaParcial}
      />
      
      {/* Modal do Espelho da Conta */}
      {showEspelho && (
        <div className="fixed inset-0 bg-black/50 z-50 overflow-y-auto">
          <EspelhoConta
            conciliacao={conciliacao}
            guias={guias}
            glosas={glosas}
            recursos={recursos}
            onClose={() => setShowEspelho(false)}
          />
        </div>
      )}
    </div>
  )
}
