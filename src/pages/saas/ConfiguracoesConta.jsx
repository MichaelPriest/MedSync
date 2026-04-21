import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { applyTheme, getSavedTheme, getSavedFontSize, applyFontSize, getSavedAnimations, applyAnimations } from '../../lib/theme'
import { 
  Building2, Mail, Phone, FileText, Save, User, Lock,
  Bell, CreditCard, Users, Shield, Globe, Camera,
  CheckCircle, AlertCircle, ChevronRight, LogOut,
  Home, Settings, HelpCircle, Moon, Sun,
  Upload, Download, Trash2, Edit, Eye, EyeOff,
  MapPin, Hash, AtSign, Smartphone, Globe2,
  Facebook, Twitter, Linkedin, Instagram, Youtube,
  Heart, Coffee, Star, Zap, Award, TrendingUp,
  Clock, Loader
} from 'lucide-react'

// =============================================
// COMPONENTE: Sidebar de Configurações
// =============================================
const ConfigSidebar = ({ activeTab, setActiveTab }) => {
  const menuSections = [
    {
      title: 'Conta',
      items: [
        { id: 'geral', label: 'Geral', icon: Building2, description: 'Informações da empresa' },
        { id: 'perfil', label: 'Perfil', icon: User, description: 'Seus dados pessoais' },
        { id: 'seguranca', label: 'Segurança', icon: Lock, description: 'Senha e autenticação' },
      ]
    },
    {
      title: 'Preferências',
      items: [
        { id: 'notificacoes', label: 'Notificações', icon: Bell, description: 'Alertas e emails' },
        { id: 'aparencia', label: 'Aparência', icon: Globe, description: 'Tema e layout' },
      ]
    },
    {
      title: 'Gestão',
      items: [
        { id: 'faturamento', label: 'Faturamento', icon: CreditCard, description: 'Planos e pagamentos' },
        { id: 'usuarios', label: 'Usuários', icon: Users, description: 'Gerenciar acessos' },
        { id: 'integracoes', label: 'Integrações', icon: Globe2, description: 'APIs e conexões' },
      ]
    }
  ]

  return (
    <div className="w-72 bg-white border-r h-full overflow-y-auto flex-shrink-0">
      <div className="p-4">
        <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
          Configurações
        </h2>
        
        {menuSections.map((section, idx) => (
          <div key={idx} className="mb-6">
            <h3 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">
              {section.title}
            </h3>
            <div className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`
                      w-full flex items-start gap-3 px-3 py-2.5 rounded-lg text-left transition-colors
                      ${activeTab === item.id 
                        ? 'bg-blue-50 text-blue-700' 
                        : 'text-gray-700 hover:bg-gray-50'
                      }
                    `}
                  >
                    <Icon className="w-5 h-5 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="font-medium text-sm">{item.label}</p>
                      <p className="text-xs text-gray-500">{item.description}</p>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: Alert de Sucesso
// =============================================
const SuccessAlert = ({ message, onClose }) => (
  <div className="fixed top-20 right-4 z-50 animate-slideIn">
    <div className="bg-green-50 border border-green-200 rounded-lg shadow-lg p-4 flex items-center gap-3">
      <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
        <CheckCircle className="w-5 h-5 text-green-600" />
      </div>
      <div>
        <p className="font-medium text-green-900">Sucesso!</p>
        <p className="text-sm text-green-700">{message}</p>
      </div>
      <button onClick={onClose} className="ml-4 text-gray-400 hover:text-gray-600">
        <X className="w-4 h-4" />
      </button>
    </div>
  </div>
)

// =============================================
// COMPONENTE: Geral Tab
// =============================================
const GeralTab = ({ tenant, onSave, loading, setShowSuccess }) => {
  const [formData, setFormData] = useState({
    nome: '',
    cnpj: '',
    email_administrativo: '',
    telefone: '',
    website: '',
    endereco: '',
    cidade: '',
    uf: '',
    cep: '',
    pais: 'Brasil'
  })
  const [error, setError] = useState('')
  const [logo, setLogo] = useState(null)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [logoUrl, setLogoUrl] = useState(null)

  useEffect(() => {
    if (tenant) {
      setFormData({
        nome: tenant.nome || '',
        cnpj: tenant.cnpj || '',
        email_administrativo: tenant.email_administrativo || '',
        telefone: tenant.telefone || '',
        website: tenant.configuracoes?.website || '',
        endereco: tenant.configuracoes?.endereco || '',
        cidade: tenant.configuracoes?.cidade || '',
        uf: tenant.configuracoes?.uf || '',
        cep: tenant.configuracoes?.cep || '',
        pais: tenant.configuracoes?.pais || 'Brasil'
      })
      if (tenant.configuracoes?.logo_url) {
        setLogo(tenant.configuracoes.logo_url)
        setLogoUrl(tenant.configuracoes.logo_url)
      }
    }
  }, [tenant])

  const handleLogoUpload = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    
    if (!file.type.startsWith('image/')) {
      alert('Selecione uma imagem válida (PNG, JPG, SVG)')
      return
    }
    
    if (file.size > 2 * 1024 * 1024) {
      alert('A imagem deve ter no máximo 2MB')
      return
    }
    
    setUploadingLogo(true)
    
    try {
      const fileExt = file.name.split('.').pop()
      const fileName = `${tenant.id}/logo_${Date.now()}.${fileExt}`
      
      const { error: uploadError } = await supabase.storage
        .from('logos')
        .upload(fileName, file, { 
          cacheControl: '3600',
          upsert: true 
        })
      
      if (uploadError) throw uploadError
      
      const { data: { publicUrl } } = supabase.storage
        .from('logos')
        .getPublicUrl(fileName)
      
      setLogo(publicUrl)
      setLogoUrl(publicUrl)
      
      const { error: updateError } = await supabase
        .from('tenants')
        .update({
          configuracoes: {
            ...tenant.configuracoes,
            logo_url: publicUrl
          },
          updated_at: new Date()
        })
        .eq('id', tenant.id)
      
      if (updateError) throw updateError
      
      localStorage.setItem('tenant_logo', publicUrl)
      setShowSuccess('Logo atualizada com sucesso!')
      
    } catch (error) {
      console.error('Erro ao fazer upload:', error)
      alert('Erro ao enviar logo: ' + error.message)
    } finally {
      setUploadingLogo(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    
    try {
      const { error } = await supabase
        .from('tenants')
        .update({
          nome: formData.nome,
          cnpj: formData.cnpj,
          email_administrativo: formData.email_administrativo,
          telefone: formData.telefone,
          configuracoes: {
            ...tenant.configuracoes,
            website: formData.website,
            endereco: formData.endereco,
            cidade: formData.cidade,
            uf: formData.uf,
            cep: formData.cep,
            pais: formData.pais,
            logo_url: logoUrl || tenant.configuracoes?.logo_url
          },
          updated_at: new Date()
        })
        .eq('id', tenant.id)

      if (error) throw error

      setShowSuccess('Configurações da empresa salvas com sucesso!')
      if (onSave) onSave()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="p-6">
      <div className="max-w-4xl">
        <div className="mb-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-1">Informações da Empresa</h2>
          <p className="text-gray-600">Atualize os dados principais do seu grupo hospitalar</p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-3 text-red-700">
            <AlertCircle className="w-5 h-5" />
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="mb-8 p-6 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
            <div className="flex items-center gap-6">
              <div className="relative">
                {logo ? (
                  <img src={logo} alt="Logo" className="w-24 h-24 rounded-lg object-cover border" />
                ) : (
                  <div className="w-24 h-24 bg-white rounded-lg border-2 border-dashed border-gray-300 flex items-center justify-center">
                    <Building2 className="w-10 h-10 text-gray-400" />
                  </div>
                )}
                {uploadingLogo && (
                  <div className="absolute inset-0 bg-white/80 rounded-lg flex items-center justify-center">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                  </div>
                )}
                <label className="absolute -bottom-2 -right-2 p-2 bg-blue-600 rounded-full cursor-pointer hover:bg-blue-700 shadow-md">
                  <Upload className="w-4 h-4 text-white" />
                  <input 
                    type="file" 
                    accept="image/*" 
                    className="hidden" 
                    onChange={handleLogoUpload}
                    disabled={uploadingLogo}
                  />
                </label>
              </div>
              <div>
                <p className="font-medium text-gray-900">Logo da Empresa</p>
                <p className="text-sm text-gray-500">PNG, JPG ou SVG • Até 2MB</p>
                {logoUrl && (
                  <p className="text-xs text-green-600 mt-1">✅ Logo salva</p>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Nome do Grupo/Empresa *
              </label>
              <div className="relative">
                <Building2 className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  className="w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  value={formData.nome}
                  onChange={(e) => setFormData({...formData, nome: e.target.value})}
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">CNPJ</label>
              <div className="relative">
                <Hash className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  className="w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="00.000.000/0000-00"
                  value={formData.cnpj}
                  onChange={(e) => setFormData({...formData, cnpj: e.target.value})}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email Administrativo *
              </label>
              <div className="relative">
                <AtSign className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="email"
                  className="w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  value={formData.email_administrativo}
                  onChange={(e) => setFormData({...formData, email_administrativo: e.target.value})}
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Telefone</label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="tel"
                  className="w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="(00) 00000-0000"
                  value={formData.telefone}
                  onChange={(e) => setFormData({...formData, telefone: e.target.value})}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Website</label>
              <div className="relative">
                <Globe2 className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="url"
                  className="w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="https://www..."
                  value={formData.website}
                  onChange={(e) => setFormData({...formData, website: e.target.value})}
                />
              </div>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t">
            <h3 className="font-medium text-gray-900 mb-4 flex items-center gap-2">
              <MapPin className="w-5 h-5 text-gray-500" />
              Endereço
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Endereço</label>
                <input
                  type="text"
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Rua, Avenida, etc."
                  value={formData.endereco}
                  onChange={(e) => setFormData({...formData, endereco: e.target.value})}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Cidade</label>
                <input
                  type="text"
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  value={formData.cidade}
                  onChange={(e) => setFormData({...formData, cidade: e.target.value})}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">UF</label>
                <select
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  value={formData.uf}
                  onChange={(e) => setFormData({...formData, uf: e.target.value})}
                >
                  <option value="">Selecione</option>
                  <option value="AC">Acre</option>
                  <option value="AL">Alagoas</option>
                  <option value="AP">Amapá</option>
                  <option value="AM">Amazonas</option>
                  <option value="BA">Bahia</option>
                  <option value="CE">Ceará</option>
                  <option value="DF">Distrito Federal</option>
                  <option value="ES">Espírito Santo</option>
                  <option value="GO">Goiás</option>
                  <option value="MA">Maranhão</option>
                  <option value="MT">Mato Grosso</option>
                  <option value="MS">Mato Grosso do Sul</option>
                  <option value="MG">Minas Gerais</option>
                  <option value="PA">Pará</option>
                  <option value="PB">Paraíba</option>
                  <option value="PR">Paraná</option>
                  <option value="PE">Pernambuco</option>
                  <option value="PI">Piauí</option>
                  <option value="RJ">Rio de Janeiro</option>
                  <option value="RN">Rio Grande do Norte</option>
                  <option value="RS">Rio Grande do Sul</option>
                  <option value="RO">Rondônia</option>
                  <option value="RR">Roraima</option>
                  <option value="SC">Santa Catarina</option>
                  <option value="SP">São Paulo</option>
                  <option value="SE">Sergipe</option>
                  <option value="TO">Tocantins</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">CEP</label>
                <input
                  type="text"
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="00000-000"
                  value={formData.cep}
                  onChange={(e) => setFormData({...formData, cep: e.target.value})}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">País</label>
                <input
                  type="text"
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  value={formData.pais}
                  onChange={(e) => setFormData({...formData, pais: e.target.value})}
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 mt-8 pt-6 border-t">
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition"
            >
              <Save className="w-4 h-4" />
              {loading ? 'Salvando...' : 'Salvar Alterações'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: Perfil Tab
// =============================================
const PerfilTab = ({ profile, onSave, loading, setShowSuccess }) => {
  const [formData, setFormData] = useState({
    nome_completo: '',
    email: '',
    cargo: '',
    telefone: '',
    bio: '',
    avatar_url: ''
  })
  const [error, setError] = useState('')
  const [previewAvatar, setPreviewAvatar] = useState(null)

  useEffect(() => {
    if (profile) {
      setFormData({
        nome_completo: profile.nome_completo || '',
        email: profile.email || '',
        cargo: profile.cargo || '',
        telefone: profile.telefone || '',
        bio: profile.bio || '',
        avatar_url: profile.avatar_url || ''
      })
    }
  }, [profile])

  const handleAvatarChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      const reader = new FileReader()
      reader.onload = (e) => {
        setPreviewAvatar(e.target.result)
        setFormData({...formData, avatar_url: e.target.result})
      }
      reader.readAsDataURL(file)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          nome_completo: formData.nome_completo,
          cargo: formData.cargo,
          telefone: formData.telefone,
          bio: formData.bio,
          avatar_url: formData.avatar_url,
          updated_at: new Date()
        })
        .eq('id', profile.id)

      if (error) throw error

      setShowSuccess('Perfil atualizado com sucesso!')
      if (onSave) onSave()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="p-6">
      <div className="max-w-4xl">
        <div className="mb-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-1">Perfil do Usuário</h2>
          <p className="text-gray-600">Gerencie suas informações pessoais</p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-3 text-red-700">
            <AlertCircle className="w-5 h-5" />
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="mb-8 flex items-center gap-8">
            <div className="relative">
              {previewAvatar || formData.avatar_url ? (
                <img 
                  src={previewAvatar || formData.avatar_url} 
                  alt="Avatar" 
                  className="w-28 h-28 rounded-full object-cover border-4 border-white shadow-lg"
                />
              ) : (
                <div className="w-28 h-28 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full flex items-center justify-center shadow-lg">
                  <User className="w-14 h-14 text-white" />
                </div>
              )}
              <label className="absolute -bottom-2 -right-2 p-2 bg-blue-600 rounded-full cursor-pointer hover:bg-blue-700 shadow-lg">
                <Camera className="w-5 h-5 text-white" />
                <input 
                  type="file" 
                  accept="image/*" 
                  className="hidden" 
                  onChange={handleAvatarChange}
                />
              </label>
            </div>
            <div>
              <p className="font-medium text-gray-900 text-lg">{profile?.nome_completo || 'Usuário'}</p>
              <p className="text-sm text-gray-500">{profile?.role === 'admin_grupo' ? 'Administrador do Grupo' : 'Usuário'}</p>
              <p className="text-xs text-gray-400 mt-1">Membro desde {new Date(profile?.created_at).toLocaleDateString('pt-BR')}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Nome Completo *
              </label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  className="w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  value={formData.nome_completo}
                  onChange={(e) => setFormData({...formData, nome_completo: e.target.value})}
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="email"
                  className="w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-lg bg-gray-50"
                  value={formData.email}
                  disabled
                />
              </div>
              <p className="text-xs text-gray-500 mt-1">O email não pode ser alterado</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Cargo
              </label>
              <div className="relative">
                <Award className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  className="w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Ex: Diretor Financeiro"
                  value={formData.cargo}
                  onChange={(e) => setFormData({...formData, cargo: e.target.value})}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Telefone
              </label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="tel"
                  className="w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="(00) 00000-0000"
                  value={formData.telefone}
                  onChange={(e) => setFormData({...formData, telefone: e.target.value})}
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Biografia
              </label>
              <textarea
                rows={3}
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                placeholder="Conte um pouco sobre você..."
                value={formData.bio}
                onChange={(e) => setFormData({...formData, bio: e.target.value})}
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 mt-8 pt-6 border-t">
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition"
            >
              <Save className="w-4 h-4" />
              {loading ? 'Salvando...' : 'Salvar Perfil'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: Seguranca Tab
// =============================================
const SegurancaTab = ({ setShowSuccess }) => {
  const [formData, setFormData] = useState({
    senha_atual: '',
    nova_senha: '',
    confirmar_senha: ''
  })
  const [showPassword, setShowPassword] = useState({
    atual: false,
    nova: false,
    confirmar: false
  })
  const [error, setError] = useState('')
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    
    if (formData.nova_senha !== formData.confirmar_senha) {
      setError('As senhas não coincidem')
      return
    }

    if (formData.nova_senha.length < 8) {
      setError('A senha deve ter pelo menos 8 caracteres')
      return
    }

    try {
      const { error } = await supabase.auth.updateUser({
        password: formData.nova_senha
      })

      if (error) throw error

      setShowSuccess('Senha alterada com sucesso!')
      setFormData({ senha_atual: '', nova_senha: '', confirmar_senha: '' })
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="p-6">
      <div className="max-w-4xl">
        <div className="mb-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-1">Segurança</h2>
          <p className="text-gray-600">Gerencie sua senha e autenticação</p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-3 text-red-700">
            <AlertCircle className="w-5 h-5" />
            {error}
          </div>
        )}

        <div className="bg-white rounded-lg border p-6 mb-6">
          <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Lock className="w-5 h-5" />
            Alterar Senha
          </h3>
          
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Nova Senha
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type={showPassword.nova ? "text" : "password"}
                  className="w-full pl-10 pr-10 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  value={formData.nova_senha}
                  onChange={(e) => setFormData({...formData, nova_senha: e.target.value})}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword({...showPassword, nova: !showPassword.nova})}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2"
                >
                  {showPassword.nova ? <EyeOff className="w-5 h-5 text-gray-400" /> : <Eye className="w-5 h-5 text-gray-400" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Confirmar Nova Senha
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type={showPassword.confirmar ? "text" : "password"}
                  className="w-full pl-10 pr-10 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  value={formData.confirmar_senha}
                  onChange={(e) => setFormData({...formData, confirmar_senha: e.target.value})}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword({...showPassword, confirmar: !showPassword.confirmar})}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2"
                >
                  {showPassword.confirmar ? <EyeOff className="w-5 h-5 text-gray-400" /> : <Eye className="w-5 h-5 text-gray-400" />}
                </button>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
              >
                <Save className="w-4 h-4" />
                Alterar Senha
              </button>
            </div>
          </form>
        </div>

        <div className="bg-white rounded-lg border p-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-gray-900 mb-1 flex items-center gap-2">
                <Shield className="w-5 h-5" />
                Autenticação de Dois Fatores (2FA)
              </h3>
              <p className="text-sm text-gray-600">
                Adicione uma camada extra de segurança à sua conta
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input 
                type="checkbox" 
                className="sr-only peer"
                checked={twoFactorEnabled}
                onChange={(e) => setTwoFactorEnabled(e.target.checked)}
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: Notificacoes Tab
// =============================================
const NotificacoesTab = ({ setShowSuccess }) => {
  const [config, setConfig] = useState({
    email: {
      conciliacao_concluida: true,
      conciliacao_pendente: true,
      glosa_identificada: true,
      relatorio_semanal: false,
      relatorio_mensal: true,
      fatura_disponivel: true,
      atualizacao_sistema: true
    },
    push: {
      conciliacao_concluida: false,
      glosa_identificada: true,
      lembrete_importante: true
    },
    horario: {
      inicio: '08:00',
      fim: '18:00',
      dias_semana: true,
      fins_semana: false
    }
  })

  const handleSave = () => {
    setShowSuccess('Preferências de notificação salvas!')
  }

  return (
    <div className="p-6">
      <div className="max-w-4xl">
        <div className="mb-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-1">Notificações</h2>
          <p className="text-gray-600">Configure como e quando deseja receber alertas</p>
        </div>

        <div className="bg-white rounded-lg border p-6 mb-6">
          <div className="flex items-center gap-2 mb-4">
            <Mail className="w-5 h-5 text-blue-600" />
            <h3 className="font-semibold text-gray-900">Notificações por Email</h3>
          </div>
          
          <div className="space-y-3">
            {Object.entries(config.email).map(([key, value]) => (
              <label key={key} className="flex items-center justify-between py-2">
                <span className="text-gray-700">
                  {key.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')}
                </span>
                <input 
                  type="checkbox" 
                  checked={value}
                  onChange={(e) => setConfig({
                    ...config, 
                    email: {...config.email, [key]: e.target.checked}
                  })}
                  className="w-4 h-4 text-blue-600 rounded"
                />
              </label>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-lg border p-6 mb-6">
          <div className="flex items-center gap-2 mb-4">
            <Bell className="w-5 h-5 text-green-600" />
            <h3 className="font-semibold text-gray-900">Notificações Push</h3>
          </div>
          
          <div className="space-y-3">
            {Object.entries(config.push).map(([key, value]) => (
              <label key={key} className="flex items-center justify-between py-2">
                <span className="text-gray-700">
                  {key.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')}
                </span>
                <input 
                  type="checkbox" 
                  checked={value}
                  onChange={(e) => setConfig({
                    ...config, 
                    push: {...config.push, [key]: e.target.checked}
                  })}
                  className="w-4 h-4 text-blue-600 rounded"
                />
              </label>
            ))}
          </div>
        </div>

        <div className="flex justify-end">
          <button 
            onClick={handleSave}
            className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
          >
            <Save className="w-4 h-4" />
            Salvar Preferências
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: Aparencia Tab
// =============================================
const AparenciaTab = ({ setShowSuccess }) => {
  const [theme, setTheme] = useState(getSavedTheme())
  const [fontSize, setFontSize] = useState(getSavedFontSize())
  const [animations, setAnimations] = useState(getSavedAnimations())

  const handleSave = () => {
    localStorage.setItem('theme', theme)
    localStorage.setItem('fontSize', fontSize)
    localStorage.setItem('animations', String(animations))
    applyTheme(theme)
    applyFontSize(fontSize)
    applyAnimations(animations)
    setShowSuccess('Configurações de aparência salvas!')
  }

  return (
    <div className="p-6">
      <div className="max-w-4xl">
        <div className="mb-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-1">Aparência</h2>
          <p className="text-gray-600">Personalize a interface do sistema</p>
        </div>

        <div className="bg-white rounded-lg border p-6 mb-6">
          <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Moon className="w-5 h-5" />
            Tema
          </h3>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              onClick={() => setTheme('light')}
              className={`p-4 border-2 rounded-lg transition ${
                theme === 'light' ? 'border-blue-600 bg-blue-50' : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="w-full h-24 bg-white border rounded-lg mb-3"></div>
              <p className="font-medium">Claro</p>
            </button>
            
            <button
              onClick={() => setTheme('dark')}
              className={`p-4 border-2 rounded-lg transition ${
                theme === 'dark' ? 'border-blue-600 bg-blue-50' : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="w-full h-24 bg-gray-800 border rounded-lg mb-3"></div>
              <p className="font-medium">Escuro</p>
            </button>
            
            <button
              onClick={() => setTheme('system')}
              className={`p-4 border-2 rounded-lg transition ${
                theme === 'system' ? 'border-blue-600 bg-blue-50' : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="w-full h-24 bg-gradient-to-r from-white to-gray-800 border rounded-lg mb-3"></div>
              <p className="font-medium">Sistema</p>
            </button>
            <button
              onClick={() => setTheme('ocean')}
              className={`p-4 border-2 rounded-lg transition ${
                theme === 'ocean' ? 'border-blue-600 bg-blue-50' : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="w-full h-24 bg-gradient-to-r from-cyan-100 to-blue-300 border rounded-lg mb-3"></div>
              <p className="font-medium">Oceano</p>
            </button>
            <button
              onClick={() => setTheme('forest')}
              className={`p-4 border-2 rounded-lg transition ${
                theme === 'forest' ? 'border-blue-600 bg-blue-50' : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="w-full h-24 bg-gradient-to-r from-green-100 to-emerald-300 border rounded-lg mb-3"></div>
              <p className="font-medium">Floresta</p>
            </button>
            <button
              onClick={() => setTheme('high_contrast')}
              className={`p-4 border-2 rounded-lg transition ${
                theme === 'high_contrast' ? 'border-blue-600 bg-blue-50' : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="w-full h-24 bg-gradient-to-r from-black to-yellow-400 border rounded-lg mb-3"></div>
              <p className="font-medium">Alto contraste</p>
            </button>
          </div>
        </div>

        <div className="bg-white rounded-lg border p-6 mb-6">
          <h3 className="font-semibold text-gray-900 mb-4">Tamanho da Fonte</h3>
          
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-600">A</span>
            <div className="flex-1 flex gap-2">
              {['small', 'medium', 'large'].map((size) => (
                <button
                  key={size}
                  onClick={() => setFontSize(size)}
                  className={`flex-1 py-2 px-4 rounded-lg border transition ${
                    fontSize === size ? 'border-blue-600 bg-blue-50 text-blue-600' : 'border-gray-200'
                  }`}
                >
                  {size === 'small' ? 'Pequeno' : size === 'medium' ? 'Médio' : 'Grande'}
                </button>
              ))}
            </div>
            <span className="text-lg text-gray-600">A</span>
          </div>
        </div>

        <div className="bg-white rounded-lg border p-6">
          <h3 className="font-semibold text-gray-900 mb-4">Outras Configurações</h3>
          
          <label className="flex items-center justify-between py-2">
            <span className="text-gray-700">Animações e transições</span>
            <input 
              type="checkbox" 
              checked={animations}
              onChange={(e) => setAnimations(e.target.checked)}
              className="w-4 h-4 text-blue-600 rounded"
            />
          </label>
        </div>

        <div className="flex justify-end mt-6">
          <button 
            onClick={handleSave}
            className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
          >
            <Save className="w-4 h-4" />
            Salvar Aparência
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: Faturamento Tab
// =============================================
const FaturamentoTab = ({ tenant, setShowSuccess }) => {
  const planoAtual = tenant?.plano || 'trial'
  const [selectedPlan, setSelectedPlan] = useState(null)
  const [showUpgradeModal, setShowUpgradeModal] = useState(false)
  
  const planos = [
    { nome: 'Trial', preco: 'Grátis', periodo: '14 dias', precoValor: 0, features: ['1 unidade', 'Processamento básico', 'Suporte por email'] },
    { nome: 'Basic', preco: 'R$ 297', periodo: 'mês', precoValor: 297, features: ['Até 3 unidades', 'Processamento ilimitado', 'Relatórios'] },
    { nome: 'Pro', preco: 'R$ 597', periodo: 'mês', precoValor: 597, features: ['Até 10 unidades', 'Conciliação com IA', 'Suporte 24/7'], popular: true },
    { nome: 'Enterprise', preco: 'Personalizado', periodo: '', precoValor: null, features: ['Unidades ilimitadas', 'SLA garantido', 'Gerente exclusivo'] }
  ]

  const handleUpgrade = (plano) => {
    setSelectedPlan(plano)
    setShowUpgradeModal(true)
  }

  const handleConfirmUpgrade = () => {
    setShowUpgradeModal(false)
    setShowSuccess(`Plano ${selectedPlan?.nome} contratado com sucesso!`)
  }

  return (
    <div className="p-6">
      <div className="max-w-6xl">
        <div className="mb-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-1">Faturamento e Assinatura</h2>
          <p className="text-gray-600">Gerencie seu plano e histórico de pagamentos</p>
        </div>

        <div className="bg-gradient-to-r from-blue-600 to-blue-700 rounded-lg shadow-lg p-6 mb-8 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-blue-100 text-sm mb-1">Plano Atual</p>
              <p className="text-3xl font-bold">{planoAtual.toUpperCase()}</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {planos.map((plano) => (
            <div key={plano.nome} className={`relative bg-white rounded-xl shadow-lg border-2 ${planoAtual === plano.nome.toLowerCase() ? 'border-blue-600' : plano.popular ? 'border-purple-400' : 'border-gray-200'}`}>
              {plano.popular && (
                <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                  <span className="px-3 py-1 bg-purple-600 text-white text-xs font-medium rounded-full">Popular</span>
                </div>
              )}
              <div className="p-6">
                <h4 className="text-xl font-bold text-gray-900 mb-2">{plano.nome}</h4>
                <div className="mb-4">
                  <span className="text-3xl font-bold text-gray-900">{plano.preco}</span>
                  {plano.periodo && <span className="text-gray-600">/{plano.periodo}</span>}
                </div>
                <ul className="space-y-2 mb-6">
                  {plano.features.map((feature, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm">
                      <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" />
                      <span className="text-gray-600">{feature}</span>
                    </li>
                  ))}
                </ul>
                <button 
                  onClick={() => handleUpgrade(plano)}
                  disabled={planoAtual === plano.nome.toLowerCase()}
                  className={`w-full py-2.5 rounded-lg font-medium ${
                    planoAtual === plano.nome.toLowerCase()
                      ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                      : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
                >
                  {planoAtual === plano.nome.toLowerCase() ? 'Plano Atual' : 'Fazer Upgrade'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {showUpgradeModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4 p-6">
            <h3 className="text-xl font-bold text-gray-900 mb-2">Confirmar Upgrade</h3>
            <p className="text-gray-600 mb-4">
              Contratar plano <strong>{selectedPlan?.nome}</strong> por {selectedPlan?.preco}/mês?
            </p>
            <div className="flex gap-3">
              <button onClick={() => setShowUpgradeModal(false)} className="flex-1 px-4 py-2.5 border rounded-lg">Cancelar</button>
              <button onClick={handleConfirmUpgrade} className="flex-1 px-4 py-2.5 bg-blue-600 text-white rounded-lg">Confirmar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: Usuarios Tab
// =============================================
const UsuariosTab = ({ setShowSuccess }) => {
  const [usuarios, setUsuarios] = useState([])
  const [loading, setLoading] = useState(true)
  const [showInviteModal, setShowInviteModal] = useState(false)
  const [inviteData, setInviteData] = useState({ email: '', role: 'usuario' })

  useEffect(() => {
    carregarUsuarios()
  }, [])

  const carregarUsuarios = async () => {
    const { data } = await supabase.from('profiles').select('*').order('created_at', { ascending: false })
    setUsuarios(data || [])
    setLoading(false)
  }

  const handleInvite = (e) => {
    e.preventDefault()
    setShowSuccess(`Convite enviado para ${inviteData.email}!`)
    setShowInviteModal(false)
    setInviteData({ email: '', role: 'usuario' })
  }

  return (
    <div className="p-6">
      <div className="max-w-5xl">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h2 className="text-xl font-semibold text-gray-900 mb-1">Usuários</h2>
            <p className="text-gray-600">Gerencie os usuários com acesso ao sistema</p>
          </div>
          <button onClick={() => setShowInviteModal(true)} className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-lg">
            <User className="w-4 h-4" /> Convidar
          </button>
        </div>

        <div className="bg-white rounded-lg border">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="text-left py-3 px-6 text-xs font-medium text-gray-500">Usuário</th>
                  <th className="text-left py-3 px-6 text-xs font-medium text-gray-500">Email</th>
                  <th className="text-left py-3 px-6 text-xs font-medium text-gray-500">Função</th>
                  <th className="text-left py-3 px-6 text-xs font-medium text-gray-500">Status</th>
                </tr>
              </thead>
              <tbody>
                {usuarios.map((usuario) => (
                  <tr key={usuario.id} className="border-b hover:bg-gray-50">
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                          <User className="w-4 h-4 text-blue-600" />
                        </div>
                        <span className="font-medium">{usuario.nome_completo}</span>
                      </div>
                    </td>
                    <td className="py-4 px-6 text-sm">{usuario.email}</td>
                    <td className="py-4 px-6">
                      <span className="px-2 py-1 text-xs rounded-full bg-gray-100 text-gray-700">
                        {usuario.role === 'admin_grupo' ? 'Admin' : 'Usuário'}
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <span className="px-2 py-1 text-xs rounded-full bg-green-100 text-green-700">Ativo</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {showInviteModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl max-w-md w-full mx-4 p-6">
            <h3 className="text-xl font-bold mb-4">Convidar Usuário</h3>
            <form onSubmit={handleInvite}>
              <input type="email" placeholder="Email" className="w-full px-3 py-2.5 border rounded-lg mb-4" value={inviteData.email} onChange={(e) => setInviteData({...inviteData, email: e.target.value})} required />
              <select className="w-full px-3 py-2.5 border rounded-lg mb-4" value={inviteData.role} onChange={(e) => setInviteData({...inviteData, role: e.target.value})}>
                <option value="usuario">Usuário</option>
                <option value="admin_grupo">Administrador</option>
              </select>
              <div className="flex gap-3">
                <button type="button" onClick={() => setShowInviteModal(false)} className="flex-1 px-4 py-2.5 border rounded-lg">Cancelar</button>
                <button type="submit" className="flex-1 px-4 py-2.5 bg-blue-600 text-white rounded-lg">Enviar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: Integracoes Tab
// =============================================
const IntegracoesTab = ({ setShowSuccess }) => {
  const [integracoes, setIntegracoes] = useState([
    { id: 1, nome: 'API TISS', descricao: 'Integração com padrão TISS ANS', status: true, icon: FileText },
    { id: 2, nome: 'Webhook', descricao: 'Notificações em tempo real', status: false, icon: Globe2 },
    { id: 3, nome: 'Exportação Excel', descricao: 'Exportação automática de relatórios', status: true, icon: Download },
  ])

  const handleToggle = (id) => {
    setIntegracoes(integracoes.map(i => i.id === id ? {...i, status: !i.status} : i))
    setShowSuccess('Configuração atualizada!')
  }

  return (
    <div className="p-6">
      <div className="max-w-4xl">
        <div className="mb-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-1">Integrações</h2>
          <p className="text-gray-600">Conecte o sistema com outras plataformas</p>
        </div>

        <div className="bg-white rounded-lg border">
          <div className="divide-y">
            {integracoes.map((integracao) => {
              const Icon = integracao.icon
              return (
                <div key={integracao.id} className="p-6 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                      <Icon className="w-5 h-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="font-medium">{integracao.nome}</p>
                      <p className="text-sm text-gray-500">{integracao.descricao}</p>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" className="sr-only peer" checked={integracao.status} onChange={() => handleToggle(integracao.id)} />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                  </label>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function ConfiguracoesConta() {
  const { profile } = useAuth()
  const { tenantAtual } = useTenant()
  const [activeTab, setActiveTab] = useState('geral')
  const [loading, setLoading] = useState(false)
  const [showSuccess, setShowSuccess] = useState('')

  const handleSave = () => setLoading(false)

  return (
    <div className="flex flex-1">
      <ConfigSidebar activeTab={activeTab} setActiveTab={setActiveTab} />
      
      <main className="flex-1 overflow-y-auto">
        {activeTab === 'geral' && <GeralTab tenant={tenantAtual} onSave={handleSave} loading={loading} setShowSuccess={setShowSuccess} />}
        {activeTab === 'perfil' && <PerfilTab profile={profile} onSave={handleSave} loading={loading} setShowSuccess={setShowSuccess} />}
        {activeTab === 'seguranca' && <SegurancaTab setShowSuccess={setShowSuccess} />}
        {activeTab === 'notificacoes' && <NotificacoesTab setShowSuccess={setShowSuccess} />}
        {activeTab === 'aparencia' && <AparenciaTab setShowSuccess={setShowSuccess} />}
        {activeTab === 'faturamento' && <FaturamentoTab tenant={tenantAtual} setShowSuccess={setShowSuccess} />}
        {activeTab === 'usuarios' && <UsuariosTab setShowSuccess={setShowSuccess} />}
        {activeTab === 'integracoes' && <IntegracoesTab setShowSuccess={setShowSuccess} />}
      </main>

      {showSuccess && <SuccessAlert message={showSuccess} onClose={() => setShowSuccess('')} />}
    </div>
  )
}
