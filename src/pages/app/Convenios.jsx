import { swalConfirmText } from '../../lib/swal'
import { useState, useEffect, useRef } from 'react'
import { useAuth as _useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'
import { Plus, Search, Edit, Trash2, X, Save, Phone, Mail, Globe, Hash, RefreshCw, Loader, MapPin, Link2, Unlink, Check, Filter, CheckCircle, Circle, ChevronDown, Download, TrendingUp, TrendingDown, AlertCircle, Clock, LayoutGrid, List, Columns, Info, Archive, Share2, Copy, Printer, Upload, ImageIcon, Star, Award, Shield, Zap, Sparkles, Palette, Eye, ChevronLeft, ChevronRight, ExternalLink, QrCode, Heart, Briefcase } from 'lucide-react'
import { UnidadeClinicaIcon as Building2, AgendaClinicaIcon as Calendar, DocumentoClinicoIcon as FileText, AjudaIcon as HelpCircle, NotificacaoIcon as Bell, PacienteIcon as Users, ConfiguracaoSistemaIcon as Settings } from '../../components/layout/MedSyncCoreIcons'
import { ConvenioCardIcon as CreditCard, GuiaAutorizadaIcon as ShieldCheck } from '../../components/layout/MedSyncTissIcons'

// =============================================
// COMPONENTE: LogoImage - Para exibir logos corretamente
// =============================================
const LogoImage = ({ src, alt, size = 'md', fallbackIcon: FallbackIcon, onClick }) => {
  const [error, setError] = useState(false)
  const [loading, setLoading] = useState(true)
  
  const sizes = {
    xs: 'w-6 h-6 rounded-lg',
    sm: 'w-8 h-8 rounded-lg',
    md: 'w-12 h-12 rounded-xl',
    lg: 'w-14 h-14 rounded-xl',
    xl: 'w-20 h-20 rounded-2xl'
  }
  
  const iconSizes = {
    xs: 'text-sm',
    sm: 'text-base',
    md: 'text-xl',
    lg: 'text-2xl',
    xl: 'text-3xl'
  }
  
  const containerClass = `${sizes[size]} flex-shrink-0 overflow-hidden bg-gradient-to-br from-gray-100 to-gray-200`
  
  if (error || !src) {
    return (
      <div 
        className={`${containerClass} flex items-center justify-center shadow-inner cursor-pointer hover:opacity-80 transition`}
        onClick={onClick}
      >
        {FallbackIcon && <FallbackIcon className={`${iconSizes[size]} text-gray-400`} />}
      </div>
    )
  }
  
  return (
    <div className={`${containerClass} relative cursor-pointer hover:opacity-90 transition`} onClick={onClick}>
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-100">
          <Loader className="w-4 h-4 text-gray-400 animate-spin" />
        </div>
      )}
      <img 
        src={src} 
        alt={alt}
        className={`w-full h-full object-cover object-center transition-opacity duration-200 ${loading ? 'opacity-0' : 'opacity-100'}`}
        onError={() => setError(true)}
        onLoad={() => setLoading(false)}
        loading="lazy"
      />
    </div>
  )
}

