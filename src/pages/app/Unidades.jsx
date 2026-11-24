import { swalConfirmText } from '../../lib/swal'
import { useState, useEffect, useRef } from 'react'
import { useAuth as _useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'
import { Plus, Search, Edit, Trash2, X, Save, MapPin, Phone, Mail, Hash, RefreshCw, Loader, Filter, ChevronDown, Check, ChevronLeft, ChevronRight, Eye, Download, TrendingUp, TrendingDown, AlertCircle, CheckCircle, Clock, LayoutGrid, List, Columns, Info, Archive, Share2, Copy, Printer, Upload, Image as ImageIcon, Star, Award, Globe, Link, Facebook, Twitter, Instagram, Youtube, Linkedin, Shield, Lock, Key, Fingerprint, QrCode, Smartphone, Zap, Sparkles, Palette, Sun, Moon, Monitor, Cloud } from 'lucide-react'
import { UnidadeClinicaIcon as Building2, AgendaClinicaIcon as Calendar, DocumentoClinicoIcon as FileText, AjudaIcon as HelpCircle, NotificacaoIcon as Bell, PacienteIcon as Users, ConfiguracaoSistemaIcon as Settings } from '../../components/layout/MedSyncCoreIcons'

// =============================================
// COMPONENTE: StatusBadge Moderno
// =============================================
const StatusBadge = ({ status }) => {
  const config = {
    ativo: { icon: <CheckCircle className="w-3 h-3" />, label: 'Ativo', color: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
    inativo: { icon: <X className="w-3 h-3" />, label: 'Inativo', color: 'bg-gray-100 text-gray-700 border-gray-200' },
    pendente: { icon: <Clock className="w-3 h-3" />, label: 'Pendente', color: 'bg-amber-100 text-amber-700 border-amber-200' }
  }
  
  const { icon, label, color } = config[status] || config.inativo
  
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${color}`}>
      {icon} {label}
    </span>
  )
}

// =============================================
// COMPONENTE: StatCard Moderno
// =============================================
const StatCard = ({ title, value, icon: Icon, color, onClick, active }) => {
  const gradients = {
    blue: 'from-sky-500 to-indigo-500',
    green: 'from-emerald-500 to-teal-500',
    yellow: 'from-amber-500 to-orange-500',
    red: 'from-rose-500 to-red-500',
    purple: 'from-purple-500 to-indigo-500'
  }
  
  const gradient = gradients[color] || gradients.blue
  
  return (
    <div 
      className={`bg-white rounded-xl border border-gray-100 p-4 cursor-pointer transition-all duration-200 hover:shadow-lg ${active ? 'ring-2 ring-sky-500 shadow-md' : ''}`} 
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
// COMPONENTE: Tooltip Moderno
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
// COMPONENTE: FilterDropdown Moderno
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
              {value === o.value && <Check className="w-4 h-4 text-sky-500" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: ModalUnidade Moderno (COM LOGO E DESIGN ATUALIZADO)
// =============================================
const ModalUnidade = ({ isOpen, onClose, unidade, onSave }) => {
  const { tenantAtual } = useTenant()
  const [loading, setLoading] = useState(false)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [logoPreview, setLogoPreview] = useState(null)
  const fileInputRef = useRef(null)
  
  const [formData, setFormData] = useState({
    nome: '',
    cnpj: '',
    tipo: 'hospital',
    cep: '',
    logradouro: '',
    numero: '',
    complemento: '',
    bairro: '',
    cidade: '',
    uf: '',
    telefone: '',
    email: '',
    status: 'ativo',
    logo_url: ''
  })

  const tipos = [
    { value: 'hospital', label: 'Hospital', icon: '🏥' },
    { value: 'clinica', label: 'Clínica', icon: '🏪' },
    { value: 'laboratorio', label: 'Laboratório', icon: '🔬' },
    { value: 'consultorio', label: 'Consultório', icon: '🩺' },
    { value: 'outro', label: 'Outro', icon: '📋' }
  ]

  const ufs = [
    'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA',
    'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN',
    'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'
  ]

  useEffect(() => {
    if (unidade) {
      setFormData({
        nome: unidade.nome || '',
        cnpj: unidade.cnpj || '',
        tipo: unidade.tipo || 'hospital',
        cep: unidade.cep || '',
        logradouro: unidade.logradouro || '',
        numero: unidade.numero || '',
        complemento: unidade.complemento || '',
        bairro: unidade.bairro || '',
        cidade: unidade.cidade || '',
        uf: unidade.uf || '',
        telefone: unidade.telefone || '',
        email: unidade.email || '',
        status: unidade.status || 'ativo',
        logo_url: unidade.logo_url || ''
      })
      setLogoPreview(unidade.logo_url || null)
    } else {
      setFormData({
        nome: '', cnpj: '', tipo: 'hospital', cep: '', logradouro: '',
        numero: '', complemento: '', bairro: '', cidade: '', uf: '',
        telefone: '', email: '', status: 'ativo', logo_url: ''
      })
      setLogoPreview(null)
    }
  }, [unidade])

  const handleLogoUpload = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    
    if (!file.type.startsWith('image/')) {
      notify.error('Selecione uma imagem válida')
      return
    }
    
    if (file.size > 2 * 1024 * 1024) {
      notify.error('A imagem deve ter no máximo 2MB')
      return
    }
    
    setUploadingLogo(true)
    
    try {
      const fileExt = file.name.split('.').pop()
      const fileName = `${tenantAtual.id}/unidades/${Date.now()}.${fileExt}`
      
      const { error: uploadError } = await supabase.storage
        .from('logos')
        .upload(fileName, file, { upsert: true })
      
      if (uploadError) throw uploadError
      
      const { data: { publicUrl } } = supabase.storage
        .from('logos')
        .getPublicUrl(fileName)
      
      setFormData(prev => ({ ...prev, logo_url: publicUrl }))
      setLogoPreview(publicUrl)
      notify.success('Logo enviado com sucesso!')
      
    } catch (error) {
      console.error('Erro ao fazer upload:', error)
      notify.error('Erro ao enviar logo')
    } finally {
      setUploadingLogo(false)
    }
  }

  const handleRemoverLogo = () => {
    setFormData(prev => ({ ...prev, logo_url: '' }))
    setLogoPreview(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
    notify.info('Logo removido')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    
    try {
      const data = {
        ...formData,
        tenant_id: tenantAtual.id,
        updated_at: new Date().toISOString()
      }
      
      if (unidade?.id) {
        const { error } = await supabase
          .from('unidades')
          .update(data)
          .eq('id', unidade.id)
        if (error) throw error
        notify.success('Unidade atualizada com sucesso!')
      } else {
        data.created_at = new Date().toISOString()
        const { error } = await supabase
          .from('unidades')
          .insert(data)
        if (error) throw error
        notify.success('Unidade criada com sucesso!')
      }
      
      onSave()
      onClose()
    } catch (error) {
      console.error('Erro ao salvar:', error)
      notify.error('Erro ao salvar unidade')
    } finally {
      setLoading(false)
    }
  }

  const buscarCEP = async (cep) => {
    if (cep.length !== 8) return
    try {
      const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`)
      const data = await response.json()
      if (!data.erro) {
        setFormData(prev => ({
          ...prev,
          logradouro: data.logradouro || '',
          bairro: data.bairro || '',
          cidade: data.localidade || '',
          uf: data.uf || ''
        }))
        notify.success('CEP encontrado!')
      }
    } catch (error) {
      console.error('Erro ao buscar CEP:', error)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 backdrop-blur-sm animate-fadeIn sm:p-4">
      <div className="flex max-h-[calc(100dvh-1rem)] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl animate-scaleIn sm:max-h-[90vh] sm:max-w-3xl">
        <div className="flex items-center justify-between p-5 border-b bg-gradient-to-r from-sky-500 to-indigo-500">
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-white" />
            <h2 className="font-bold text-xl text-white">
              {unidade ? 'Editar Unidade' : 'Nova Unidade'}
            </h2>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/20 rounded-xl transition">
            <X className="w-5 h-5 text-white" />
          </button>
        </div>
        
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]">
          <div className="space-y-5">
            {/* Logo Upload - Área Moderna */}
            <div className="bg-gradient-to-r from-gray-50 to-white rounded-xl p-4 border border-gray-100">
              <div className="flex items-start gap-5">
                <div className="relative group">
                  {logoPreview ? (
                    <img 
                      src={logoPreview} 
                      alt="Logo" 
                      className="w-24 h-24 rounded-xl object-cover border-2 border-sky-200 shadow-sm"
                    />
                  ) : (
                    <div className="w-24 h-24 bg-gray-100 rounded-xl flex items-center justify-center border-2 border-dashed border-gray-300">
                      <Building2 className="w-10 h-10 text-gray-400" />
                    </div>
                  )}
                  {uploadingLogo && (
                    <div className="absolute inset-0 bg-white/80 rounded-xl flex items-center justify-center">
                      <Loader className="w-6 h-6 animate-spin text-sky-600" />
                    </div>
                  )}
                  <div className="absolute -bottom-2 -right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition">
                    <label htmlFor="logo-upload" className="p-1.5 bg-sky-500 text-white rounded-full cursor-pointer hover:bg-sky-600 shadow-md">
                      <Upload className="w-3 h-3" />
                    </label>
                    {logoPreview && (
                      <button type="button" onClick={handleRemoverLogo} className="p-1.5 bg-rose-500 text-white rounded-full hover:bg-rose-600 shadow-md">
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex-1">
                  <p className="font-medium text-gray-900 mb-1">Logo da Unidade</p>
                  <p className="text-xs text-gray-500 mb-2">Formatos: PNG, JPG, SVG • Tamanho máximo: 2MB</p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="hidden"
                    id="logo-upload"
                  />
                  <label
                    htmlFor="logo-upload"
                    className="inline-flex items-center gap-2 px-3 py-1.5 bg-sky-50 text-sky-700 rounded-lg text-xs cursor-pointer hover:bg-sky-100 transition"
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
                <Info className="w-4 h-4 text-sky-600" />
                Informações Básicas
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-gray-700 mb-1">Nome da Unidade *</label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      data-manual-id="unidades-form-nome"
                      type="text"
                      value={formData.nome}
                      onChange={(e) => setFormData({...formData, nome: e.target.value})}
                      className="w-full pl-9 pr-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition"
                      placeholder="Ex: Hospital Santa Maria"
                      required
                    />
                  </div>
                </div>
                
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">CNPJ</label>
                  <div className="relative">
                    <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      data-manual-id="unidades-form-cnpj"
                      type="text"
                      value={formData.cnpj}
                      onChange={(e) => setFormData({...formData, cnpj: e.target.value})}
                      className="w-full pl-9 pr-3 py-2.5 border border-gray-200 rounded-xl text-sm"
                      placeholder="00.000.000/0000-00"
                    />
                  </div>
                </div>
                
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Tipo de Unidade</label>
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

            {/* Endereço */}
            <div>
              <h3 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-emerald-600" />
                Endereço
              </h3>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">CEP</label>
                  <input
                    type="text"
                    value={formData.cep}
                    onChange={(e) => setFormData({...formData, cep: e.target.value})}
                    onBlur={(e) => buscarCEP(e.target.value)}
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm"
                    maxLength={8}
                    placeholder="00000000"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-gray-700 mb-1">Logradouro</label>
                  <input
                    type="text"
                    value={formData.logradouro}
                    onChange={(e) => setFormData({...formData, logradouro: e.target.value})}
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm"
                    placeholder="Rua, Avenida..."
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Número</label>
                  <input
                    type="text"
                    value={formData.numero}
                    onChange={(e) => setFormData({...formData, numero: e.target.value})}
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-gray-700 mb-1">Complemento</label>
                  <input
                    type="text"
                    value={formData.complemento}
                    onChange={(e) => setFormData({...formData, complemento: e.target.value})}
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Bairro</label>
                  <input
                    type="text"
                    value={formData.bairro}
                    onChange={(e) => setFormData({...formData, bairro: e.target.value})}
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Cidade</label>
                  <input
                    type="text"
                    value={formData.cidade}
                    onChange={(e) => setFormData({...formData, cidade: e.target.value})}
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">UF</label>
                  <select
                    value={formData.uf}
                    onChange={(e) => setFormData({...formData, uf: e.target.value})}
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-white"
                  >
                    <option value="">Selecione</option>
                    {ufs.map(uf => (
                      <option key={uf} value={uf}>{uf}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Contato */}
            <div>
              <h3 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                <Phone className="w-4 h-4 text-purple-600" />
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
                      placeholder="contato@unidade.com"
                    />
                  </div>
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
        
        <div className="p-5 border-t bg-gray-50 flex justify-end gap-3">
          <button onClick={onClose} className="px-5 py-2 border border-gray-200 rounded-xl hover:bg-white text-gray-700 text-sm transition font-medium">
            Cancelar
          </button>
          <button 
            data-manual-id="unidades-form-salvar"
            onClick={handleSubmit}
            disabled={loading}
            className="px-5 py-2 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl hover:from-sky-600 hover:to-indigo-600 text-sm flex items-center gap-2 transition shadow-md font-medium disabled:opacity-50"
          >
            {loading ? <Loader className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {loading ? 'Salvando...' : 'Salvar Unidade'}
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL MODERNIZADO
// =============================================
export default function Unidades() {
  const { tenantAtual } = useTenant()
  const [loading, setLoading] = useState(true)
  const [unidades, setUnidades] = useState([])
  const [filteredUnidades, setFilteredUnidades] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('todas')
  const [viewMode, setViewMode] = useState(() => localStorage.getItem('unidades_view_mode') || 'grid')
  const [modalOpen, setModalOpen] = useState(false)
  const [unidadeSelecionada, setUnidadeSelecionada] = useState(null)
  const [activeFilter, setActiveFilter] = useState(null)
  const [stats, setStats] = useState({ total: 0, ativos: 0, inativos: 0 })

  useEffect(() => {
    if (tenantAtual?.id) carregarUnidades()
  }, [tenantAtual])

  useEffect(() => {
    localStorage.setItem('unidades_view_mode', viewMode)
  }, [viewMode])

  useEffect(() => {
    filtrarUnidades()
  }, [searchTerm, statusFilter, unidades])

  const carregarUnidades = async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('unidades')
        .select('*')
        .eq('tenant_id', tenantAtual.id)
        .order('nome')
      
      if (error) throw error
      
      setUnidades(data || [])
      setFilteredUnidades(data || [])
      
      setStats({
        total: data?.length || 0,
        ativos: data?.filter(u => u.status === 'ativo').length || 0,
        inativos: data?.filter(u => u.status === 'inativo').length || 0
      })
    } catch (error) {
      console.error('Erro ao carregar:', error)
      notify.error('Erro ao carregar unidades')
    } finally {
      setLoading(false)
    }
  }

  const filtrarUnidades = () => {
    let filtered = [...unidades]
    
    if (searchTerm) {
      filtered = filtered.filter(u => 
        u.nome?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        u.cidade?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        u.cnpj?.includes(searchTerm)
      )
    }
    
    if (statusFilter !== 'todas') {
      filtered = filtered.filter(u => u.status === statusFilter)
    }
    
    setFilteredUnidades(filtered)
  }

  const handleEdit = (unidade) => {
    setUnidadeSelecionada(unidade)
    setModalOpen(true)
  }

  const handleDelete = async (id) => {
    if (!await swalConfirmText('⚠️ Atenção!\n\nTem certeza que deseja excluir esta unidade?\n\nEsta ação não pode ser desfeita.')) return
    
    try {
      const { error } = await supabase.from('unidades').delete().eq('id', id)
      if (error) throw error
      notify.success('Unidade excluída com sucesso!')
      carregarUnidades()
    } catch (error) {
      console.error('Erro ao excluir:', error)
      notify.error('Erro ao excluir unidade')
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

  const handleExport = () => {
    if (filteredUnidades.length === 0) {
      notify.error('Nenhuma unidade para exportar')
      return
    }
    
    try {
      const headers = ['Nome', 'CNPJ', 'Tipo', 'Cidade', 'UF', 'Telefone', 'Email', 'Status', 'Endereço Completo']
      const rows = filteredUnidades.map(u => [
        u.nome || '',
        u.cnpj || '',
        u.tipo || '',
        u.cidade || '',
        u.uf || '',
        u.telefone || '',
        u.email || '',
        u.status || '',
        `${u.logradouro || ''}, ${u.numero || ''} - ${u.bairro || ''}, ${u.cidade || ''}/${u.uf || ''}`
      ])
      
      const csv = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n')
      const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `unidades_${new Date().toISOString().split('T')[0]}.csv`
      a.click()
      URL.revokeObjectURL(url)
      notify.success(`${filteredUnidades.length} unidade(s) exportada(s) com sucesso!`)
    } catch (error) {
      notify.error('Erro ao exportar unidades')
    }
  }

  const statusOptions = [
    { value: 'todas', label: 'Todas' },
    { value: 'ativo', label: 'Ativas' },
    { value: 'inativo', label: 'Inativas' }
  ]

  const getTipoIcon = (tipo) => {
    const icons = {
      hospital: '🏥',
      clinica: '🏪',
      laboratorio: '🔬',
      consultorio: '🩺',
      outro: '📋'
    }
    return icons[tipo] || '🏢'
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gradient-to-br from-gray-50 to-gray-100">
        <div className="w-12 h-12 border-3 border-sky-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header Moderno */}
      <div className="bg-white border-b border-gray-100 px-6 py-4 sticky top-0 z-10 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-sky-700 to-indigo-700 bg-clip-text text-transparent flex items-center gap-2">
              <div className="p-2 bg-gradient-to-r from-sky-500 to-indigo-500 rounded-xl shadow-md">
                <Building2 className="w-5 h-5 text-white" />
              </div>
              Unidades
            </h1>
            <p className="text-sm text-gray-500 mt-1">Gerencie as unidades do grupo</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
              <button onClick={() => setViewMode('grid')} className={`p-2 px-4 text-sm transition ${viewMode === 'grid' ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white' : 'text-gray-600 hover:bg-gray-50'}`}>
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button onClick={() => setViewMode('list')} className={`p-2 px-4 text-sm transition ${viewMode === 'list' ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white' : 'text-gray-600 hover:bg-gray-50'}`}>
                <List className="w-4 h-4" />
              </button>
            </div>
            <button onClick={carregarUnidades} className="p-2 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition shadow-sm">
              <RefreshCw className="w-4 h-4 text-gray-600" />
            </button>
            <button onClick={handleExport} className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl hover:from-sky-600 hover:to-indigo-600 transition shadow-md font-medium">
              <Download className="w-4 h-4" /> Exportar
            </button>
            <button data-manual-id="unidades-nova" onClick={() => { setUnidadeSelecionada(null); setModalOpen(true) }} className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl hover:from-emerald-600 hover:to-teal-600 transition shadow-md font-medium">
              <Plus className="w-4 h-4" /> Nova Unidade
            </button>
          </div>
        </div>
      </div>

      <div className="p-6">
        {/* Stats Cards Modernos */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <StatCard 
            title="Total de Unidades" 
            value={stats.total} 
            icon={Building2} 
            color="blue" 
            active={activeFilter === 'total'} 
            onClick={() => filtrarPorStatus('total', 'todas')} 
          />
          <StatCard 
            title="Unidades Ativas" 
            value={stats.ativos} 
            icon={CheckCircle} 
            color="green" 
            active={activeFilter === 'ativo'} 
            onClick={() => filtrarPorStatus('ativo', 'ativo')} 
          />
          <StatCard 
            title="Unidades Inativas" 
            value={stats.inativos} 
            icon={X} 
            color="red" 
            active={activeFilter === 'inativo'} 
            onClick={() => filtrarPorStatus('inativo', 'inativo')} 
          />
        </div>

        {/* Barra de Busca e Filtros Moderna */}
        <div className="bg-white rounded-xl border border-gray-100 p-4 mb-6 shadow-sm">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full min-w-0 flex-1 sm:min-w-[250px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input 
                data-manual-id="unidades-busca"
                type="text" 
                placeholder="Buscar por nome, cidade ou CNPJ..." 
                value={searchTerm} 
                onChange={(e) => setSearchTerm(e.target.value)} 
                className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm bg-gray-50 focus:bg-white focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition" 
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

        {/* Visualização em Grid (Cards) */}
        {viewMode === 'grid' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredUnidades.length === 0 ? (
              <div className="col-span-full bg-white rounded-xl border border-gray-100 p-12 text-center shadow-sm">
                <Building2 className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500 font-medium">Nenhuma unidade encontrada</p>
                <p className="text-sm text-gray-400 mt-1">Tente ajustar os filtros ou adicione uma nova unidade</p>
                <button
                  onClick={() => { setUnidadeSelecionada(null); setModalOpen(true) }}
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-sky-500 to-indigo-500 text-white rounded-xl hover:from-sky-600 hover:to-indigo-600 transition shadow-md text-sm font-medium"
                >
                  <Plus className="w-4 h-4" /> Adicionar Unidade
                </button>
              </div>
            ) : (
              filteredUnidades.map((unidade) => (
                <div key={unidade.id} className="bg-white rounded-xl border border-gray-100 p-4 hover:shadow-lg transition-all duration-200 group">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      {unidade.logo_url ? (
                        <img 
                          src={unidade.logo_url} 
                          alt={unidade.nome} 
                          className="w-14 h-14 rounded-xl object-cover border-2 border-sky-100 shadow-sm"
                        />
                      ) : (
                        <div className={`p-3 rounded-xl bg-gradient-to-br from-sky-100 to-indigo-100`}>
                          <span className="text-2xl">{getTipoIcon(unidade.tipo)}</span>
                        </div>
                      )}
                      <div>
                        <h3 className="font-semibold text-gray-900 line-clamp-1">{unidade.nome}</h3>
                        <p className="text-xs text-gray-500 capitalize">{unidade.tipo}</p>
                      </div>
                    </div>
                    <StatusBadge status={unidade.status} />
                  </div>
                  
                  <div className="space-y-1.5 text-sm mb-3">
                    {unidade.cnpj && (
                      <p className="text-gray-600 flex items-center gap-1.5 text-xs">
                        <Hash className="w-3.5 h-3.5 text-gray-400" />
                        <span className="font-mono">{unidade.cnpj}</span>
                      </p>
                    )}
                    {(unidade.cidade || unidade.uf) && (
                      <p className="text-gray-600 flex items-center gap-1.5 text-xs">
                        <MapPin className="w-3.5 h-3.5 text-gray-400" />
                        {unidade.cidade}/{unidade.uf}
                      </p>
                    )}
                    {unidade.telefone && (
                      <p className="text-gray-600 flex items-center gap-1.5 text-xs">
                        <Phone className="w-3.5 h-3.5 text-gray-400" />
                        {unidade.telefone}
                      </p>
                    )}
                    {unidade.email && (
                      <p className="text-gray-600 flex items-center gap-1.5 text-xs truncate">
                        <Mail className="w-3.5 h-3.5 text-gray-400" />
                        {unidade.email}
                      </p>
                    )}
                  </div>
                  
                  <div className="flex justify-end gap-1 mt-3 pt-3 border-t border-gray-100">
                    <Tooltip content="Editar unidade">
                      <button
                        onClick={() => handleEdit(unidade)}
                        className="p-2 text-gray-500 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                    </Tooltip>
                    <Tooltip content="Excluir unidade">
                      <button
                        onClick={() => handleDelete(unidade.id)}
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

        {/* Visualização em Lista (Tabela) */}
        {viewMode === 'list' && (
          <div className="bg-white rounded-xl border border-gray-100 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Logo</th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Nome</th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">CNPJ</th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Cidade/UF</th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Telefone</th>
                    <th className="text-center py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                    <th className="text-center py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredUnidades.length === 0 ? (
                    <tr><td colSpan={7} className="text-center py-12 text-gray-500">Nenhuma unidade encontrada</td></tr>
                  ) : (
                    filteredUnidades.map((unidade) => (
                      <tr key={unidade.id} className="hover:bg-gray-50 transition">
                        <td className="py-3 px-4">
                          {unidade.logo_url ? (
                            <img src={unidade.logo_url} alt={unidade.nome} className="w-10 h-10 rounded-lg object-cover" />
                          ) : (
                            <div className="w-10 h-10 bg-gradient-to-br from-sky-100 to-indigo-100 rounded-lg flex items-center justify-center">
                              <span className="text-xl">{getTipoIcon(unidade.tipo)}</span>
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-gray-900">{unidade.nome}</p>
                          <p className="text-xs text-gray-400 capitalize">{unidade.tipo}</p>
                        </td>
                        <td className="py-3 px-4 font-mono text-sm text-gray-600">{unidade.cnpj || '-'}</td>
                        <td className="py-3 px-4 text-sm text-gray-600">{unidade.cidade}/{unidade.uf}</td>
                        <td className="py-3 px-4 text-sm text-gray-600">{unidade.telefone || '-'}</td>
                        <td className="py-3 px-4 text-center"><StatusBadge status={unidade.status} /></td>
                        <td className="py-3 px-4 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button onClick={() => handleEdit(unidade)} className="p-1.5 text-gray-500 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition">
                              <Edit className="w-4 h-4" />
                            </button>
                            <button onClick={() => handleDelete(unidade.id)} className="p-1.5 text-gray-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition">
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
            {filteredUnidades.length > 0 && (
              <div className="px-4 py-3 border-t border-gray-100 bg-gray-50 flex justify-between text-sm text-gray-600">
                <span>Total: {filteredUnidades.length} unidade(s)</span>
                <span>Atualizado em: {new Date().toLocaleDateString('pt-BR')}</span>
              </div>
            )}
          </div>
        )}
      </div>

      <ModalUnidade
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        unidade={unidadeSelecionada}
        onSave={carregarUnidades}
      />
    </div>
  )
}
