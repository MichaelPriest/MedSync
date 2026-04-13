import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { 
  Building2, Plus, Search, Edit, Trash2, X, Save, 
  MapPin, Phone, Mail, Hash, RefreshCw, Loader
} from 'lucide-react'

// =============================================
// COMPONENTE: StatusBadge
// =============================================
const StatusBadge = ({ status }) => {
  const styles = {
    ativo: 'bg-green-100 text-green-700',
    inativo: 'bg-gray-100 text-gray-700',
    pendente: 'bg-yellow-100 text-yellow-700'
  }
  const labels = {
    ativo: 'Ativo',
    inativo: 'Inativo',
    pendente: 'Pendente'
  }
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${styles[status] || 'bg-gray-100'}`}>
      {labels[status] || status}
    </span>
  )
}

// =============================================
// COMPONENTE: ModalUnidade (COM LOGO)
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
    { value: 'hospital', label: 'Hospital' },
    { value: 'clinica', label: 'Clínica' },
    { value: 'laboratorio', label: 'Laboratório' },
    { value: 'consultorio', label: 'Consultório' },
    { value: 'outro', label: 'Outro' }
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
      alert('Selecione uma imagem válida')
      return
    }
    
    if (file.size > 2 * 1024 * 1024) {
      alert('A imagem deve ter no máximo 2MB')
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
      
    } catch (error) {
      console.error('Erro ao fazer upload:', error)
      alert('Erro ao enviar logo')
    } finally {
      setUploadingLogo(false)
    }
  }

  const handleRemoverLogo = () => {
    setFormData(prev => ({ ...prev, logo_url: '' }))
    setLogoPreview(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    
    try {
      const data = {
        ...formData,
        tenant_id: tenantAtual.id,
        updated_at: new Date()
      }
      
      if (unidade?.id) {
        const { error } = await supabase
          .from('unidades')
          .update(data)
          .eq('id', unidade.id)
        if (error) throw error
      } else {
        data.created_at = new Date()
        const { error } = await supabase
          .from('unidades')
          .insert(data)
        if (error) throw error
      }
      
      onSave()
      onClose()
    } catch (error) {
      console.error('Erro ao salvar:', error)
      alert('Erro ao salvar unidade')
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
      }
    } catch (error) {
      console.error('Erro ao buscar CEP:', error)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-hidden mx-4">
        <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50">
          <h2 className="font-bold text-gray-900">
            {unidade ? 'Editar Unidade' : 'Nova Unidade'}
          </h2>
          <button onClick={onClose} className="p-1.5 hover:bg-white/50 rounded">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <form onSubmit={handleSubmit} className="p-4 overflow-y-auto max-h-[calc(90vh-120px)]">
          <div className="space-y-4">
            {/* Logo */}
            <div className="flex items-center gap-4 p-3 bg-gray-50 rounded-lg">
              <div className="relative">
                {logoPreview ? (
                  <img 
                    src={logoPreview} 
                    alt="Logo" 
                    className="w-20 h-20 rounded-lg object-cover border"
                  />
                ) : (
                  <div className="w-20 h-20 bg-gray-200 rounded-lg flex items-center justify-center border">
                    <Building2 className="w-10 h-10 text-gray-400" />
                  </div>
                )}
                {uploadingLogo && (
                  <div className="absolute inset-0 bg-white/80 rounded-lg flex items-center justify-center">
                    <Loader className="w-6 h-6 animate-spin text-blue-600" />
                  </div>
                )}
              </div>
              <div className="flex-1">
                <p className="font-medium text-sm mb-1">Logo da Unidade</p>
                <p className="text-xs text-gray-500 mb-2">PNG, JPG ou SVG • Até 2MB</p>
                <div className="flex gap-2">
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
                    className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs cursor-pointer hover:bg-blue-700"
                  >
                    {logoPreview ? 'Alterar Logo' : 'Upload Logo'}
                  </label>
                  {logoPreview && (
                    <button
                      type="button"
                      onClick={handleRemoverLogo}
                      className="px-3 py-1.5 border border-red-300 text-red-600 rounded-lg text-xs hover:bg-red-50"
                    >
                      Remover
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Informações Básicas */}
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-medium mb-1">Nome da Unidade *</label>
                <div className="relative">
                  <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    value={formData.nome}
                    onChange={(e) => setFormData({...formData, nome: e.target.value})}
                    className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
                    required
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-xs font-medium mb-1">CNPJ</label>
                <div className="relative">
                  <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    value={formData.cnpj}
                    onChange={(e) => setFormData({...formData, cnpj: e.target.value})}
                    className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
                    placeholder="00.000.000/0000-00"
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-xs font-medium mb-1">Tipo</label>
                <select
                  value={formData.tipo}
                  onChange={(e) => setFormData({...formData, tipo: e.target.value})}
                  className="w-full px-3 py-2 border rounded-lg text-sm"
                >
                  {tipos.map(t => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Endereço */}
            <div className="border-t pt-4">
              <h3 className="font-medium text-sm mb-3 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-blue-600" />
                Endereço
              </h3>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">CEP</label>
                  <input
                    type="text"
                    value={formData.cep}
                    onChange={(e) => setFormData({...formData, cep: e.target.value})}
                    onBlur={(e) => buscarCEP(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    maxLength={8}
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium mb-1">Logradouro</label>
                  <input
                    type="text"
                    value={formData.logradouro}
                    onChange={(e) => setFormData({...formData, logradouro: e.target.value})}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Número</label>
                  <input
                    type="text"
                    value={formData.numero}
                    onChange={(e) => setFormData({...formData, numero: e.target.value})}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium mb-1">Complemento</label>
                  <input
                    type="text"
                    value={formData.complemento}
                    onChange={(e) => setFormData({...formData, complemento: e.target.value})}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Bairro</label>
                  <input
                    type="text"
                    value={formData.bairro}
                    onChange={(e) => setFormData({...formData, bairro: e.target.value})}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Cidade</label>
                  <input
                    type="text"
                    value={formData.cidade}
                    onChange={(e) => setFormData({...formData, cidade: e.target.value})}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">UF</label>
                  <select
                    value={formData.uf}
                    onChange={(e) => setFormData({...formData, uf: e.target.value})}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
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
            <div className="border-t pt-4">
              <h3 className="font-medium text-sm mb-3 flex items-center gap-2">
                <Phone className="w-4 h-4 text-green-600" />
                Contato
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Telefone</label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      value={formData.telefone}
                      onChange={(e) => setFormData({...formData, telefone: e.target.value})}
                      className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Email</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({...formData, email: e.target.value})}
                      className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Status */}
            <div className="border-t pt-4">
              <label className="block text-xs font-medium mb-1">Status</label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({...formData, status: e.target.value})}
                className="w-full md:w-48 px-3 py-2 border rounded-lg text-sm"
              >
                <option value="ativo">Ativo</option>
                <option value="inativo">Inativo</option>
              </select>
            </div>
          </div>
        </form>
        
        <div className="p-4 border-t bg-gray-50 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 border rounded-lg hover:bg-white text-sm">
            Cancelar
          </button>
          <button 
            onClick={handleSubmit}
            disabled={loading}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            {loading ? 'Salvando...' : 'Salvar'}
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function Unidades() {
  const { tenantAtual } = useTenant()
  const [loading, setLoading] = useState(true)
  const [unidades, setUnidades] = useState([])
  const [filteredUnidades, setFilteredUnidades] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('todas')
  const [modalOpen, setModalOpen] = useState(false)
  const [unidadeSelecionada, setUnidadeSelecionada] = useState(null)
  const [stats, setStats] = useState({ total: 0, ativos: 0, inativos: 0 })

  useEffect(() => {
    if (tenantAtual?.id) carregarUnidades()
  }, [tenantAtual])

  useEffect(() => {
    filtrarUnidades()
  }, [searchTerm, statusFilter, unidades])

  const carregarUnidades = async () => {
    setLoading(true)
    try {
      const { data } = await supabase
        .from('unidades')
        .select('*')
        .eq('tenant_id', tenantAtual.id)
        .order('nome')
      
      setUnidades(data || [])
      setFilteredUnidades(data || [])
      
      setStats({
        total: data?.length || 0,
        ativos: data?.filter(u => u.status === 'ativo').length || 0,
        inativos: data?.filter(u => u.status === 'inativo').length || 0
      })
    } catch (error) {
      console.error('Erro ao carregar:', error)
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
    if (!confirm('Tem certeza que deseja excluir esta unidade?')) return
    
    try {
      const { error } = await supabase.from('unidades').delete().eq('id', id)
      if (error) throw error
      carregarUnidades()
    } catch (error) {
      alert('Erro ao excluir unidade')
    }
  }

  const statusOptions = [
    { value: 'todas', label: 'Todas' },
    { value: 'ativo', label: 'Ativas' },
    { value: 'inativo', label: 'Inativas' }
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
              <Building2 className="w-5 h-5 text-blue-600" />
              Unidades
            </h1>
            <p className="text-sm text-gray-600">Gerencie as unidades do grupo</p>
          </div>
          <button
            onClick={() => { setUnidadeSelecionada(null); setModalOpen(true) }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm"
          >
            <Plus className="w-4 h-4" /> Nova Unidade
          </button>
        </div>
      </div>

      <div className="p-4">
        {/* Stats */}
        <div className="grid grid-cols-3 gap-3 mb-4">
          <div className="bg-white rounded-lg border p-3">
            <p className="text-xs text-gray-500">Total de Unidades</p>
            <p className="text-xl font-bold">{stats.total}</p>
          </div>
          <div className="bg-white rounded-lg border p-3">
            <p className="text-xs text-gray-500">Ativas</p>
            <p className="text-xl font-bold text-green-600">{stats.ativos}</p>
          </div>
          <div className="bg-white rounded-lg border p-3">
            <p className="text-xs text-gray-500">Inativas</p>
            <p className="text-xl font-bold text-gray-600">{stats.inativos}</p>
          </div>
        </div>

        {/* Filtros */}
        <div className="bg-white rounded-lg border p-3 mb-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[250px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Buscar por nome, cidade ou CNPJ..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 border rounded-lg text-sm"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 border rounded-lg text-sm"
            >
              {statusOptions.map(o => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
            <button onClick={carregarUnidades} className="p-2 border rounded-lg hover:bg-gray-50">
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Grid de Unidades - COM LOGO */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredUnidades.length === 0 ? (
            <div className="col-span-full bg-white rounded-lg border p-8 text-center">
              <Building2 className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">Nenhuma unidade encontrada</p>
              <button
                onClick={() => { setUnidadeSelecionada(null); setModalOpen(true) }}
                className="mt-3 text-blue-600 hover:text-blue-700 text-sm"
              >
                + Adicionar nova unidade
              </button>
            </div>
          ) : (
            filteredUnidades.map((unidade) => (
              <div key={unidade.id} className="bg-white rounded-lg border p-4 hover:shadow-md transition">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    {/* LOGO DA UNIDADE */}
                    {unidade.logo_url ? (
                      <img 
                        src={unidade.logo_url} 
                        alt={unidade.nome} 
                        className="w-12 h-12 rounded-lg object-cover border"
                      />
                    ) : (
                      <div className={`p-2.5 rounded-lg ${unidade.tipo === 'hospital' ? 'bg-blue-100' : 'bg-green-100'}`}>
                        <Building2 className={`w-6 h-6 ${unidade.tipo === 'hospital' ? 'text-blue-600' : 'text-green-600'}`} />
                      </div>
                    )}
                    <div>
                      <h3 className="font-medium">{unidade.nome}</h3>
                      <p className="text-xs text-gray-500">{unidade.tipo}</p>
                    </div>
                  </div>
                  <StatusBadge status={unidade.status} />
                </div>
                
                <div className="space-y-1.5 text-sm">
                  {unidade.cnpj && (
                    <p className="text-gray-600 flex items-center gap-1">
                      <Hash className="w-3.5 h-3.5" /> {unidade.cnpj}
                    </p>
                  )}
                  <p className="text-gray-600 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" /> {unidade.cidade}/{unidade.uf}
                  </p>
                  {unidade.telefone && (
                    <p className="text-gray-600 flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5" /> {unidade.telefone}
                    </p>
                  )}
                  {unidade.email && (
                    <p className="text-gray-600 flex items-center gap-1 truncate">
                      <Mail className="w-3.5 h-3.5" /> {unidade.email}
                    </p>
                  )}
                </div>
                
                <div className="flex justify-end gap-1 mt-3 pt-3 border-t">
                  <button
                    onClick={() => handleEdit(unidade)}
                    className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded"
                    title="Editar"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(unidade.id)}
                    className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded"
                    title="Excluir"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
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