// =============================================
// COMPONENTE: ModalVisualizarConvenio - Visualização detalhada
// =============================================
const ModalVisualizarConvenio = ({ isOpen, onClose, convenio, associacaoInfo }) => {
  const [unidadesAssociadas, setUnidadesAssociadas] = useState([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (isOpen && convenio) {
      carregarUnidadesAssociadas()
    }
  }, [isOpen, convenio])

  const carregarUnidadesAssociadas = async () => {
    setLoading(true)
    try {
      const { data } = await supabase
        .from('convenios_unidades')
        .select(`
          unidade_id,
          codigo_prestador,
          faturamento_minimo_mensal,
          procedimentos_fora_faturamento_minimo,
          unidades:unidade_id (id, nome, cidade, uf, status)
        `)
        .eq('convenio_id', convenio.id)

      if (data) {
        setUnidadesAssociadas(data.map(item => ({
          id: item.unidade_id,
          nome: item.unidades?.nome,
          cidade: item.unidades?.cidade,
          uf: item.unidades?.uf,
          status: item.unidades?.status,
          codigo_prestador: item.codigo_prestador,
          faturamento_minimo_mensal: item.faturamento_minimo_mensal,
          procedimentos_fora_faturamento_minimo: item.procedimentos_fora_faturamento_minimo
        })))
      }
    } catch (error) {
      console.error('Erro ao carregar unidades associadas:', error)
    } finally {
      setLoading(false)
    }
  }

  const getTipoIcon = (tipo) => {
    const icons = {
      operadora: { icon: '🏥', label: 'Operadora de Saúde', color: 'bg-blue-100 text-blue-700' },
      cooperativa: { icon: '🤝', label: 'Cooperativa Médica', color: 'bg-green-100 text-green-700' },
      seguradora: { icon: '🛡️', label: 'Seguradora', color: 'bg-purple-100 text-purple-700' },
      autogestao: { icon: '🏢', label: 'Autogestão', color: 'bg-orange-100 text-orange-700' },
      outro: { icon: '📋', label: 'Outro', color: 'bg-gray-100 text-gray-700' }
    }
    return icons[tipo] || icons.outro
  }

  if (!isOpen) return null

  const tipoInfo = getTipoIcon(convenio?.tipo)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 backdrop-blur-sm animate-fadeIn sm:p-4">
      <div className="flex max-h-[calc(100dvh-1rem)] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl animate-scaleIn sm:max-h-[90vh] sm:max-w-4xl">
        <div className="flex items-center justify-between p-5 border-b bg-gradient-to-r from-purple-600 to-indigo-600">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/20 rounded-xl">
              <Eye className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-xl text-white">Detalhes do Convênio</h3>
              <p className="text-white/80 text-sm mt-0.5">Informações completas do cadastro</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/20 rounded-xl transition">
            <X className="w-5 h-5 text-white" />
          </button>
        </div>

        <div className="overflow-y-auto max-h-[calc(90vh-80px)]">
          {/* Header com Logo e Nome */}
          <div className="p-6 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white">
            <div className="flex items-center gap-5">
              <LogoImage 
                src={convenio?.logo_url} 
                alt={convenio?.nome}
                size="xl"
                fallbackIcon={() => <span className="text-4xl">{tipoInfo.icon}</span>}
              />
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <h2 className="text-2xl font-bold text-gray-900">{convenio?.nome}</h2>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${convenio?.status === 'ativo' ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-700'}`}>
                    {convenio?.status === 'ativo' ? 'Ativo' : 'Inativo'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-1 rounded-lg text-xs font-medium ${tipoInfo.color}`}>
                    {tipoInfo.icon} {tipoInfo.label}
                  </span>
                </div>
              </div>
              <button
                onClick={() => window.open(`/convenios/${convenio?.id}/editar`, '_blank')}
                className="p-2 text-gray-500 hover:text-purple-600 hover:bg-purple-50 rounded-xl transition"
                title="Abrir em nova aba"
              >
                <ExternalLink className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="p-6 space-y-6">
            {/* Informações Básicas */}
            <div>
              <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                <Info className="w-4 h-4 text-purple-600" />
                Informações Básicas
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-gray-50 rounded-xl p-4">
                <div className="flex items-start gap-3">
                  <Hash className="w-4 h-4 text-gray-400 mt-0.5" />
                  <div>
                    <p className="text-xs text-gray-500">CNPJ</p>
                    <p className="font-mono text-sm text-gray-900">{convenio?.cnpj || '-'}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <CreditCard className="w-4 h-4 text-gray-400 mt-0.5" />
                  <div>
                    <p className="text-xs text-gray-500">Código ANS</p>
                    <p className="font-mono text-sm text-gray-900">{convenio?.codigo_ans || '-'}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <ShieldCheck className="w-4 h-4 text-gray-400 mt-0.5" />
                  <div>
                    <p className="text-xs text-gray-500">Registro ANS</p>
                    <p className="font-mono text-sm text-gray-900">{convenio?.registro_ans || '-'}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Calendar className="w-4 h-4 text-gray-400 mt-0.5" />
                  <div>
                    <p className="text-xs text-gray-500">Data de Cadastro</p>
                    <p className="text-sm text-gray-900">
                      {convenio?.created_at ? new Date(convenio.created_at).toLocaleDateString('pt-BR') : '-'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Contato */}
            {(convenio?.telefone || convenio?.email || convenio?.site) && (
              <div>
                <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <Phone className="w-4 h-4 text-emerald-600" />
                  Contato
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-gray-50 rounded-xl p-4">
                  {convenio?.telefone && (
                    <div className="flex items-start gap-3">
                      <Phone className="w-4 h-4 text-gray-400 mt-0.5" />
                      <div>
                        <p className="text-xs text-gray-500">Telefone</p>
                        <p className="text-sm text-gray-900">{convenio.telefone}</p>
                      </div>
                    </div>
                  )}
                  {convenio?.email && (
                    <div className="flex items-start gap-3">
                      <Mail className="w-4 h-4 text-gray-400 mt-0.5" />
                      <div>
                        <p className="text-xs text-gray-500">E-mail</p>
                        <a href={`mailto:${convenio.email}`} className="text-sm text-purple-600 hover:underline">
                          {convenio.email}
                        </a>
                      </div>
                    </div>
                  )}
                  {convenio?.site && (
                    <div className="flex items-start gap-3">
                      <Globe className="w-4 h-4 text-gray-400 mt-0.5" />
                      <div>
                        <p className="text-xs text-gray-500">Site</p>
                        <a href={convenio.site} target="_blank" rel="noopener noreferrer" className="text-sm text-purple-600 hover:underline">
                          {convenio.site}
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {(convenio?.prazo_pagamento_dias != null || convenio?.prazo_pagamento_recurso_dias != null
              || convenio?.prazo_faturamento_dias != null
              || convenio?.prazo_recurso_glosa_dias != null
              || convenio?.limite_glosa_percentual != null
              || convenio?.limite_diferenca_pagamento_percentual != null
              || convenio?.faturamento_minimo_mensal != null
              || convenio?.procedimentos_fora_faturamento_minimo?.length > 0) && (
              <div>
                <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-violet-600" />
                  Prazos, limites e regras contratuais
                </h4>
                <div className="grid grid-cols-2 gap-3 rounded-xl bg-violet-50/60 p-4 md:grid-cols-3">
                  <div><p className="text-xs text-gray-500">Pagamento de recurso</p><p className="font-semibold text-gray-900">{convenio.prazo_pagamento_recurso_dias ?? '—'} dias</p></div><div><p className="text-xs text-gray-500">Pagamento inicial</p><p className="font-semibold text-gray-900">{convenio.prazo_pagamento_dias ?? '—'} dias</p></div>
                  <div><p className="text-xs text-gray-500">Faturamento</p><p className="font-semibold text-gray-900">{convenio.prazo_faturamento_dias ?? '—'} dias</p></div>
                  <div><p className="text-xs text-gray-500">Recurso de glosa</p><p className="font-semibold text-gray-900">{convenio.prazo_recurso_glosa_dias ?? '—'} dias</p></div>
                  <div><p className="text-xs text-gray-500">Tolerância atraso</p><p className="font-semibold text-gray-900">{convenio.tolerancia_atraso_dias ?? 0} dias</p></div>
                  <div><p className="text-xs text-gray-500">Limite glosa</p><p className="font-semibold text-gray-900">{convenio.limite_glosa_percentual != null ? `${Number(convenio.limite_glosa_percentual).toFixed(2)}%` : '—'}</p></div>
                  <div><p className="text-xs text-gray-500">Diferença pagamento</p><p className="font-semibold text-gray-900">{convenio.limite_diferenca_pagamento_percentual != null ? `${Number(convenio.limite_diferenca_pagamento_percentual).toFixed(2)}%` : '—'}</p></div>
                  <div><p className="text-xs text-gray-500">Faturamento mínimo padrão</p><p className="font-semibold text-gray-900">{convenio.faturamento_minimo_mensal != null ? Number(convenio.faturamento_minimo_mensal).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '—'}</p></div>
                  <div className="md:col-span-2"><p className="text-xs text-gray-500">Procedimentos fora do mínimo</p><p className="break-words font-mono text-sm font-semibold text-gray-900">{convenio.procedimentos_fora_faturamento_minimo?.length ? convenio.procedimentos_fora_faturamento_minimo.join(' · ') : '—'}</p></div>
                </div>
              </div>
            )}

            {/* Código Prestador (se houver associação) */}
            {associacaoInfo?.codigo_prestador && (
              <div>
                <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <Hash className="w-4 h-4 text-blue-600" />
                  Código(s) do Prestador
                </h4>
                <div className="bg-blue-50 rounded-xl p-4 border border-blue-100">
                  <p className="font-mono text-lg font-bold text-blue-700">{associacaoInfo.codigo_prestador}</p>
                  <p className="text-xs text-blue-600 mt-1">Aceita múltiplos códigos separados por vírgula para esta unidade</p>
                </div>
              </div>
            )}

            {/* Unidades Associadas */}
            <div>
              <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-indigo-600" />
                Unidades Associadas
                {unidadesAssociadas.length > 0 && (
                  <span className="px-2 py-0.5 bg-indigo-100 text-indigo-700 rounded-full text-xs">
                    {unidadesAssociadas.length}
                  </span>
                )}
              </h4>
              
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader className="w-6 h-6 animate-spin text-purple-600" />
                </div>
              ) : unidadesAssociadas.length === 0 ? (
                <div className="bg-gray-50 rounded-xl p-8 text-center">
                  <Building2 className="w-12 h-12 text-gray-300 mx-auto mb-2" />
                  <p className="text-gray-500">Nenhuma unidade associada</p>
                  <p className="text-xs text-gray-400 mt-1">Associe unidades para visualizar aqui</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {unidadesAssociadas.map((unidade) => (
                    <div key={unidade.id} className="bg-gray-50 rounded-xl p-3 hover:bg-gray-100 transition">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <p className="font-medium text-gray-900">{unidade.nome}</p>
                          <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3 h-3" />
                            {unidade.cidade}/{unidade.uf}
                          </p>
                          {unidade.codigo_prestador && (
                            <p className="text-xs text-blue-600 mt-1 flex items-center gap-1">
                              <Hash className="w-3 h-3" />
                              Códigos: {unidade.codigo_prestador}
                            </p>
                          )}
                          <p className="mt-1 text-xs text-violet-700">
                            Mínimo: <strong>{unidade.faturamento_minimo_mensal != null
                              ? Number(unidade.faturamento_minimo_mensal).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
                              : 'herda o padrão do convênio'}</strong>
                          </p>
                          {unidade.procedimentos_fora_faturamento_minimo != null && (
                            <p className="mt-1 break-words font-mono text-[11px] text-amber-700">
                              Fora do mínimo: {unidade.procedimentos_fora_faturamento_minimo.length
                                ? unidade.procedimentos_fora_faturamento_minimo.join(' · ')
                                : 'nenhum'}
                            </p>
                          )}
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          unidade.status === 'ativo' ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-700'
                        }`}>
                          {unidade.status === 'ativo' ? 'Ativo' : 'Inativo'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Metadados */}
            <div className="pt-4 border-t border-gray-100">
              <div className="flex justify-between text-xs text-gray-400">
                <div>
                  <span className="font-medium">Última atualização:</span>{' '}
                  {convenio?.updated_at ? new Date(convenio.updated_at).toLocaleString('pt-BR') : '-'}
                </div>
                <div>
                  <span className="font-medium">ID:</span> {convenio?.id}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="p-5 border-t bg-gray-50 flex justify-end gap-3 rounded-b-2xl">
          <button onClick={onClose} className="px-5 py-2 border border-gray-200 rounded-xl hover:bg-white text-gray-700 text-sm transition font-medium">
            Fechar
          </button>
          <button
            onClick={() => {
              onClose()
              // Abrir modal de edição
              const editEvent = new CustomEvent('openEditConvenio', { detail: convenio })
              window.dispatchEvent(editEvent)
            }}
            className="px-5 py-2 bg-gradient-to-r from-purple-500 to-indigo-500 text-white rounded-xl hover:from-purple-600 hover:to-indigo-600 text-sm flex items-center gap-2 transition shadow-md font-medium"
          >
            <Edit className="w-4 h-4" />
            Editar Convênio
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: StatusBadge
// =============================================
const StatusBadge = ({ status }) => {
  const config = {
    ativo: { icon: <CheckCircle className="w-3 h-3" />, label: 'Ativo', color: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
    inativo: { icon: <X className="w-3 h-3" />, label: 'Inativo', color: 'bg-gray-100 text-gray-700 border-gray-200' }
  }
  
  const { icon, label, color } = config[status] || config.inativo
  
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${color}`}>
      {icon} {label}
    </span>
  )
}

// =============================================
// COMPONENTE: StatCard
// =============================================
const StatCard = ({ title, value, icon: Icon, color, onClick, active }) => {
  const gradients = {
    purple: 'from-purple-500 to-indigo-500',
    green: 'from-emerald-500 to-teal-500',
    gray: 'from-gray-500 to-gray-600'
  }
  
  const gradient = gradients[color] || gradients.purple
  
  return (
    <div 
      className={`bg-white rounded-xl border border-gray-100 p-4 cursor-pointer transition-all duration-200 hover:shadow-lg ${active ? 'ring-2 ring-purple-500 shadow-md' : ''}`} 
      onClick={onClick}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">{title}</p>
          <p className={`text-2xl font-bold mt-1 ${active ? `bg-gradient-to-r ${gradient} bg-clip-text text-transparent` : 'text-gray-900'}`}>{value}</p>
        </div>
        <div className={`p-3 rounded-xl bg-gradient-to-r ${gradient} shadow-md`}>
          <Icon className="w-5 h-5 text-white" />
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
      <span onMouseEnter={() => setShow(true)} onMouseLeave={() => setShow(false)} className="cursor-help">
        {children}
      </span>
      {show && (
        <div className="absolute z-50 px-3 py-2 text-xs text-white bg-gray-900 rounded-lg shadow-lg -top-2 left-full ml-2 whitespace-nowrap">
          {content}
          <div className="absolute w-2 h-2 bg-gray-900 transform rotate-45 -left-1 top-3"></div>
        </div>
      )}
    </div>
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
      <button onClick={() => setIsOpen(!isOpen)} className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 text-gray-700 text-sm transition shadow-sm">
        <Filter className="w-4 h-4 text-gray-400" />
        <span>{selected?.label || label || 'Filtrar'}</span>
        <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      {isOpen && (
        <div className="absolute left-0 mt-2 w-48 bg-white rounded-xl shadow-lg border border-gray-100 py-2 z-50">
          {options.map((o) => (
            <button key={o.value} onClick={() => { onChange(o.value); setIsOpen(false) }} className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 text-gray-700 flex items-center justify-between transition">
              {o.label}
              {value === o.value && <Check className="w-4 h-4 text-purple-500" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: ModalAssociarUnidades
// =============================================
const ModalAssociarUnidades = ({ isOpen, onClose, convenio, onSave }) => {
  const { tenantAtual } = useTenant()
  const [loading, setLoading] = useState(false)
  const [unidades, setUnidades] = useState([])
  const [associacoes, setAssociacoes] = useState({})
  const [searchTerm, setSearchTerm] = useState('')

  useEffect(() => {
    if (isOpen && convenio) {
      carregarUnidades()
      carregarAssociacoes()
    }
  }, [isOpen, convenio])

  const carregarUnidades = async () => {
    const { data } = await supabase
      .from('unidades')
      .select('id, nome, cidade, uf')
      .eq('tenant_id', tenantAtual.id)
      .eq('status', 'ativo')
      .order('nome')
    setUnidades(data || [])
  }

  const carregarAssociacoes = async () => {
    const { data } = await supabase
      .from('convenios_unidades')
      .select('unidade_id, codigo_prestador, faturamento_minimo_mensal, procedimentos_fora_faturamento_minimo')
      .eq('convenio_id', convenio.id)
    
    const associacoesMap = {}
    ;(data || []).forEach(item => {
      associacoesMap[item.unidade_id] = {
        associada: true,
        codigoPrestador: item.codigo_prestador || '',
        faturamentoMinimo: item.faturamento_minimo_mensal ?? '',
        procedimentosForaMinimo: Array.isArray(item.procedimentos_fora_faturamento_minimo)
          ? item.procedimentos_fora_faturamento_minimo.join(', ')
          : ''
      }
    })
    setAssociacoes(associacoesMap)
  }

  const handleToggleUnidade = (unidadeId) => {
    setAssociacoes(prev => ({
      ...prev,
      [unidadeId]: {
        ...prev[unidadeId],
        associada: !prev[unidadeId]?.associada,
        codigoPrestador: prev[unidadeId]?.codigoPrestador || '',
        faturamentoMinimo: prev[unidadeId]?.faturamentoMinimo ?? '',
        procedimentosForaMinimo: prev[unidadeId]?.procedimentosForaMinimo ?? ''
      }
    }))
  }

  const handleCodigoChange = (unidadeId, valor) => {
    setAssociacoes(prev => ({
      ...prev,
      [unidadeId]: {
        ...prev[unidadeId],
        codigoPrestador: valor
      }
    }))
  }

  const handleFaturamentoMinimoChange = (unidadeId, valor) => {
    setAssociacoes(prev => ({
      ...prev,
      [unidadeId]: {
        ...prev[unidadeId],
        faturamentoMinimo: valor
      }
    }))
  }

  const handleProcedimentosForaMinimoChange = (unidadeId, valor) => {
    setAssociacoes(prev => ({
      ...prev,
      [unidadeId]: {
        ...prev[unidadeId],
        procedimentosForaMinimo: valor
      }
    }))
  }


  const salvarAssociacoes = async () => {
    setLoading(true)
    try {
      await supabase
        .from('convenios_unidades')
        .delete()
        .eq('convenio_id', convenio.id)

      const insercoes = []
      for (const [unidadeId, dados] of Object.entries(associacoes)) {
        if (dados.associada) {
          insercoes.push({
            tenant_id: tenantAtual.id,
            convenio_id: convenio.id,
            unidade_id: unidadeId,
            codigo_prestador: dados.codigoPrestador || null,
            faturamento_minimo_mensal: dados.faturamentoMinimo === '' ? null : Number(dados.faturamentoMinimo),
            procedimentos_fora_faturamento_minimo: dados.procedimentosForaMinimo === ''
              ? null
              : String(dados.procedimentosForaMinimo)
                .split(/[\s,;|]+/)
                .map((codigo) => codigo.trim())
                .filter(Boolean)
          })
        }
      }

      if (insercoes.length > 0) {
        const { error } = await supabase
          .from('convenios_unidades')
          .insert(insercoes)
        if (error) throw error
      }

      notify.success('Associações salvas com sucesso!')
      onSave()
      onClose()
    } catch (error) {
      console.error('Erro ao salvar associações:', error)
      notify.error('Erro ao salvar associações')
    } finally {
      setLoading(false)
    }
  }

  const unidadesFiltradas = unidades.filter(u =>
    u.nome?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.cidade?.toLowerCase().includes(searchTerm.toLowerCase())
  )

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 backdrop-blur-sm animate-fadeIn sm:p-4">
      <div className="flex max-h-[calc(100dvh-1rem)] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl animate-scaleIn sm:max-h-[85vh] sm:max-w-4xl">
        <div className="flex items-center justify-between p-5 border-b bg-gradient-to-r from-purple-500 to-indigo-500">
          <div>
            <h3 className="font-bold text-xl text-white flex items-center gap-2">
              <Link2 className="w-5 h-5" />
              Associar Unidades
            </h3>
            <p className="text-white/80 text-sm mt-1">{convenio?.nome}</p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/20 rounded-xl transition">
            <X className="w-5 h-5 text-white" />
          </button>
        </div>

        <div className="p-5">
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar unidade..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-gray-50 focus:bg-white focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition"
            />
          </div>

          <div className="max-h-96 overflow-auto border border-gray-100 rounded-xl">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 sticky top-0">
                <tr>
                  <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Unidade</th>
                  <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Localização</th>
                  <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Códigos Prestador</th>
                  <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Faturamento mínimo (R$)</th>
                  <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Procedimentos fora do mínimo</th>
                  <th className="text-center py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Associar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {unidadesFiltradas.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-gray-500">Nenhuma unidade encontrada</td>
                  </tr>
                ) : (
                  unidadesFiltradas.map((unidade) => {
                    const dados = associacoes[unidade.id] || {
                      associada: false,
                      codigoPrestador: '',
                      faturamentoMinimo: '',
                      procedimentosForaMinimo: '',
                    }
                    return (
                      <tr key={unidade.id} className="hover:bg-gray-50 transition">
                        <td className="py-3 px-4 font-medium text-gray-900">{unidade.nome}</td>
                        <td className="py-3 px-4 text-gray-500">{unidade.cidade}/{unidade.uf}</td>
                        <td className="py-3 px-4">
                          <input
                            type="text"
                            value={dados.codigoPrestador}
                            onChange={(e) => handleCodigoChange(unidade.id, e.target.value)}
                            disabled={!dados.associada}
                            placeholder="Ex.: 56509, 975249"
                            className={`w-40 px-3 py-1.5 border rounded-lg text-sm ${
                              !dados.associada 
                                ? 'bg-gray-100 text-gray-400 border-gray-200' 
                                : 'border-gray-300 bg-white focus:ring-2 focus:ring-purple-500 focus:border-purple-500'
                            }`}
                          />
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={dados.faturamentoMinimo}
                            onChange={(e) => handleFaturamentoMinimoChange(unidade.id, e.target.value)}
                            disabled={!dados.associada}
                            placeholder={convenio?.faturamento_minimo_mensal != null ? `Herdar ${Number(convenio.faturamento_minimo_mensal).toLocaleString('pt-BR')}` : 'Sem mínimo'}
                            className={`w-44 px-3 py-1.5 border rounded-lg text-sm ${
                              !dados.associada
                                ? 'bg-gray-100 text-gray-400 border-gray-200'
                                : 'border-gray-300 bg-white focus:ring-2 focus:ring-purple-500 focus:border-purple-500'
                            }`}
                          />
                          <p className="mt-1 text-[10px] text-gray-400">Em branco = herdar padrão</p>
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="text"
                            value={dados.procedimentosForaMinimo}
                            onChange={(e) => handleProcedimentosForaMinimoChange(unidade.id, e.target.value)}
                            disabled={!dados.associada}
                            placeholder="Em branco = herdar padrão"
                            className={`w-52 px-3 py-1.5 border rounded-lg text-sm font-mono ${
                              !dados.associada
                                ? 'bg-gray-100 text-gray-400 border-gray-200'
                                : 'border-gray-300 bg-white focus:ring-2 focus:ring-purple-500 focus:border-purple-500'
                            }`}
                          />
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            onClick={() => handleToggleUnidade(unidade.id)}
                            className={`p-1.5 rounded-lg transition ${
                              dados.associada 
                                ? 'text-emerald-600 bg-emerald-50' 
                                : 'text-gray-400 hover:text-gray-600'
                            }`}
                          >
                            {dados.associada ? <CheckCircle className="w-5 h-5" /> : <Circle className="w-5 h-5" />}
                          </button>
                         </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="p-5 border-t bg-gray-50 flex justify-end gap-3 rounded-b-2xl">
          <button onClick={onClose} className="px-5 py-2 border border-gray-200 rounded-xl hover:bg-white text-gray-700 text-sm transition font-medium">
            Cancelar
          </button>
          <button
            onClick={salvarAssociacoes}
            disabled={loading}
            className="px-5 py-2 bg-gradient-to-r from-purple-500 to-indigo-500 text-white rounded-xl hover:from-purple-600 hover:to-indigo-600 text-sm flex items-center gap-2 transition shadow-md font-medium disabled:opacity-50"
          >
            {loading ? <Loader className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Salvar Associações
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: ModalConvenio
// =============================================
const ModalConvenio = ({ isOpen, onClose, convenio, onSave }) => {
  const { tenantAtual } = useTenant()
  const [loading, setLoading] = useState(false)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [logoPreview, setLogoPreview] = useState(null)
  const [logoError, setLogoError] = useState(false)
  const fileInputRef = useRef(null)
  
  const [formData, setFormData] = useState({
    nome: '',
    cnpj: '',
    codigo_ans: '',
    registro_ans: '',
    tipo: 'operadora',
    telefone: '',
    email: '',
    site: '',
    status: 'ativo',
    logo_url: '',
    prazo_pagamento_dias: '', prazo_pagamento_recurso_dias: '',
    prazo_faturamento_dias: '',
    prazo_recurso_glosa_dias: '',
    tolerancia_atraso_dias: '0',
    limite_glosa_percentual: '',
    limite_diferenca_pagamento_percentual: '',
    faturamento_minimo_mensal: '',
    procedimentos_fora_faturamento_minimo: ''
  })

  const tipos = [
    { value: 'operadora', label: 'Operadora de Saúde', icon: '🏥' },
    { value: 'cooperativa', label: 'Cooperativa Médica', icon: '🤝' },
    { value: 'seguradora', label: 'Seguradora', icon: '🛡️' },
    { value: 'autogestao', label: 'Autogestão', icon: '🏢' },
    { value: 'outro', label: 'Outro', icon: '📋' }
  ]

  useEffect(() => {
    if (convenio) {
      setFormData({
        nome: convenio.nome || '',
        cnpj: convenio.cnpj || '',
        codigo_ans: convenio.codigo_ans || '',
        registro_ans: convenio.registro_ans || '',
        tipo: convenio.tipo || 'operadora',
        telefone: convenio.telefone || '',
        email: convenio.email || '',
        site: convenio.site || '',
        status: convenio.status || 'ativo',
        logo_url: convenio.logo_url || '',
        prazo_pagamento_dias: convenio.prazo_pagamento_dias ?? '',
        prazo_pagamento_recurso_dias: convenio.prazo_pagamento_recurso_dias ?? '',
        prazo_faturamento_dias: convenio.prazo_faturamento_dias ?? '',
        prazo_recurso_glosa_dias: convenio.prazo_recurso_glosa_dias ?? '',
        tolerancia_atraso_dias: convenio.tolerancia_atraso_dias ?? '0',
        limite_glosa_percentual: convenio.limite_glosa_percentual ?? '',
        limite_diferenca_pagamento_percentual: convenio.limite_diferenca_pagamento_percentual ?? '',
        faturamento_minimo_mensal: convenio.faturamento_minimo_mensal ?? '',
        procedimentos_fora_faturamento_minimo: Array.isArray(convenio.procedimentos_fora_faturamento_minimo)
          ? convenio.procedimentos_fora_faturamento_minimo.join(', ')
          : ''
      })
      setLogoPreview(convenio.logo_url || null)
      setLogoError(false)
    } else {
      setFormData({
        nome: '', cnpj: '', codigo_ans: '', registro_ans: '',
        tipo: 'operadora', telefone: '', email: '', site: '', status: 'ativo', logo_url: '',
        prazo_pagamento_dias: '', prazo_pagamento_recurso_dias: '', prazo_faturamento_dias: '', prazo_recurso_glosa_dias: '',
        tolerancia_atraso_dias: '0', limite_glosa_percentual: '', limite_diferenca_pagamento_percentual: '',
        faturamento_minimo_mensal: '', procedimentos_fora_faturamento_minimo: ''
      })
      setLogoPreview(null)
      setLogoError(false)
    }
  }, [convenio])

  const handleLogoUpload = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    
    const validTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/svg+xml', 'image/webp']
    if (!validTypes.includes(file.type)) {
      notify.error('Formato não suportado. Use JPG, PNG, SVG ou WEBP')
      return
    }
    
    if (file.size > 2 * 1024 * 1024) {
      notify.error('A imagem deve ter no máximo 2MB')
      return
    }
    
    setUploadingLogo(true)
    setLogoError(false)
    
    const localPreview = URL.createObjectURL(file)
    setLogoPreview(localPreview)
    
    try {
      const fileExt = file.name.split('.').pop()
      const fileName = `${tenantAtual.id}/convenios/${Date.now()}.${fileExt}`
      
      const { error: uploadError } = await supabase.storage
        .from('logos')
        .upload(fileName, file, { 
          upsert: true,
          cacheControl: '3600'
        })
      
      if (uploadError) throw uploadError
      
      const { data: { publicUrl } } = supabase.storage
        .from('logos')
        .getPublicUrl(fileName)
      
      setFormData(prev => ({ ...prev, logo_url: publicUrl }))
      setLogoPreview(publicUrl)
      URL.revokeObjectURL(localPreview)
      notify.success('Logo enviado com sucesso!')
      
    } catch (error) {
      console.error('Erro ao fazer upload:', error)
      notify.error('Erro ao enviar logo')
      setLogoPreview(formData.logo_url || null)
      if (formData.logo_url) setLogoError(false)
    } finally {
      setUploadingLogo(false)
    }
  }

  const handleRemoverLogo = () => {
    setFormData(prev => ({ ...prev, logo_url: '' }))
    setLogoPreview(null)
    setLogoError(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
    notify.info('Logo removido')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    
    try {
      const data = {
        nome: formData.nome,
        cnpj: formData.cnpj || null,
        codigo_ans: formData.codigo_ans || null,
        registro_ans: formData.registro_ans || null,
        tipo: formData.tipo,
        status: formData.status,
        prazo_pagamento_dias: formData.prazo_pagamento_dias === '' ? null : Number(formData.prazo_pagamento_dias),
        prazo_pagamento_recurso_dias: formData.prazo_pagamento_recurso_dias === '' ? null : Number(formData.prazo_pagamento_recurso_dias),
        prazo_faturamento_dias: formData.prazo_faturamento_dias === '' ? null : Number(formData.prazo_faturamento_dias),
        prazo_recurso_glosa_dias: formData.prazo_recurso_glosa_dias === '' ? null : Number(formData.prazo_recurso_glosa_dias),
        tolerancia_atraso_dias: Number(formData.tolerancia_atraso_dias || 0),
        limite_glosa_percentual: formData.limite_glosa_percentual === '' ? null : Number(formData.limite_glosa_percentual),
        limite_diferenca_pagamento_percentual: formData.limite_diferenca_pagamento_percentual === '' ? null : Number(formData.limite_diferenca_pagamento_percentual),
        faturamento_minimo_mensal: formData.faturamento_minimo_mensal === '' ? null : Number(formData.faturamento_minimo_mensal),
        procedimentos_fora_faturamento_minimo: String(formData.procedimentos_fora_faturamento_minimo || '')
          .split(/[\s,;|]+/)
          .map((codigo) => codigo.trim())
          .filter(Boolean),
        tenant_id: tenantAtual.id,
        updated_at: new Date().toISOString()
      }
      
      if (formData.telefone) data.telefone = formData.telefone
      if (formData.email) data.email = formData.email
      if (formData.site) data.site = formData.site
      if (formData.logo_url) data.logo_url = formData.logo_url
      
      if (convenio?.id) {
        const { error } = await supabase
          .from('convenios')
          .update(data)
          .eq('id', convenio.id)
        if (error) throw error
        notify.success('Convênio atualizado com sucesso!')
      } else {
        data.created_at = new Date().toISOString()
        const { error } = await supabase
          .from('convenios')
          .insert(data)
        if (error) throw error
        notify.success('Convênio criado com sucesso!')
      }
      
      onSave()
      onClose()
    } catch (error) {
      console.error('Erro ao salvar:', error)
      notify.error('Erro ao salvar convênio')
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen) return null

  const getTipoIcon = () => {
    const tipo = tipos.find(t => t.value === formData.tipo)
    return tipo?.icon || '🏥'
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 backdrop-blur-sm animate-fadeIn sm:p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden mx-4 animate-scaleIn">
        <div className="flex items-center justify-between p-5 border-b bg-gradient-to-r from-purple-500 to-indigo-500">
          <div className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-white" />
            <h2 className="font-bold text-xl text-white">
              {convenio ? 'Editar Convênio' : 'Novo Convênio'}
            </h2>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/20 rounded-xl transition">
            <X className="w-5 h-5 text-white" />
          </button>
        </div>
        
        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto max-h-[calc(90vh-120px)]">
          <div className="space-y-5">
            {/* Logo Upload */}
            <div className="bg-gradient-to-r from-gray-50 to-white rounded-xl p-4 border border-gray-100">
              <div className="flex items-start gap-5">
                <div className="relative group">
                  {uploadingLogo ? (
                    <div className="w-20 h-20 bg-gray-100 rounded-2xl flex items-center justify-center border-2 border-dashed border-purple-300">
                      <Loader className="w-6 h-6 animate-spin text-purple-600" />
                    </div>
                  ) : logoPreview && !logoError ? (
                    <div className="relative">
                      <img 
                        src={logoPreview} 
                        alt="Logo" 
                        className="w-20 h-20 rounded-2xl object-cover object-center border-2 border-purple-200 shadow-sm bg-white"
                        onError={() => setLogoError(true)}
                      />
                    </div>
                  ) : (
                    <div className="w-20 h-20 bg-gradient-to-br from-purple-100 to-indigo-100 rounded-2xl flex items-center justify-center border-2 border-dashed border-purple-300">
                      <span className="text-3xl">{getTipoIcon()}</span>
                    </div>
                  )}
                  
                  <div className="absolute -bottom-2 -right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-all duration-200">
                    <label 
                      htmlFor="logo-upload-convenio" 
                      className="p-1.5 bg-purple-500 text-white rounded-full cursor-pointer hover:bg-purple-600 shadow-md transition"
                      title="Upload logo"
                    >
                      <Upload className="w-3 h-3" />
                    </label>
                    {(logoPreview || formData.logo_url) && !uploadingLogo && (
                      <button 
                        type="button" 
                        onClick={handleRemoverLogo} 
                        className="p-1.5 bg-rose-500 text-white rounded-full hover:bg-rose-600 shadow-md transition"
                        title="Remover logo"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
                
                <div className="flex-1">
                  <p className="font-medium text-gray-900 mb-1 flex items-center gap-2">
                    <ImageIcon className="w-4 h-4 text-purple-600" />
                    Logo do Convênio
                  </p>
                  <p className="text-xs text-gray-500 mb-2">
                    Formatos: PNG, JPG, SVG, WEBP • Tamanho máximo: 2MB
                    <br />
                    Dimensões recomendadas: 200x200px
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/jpg,image/svg+xml,image/webp"
                    onChange={handleLogoUpload}
                    className="hidden"
                    id="logo-upload-convenio"
                  />
                  <label
                    htmlFor="logo-upload-convenio"
                    className="inline-flex items-center gap-2 px-3 py-1.5 bg-purple-50 text-purple-700 rounded-lg text-xs cursor-pointer hover:bg-purple-100 transition"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {logoPreview ? 'Alterar Logo' : 'Fazer Upload'}
                  </label>
                </div>
              </div>
            </div>

            {/* Informações Básicas */}
            <div>
              <h3 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                <Info className="w-4 h-4 text-purple-600" />
                Informações Básicas
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-gray-700 mb-1">Nome do Convênio *</label>
                  <div className="relative">
                    <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      data-manual-id="convenios-form-nome"
                      value={formData.nome}
                      onChange={(e) => setFormData({...formData, nome: e.target.value})}
                      className="w-full pl-9 pr-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition"
                      required
                    />
                  </div>
                </div>
                
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">CNPJ</label>
                  <div className="relative">
                    <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      value={formData.cnpj}
                      onChange={(e) => setFormData({...formData, cnpj: e.target.value})}
                      className="w-full pl-9 pr-3 py-2.5 border border-gray-200 rounded-xl text-sm"
                      placeholder="00.000.000/0000-00"
                    />
                  </div>
                </div>
                
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Código ANS</label>
                  <div className="relative">
                    <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      value={formData.codigo_ans}
                      onChange={(e) => setFormData({...formData, codigo_ans: e.target.value})}
                      className="w-full pl-9 pr-3 py-2.5 border border-gray-200 rounded-xl text-sm"
                      placeholder="Código ANS (6 dígitos)"
                      maxLength={6}
                    />
                  </div>
                </div>
                
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Registro ANS</label>
                  <div className="relative">
                    <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      data-manual-id="convenios-form-registro-ans"
                      value={formData.registro_ans}
                      onChange={(e) => setFormData({...formData, registro_ans: e.target.value})}
                      className="w-full pl-9 pr-3 py-2.5 border border-gray-200 rounded-xl text-sm"
                      placeholder="Registro ANS"
                    />
                  </div>
                </div>
                
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Tipo</label>
                  <select
                    value={formData.tipo}
                    onChange={(e) => setFormData({...formData, tipo: e.target.value})}
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-white"
                  >
                    {tipos.map(t => (
                      <option key={t.value} value={t.value}>{t.icon} {t.label}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Contato */}
            <div>
              <h3 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                <Phone className="w-4 h-4 text-emerald-600" />
                Contato
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Telefone</label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      value={formData.telefone}
                      onChange={(e) => setFormData({...formData, telefone: e.target.value})}
                      className="w-full pl-9 pr-3 py-2.5 border border-gray-200 rounded-xl text-sm"
                      placeholder="(00) 0000-0000"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Email</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({...formData, email: e.target.value})}
                      className="w-full pl-9 pr-3 py-2.5 border border-gray-200 rounded-xl text-sm"
                      placeholder="contato@convenio.com.br"
                    />
                  </div>
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-gray-700 mb-1">Site</label>
                  <div className="relative">
                    <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="url"
                      value={formData.site}
                      onChange={(e) => setFormData({...formData, site: e.target.value})}
                      className="w-full pl-9 pr-3 py-2.5 border border-gray-200 rounded-xl text-sm"
                      placeholder="https://www.convenio.com.br"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Prazos e limites da Conciliação */}
            <div className="rounded-xl border border-violet-100 bg-violet-50/40 p-4">
              <h3 className="font-medium text-gray-900 mb-1 flex items-center gap-2">
                <Clock className="w-4 h-4 text-violet-600" />
                Prazos e limites da Conciliação
              </h3>
              <p className="mb-4 text-xs text-gray-500">
                Regras contratuais usadas para previsão automática de pagamento, faturamento mínimo e alertas operacionais deste convênio.
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Prazo de pagamento inicial (dias)</label>
                  <input type="number" min="0" max="3650" value={formData.prazo_pagamento_dias} onChange={(e) => setFormData({...formData, prazo_pagamento_dias: e.target.value})} className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm" placeholder="Ex.: 30 ou 45" />
                  <p className="mt-1 text-[10px] text-gray-400">A previsão usa a data de apresentação + este prazo.</p>
                </div>
                <div>
<label className="block text-xs font-medium text-gray-700 mb-1">Prazo de pagamento de recurso (dias)</label>
<input type="number" min="1" max="3650" step="1" value={formData.prazo_pagamento_recurso_dias} onChange={e=>setFormData({...formData,prazo_pagamento_recurso_dias:e.target.value})} className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm" placeholder="Ex.: 60" />
<p className="mt-1 text-[10px] text-gray-400">Prazo contado a partir da apresentação do recurso de glosa.</p>
</div>
<div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Prazo de faturamento (dias)</label>
                  <input type="number" min="0" max="3650" value={formData.prazo_faturamento_dias} onChange={(e) => setFormData({...formData, prazo_faturamento_dias: e.target.value})} className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm" placeholder="Ex.: 60" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Prazo para recurso de glosa (dias)</label>
                  <input type="number" min="0" max="3650" value={formData.prazo_recurso_glosa_dias} onChange={(e) => setFormData({...formData, prazo_recurso_glosa_dias: e.target.value})} className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm" placeholder="Ex.: 30" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Tolerância de atraso (dias)</label>
                  <input type="number" min="0" max="3650" value={formData.tolerancia_atraso_dias} onChange={(e) => setFormData({...formData, tolerancia_atraso_dias: e.target.value})} className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm" placeholder="0" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Limite de glosa (%)</label>
                  <input type="number" min="0" max="100" step="0.01" value={formData.limite_glosa_percentual} onChange={(e) => setFormData({...formData, limite_glosa_percentual: e.target.value})} className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm" placeholder="Ex.: 5,00" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Limite diferença de pagamento (%)</label>
                  <input type="number" min="0" max="100" step="0.01" value={formData.limite_diferenca_pagamento_percentual} onChange={(e) => setFormData({...formData, limite_diferenca_pagamento_percentual: e.target.value})} className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm" placeholder="Ex.: 2,00" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Faturamento mínimo padrão mensal (R$)</label>
                  <input type="number" min="0" step="0.01" value={formData.faturamento_minimo_mensal} onChange={(e) => setFormData({...formData, faturamento_minimo_mensal: e.target.value})} className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm" placeholder="Ex.: 400000,00" />
                  <p className="mt-1 text-[10px] text-gray-400">Padrão do convênio. Pode ser sobrescrito por unidade em “Associar Unidades”.</p>
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block text-xs font-medium text-gray-700 mb-1">Procedimentos fora do faturamento mínimo</label>
                  <input type="text" value={formData.procedimentos_fora_faturamento_minimo} onChange={(e) => setFormData({...formData, procedimentos_fora_faturamento_minimo: e.target.value})} className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm font-mono" placeholder="Ex.: 99900418, 99900419" />
                  <p className="mt-1 text-[10px] text-gray-400">Separe por vírgula, espaço ou ponto e vírgula. Esses códigos são faturados por fora e não atingem o mínimo.</p>
                </div>
              </div>
            </div>

            {/* Status */}
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Status</label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({...formData, status: e.target.value})}
                className="w-full md:w-48 px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-white"
              >
                <option value="ativo">✅ Ativo</option>
                <option value="inativo">❌ Inativo</option>
              </select>
            </div>
          </div>
        </form>
        
        <div className="p-5 border-t bg-gray-50 flex justify-end gap-3 rounded-b-2xl">
          <button onClick={onClose} className="px-5 py-2 border border-gray-200 rounded-xl hover:bg-white text-gray-700 text-sm transition font-medium">
            Cancelar
          </button>
          <button 
            data-manual-id="convenios-form-salvar"
            onClick={handleSubmit}
            disabled={loading}
            className="px-5 py-2 bg-gradient-to-r from-purple-500 to-indigo-500 text-white rounded-xl hover:from-purple-600 hover:to-indigo-600 text-sm flex items-center gap-2 transition shadow-md font-medium disabled:opacity-50"
          >
            {loading ? <Loader className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {loading ? 'Salvando...' : 'Salvar Convênio'}
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function Convenios() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [loading, setLoading] = useState(true)
  const [convenios, setConvenios] = useState([])
  const [filteredConvenios, setFilteredConvenios] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('todas')
  const [viewMode, setViewMode] = useState(() => localStorage.getItem('convenios_view_mode') || 'grid')
  const [modalOpen, setModalOpen] = useState(false)
  const [modalAssociarOpen, setModalAssociarOpen] = useState(false)
  const [modalVisualizarOpen, setModalVisualizarOpen] = useState(false)
  const [convenioSelecionado, setConvenioSelecionado] = useState(null)
  const [activeFilter, setActiveFilter] = useState(null)
  const [stats, setStats] = useState({ total: 0, ativos: 0, inativos: 0 })
  const [associacoes, setAssociacoes] = useState({})

  useEffect(() => {
    if (tenantAtual?.id) carregarConvenios()
  }, [tenantAtual, unidadeAtual])

  useEffect(() => {
    localStorage.setItem('convenios_view_mode', viewMode)
  }, [viewMode])

  useEffect(() => {
    filtrarConvenios()
  }, [searchTerm, statusFilter, convenios])

  // Listener para abrir edição a partir do modal de visualização
  useEffect(() => {
    const handleOpenEdit = (e) => {
      setConvenioSelecionado(e.detail)
      setModalOpen(true)
      setModalVisualizarOpen(false)
    }
    window.addEventListener('openEditConvenio', handleOpenEdit)
    return () => window.removeEventListener('openEditConvenio', handleOpenEdit)
  }, [])

  const carregarConvenios = async () => {
    setLoading(true)
    try {
      let query = supabase
        .from('convenios')
        .select('*')
        .eq('tenant_id', tenantAtual.id)
        .order('nome')
      
      if (unidadeAtual?.id) {
        const { data: associacoesData } = await supabase
          .from('convenios_unidades')
          .select('convenio_id, codigo_prestador')
          .eq('unidade_id', unidadeAtual.id)
        
        const mapa = {}
        associacoesData?.forEach(item => {
          mapa[item.convenio_id] = { codigo_prestador: item.codigo_prestador }
        })
        setAssociacoes(mapa)
        
        const convenioIds = (associacoesData || []).map(a => a.convenio_id)
        
        if (convenioIds.length > 0) {
          query = query.in('id', convenioIds)
        } else {
          setConvenios([])
          setFilteredConvenios([])
          setStats({ total: 0, ativos: 0, inativos: 0 })
          setLoading(false)
          return
        }
      }
      
      const { data } = await query
      
      setConvenios(data || [])
      setFilteredConvenios(data || [])
      
      setStats({
        total: data?.length || 0,
        ativos: data?.filter(c => c.status === 'ativo').length || 0,
        inativos: data?.filter(c => c.status === 'inativo').length || 0
      })
    } catch (error) {
      console.error('Erro ao carregar:', error)
      notify.error('Erro ao carregar convênios')
    } finally {
      setLoading(false)
    }
  }

  const filtrarConvenios = () => {
    let filtered = [...convenios]
    
    if (searchTerm) {
      filtered = filtered.filter(c => 
        c.nome?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.cnpj?.includes(searchTerm) ||
        c.codigo_ans?.includes(searchTerm) ||
        c.registro_ans?.includes(searchTerm)
      )
    }
    
    if (statusFilter !== 'todas') {
      filtered = filtered.filter(c => c.status === statusFilter)
    }
    
    setFilteredConvenios(filtered)
  }

  const handleView = (convenio) => {
    setConvenioSelecionado(convenio)
    setModalVisualizarOpen(true)
  }

  const handleEdit = (convenio) => {
    setConvenioSelecionado(convenio)
    setModalOpen(true)
  }

  const handleAssociar = (convenio) => {
    setConvenioSelecionado(convenio)
    setModalAssociarOpen(true)
  }

  const handleDelete = async (id) => {
    if (!await swalConfirmText('⚠️ Atenção!\n\nTem certeza que deseja excluir este convênio?\n\nEsta ação não pode ser desfeita.')) return
    
    try {
      await supabase.from('convenios_unidades').delete().eq('convenio_id', id)
      const { error } = await supabase.from('convenios').delete().eq('id', id)
      if (error) throw error
      notify.success('Convênio excluído com sucesso!')
      carregarConvenios()
    } catch (error) {
      console.error('Erro ao excluir:', error)
      notify.error('Erro ao excluir convênio')
    }
  }

  const handleExport = () => {
    if (filteredConvenios.length === 0) {
      notify.error('Nenhum convênio para exportar')
      return
    }
    
    try {
      const headers = ['Nome', 'CNPJ', 'Tipo', 'Código ANS', 'Registro ANS', 'Telefone', 'Email', 'Site', 'Status']
      const rows = filteredConvenios.map(c => [
        c.nome || '',
        c.cnpj || '',
        c.tipo || '',
        c.codigo_ans || '',
        c.registro_ans || '',
        c.telefone || '',
        c.email || '',
        c.site || '',
        c.status || ''
      ])
      
      const csv = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n')
      const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `convenios_${new Date().toISOString().split('T')[0]}.csv`
      a.click()
      URL.revokeObjectURL(url)
      notify.success(`${filteredConvenios.length} convênio(s) exportado(s) com sucesso!`)
    } catch (error) {
      notify.error('Erro ao exportar convênios')
    }
  }

  const filtrarPorStatus = (statusKey, filterValue) => {
    if (activeFilter === statusKey) {
      setActiveFilter(null)
      setStatusFilter('todas')
    } else {
      setActiveFilter(statusKey)
      setStatusFilter(filterValue)
    }
  }

  const statusOptions = [
    { value: 'todas', label: 'Todos' },
    { value: 'ativo', label: 'Ativos' },
    { value: 'inativo', label: 'Inativos' }
  ]

  const getTipoIcon = (tipo) => {
    const icons = {
      operadora: '🏥',
      cooperativa: '🤝',
      seguradora: '🛡️',
      autogestao: '🏢',
      outro: '📋'
    }
    return icons[tipo] || '🏥'
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gradient-to-br from-gray-50 to-gray-100">
        <div className="w-12 h-12 border-3 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header */}
      <div className="bg-white border-b border-gray-100 px-6 py-4 sticky top-0 z-10 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-purple-700 to-indigo-700 bg-clip-text text-transparent flex items-center gap-2">
              <div className="p-2 bg-gradient-to-r from-purple-500 to-indigo-500 rounded-xl shadow-md">
                <CreditCard className="w-5 h-5 text-white" />
              </div>
              Convênios
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              {unidadeAtual ? `Filtrando por: ${unidadeAtual.nome}` : 'Todas as unidades'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
              <button onClick={() => setViewMode('grid')} className={`p-2 px-4 text-sm transition ${viewMode === 'grid' ? 'bg-gradient-to-r from-purple-500 to-indigo-500 text-white' : 'text-gray-600 hover:bg-gray-50'}`}>
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button onClick={() => setViewMode('list')} className={`p-2 px-4 text-sm transition ${viewMode === 'list' ? 'bg-gradient-to-r from-purple-500 to-indigo-500 text-white' : 'text-gray-600 hover:bg-gray-50'}`}>
                <List className="w-4 h-4" />
              </button>
            </div>
            <button onClick={carregarConvenios} className="p-2 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition shadow-sm">
              <RefreshCw className="w-4 h-4 text-gray-600" />
            </button>
            <button onClick={handleExport} className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-500 to-indigo-500 text-white rounded-xl hover:from-purple-600 hover:to-indigo-600 transition shadow-md font-medium">
              <Download className="w-4 h-4" /> Exportar
            </button>
            <button data-manual-id="convenios-novo" onClick={() => { setConvenioSelecionado(null); setModalOpen(true) }} className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl hover:from-emerald-600 hover:to-teal-600 transition shadow-md font-medium">
              <Plus className="w-4 h-4" /> Novo Convênio
            </button>
          </div>
        </div>
      </div>

      <div className="p-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <StatCard 
            title="Total de Convênios" 
            value={stats.total} 
            icon={CreditCard} 
            color="purple" 
            active={activeFilter === 'total'} 
            onClick={() => filtrarPorStatus('total', 'todas')} 
          />
          <StatCard 
            title="Convênios Ativos" 
            value={stats.ativos} 
            icon={CheckCircle} 
            color="green" 
            active={activeFilter === 'ativo'} 
            onClick={() => filtrarPorStatus('ativo', 'ativo')} 
          />
          <StatCard 
            title="Convênios Inativos" 
            value={stats.inativos} 
            icon={X} 
            color="gray" 
            active={activeFilter === 'inativo'} 
            onClick={() => filtrarPorStatus('inativo', 'inativo')} 
          />
        </div>

        {/* Barra de Busca e Filtros */}
        <div className="bg-white rounded-xl border border-gray-100 p-4 mb-6 shadow-sm">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full min-w-0 flex-1 sm:min-w-[250px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input 
                data-manual-id="convenios-busca"
                type="text" 
                placeholder="Buscar por nome, CNPJ, código ANS ou registro ANS..." 
                value={searchTerm} 
                onChange={(e) => setSearchTerm(e.target.value)} 
                className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm bg-gray-50 focus:bg-white focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition" 
              />
            </div>
            <FilterDropdown 
              options={statusOptions} 
              value={statusFilter} 
              onChange={(val) => { setStatusFilter(val); setActiveFilter(val === 'todas' ? null : val) }} 
              label="Status" 
            />
            <div className="flex items-center gap-2 text-sm text-gray-500 bg-gray-50 px-3 py-2.5 rounded-xl">
              <Calendar className="w-4 h-4" />
              {new Date().toLocaleDateString('pt-BR')}
            </div>
          </div>
        </div>

        {/* Visualização em Grid */}
        {viewMode === 'grid' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredConvenios.length === 0 ? (
              <div className="col-span-full bg-white rounded-xl border border-gray-100 p-12 text-center shadow-sm">
                <CreditCard className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500 font-medium">Nenhum convênio encontrado</p>
                <p className="text-sm text-gray-400 mt-1">
                  {unidadeAtual 
                    ? `Nenhum convênio associado à unidade ${unidadeAtual.nome}` 
                    : 'Tente ajustar os filtros ou adicione um novo convênio'}
                </p>
                <button
                  onClick={() => { setConvenioSelecionado(null); setModalOpen(true) }}
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-500 to-indigo-500 text-white rounded-xl hover:from-purple-600 hover:to-indigo-600 transition shadow-md text-sm font-medium"
                >
                  <Plus className="w-4 h-4" /> Adicionar Convênio
                </button>
              </div>
            ) : (
              filteredConvenios.map((convenio) => (
                <div key={convenio.id} className="bg-white rounded-xl border border-gray-100 p-4 hover:shadow-lg transition-all duration-200 group">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <LogoImage 
                        src={convenio.logo_url} 
                        alt={convenio.nome}
                        size="lg"
                        fallbackIcon={() => <span className="text-2xl">{getTipoIcon(convenio.tipo)}</span>}
                      />
                      <div>
                        <h3 className="font-semibold text-gray-900 line-clamp-1">{convenio.nome}</h3>
                        <p className="text-xs text-gray-500 capitalize">{convenio.tipo?.replace(/_/g, ' ')}</p>
                      </div>
                    </div>
                    <StatusBadge status={convenio.status} />
                  </div>
                  
                  <div className="space-y-1.5 text-sm mb-3">
                    {convenio.cnpj && (
                      <p className="text-gray-600 flex items-center gap-1.5 text-xs">
                        <Hash className="w-3.5 h-3.5 text-gray-400" />
                        <span className="font-mono">{convenio.cnpj}</span>
                      </p>
                    )}
                    {convenio.codigo_ans && (
                      <p className="text-gray-600 flex items-center gap-1.5 text-xs">
                        <CreditCard className="w-3.5 h-3.5 text-gray-400" />
                        ANS: {convenio.codigo_ans}
                      </p>
                    )}
                    {convenio.telefone && (
                      <p className="text-gray-600 flex items-center gap-1.5 text-xs">
                        <Phone className="w-3.5 h-3.5 text-gray-400" />
                        {convenio.telefone}
                      </p>
                    )}
                    
                    {unidadeAtual && associacoes[convenio.id]?.codigo_prestador && (
                      <p className="text-xs text-blue-600 flex items-center gap-1.5 mt-1 bg-blue-50 p-1.5 rounded-lg">
                        <Hash className="w-3 h-3" /> 
                        Código Prestador: {associacoes[convenio.id].codigo_prestador}
                      </p>
                    )}
                  </div>
                  
                  <div className="flex justify-end gap-1 mt-3 pt-3 border-t border-gray-100">
                    <Tooltip content="Visualizar detalhes">
                      <button
                        onClick={() => handleView(convenio)}
                        className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </Tooltip>
                    <Tooltip content="Associar unidades">
                      <button
                        onClick={() => handleAssociar(convenio)}
                        className="p-2 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition"
                      >
                        <Link2 className="w-4 h-4" />
                      </button>
                    </Tooltip>
                    <Tooltip content="Editar convênio">
                      <button
                        onClick={() => handleEdit(convenio)}
                        className="p-2 text-gray-500 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                    </Tooltip>
                    <Tooltip content="Excluir convênio">
                      <button
                        onClick={() => handleDelete(convenio.id)}
                        className="p-2 text-gray-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </Tooltip>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Visualização em Lista */}
        {viewMode === 'list' && (
          <div className="bg-white rounded-xl border border-gray-100 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Logo</th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Nome</th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">CNPJ</th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Código ANS</th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Telefone</th>
                    <th className="text-center py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                    <th className="text-center py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Ações</th>
                </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredConvenios.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-12 text-gray-500">
                        Nenhum convênio encontrado
                      </td>
                    </tr>
                  ) : (
                    filteredConvenios.map((convenio) => (
                      <tr key={convenio.id} className="hover:bg-gray-50 transition">
                        <td className="py-3 px-4">
                          <LogoImage 
                            src={convenio.logo_url} 
                            alt={convenio.nome}
                            size="sm"
                            fallbackIcon={() => <span className="text-base">{getTipoIcon(convenio.tipo)}</span>}
                          />
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-gray-900">{convenio.nome}</p>
                          <p className="text-xs text-gray-400 capitalize">{convenio.tipo?.replace(/_/g, ' ')}</p>
                        </td>
                        <td className="py-3 px-4 font-mono text-sm text-gray-600">{convenio.cnpj || '-'}</td>
                        <td className="py-3 px-4 text-sm text-gray-600">{convenio.codigo_ans || '-'}</td>
                        <td className="py-3 px-4 text-sm text-gray-600">{convenio.telefone || '-'}</td>
                        <td className="py-3 px-4 text-center">
                          <StatusBadge status={convenio.status} />
                        </td>
                        <td className="py-3 px-4 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button 
                              onClick={() => handleView(convenio)} 
                              className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition" 
                              title="Visualizar"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => handleAssociar(convenio)} 
                              className="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition" 
                              title="Associar"
                            >
                              <Link2 className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => handleEdit(convenio)} 
                              className="p-1.5 text-gray-500 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition" 
                              title="Editar"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => handleDelete(convenio.id)} 
                              className="p-1.5 text-gray-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition" 
                              title="Excluir"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {filteredConvenios.length > 0 && (
              <div className="px-4 py-3 border-t border-gray-100 bg-gray-50 flex justify-between text-sm text-gray-600">
                <span>Total: {filteredConvenios.length} convênio(s)</span>
                <span>Atualizado em: {new Date().toLocaleDateString('pt-BR')}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modais */}
      <ModalConvenio
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        convenio={convenioSelecionado}
        onSave={carregarConvenios}
      />

      <ModalAssociarUnidades
        isOpen={modalAssociarOpen}
        onClose={() => setModalAssociarOpen(false)}
        convenio={convenioSelecionado}
        onSave={carregarConvenios}
      />

      <ModalVisualizarConvenio
        isOpen={modalVisualizarOpen}
        onClose={() => setModalVisualizarOpen(false)}
        convenio={convenioSelecionado}
        associacaoInfo={unidadeAtual ? associacoes[convenioSelecionado?.id] : null}
      />

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        
        @keyframes scaleIn {
          from { 
            opacity: 0;
            transform: scale(0.95);
          }
          to { 
            opacity: 1;
            transform: scale(1);
          }
        }
        
        .animate-fadeIn {
          animation: fadeIn 0.2s ease-out;
        }
        
        .animate-scaleIn {
          animation: scaleIn 0.2s ease-out;
        }
      `}</style>
    </div>
  )
}
