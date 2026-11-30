import { swalConfirmText, swalInfo } from '../../lib/swal'
import { useState, useEffect } from 'react'
import { useNavigate as _useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { applyTheme, getSavedTheme, getSavedFontSize, applyFontSize, getSavedAnimations, applyAnimations } from '../../lib/theme'
import { Mail, Phone, Save, Lock, Shield, Globe, Camera, CheckCircle, AlertCircle, ChevronRight, LogOut, Home, Moon, Sun, Upload, Download, Trash2, Edit, Eye, EyeOff, MapPin, Hash, AtSign, Smartphone, Globe2, Facebook, Twitter, Linkedin, Instagram, Youtube, Monitor, Droplet, Leaf, Flower2, Heart, Coffee, Star, Zap, Award, Clock, Loader, LayoutGrid, Palette, Sparkles, Database, Server, Cloud, Key, Fingerprint, QrCode, Mailbox, Archive, Package, Truck, Gift, BadgeCheck, Medal, Trophy, Target, UserPlus } from 'lucide-react'
import { EmpresasIcon as Building2, DocumentoClinicoIcon as FileText, PerfilIcon as User, NotificacaoIcon as Bell, AssinaturasIcon as CreditCard, PacienteIcon as Users, ConfiguracaoSistemaIcon as Settings, AjudaIcon as HelpCircle, ReceitaSaasIcon as TrendingUp, AgendaClinicaIcon as Calendar, AdministradoresIcon as ShieldCheck } from '../../components/layout/MedSyncCoreIcons'

// =============================================
// COMPONENTE: Alert de Sucesso
// =============================================
const SuccessAlert = ({ message, onClose }) => (
  <div className="fixed top-20 right-4 z-50 animate-in fade-in slide-in-from-right-5 duration-300">
    <div className="bg-green-50 border border-green-200 rounded-2xl shadow-lg p-4 flex items-center gap-3">
      <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
        <CheckCircle className="w-5 h-5 text-green-600" />
      </div>
      <div>
        <p className="font-medium text-green-900">Sucesso!</p>
        <p className="text-sm text-green-700">{message}</p>
      </div>
      <button onClick={onClose} className="ml-4 text-gray-400 hover:text-gray-600 transition">
        <X className="w-4 h-4" />
      </button>
    </div>
  </div>
)

// =============================================
// COMPONENTE: Sidebar de Configurações
// =============================================
const ConfigSidebar = ({ activeTab, setActiveTab }) => {
  const menuSections = [
    {
      title: 'Conta',
      icon: User,
      items: [
        { id: 'geral', label: 'Geral', icon: Building2, description: 'Informações da empresa' },
        { id: 'perfil', label: 'Perfil', icon: User, description: 'Seus dados pessoais' },
        { id: 'seguranca', label: 'Segurança', icon: Shield, description: 'Senha e autenticação' },
      ]
    },
    {
      title: 'Preferências',
      icon: Palette,
      items: [
        { id: 'notificacoes', label: 'Notificações', icon: Bell, description: 'Alertas e emails' },
        { id: 'aparencia', label: 'Aparência', icon: Palette, description: 'Tema e layout' },
      ]
    },
    {
      title: 'Gestão',
      icon: LayoutGrid,
      items: [
        { id: 'faturamento', label: 'Faturamento', icon: CreditCard, description: 'Planos e pagamentos' },
        { id: 'usuarios', label: 'Usuários', icon: Users, description: 'Gerenciar acessos' },
        { id: 'integracoes', label: 'Integrações', icon: Globe2, description: 'APIs e conexões' },
      ]
    }
  ]

  return (
    <div className="w-80 bg-white border-r h-full overflow-y-auto flex-shrink-0">
      <div className="p-6">
        <div className="flex items-center gap-3 mb-6 pb-4 border-b">
          <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg">
            <Settings className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-900">Configurações</h2>
            <p className="text-xs text-gray-500">Gerencie suas preferências</p>
          </div>
        </div>
        
        {menuSections.map((section, idx) => (
          <div key={idx} className="mb-6">
            <div className="flex items-center gap-2 mb-3">
              <section.icon className="w-4 h-4 text-gray-400" />
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                {section.title}
              </h3>
            </div>
            <div className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon
                const isActive = activeTab === item.id
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`
                      w-full flex items-start gap-3 px-3 py-2.5 rounded-xl text-left transition-all duration-200
                      ${isActive 
                        ? 'bg-gradient-to-r from-blue-50 to-indigo-50 text-blue-700 shadow-sm' 
                        : 'text-gray-700 hover:bg-gray-50'
                      }
                    `}
                  >
                    <div className={`p-2 rounded-lg transition-all ${isActive ? 'bg-blue-100' : 'bg-gray-100'}`}>
                      <Icon className={`w-4 h-4 ${isActive ? 'text-blue-600' : 'text-gray-500'}`} />
                    </div>
                    <div className="flex-1">
                      <p className={`font-medium text-sm ${isActive ? 'text-blue-700' : 'text-gray-700'}`}>
                        {item.label}
                      </p>
                      <p className="text-xs text-gray-500">{item.description}</p>
                    </div>
                    {isActive && <ChevronRight className="w-4 h-4 text-blue-600" />}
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
      void swalInfo('Aviso', 'Selecione uma imagem válida (PNG, JPG, SVG)')
      return
    }
    
    if (file.size > 2 * 1024 * 1024) {
      void swalInfo('Aviso', 'A imagem deve ter no máximo 2MB')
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
      void swalInfo('Aviso', 'Erro ao enviar logo: ' + error.message)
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
    <div className="p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg">
              <Building2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Informações da Empresa</h2>
              <p className="text-gray-600">Atualize os dados principais do seu grupo hospitalar</p>
            </div>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-center gap-3 text-red-700">
            <AlertCircle className="w-5 h-5" />
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {/* Logo Upload */}
          <div className="mb-8 p-6 bg-gradient-to-br from-gray-50 to-gray-100 rounded-2xl border-2 border-dashed border-gray-300">
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <div className="relative group">
                {logo ? (
                  <img src={logo} alt="Logo" className="w-28 h-28 rounded-xl object-cover border-4 border-white shadow-lg" />
                ) : (
                  <div className="w-28 h-28 bg-white rounded-xl border-2 border-dashed border-gray-300 flex items-center justify-center shadow-lg">
                    <Building2 className="w-12 h-12 text-gray-400" />
                  </div>
                )}
                {uploadingLogo && (
                  <div className="absolute inset-0 bg-white/80 rounded-xl flex items-center justify-center">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                  </div>
                )}
                <label className="absolute -bottom-2 -right-2 p-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-full cursor-pointer hover:from-blue-700 hover:to-indigo-700 shadow-lg transition-all duration-200 group-hover:scale-110">
                  <Camera className="w-4 h-4 text-white" />
                  <input 
                    type="file" 
                    accept="image/*" 
                    className="hidden" 
                    onChange={handleLogoUpload}
                    disabled={uploadingLogo}
                  />
                </label>
              </div>
              <div className="text-center sm:text-left">
                <p className="font-semibold text-gray-900">Logo da Empresa</p>
                <p className="text-sm text-gray-500 mt-1">Formatos: PNG, JPG ou SVG • Máximo 2MB</p>
                <p className="text-xs text-gray-400 mt-1">Recomendado: 200x200px</p>
                {logoUrl && (
                  <p className="text-xs text-green-600 mt-2 flex items-center gap-1">
                    <CheckCircle className="w-3 h-3" />
                    Logo salva com sucesso
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Form Fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="md:col-span-2">
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Nome do Grupo/Empresa *
              </label>
              <div className="relative">
                <Building2 className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  className="w-full pl-12 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  value={formData.nome}
                  onChange={(e) => setFormData({...formData, nome: e.target.value})}
                  placeholder="Digite o nome da empresa"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">CNPJ</label>
              <div className="relative">
                <Hash className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  className="w-full pl-12 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  placeholder="00.000.000/0000-00"
                  value={formData.cnpj}
                  onChange={(e) => setFormData({...formData, cnpj: e.target.value})}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Email Administrativo *
              </label>
              <div className="relative">
                <AtSign className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="email"
                  className="w-full pl-12 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  placeholder="contato@empresa.com"
                  value={formData.email_administrativo}
                  onChange={(e) => setFormData({...formData, email_administrativo: e.target.value})}
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Telefone</label>
              <div className="relative">
                <Smartphone className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="tel"
                  className="w-full pl-12 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  placeholder="(00) 00000-0000"
                  value={formData.telefone}
                  onChange={(e) => setFormData({...formData, telefone: e.target.value})}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Website</label>
              <div className="relative">
                <Globe2 className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="url"
                  className="w-full pl-12 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  placeholder="https://www.empresa.com.br"
                  value={formData.website}
                  onChange={(e) => setFormData({...formData, website: e.target.value})}
                />
              </div>
            </div>
          </div>

          {/* Endereço Section */}
          <div className="mt-8 pt-6 border-t border-gray-200">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 bg-gradient-to-br from-blue-100 to-indigo-100 rounded-lg flex items-center justify-center">
                <MapPin className="w-4 h-4 text-blue-600" />
              </div>
              <h3 className="font-semibold text-gray-900">Endereço</h3>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="md:col-span-2">
                <label className="block text-sm font-semibold text-gray-700 mb-2">Endereço</label>
                <input
                  type="text"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  placeholder="Rua, Avenida, número, complemento"
                  value={formData.endereco}
                  onChange={(e) => setFormData({...formData, endereco: e.target.value})}
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Cidade</label>
                <input
                  type="text"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500"
                  value={formData.cidade}
                  onChange={(e) => setFormData({...formData, cidade: e.target.value})}
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">UF</label>
                <select
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 bg-white"
                  value={formData.uf}
                  onChange={(e) => setFormData({...formData, uf: e.target.value})}
                >
                  <option value="">Selecione o estado</option>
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
                <label className="block text-sm font-semibold text-gray-700 mb-2">CEP</label>
                <input
                  type="text"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500"
                  placeholder="00000-000"
                  value={formData.cep}
                  onChange={(e) => setFormData({...formData, cep: e.target.value})}
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">País</label>
                <input
                  type="text"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500"
                  value={formData.pais}
                  onChange={(e) => setFormData({...formData, pais: e.target.value})}
                />
              </div>
            </div>
          </div>

          {/* Submit Button */}
          <div className="flex justify-end gap-3 mt-8 pt-6 border-t border-gray-200">
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 transition-all duration-200 shadow-lg hover:shadow-xl"
            >
              {loading ? <Loader className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {loading ? 'Salvando...' : 'Salvar Alterações'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: Perfil Tab (Atualizado)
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
    <div className="p-8">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-pink-600 rounded-xl flex items-center justify-center shadow-lg">
              <User className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Perfil do Usuário</h2>
              <p className="text-gray-600">Gerencie suas informações pessoais</p>
            </div>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-center gap-3 text-red-700">
            <AlertCircle className="w-5 h-5" />
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="mb-8 flex flex-col sm:flex-row items-center gap-8 p-6 bg-gradient-to-br from-gray-50 to-gray-100 rounded-2xl">
            <div className="relative group">
              {previewAvatar || formData.avatar_url ? (
                <img 
                  src={previewAvatar || formData.avatar_url} 
                  alt="Avatar" 
                  className="w-32 h-32 rounded-full object-cover border-4 border-white shadow-xl"
                />
              ) : (
                <div className="w-32 h-32 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center shadow-xl">
                  <User className="w-14 h-14 text-white" />
                </div>
              )}
              <label className="absolute -bottom-2 -right-2 p-2.5 bg-gradient-to-r from-blue-600 to-purple-600 rounded-full cursor-pointer hover:from-blue-700 hover:to-purple-700 shadow-lg transition-all duration-200 group-hover:scale-110">
                <Camera className="w-4 h-4 text-white" />
                <input 
                  type="file" 
                  accept="image/*" 
                  className="hidden" 
                  onChange={handleAvatarChange}
                />
              </label>
            </div>
            <div className="text-center sm:text-left">
              <p className="font-bold text-gray-900 text-xl">{profile?.nome_completo || 'Usuário'}</p>
              <div className="flex flex-wrap items-center gap-2 mt-2">
                <span className="px-2 py-1 text-xs rounded-lg bg-blue-100 text-blue-700">
                  {profile?.role === 'admin_grupo' ? 'Administrador do Grupo' : 'Usuário'}
                </span>
                <span className="px-2 py-1 text-xs rounded-lg bg-gray-100 text-gray-700 flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  Membro desde {new Date(profile?.created_at).toLocaleDateString('pt-BR')}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Nome Completo *
              </label>
              <div className="relative">
                <User className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  className="w-full pl-12 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
                  value={formData.nome_completo}
                  onChange={(e) => setFormData({...formData, nome_completo: e.target.value})}
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Email
              </label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="email"
                  className="w-full pl-12 pr-4 py-3 border border-gray-200 rounded-xl bg-gray-50 text-gray-500 cursor-not-allowed"
                  value={formData.email}
                  disabled
                />
              </div>
              <p className="text-xs text-gray-500 mt-1">O email não pode ser alterado</p>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Cargo
              </label>
              <div className="relative">
                <Award className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  className="w-full pl-12 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500"
                  placeholder="Ex: Diretor Financeiro"
                  value={formData.cargo}
                  onChange={(e) => setFormData({...formData, cargo: e.target.value})}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Telefone
              </label>
              <div className="relative">
                <Phone className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="tel"
                  className="w-full pl-12 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500"
                  placeholder="(00) 00000-0000"
                  value={formData.telefone}
                  onChange={(e) => setFormData({...formData, telefone: e.target.value})}
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Biografia
              </label>
              <textarea
                rows={4}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 resize-none"
                placeholder="Conte um pouco sobre você..."
                value={formData.bio}
                onChange={(e) => setFormData({...formData, bio: e.target.value})}
              />
              <p className="text-xs text-gray-500 mt-1">Conte aos outros um pouco sobre sua experiência</p>
            </div>
          </div>

          <div className="flex justify-end gap-3 mt-8 pt-6 border-t border-gray-200">
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-xl hover:from-purple-700 hover:to-pink-700 disabled:opacity-50 transition-all duration-200 shadow-lg hover:shadow-xl"
            >
              {loading ? <Loader className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {loading ? 'Salvando...' : 'Salvar Perfil'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: Seguranca Tab (Atualizado)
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
    <div className="p-8">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-gradient-to-br from-red-500 to-orange-600 rounded-xl flex items-center justify-center shadow-lg">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Segurança</h2>
              <p className="text-gray-600">Gerencie sua senha e autenticação</p>
            </div>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-center gap-3 text-red-700">
            <AlertCircle className="w-5 h-5" />
            {error}
          </div>
        )}

        <div className="bg-white rounded-2xl border border-gray-200 p-6 mb-6 shadow-sm">
          <div className="flex items-center gap-2 mb-4 pb-3 border-b border-gray-100">
            <Lock className="w-5 h-5 text-red-500" />
            <h3 className="font-semibold text-gray-900">Alterar Senha</h3>
          </div>
          
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Nova Senha
              </label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type={showPassword.nova ? "text" : "password"}
                  className="w-full pl-12 pr-12 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent"
                  value={formData.nova_senha}
                  onChange={(e) => setFormData({...formData, nova_senha: e.target.value})}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword({...showPassword, nova: !showPassword.nova})}
                  className="absolute right-4 top-1/2 transform -translate-y-1/2"
                >
                  {showPassword.nova ? <EyeOff className="w-5 h-5 text-gray-400" /> : <Eye className="w-5 h-5 text-gray-400" />}
                </button>
              </div>
              <p className="text-xs text-gray-500 mt-1">Mínimo de 8 caracteres</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Confirmar Nova Senha
              </label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type={showPassword.confirmar ? "text" : "password"}
                  className="w-full pl-12 pr-12 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent"
                  value={formData.confirmar_senha}
                  onChange={(e) => setFormData({...formData, confirmar_senha: e.target.value})}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword({...showPassword, confirmar: !showPassword.confirmar})}
                  className="absolute right-4 top-1/2 transform -translate-y-1/2"
                >
                  {showPassword.confirmar ? <EyeOff className="w-5 h-5 text-gray-400" /> : <Eye className="w-5 h-5 text-gray-400" />}
                </button>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-red-600 to-orange-600 text-white rounded-xl hover:from-red-700 hover:to-orange-700 transition-all shadow-lg"
              >
                <Save className="w-4 h-4" />
                Alterar Senha
              </button>
            </div>
          </form>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-6">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Fingerprint className="w-5 h-5 text-blue-600" />
                <h3 className="font-semibold text-gray-900">Autenticação de Dois Fatores (2FA)</h3>
              </div>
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
              <div className="w-12 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>
          {twoFactorEnabled && (
            <div className="mt-4 p-4 bg-blue-50 rounded-xl border border-blue-200">
              <p className="text-sm text-blue-800 flex items-center gap-2">
                <QrCode className="w-4 h-4" />
                Escaneie o QR Code com seu aplicativo autenticador
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: Notificacoes Tab (Atualizado)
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
    <div className="p-8">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-teal-600 rounded-xl flex items-center justify-center shadow-lg">
              <Bell className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Notificações</h2>
              <p className="text-gray-600">Configure como e quando deseja receber alertas</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-6 mb-6 shadow-sm">
          <div className="flex items-center gap-2 mb-4 pb-3 border-b border-gray-100">
            <Mail className="w-5 h-5 text-green-600" />
            <h3 className="font-semibold text-gray-900">Notificações por Email</h3>
          </div>
          
          <div className="space-y-3">
            {Object.entries(config.email).map(([key, value]) => (
              <label key={key} className="flex items-center justify-between py-2 cursor-pointer hover:bg-gray-50 rounded-lg px-2 transition">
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
                  className="w-5 h-5 text-green-600 rounded border-gray-300 focus:ring-green-500"
                />
              </label>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-6 mb-6 shadow-sm">
          <div className="flex items-center gap-2 mb-4 pb-3 border-b border-gray-100">
            <Bell className="w-5 h-5 text-blue-600" />
            <h3 className="font-semibold text-gray-900">Notificações Push</h3>
          </div>
          
          <div className="space-y-3">
            {Object.entries(config.push).map(([key, value]) => (
              <label key={key} className="flex items-center justify-between py-2 cursor-pointer hover:bg-gray-50 rounded-lg px-2 transition">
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
                  className="w-5 h-5 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
                />
              </label>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-4 pb-3 border-b border-gray-100">
            <Clock className="w-5 h-5 text-amber-600" />
            <h3 className="font-semibold text-gray-900">Horário de Silêncio</h3>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Início</label>
              <input
                type="time"
                value={config.horario.inicio}
                onChange={(e) => setConfig({...config, horario: {...config.horario, inicio: e.target.value}})}
                className="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Fim</label>
              <input
                type="time"
                value={config.horario.fim}
                onChange={(e) => setConfig({...config, horario: {...config.horario, fim: e.target.value}})}
                className="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>
          <div className="flex gap-4 mt-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={config.horario.dias_semana} onChange={(e) => setConfig({...config, horario: {...config.horario, dias_semana: e.target.checked}})} className="w-4 h-4 text-amber-600" />
              <span className="text-sm text-gray-600">Dias de semana</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={config.horario.fins_semana} onChange={(e) => setConfig({...config, horario: {...config.horario, fins_semana: e.target.checked}})} className="w-4 h-4 text-amber-600" />
              <span className="text-sm text-gray-600">Fins de semana</span>
            </label>
          </div>
        </div>

        <div className="flex justify-end mt-6">
          <button 
            onClick={handleSave}
            className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-green-600 to-teal-600 text-white rounded-xl hover:from-green-700 hover:to-teal-700 transition-all shadow-lg"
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
// COMPONENTE: Aparencia Tab (Atualizado)
// =============================================
const AparenciaTab = ({ setShowSuccess }) => {
  const [theme, setTheme] = useState(getSavedTheme())
  const [fontSize, setFontSize] = useState(getSavedFontSize())
  const [animations, setAnimations] = useState(getSavedAnimations())

  const themes = [
    { id: 'light', name: 'Claro', gradient: 'from-white to-gray-100', icon: Sun, color: 'yellow' },
    { id: 'dark', name: 'Escuro', gradient: 'from-gray-800 to-gray-900', icon: Moon, color: 'indigo' },
    { id: 'system', name: 'Sistema', gradient: 'from-white to-gray-800', icon: Monitor, color: 'blue' },
    { id: 'ocean', name: 'Oceano', gradient: 'from-cyan-100 to-blue-300', icon: Droplet, color: 'cyan' },
    { id: 'forest', name: 'Floresta', gradient: 'from-green-100 to-emerald-300', icon: Leaf, color: 'green' },
    { id: 'sunset', name: 'Pôr do Sol', gradient: 'from-orange-100 to-rose-300', icon: Sun, color: 'orange' },
    { id: 'lavender', name: 'Lavanda', gradient: 'from-purple-100 to-pink-300', icon: Flower2, color: 'purple' },
    { id: 'midnight', name: 'Meia Noite', gradient: 'from-indigo-900 to-purple-900', icon: Moon, color: 'indigo' }
  ]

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
    <div className="p-8">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg">
              <Palette className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Aparência</h2>
              <p className="text-gray-600">Personalize a interface do sistema</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-6 mb-6 shadow-sm">
          <div className="flex items-center gap-2 mb-4 pb-3 border-b border-gray-100">
            <Palette className="w-5 h-5 text-indigo-600" />
            <h3 className="font-semibold text-gray-900">Temas</h3>
          </div>
          
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {themes.map((t) => {
              const Icon = t.icon
              const isActive = theme === t.id
              return (
                <button
                  key={t.id}
                  onClick={() => setTheme(t.id)}
                  className={`relative p-3 rounded-xl transition-all duration-200 ${
                    isActive 
                      ? `bg-gradient-to-r ${t.gradient} shadow-lg ring-2 ring-${t.color}-500` 
                      : 'border border-gray-200 hover:shadow-md'
                  }`}
                >
                  <div className={`w-full h-20 rounded-lg bg-gradient-to-r ${t.gradient} mb-2`}></div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">{t.name}</span>
                    <Icon className={`w-4 h-4 text-${t.color}-500`} />
                  </div>
                  {isActive && (
                    <div className="absolute -top-2 -right-2 w-5 h-5 bg-green-500 rounded-full flex items-center justify-center">
                      <CheckCircle className="w-3 h-3 text-white" />
                    </div>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-6 mb-6 shadow-sm">
          <div className="flex items-center gap-2 mb-4 pb-3 border-b border-gray-100">
            <Type className="w-5 h-5 text-blue-600" />
            <h3 className="font-semibold text-gray-900">Tamanho da Fonte</h3>
          </div>
          
          <div className="flex items-center gap-4">
            <span className="text-xs text-gray-500">A</span>
            <div className="flex-1 flex gap-2">
              {[
                { id: 'small', name: 'Pequeno', size: 'text-sm' },
                { id: 'medium', name: 'Médio', size: 'text-base' },
                { id: 'large', name: 'Grande', size: 'text-lg' }
              ].map((size) => (
                <button
                  key={size.id}
                  onClick={() => setFontSize(size.id)}
                  className={`flex-1 py-2.5 px-4 rounded-xl border transition-all ${
                    fontSize === size.id 
                      ? 'border-blue-600 bg-blue-50 text-blue-600 font-medium shadow-sm' 
                      : 'border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  <span className={size.size}>{size.name}</span>
                </button>
              ))}
            </div>
            <span className="text-xl text-gray-500">A</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-4 pb-3 border-b border-gray-100">
            <Sparkles className="w-5 h-5 text-amber-600" />
            <h3 className="font-semibold text-gray-900">Animações</h3>
          </div>
          
          <label className="flex items-center justify-between py-2 cursor-pointer hover:bg-gray-50 rounded-lg px-2 transition">
            <div>
              <span className="text-gray-700 font-medium">Animações e transições</span>
              <p className="text-xs text-gray-500">Ativar efeitos visuais e animações</p>
            </div>
            <input 
              type="checkbox" 
              checked={animations}
              onChange={(e) => setAnimations(e.target.checked)}
              className="w-5 h-5 text-amber-600 rounded border-gray-300 focus:ring-amber-500"
            />
          </label>
        </div>

        <div className="flex justify-end mt-6">
          <button 
            onClick={handleSave}
            className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl hover:from-indigo-700 hover:to-purple-700 transition-all shadow-lg"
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
// COMPONENTE: Faturamento Tab (Atualizado)
// =============================================
const FaturamentoTab = ({ tenant, setShowSuccess }) => {
  const planoAtual = tenant?.plano || 'trial'
  const [selectedPlan, setSelectedPlan] = useState(null)
  const [showUpgradeModal, setShowUpgradeModal] = useState(false)
  const [loading, setLoading] = useState(false)
  
  const planos = [
    { nome: 'Trial', preco: 'Grátis', periodo: '14 dias', precoValor: 0, features: ['1 unidade', 'Processamento básico', 'Suporte por email'], color: 'gray' },
    { nome: 'Basic', preco: 'R$ 297', periodo: 'mês', precoValor: 297, features: ['Até 3 unidades', 'Processamento ilimitado', 'Relatórios'], color: 'blue', popular: false },
    { nome: 'Pro', preco: 'R$ 597', periodo: 'mês', precoValor: 597, features: ['Até 10 unidades', 'Conciliação com IA', 'Suporte 24/7'], color: 'purple', popular: true },
    { nome: 'Enterprise', preco: 'Personalizado', periodo: '', precoValor: null, features: ['Unidades ilimitadas', 'SLA garantido', 'Gerente exclusivo'], color: 'amber' }
  ]

  const getColorClasses = (color) => {
    const colors = {
      gray: 'from-gray-500 to-gray-600',
      blue: 'from-blue-500 to-blue-600',
      purple: 'from-purple-500 to-purple-600',
      amber: 'from-amber-500 to-amber-600'
    }
    return colors[color] || colors.blue
  }

  const handleUpgrade = (plano) => {
    setSelectedPlan(plano)
    setShowUpgradeModal(true)
  }

  const handleConfirmUpgrade = async () => {
    setLoading(true)
    try {
      await new Promise(resolve => setTimeout(resolve, 1500))
      setShowUpgradeModal(false)
      setShowSuccess(`Plano ${selectedPlan?.nome} contratado com sucesso!`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="p-8">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-gradient-to-br from-amber-500 to-orange-600 rounded-xl flex items-center justify-center shadow-lg">
              <CreditCard className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Faturamento e Assinatura</h2>
              <p className="text-gray-600">Gerencie seu plano e histórico de pagamentos</p>
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-r from-blue-600 to-indigo-700 rounded-2xl shadow-xl p-8 mb-8 text-white">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <p className="text-blue-100 text-sm mb-1 flex items-center gap-1">
                <BadgeCheck className="w-4 h-4" />
                Plano Atual
              </p>
              <p className="text-4xl font-bold">{planoAtual.toUpperCase()}</p>
            </div>
            <div className="text-right">
              <p className="text-blue-100 text-sm mb-1">Próxima cobrança</p>
              <p className="text-xl font-semibold">15/06/2026</p>
            </div>
          </div>
          <div className="mt-6 pt-6 border-t border-white/20 flex justify-between items-center">
            <span className="text-sm text-blue-100">Status</span>
            <span className="px-3 py-1 bg-green-500/30 text-green-100 rounded-full text-sm font-medium">Ativo</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {planos.map((plano) => (
            <div key={plano.nome} className={`relative bg-white rounded-2xl shadow-lg border-2 transition-all duration-300 hover:shadow-xl ${
              planoAtual === plano.nome.toLowerCase() 
                ? 'border-blue-500 shadow-blue-100' 
                : plano.popular 
                  ? 'border-purple-400 shadow-purple-100' 
                  : 'border-gray-200'
            }`}>
              {plano.popular && (
                <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                  <span className="px-3 py-1 bg-gradient-to-r from-purple-600 to-pink-600 text-white text-xs font-bold rounded-full shadow-lg">
                    Mais Popular
                  </span>
                </div>
              )}
              <div className={`p-6 rounded-t-2xl bg-gradient-to-r ${getColorClasses(plano.color)} text-white`}>
                <h4 className="text-xl font-bold">{plano.nome}</h4>
                <div className="mt-2">
                  <span className="text-3xl font-bold">{plano.preco}</span>
                  {plano.periodo && <span className="text-sm opacity-90">/{plano.periodo}</span>}
                </div>
              </div>
              <div className="p-6">
                <ul className="space-y-3 mb-6">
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
                  className={`w-full py-3 rounded-xl font-semibold transition-all duration-200 ${
                    planoAtual === plano.nome.toLowerCase()
                      ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                      : `bg-gradient-to-r ${getColorClasses(plano.color)} text-white hover:shadow-lg transform hover:-translate-y-0.5`
                  }`}
                >
                  {planoAtual === plano.nome.toLowerCase() ? 'Plano Atual' : 'Fazer Upgrade'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {showUpgradeModal && selectedPlan && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full mx-4 p-6 animate-in zoom-in duration-300">
            <div className={`w-16 h-16 rounded-2xl bg-gradient-to-r ${getColorClasses(selectedPlan.color)} flex items-center justify-center mx-auto mb-4 shadow-lg`}>
              <Crown className="w-8 h-8 text-white" />
            </div>
            <h3 className="text-xl font-bold text-center text-gray-900 mb-2">Confirmar Upgrade</h3>
            <p className="text-gray-600 text-center mb-4">
              Contratar plano <strong className="text-blue-600">{selectedPlan.nome}</strong> por {selectedPlan.preco}/{selectedPlan.periodo || 'mês'}?
            </p>
            <div className="bg-gray-50 rounded-xl p-4 mb-6">
              <div className="flex justify-between mb-2">
                <span className="text-gray-600">Plano atual:</span>
                <span className="font-medium">{planoAtual.toUpperCase()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Novo plano:</span>
                <span className="font-medium text-blue-600">{selectedPlan.nome}</span>
              </div>
            </div>
            <div className="flex gap-3">
              <button 
                onClick={() => setShowUpgradeModal(false)} 
                className="flex-1 px-4 py-3 border border-gray-200 rounded-xl hover:bg-gray-50 transition font-medium"
              >
                Cancelar
              </button>
              <button 
                onClick={handleConfirmUpgrade} 
                disabled={loading}
                className={`flex-1 px-4 py-3 bg-gradient-to-r ${getColorClasses(selectedPlan.color)} text-white rounded-xl hover:shadow-lg transition-all font-medium disabled:opacity-50 flex items-center justify-center gap-2`}
              >
                {loading ? <Loader className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: Usuarios Tab (Atualizado)
// =============================================
const UsuariosTab = ({ setShowSuccess }) => {
  const [usuarios, setUsuarios] = useState([])
  const [loading, setLoading] = useState(true)
  const [showInviteModal, setShowInviteModal] = useState(false)
  const [inviteData, setInviteData] = useState({ email: '', role: 'usuario', nome: '' })

  useEffect(() => {
    carregarUsuarios()
  }, [])

  const carregarUsuarios = async () => {
    setLoading(true)
    const { data } = await supabase.from('profiles').select('*').order('created_at', { ascending: false })
    setUsuarios(data || [])
    setLoading(false)
  }

  const handleInvite = (e) => {
    e.preventDefault()
    setShowSuccess(`Convite enviado para ${inviteData.email}!`)
    setShowInviteModal(false)
    setInviteData({ email: '', role: 'usuario', nome: '' })
  }

  const handleRemoveUser = async (_userId) => {
    if (await swalConfirmText('Deseja remover este usuário?')) {
      setShowSuccess('Usuário removido com sucesso!')
    }
  }

  return (
    <div className="p-8">
      <div className="max-w-5xl mx-auto">
        <div className="mb-8">
          <div className="flex justify-between items-start">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-cyan-600 rounded-xl flex items-center justify-center shadow-lg">
                  <Users className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-gray-900">Usuários</h2>
                  <p className="text-gray-600">Gerencie os usuários com acesso ao sistema</p>
                </div>
              </div>
            </div>
            <button 
              onClick={() => setShowInviteModal(true)} 
              className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-xl hover:from-blue-700 hover:to-cyan-700 transition-all shadow-lg"
            >
              <UserPlus className="w-4 h-4" />
              Convidar Usuário
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left py-4 px-6 text-xs font-semibold text-gray-500 uppercase">Usuário</th>
                  <th className="text-left py-4 px-6 text-xs font-semibold text-gray-500 uppercase">Email</th>
                  <th className="text-left py-4 px-6 text-xs font-semibold text-gray-500 uppercase">Função</th>
                  <th className="text-left py-4 px-6 text-xs font-semibold text-gray-500 uppercase">Status</th>
                  <th className="text-left py-4 px-6 text-xs font-semibold text-gray-500 uppercase">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan="5" className="py-12 text-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                  </td>
                </tr>
              ) : usuarios.length === 0 ? (
                <tr>
                  <td colSpan="5" className="py-12 text-center text-gray-500">
                    <Users className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                    Nenhum usuário encontrado
                  </td>
                </tr>
              ) : (
                usuarios.map((usuario) => (
                  <tr key={usuario.id} className="hover:bg-gray-50 transition-all">
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 bg-gradient-to-br from-blue-100 to-cyan-100 rounded-full flex items-center justify-center">
                          <User className="w-4 h-4 text-blue-600" />
                        </div>
                        <span className="font-medium text-gray-900">{usuario.nome_completo || '—'}</span>
                      </div>
                    </td>
                    <td className="py-4 px-6 text-sm text-gray-600">{usuario.email}</td>
                    <td className="py-4 px-6">
                      <span className={`px-2 py-1 text-xs rounded-lg font-medium ${
                        usuario.role === 'admin_grupo' 
                          ? 'bg-purple-100 text-purple-700' 
                          : 'bg-gray-100 text-gray-700'
                      }`}>
                        {usuario.role === 'admin_grupo' ? 'Administrador' : 'Usuário'}
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <span className="flex items-center gap-1 px-2 py-1 text-xs rounded-lg bg-green-100 text-green-700 w-fit">
                        <CheckCircle className="w-3 h-3" />
                        Ativo
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <button 
                        onClick={() => handleRemoveUser(usuario.id)}
                        className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition"
                        title="Remover usuário"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          </div>
          <div className="px-6 py-3 bg-gray-50 border-t border-gray-200 text-sm text-gray-500">
            Total de {usuarios.length} usuário(s)
          </div>
        </div>
      </div>

      {/* Modal de Convite */}
      {showInviteModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full mx-4 p-6 animate-in zoom-in duration-300">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-cyan-600 rounded-xl flex items-center justify-center">
                <Mail className="w-5 h-5 text-white" />
              </div>
              <h3 className="text-xl font-bold text-gray-900">Convidar Usuário</h3>
            </div>
            
            <form onSubmit={handleInvite}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Nome Completo</label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Nome do usuário"
                      className="w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500"
                      value={inviteData.nome}
                      onChange={(e) => setInviteData({...inviteData, nome: e.target.value})}
                      required
                    />
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Email</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="email"
                      placeholder="email@exemplo.com"
                      className="w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500"
                      value={inviteData.email}
                      onChange={(e) => setInviteData({...inviteData, email: e.target.value})}
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Função</label>
                  <div className="relative">
                    <Shield className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <select 
                      className="w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 bg-white"
                      value={inviteData.role}
                      onChange={(e) => setInviteData({...inviteData, role: e.target.value})}
                    >
                      <option value="usuario">Usuário</option>
                      <option value="admin_grupo">Administrador</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex gap-3 mt-6 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  className="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl hover:bg-gray-50 transition font-medium"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-xl hover:from-blue-700 hover:to-cyan-700 transition font-medium shadow-lg"
                >
                  Enviar Convite
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: Integracoes Tab (Atualizado)
// =============================================
const IntegracoesTab = ({ setShowSuccess }) => {
  const [integracoes, setIntegracoes] = useState([
    { id: 1, nome: 'API TISS', descricao: 'Integração com padrão TISS ANS', status: true, icon: FileText, color: 'blue' },
    { id: 2, nome: 'Webhook', descricao: 'Notificações em tempo real', status: false, icon: Globe2, color: 'purple' },
    { id: 3, nome: 'Exportação Excel', descricao: 'Exportação automática de relatórios', status: true, icon: Download, color: 'green' },
    { id: 4, nome: 'Google Drive', descricao: 'Backup automático na nuvem', status: false, icon: Cloud, color: 'amber' },
    { id: 5, nome: 'E-Signature', descricao: 'Assinatura digital de documentos', status: false, icon: FileText, color: 'indigo' }
  ])

  const handleToggle = (id) => {
    setIntegracoes(integracoes.map(i => i.id === id ? {...i, status: !i.status} : i))
    setShowSuccess('Configuração atualizada!')
  }

  const getColorClasses = (color) => {
    const colors = {
      blue: 'from-blue-500 to-blue-600',
      purple: 'from-purple-500 to-purple-600',
      green: 'from-green-500 to-green-600',
      amber: 'from-amber-500 to-amber-600',
      indigo: 'from-indigo-500 to-indigo-600'
    }
    return colors[color] || colors.blue
  }

  return (
    <div className="p-8">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg">
              <Globe2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Integrações</h2>
              <p className="text-gray-600">Conecte o sistema com outras plataformas</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
          <div className="divide-y divide-gray-100">
            {integracoes.map((integracao) => {
              const Icon = integracao.icon
              return (
                <div key={integracao.id} className="p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:bg-gray-50 transition">
                  <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 bg-gradient-to-br ${getColorClasses(integracao.color)} rounded-xl flex items-center justify-center shadow-md`}>
                      <Icon className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900">{integracao.nome}</p>
                      <p className="text-sm text-gray-500">{integracao.descricao}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {integracao.status && (
                      <span className="px-2 py-1 text-xs rounded-full bg-green-100 text-green-700 flex items-center gap-1">
                        <CheckCircle className="w-3 h-3" />
                        Conectado
                      </span>
                    )}
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input 
                        type="checkbox" 
                        className="sr-only peer" 
                        checked={integracao.status} 
                        onChange={() => handleToggle(integracao.id)}
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                    </label>
                  </div>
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
    <div className="flex h-full">
      <ConfigSidebar activeTab={activeTab} setActiveTab={setActiveTab} />
      
      <main className="flex-1 overflow-y-auto bg-gray-50">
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
