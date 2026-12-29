import { swalConfirmText, swalInfo } from '../../lib/swal'
import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { applyTheme, getSavedTheme, getSavedFontSize, applyFontSize, getSavedAnimations, applyAnimations } from '../../lib/theme'
import { Mail, Phone, Save, Lock, Globe, Camera, CheckCircle, AlertCircle, X, MapPin, Hash, AtSign, Smartphone, Globe2, Award, Upload, Eye, EyeOff, Shield, Moon, Sun, Plus, Edit, Trash2, Search, Filter, DollarSign, LogOut, PieChart, Database, Download, Printer, FileSpreadsheet, RefreshCw, Copy, Clipboard, Link, ExternalLink, Bookmark, Layers, Grid, List, Menu, ChevronLeft, ChevronRight, ChevronUp, ChevronDown, ArrowLeft, ArrowRight, ArrowUp, ArrowDown, Minus, Check, AlertTriangle, Info, Target, Zap, Wifi, Volume2, Mic, Headphones, Monitor, Tablet, Watch, Speaker, MessageSquare, Folder, File, Share2, UserPlus, UserMinus, UserCheck, UserX, UserCog, Building, Image } from 'lucide-react'
import { EmpresasIcon as Building2, PerfilIcon as User, NotificacaoIcon as Bell, PacienteIcon as Users, AssinaturasIcon as CreditCard, ConfiguracaoSistemaIcon as Settings, AjudaIcon as HelpCircle, ReceitaSaasIcon as TrendingUp, RelatoriosSaasIcon as BarChart3, LimitesIcon as Activity, DocumentoClinicoIcon as FileText, ProntuarioClinicoIcon as BookOpen } from '../../components/layout/MedSyncCoreIcons'

// =============================================
// FUNÇÃO PARA BUSCAR ENDEREÇO POR CEP
// =============================================
const buscarEnderecoPorCEP = async (cep, setFormData, formData, setLoadingCEP) => {
  const cepLimpo = cep.replace(/\D/g, '')
  
  if (cepLimpo.length !== 8) {
    return
  }
  
  setLoadingCEP(true)
  
  try {
    const response = await fetch(`https://viacep.com.br/ws/${cepLimpo}/json/`)
    const data = await response.json()
    
    if (!data.erro) {
      setFormData({
        ...formData,
        endereco: `${data.logradouro}${data.complemento ? `, ${data.complemento}` : ''}`,
        bairro: data.bairro,
        cidade: data.localidade,
        uf: data.uf,
        cep: data.cep
      })
    }
  } catch (error) {
    console.error('Erro ao buscar CEP:', error)
  } finally {
    setLoadingCEP(false)
  }
}

// =============================================
// COMPONENTE: Sidebar de Configurações do Sistema
// =============================================
const ConfigSidebar = ({ activeTab, setActiveTab }) => {
  const menuSections = [
    {
      title: 'Empresa',
      items: [
        { id: 'empresa', label: 'Informações', icon: Building2, description: 'Dados da empresa' },
        { id: 'unidades', label: 'Unidades', icon: MapPin, description: 'Gerenciar unidades' },
        { id: 'convenios', label: 'Convênios', icon: Building2, description: 'Gerenciar convênios' },
      ]
    },
    {
      title: 'Usuário',
      items: [
        { id: 'perfil', label: 'Meu Perfil', icon: User, description: 'Seus dados pessoais' },
        { id: 'usuarios', label: 'Usuários', icon: Users, description: 'Gerenciar usuários' },
        { id: 'seguranca', label: 'Segurança', icon: Lock, description: 'Senha e autenticação' },
      ]
    },
    {
      title: 'Preferências',
      items: [
        { id: 'notificacoes', label: 'Notificações', icon: Bell, description: 'Alertas e emails' },
        { id: 'aparencia', label: 'Aparência', icon: Globe, description: 'Tema e layout' },
        { id: 'integracoes', label: 'Integrações', icon: Globe2, description: 'APIs e conexões' },
      ]
    }
  ]

  return (
    <div className="w-72 bg-white border-r h-full overflow-y-auto flex-shrink-0">
      <div className="p-4">
        <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
          Configurações do Sistema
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
                    data-manual-id={`config-tab-${item.id}`}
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
// COMPONENTE: Empresa Tab (COM BUSCA DE CEP)
// =============================================
const EmpresaTab = ({ tenant, onSave, loading, setShowSuccess }) => {
  const [formData, setFormData] = useState({
    nome: '',
    cnpj: '',
    email_administrativo: '',
    telefone: '',
    website: '',
    endereco: '',
    bairro: '',
    cidade: '',
    uf: '',
    cep: '',
    pais: 'Brasil'
  })
  const [error, setError] = useState('')
  const [logo, setLogo] = useState(null)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [loadingCEP, setLoadingCEP] = useState(false)

  useEffect(() => {
    if (tenant) {
      setFormData({
        nome: tenant.nome || '',
        cnpj: tenant.cnpj || '',
        email_administrativo: tenant.email_administrativo || '',
        telefone: tenant.telefone || '',
        website: tenant.configuracoes?.website || '',
        endereco: tenant.configuracoes?.endereco || '',
        bairro: tenant.configuracoes?.bairro || '',
        cidade: tenant.configuracoes?.cidade || '',
        uf: tenant.configuracoes?.uf || '',
        cep: tenant.configuracoes?.cep || '',
        pais: tenant.configuracoes?.pais || 'Brasil'
      })
      if (tenant.configuracoes?.logo_url) {
        setLogo(tenant.configuracoes.logo_url)
      }
    }
  }, [tenant])

  const handleLogoUpload = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    
    if (!file.type.startsWith('image/')) {
      void swalInfo('Aviso', 'Selecione uma imagem válida')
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
      
      const { error: uploadError } = await supabase.storage.from('logos').upload(fileName, file, { 
        cacheControl: '3600',
        upsert: true 
      })
      
      if (uploadError) throw uploadError
      
      const { data: { publicUrl } } = supabase.storage.from('logos').getPublicUrl(fileName)
      
      setLogo(publicUrl)
      
      await supabase
        .from('tenants')
        .update({
          configuracoes: {
            ...tenant.configuracoes,
            logo_url: publicUrl
          },
          updated_at: new Date()
        })
        .eq('id', tenant.id)
      
      setShowSuccess('Logo atualizada com sucesso!')
      
    } catch (error) {
      console.error('Erro ao fazer upload:', error)
      void swalInfo('Aviso', 'Erro ao enviar logo')
    } finally {
      setUploadingLogo(false)
    }
  }

  const handleCepBlur = async () => {
    if (formData.cep) {
      await buscarEnderecoPorCEP(formData.cep, setFormData, formData, setLoadingCEP)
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
            bairro: formData.bairro,
            cidade: formData.cidade,
            uf: formData.uf,
            cep: formData.cep,
            pais: formData.pais,
            logo_url: logo
          },
          updated_at: new Date()
        })
        .eq('id', tenant.id)

      if (error) throw error

      setShowSuccess('Configurações salvas com sucesso!')
      if (onSave) onSave()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="p-6">
      <div className="max-w-4xl">
        <h2 className="text-xl font-semibold text-gray-900 mb-1">Informações da Empresa</h2>
        <p className="text-gray-600 mb-6">Atualize os dados principais da sua empresa</p>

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
                  <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} disabled={uploadingLogo} />
                </label>
              </div>
              <div>
                <p className="font-medium text-gray-900">Logo da Empresa</p>
                <p className="text-sm text-gray-500">PNG, JPG ou SVG • Até 2MB</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Nome da Empresa *</label>
              <div className="relative">
                <Building2 className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input type="text" className="w-full pl-10 pr-3 py-2.5 border rounded-lg" value={formData.nome} onChange={(e) => setFormData({...formData, nome: e.target.value})} required />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">CNPJ</label>
              <div className="relative">
                <Hash className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input type="text" className="w-full pl-10 pr-3 py-2.5 border rounded-lg" placeholder="00.000.000/0000-00" value={formData.cnpj} onChange={(e) => setFormData({...formData, cnpj: e.target.value})} />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email Administrativo *</label>
              <div className="relative">
                <AtSign className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input type="email" className="w-full pl-10 pr-3 py-2.5 border rounded-lg" value={formData.email_administrativo} onChange={(e) => setFormData({...formData, email_administrativo: e.target.value})} required />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Telefone</label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input type="tel" className="w-full pl-10 pr-3 py-2.5 border rounded-lg" placeholder="(00) 00000-0000" value={formData.telefone} onChange={(e) => setFormData({...formData, telefone: e.target.value})} />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Website</label>
              <div className="relative">
                <Globe2 className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input type="url" className="w-full pl-10 pr-3 py-2.5 border rounded-lg" placeholder="https://www..." value={formData.website} onChange={(e) => setFormData({...formData, website: e.target.value})} />
              </div>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t">
            <h3 className="font-medium text-gray-900 mb-4 flex items-center gap-2">
              <MapPin className="w-5 h-5 text-gray-500" />
              Endereço
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">CEP</label>
                <div className="relative">
                  <input 
                    type="text" 
                    className="w-full px-3 py-2.5 border rounded-lg" 
                    placeholder="00000-000" 
                    value={formData.cep} 
                    onChange={(e) => setFormData({...formData, cep: e.target.value})}
                    onBlur={handleCepBlur}
                  />
                  {loadingCEP && (
                    <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                    </div>
                  )}
                </div>
                <p className="text-xs text-gray-500 mt-1">Digite o CEP para buscar automaticamente</p>
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Endereço</label>
                <input type="text" className="w-full px-3 py-2.5 border rounded-lg" placeholder="Rua, Avenida, etc." value={formData.endereco} onChange={(e) => setFormData({...formData, endereco: e.target.value})} />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Bairro</label>
                <input type="text" className="w-full px-3 py-2.5 border rounded-lg" value={formData.bairro} onChange={(e) => setFormData({...formData, bairro: e.target.value})} />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Cidade</label>
                <input type="text" className="w-full px-3 py-2.5 border rounded-lg" value={formData.cidade} onChange={(e) => setFormData({...formData, cidade: e.target.value})} />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">UF</label>
                <select className="w-full px-3 py-2.5 border rounded-lg" value={formData.uf} onChange={(e) => setFormData({...formData, uf: e.target.value})}>
                  <option value="">Selecione</option>
                  <option value="SP">São Paulo</option>
                  <option value="RJ">Rio de Janeiro</option>
                  <option value="MG">Minas Gerais</option>
                  <option value="RS">Rio Grande do Sul</option>
                  <option value="PR">Paraná</option>
                  <option value="SC">Santa Catarina</option>
                  <option value="BA">Bahia</option>
                  <option value="DF">Distrito Federal</option>
                  <option value="GO">Goiás</option>
                  <option value="PE">Pernambuco</option>
                  <option value="CE">Ceará</option>
                  <option value="ES">Espírito Santo</option>
                  <option value="MS">Mato Grosso do Sul</option>
                  <option value="MT">Mato Grosso</option>
                  <option value="PA">Pará</option>
                  <option value="AM">Amazonas</option>
                  <option value="RN">Rio Grande do Norte</option>
                  <option value="PB">Paraíba</option>
                  <option value="SE">Sergipe</option>
                  <option value="AL">Alagoas</option>
                  <option value="PI">Piauí</option>
                  <option value="MA">Maranhão</option>
                  <option value="TO">Tocantins</option>
                  <option value="AC">Acre</option>
                  <option value="AP">Amapá</option>
                  <option value="RO">Rondônia</option>
                  <option value="RR">Roraima</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">País</label>
                <input type="text" className="w-full px-3 py-2.5 border rounded-lg" value={formData.pais} onChange={(e) => setFormData({...formData, pais: e.target.value})} />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 mt-8 pt-6 border-t">
            <button data-manual-id="config-empresa-salvar" type="submit" disabled={loading} className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">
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
// COMPONENTE: Unidades Tab (COM BUSCA DE CEP)
// =============================================
const UnidadesTab = ({ tenant, setShowSuccess }) => {
  const [unidades, setUnidades] = useState([])
  const [_loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editando, setEditando] = useState(null)
  const [loadingCEP, setLoadingCEP] = useState(false)
  const [formData, setFormData] = useState({ 
    nome: '', 
    cidade: '', 
    uf: '', 
    endereco: '', 
    bairro: '',
    cep: '', 
    telefone: '', 
    email: '', 
    status: 'ativo' 
  })

  useEffect(() => {
    carregarUnidades()
  }, [tenant])

  const carregarUnidades = async () => {
    const { data } = await supabase.from('unidades').select('*').eq('tenant_id', tenant?.id).order('nome')
    setUnidades(data || [])
    setLoading(false)
  }

  const handleCepBlur = async () => {
    if (formData.cep) {
      setLoadingCEP(true)
      try {
        const response = await fetch(`https://viacep.com.br/ws/${formData.cep.replace(/\D/g, '')}/json/`)
        const data = await response.json()
        
        if (!data.erro) {
          setFormData({
            ...formData,
            endereco: `${data.logradouro}${data.complemento ? `, ${data.complemento}` : ''}`,
            bairro: data.bairro,
            cidade: data.localidade,
            uf: data.uf
          })
        }
      } catch (error) {
        console.error('Erro ao buscar CEP:', error)
      } finally {
        setLoadingCEP(false)
      }
    }
  }

  const handleSalvar = async (e) => {
    e.preventDefault()
    try {
      if (editando) {
        await supabase.from('unidades').update(formData).eq('id', editando)
        setShowSuccess('Unidade atualizada!')
      } else {
        await supabase.from('unidades').insert({ ...formData, tenant_id: tenant?.id })
        setShowSuccess('Unidade criada!')
      }
      setShowModal(false)
      setEditando(null)
      setFormData({ nome: '', cidade: '', uf: '', endereco: '', bairro: '', cep: '', telefone: '', email: '', status: 'ativo' })
      carregarUnidades()
    } catch (error) {
      void swalInfo('Aviso', 'Erro ao salvar')
    }
  }

  const handleExcluir = async (id) => {
    if (await swalConfirmText('Excluir esta unidade?')) {
      await supabase.from('unidades').delete().eq('id', id)
      setShowSuccess('Unidade excluída!')
      carregarUnidades()
    }
  }

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-xl font-semibold text-gray-900 mb-1">Unidades</h2>
          <p className="text-gray-600">Gerencie as unidades da empresa</p>
        </div>
        <button onClick={() => { setEditando(null); setFormData({ nome: '', cidade: '', uf: '', endereco: '', bairro: '', cep: '', telefone: '', email: '', status: 'ativo' }); setShowModal(true) }} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
          <Plus className="w-4 h-4 inline mr-2" /> Nova Unidade
        </button>
      </div>

      <div className="bg-white rounded-lg border overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Nome</th>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Cidade/UF</th>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Telefone</th>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Status</th>
              <th className="text-center py-3 px-4 text-sm font-medium text-gray-500">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {unidades.map((unidade) => (
              <tr key={unidade.id} className="hover:bg-gray-50">
                <td className="py-3 px-4 text-sm font-medium">{unidade.nome}</td>
                <td className="py-3 px-4 text-sm">{unidade.cidade}/{unidade.uf}</td>
                <td className="py-3 px-4 text-sm">{unidade.telefone || '-'}</td>
                <td className="py-3 px-4">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${unidade.status === 'ativo' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                    {unidade.status}
                  </span>
                </td>
                <td className="py-3 px-4 text-center">
                  <button onClick={() => { setEditando(unidade.id); setFormData(unidade); setShowModal(true) }} className="text-blue-600 hover:text-blue-700 mr-2">
                    <Edit className="w-4 h-4 inline" />
                  </button>
                  <button onClick={() => handleExcluir(unidade.id)} className="text-red-600 hover:text-red-700">
                    <Trash2 className="w-4 h-4 inline" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <h3 className="text-xl font-bold mb-4">{editando ? 'Editar Unidade' : 'Nova Unidade'}</h3>
            <form onSubmit={handleSalvar} className="space-y-4">
              <input type="text" placeholder="Nome *" className="w-full px-3 py-2 border rounded-lg" value={formData.nome} onChange={(e) => setFormData({...formData, nome: e.target.value})} required />
              
              <div>
                <input type="text" placeholder="CEP" className="w-full px-3 py-2 border rounded-lg" value={formData.cep} onChange={(e) => setFormData({...formData, cep: e.target.value})} onBlur={handleCepBlur} />
                {loadingCEP && <div className="text-xs text-gray-500 mt-1">Buscando endereço...</div>}
              </div>
              
              <input type="text" placeholder="Endereço" className="w-full px-3 py-2 border rounded-lg" value={formData.endereco} onChange={(e) => setFormData({...formData, endereco: e.target.value})} />
              <input type="text" placeholder="Bairro" className="w-full px-3 py-2 border rounded-lg" value={formData.bairro} onChange={(e) => setFormData({...formData, bairro: e.target.value})} />
              
              <div className="grid grid-cols-2 gap-3">
                <input type="text" placeholder="Cidade" className="px-3 py-2 border rounded-lg" value={formData.cidade} onChange={(e) => setFormData({...formData, cidade: e.target.value})} />
                <input type="text" placeholder="UF" className="px-3 py-2 border rounded-lg" value={formData.uf} onChange={(e) => setFormData({...formData, uf: e.target.value})} />
              </div>
              
              <input type="text" placeholder="Telefone" className="w-full px-3 py-2 border rounded-lg" value={formData.telefone} onChange={(e) => setFormData({...formData, telefone: e.target.value})} />
              <input type="email" placeholder="Email" className="w-full px-3 py-2 border rounded-lg" value={formData.email} onChange={(e) => setFormData({...formData, email: e.target.value})} />
              
              <select className="w-full px-3 py-2 border rounded-lg" value={formData.status} onChange={(e) => setFormData({...formData, status: e.target.value})}>
                <option value="ativo">Ativo</option>
                <option value="inativo">Inativo</option>
              </select>
              
              <div className="flex gap-3">
                <button type="submit" className="flex-1 bg-blue-600 text-white py-2 rounded-lg">Salvar</button>
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 border py-2 rounded-lg">Cancelar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: Convenios Tab
// =============================================
const ConveniosTab = ({ tenant, setShowSuccess }) => {
  const [convenios, setConvenios] = useState([])
  const [_loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editando, setEditando] = useState(null)
  const [formData, setFormData] = useState({ nome: '', codigo: '', registro_ans: '', status: 'ativo' })

  useEffect(() => {
    carregarConvenios()
  }, [tenant])

  const carregarConvenios = async () => {
    const { data } = await supabase.from('convenios').select('*').eq('tenant_id', tenant?.id).order('nome')
    setConvenios(data || [])
    setLoading(false)
  }

  const handleSalvar = async (e) => {
    e.preventDefault()
    try {
      if (editando) {
        await supabase.from('convenios').update(formData).eq('id', editando)
        setShowSuccess('Convênio atualizado!')
      } else {
        await supabase.from('convenios').insert({ ...formData, tenant_id: tenant?.id })
        setShowSuccess('Convênio criado!')
      }
      setShowModal(false)
      setEditando(null)
      setFormData({ nome: '', codigo: '', registro_ans: '', status: 'ativo' })
      carregarConvenios()
    } catch (error) {
      void swalInfo('Aviso', 'Erro ao salvar')
    }
  }

  const handleExcluir = async (id) => {
    if (await swalConfirmText('Excluir este convênio?')) {
      await supabase.from('convenios').delete().eq('id', id)
      setShowSuccess('Convênio excluído!')
      carregarConvenios()
    }
  }

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-xl font-semibold text-gray-900 mb-1">Convênios</h2>
          <p className="text-gray-600">Gerencie os convênios/operadoras</p>
        </div>
        <button onClick={() => { setEditando(null); setFormData({ nome: '', codigo: '', registro_ans: '', status: 'ativo' }); setShowModal(true) }} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
          <Plus className="w-4 h-4 inline mr-2" /> Novo Convênio
        </button>
      </div>

      <div className="bg-white rounded-lg border overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Nome</th>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Código</th>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Registro ANS</th>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Status</th>
              <th className="text-center py-3 px-4 text-sm font-medium text-gray-500">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {convenios.map((conv) => (
              <tr key={conv.id} className="hover:bg-gray-50">
                <td className="py-3 px-4 text-sm font-medium">{conv.nome}</td>
                <td className="py-3 px-4 text-sm">{conv.codigo || '-'}</td>
                <td className="py-3 px-4 text-sm">{conv.registro_ans || '-'}</td>
                <td className="py-3 px-4">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${conv.status === 'ativo' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                    {conv.status}
                  </span>
                </td>
                <td className="py-3 px-4 text-center">
                  <button onClick={() => { setEditando(conv.id); setFormData(conv); setShowModal(true) }} className="text-blue-600 hover:text-blue-700 mr-2">
                    <Edit className="w-4 h-4 inline" />
                  </button>
                  <button onClick={() => handleExcluir(conv.id)} className="text-red-600 hover:text-red-700">
                    <Trash2 className="w-4 h-4 inline" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <h3 className="text-xl font-bold mb-4">{editando ? 'Editar Convênio' : 'Novo Convênio'}</h3>
            <form onSubmit={handleSalvar} className="space-y-4">
              <input type="text" placeholder="Nome *" className="w-full px-3 py-2 border rounded-lg" value={formData.nome} onChange={(e) => setFormData({...formData, nome: e.target.value})} required />
              <input type="text" placeholder="Código" className="w-full px-3 py-2 border rounded-lg" value={formData.codigo} onChange={(e) => setFormData({...formData, codigo: e.target.value})} />
              <input type="text" placeholder="Registro ANS" className="w-full px-3 py-2 border rounded-lg" value={formData.registro_ans} onChange={(e) => setFormData({...formData, registro_ans: e.target.value})} />
              <select className="w-full px-3 py-2 border rounded-lg" value={formData.status} onChange={(e) => setFormData({...formData, status: e.target.value})}>
                <option value="ativo">Ativo</option>
                <option value="inativo">Inativo</option>
              </select>
              <div className="flex gap-3">
                <button type="submit" className="flex-1 bg-blue-600 text-white py-2 rounded-lg">Salvar</button>
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 border py-2 rounded-lg">Cancelar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: Perfil Tab (COM BASE64)
// =============================================
const PerfilTab = ({ profile, setShowSuccess, refreshProfile }) => {
  const [formData, setFormData] = useState({ 
    nome_completo: '', 
    cargo: '', 
    telefone: '', 
    bio: '' 
  })
  const [loading, setLoading] = useState(false)
  const [avatar, setAvatar] = useState(null)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)

  useEffect(() => {
    if (profile) {
      setFormData({
        nome_completo: profile.nome_completo || '',
        cargo: profile.cargo || '',
        telefone: profile.telefone || '',
        bio: profile.bio || ''
      })
      if (profile.avatar_url) {
        setAvatar(profile.avatar_url)
      }
    }
  }, [profile])

  // Converter arquivo para Base64
  const convertToBase64 = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.readAsDataURL(file)
      reader.onload = () => resolve(reader.result)
      reader.onerror = (error) => reject(error)
    })
  }

  const handleAvatarUpload = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    
    if (!file.type.startsWith('image/')) {
      void swalInfo('Aviso', 'Selecione uma imagem válida')
      return
    }
    
    if (file.size > 2 * 1024 * 1024) {
      void swalInfo('Aviso', 'A imagem deve ter no máximo 2MB')
      return
    }
    
    setUploadingAvatar(true)
    
    try {
      // Converter para Base64
      const base64 = await convertToBase64(file)
      
      // Salvar no estado (para preview)
      setAvatar(base64)
      
      // Salvar no banco de dados
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ 
          avatar_url: base64,
          updated_at: new Date()
        })
        .eq('id', profile.id)
      
      if (updateError) throw updateError
      
      await refreshProfile?.()
      setShowSuccess('Foto de perfil atualizada com sucesso!')
      
    } catch (error) {
      console.error('Erro ao fazer upload:', error)
      void swalInfo('Aviso', 'Erro ao enviar foto: ' + error.message)
    } finally {
      setUploadingAvatar(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ 
          nome_completo: formData.nome_completo,
          cargo: formData.cargo,
          telefone: formData.telefone,
          bio: formData.bio,
          updated_at: new Date()
        })
        .eq('id', profile.id)

      if (error) throw error
      
      await refreshProfile?.()
      setShowSuccess('Perfil atualizado com sucesso!')
    } catch (error) {
      console.error('Erro ao atualizar perfil:', error)
      void swalInfo('Aviso', 'Erro ao atualizar perfil: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="p-6">
      <div className="max-w-4xl">
        <h2 className="text-xl font-semibold text-gray-900 mb-1">Meu Perfil</h2>
        <p className="text-gray-600 mb-6">Gerencie suas informações pessoais</p>

        <form onSubmit={handleSubmit}>
          {/* Avatar Section */}
          <div className="mb-8 p-6 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
            <div className="flex items-center gap-6">
              <div className="relative">
                {avatar ? (
                  <img 
                    src={avatar} 
                    alt="Avatar" 
                    className="w-24 h-24 rounded-full object-cover border-2 border-blue-500"
                  />
                ) : (
                  <div className="w-24 h-24 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full flex items-center justify-center">
                    <User className="w-10 h-10 text-white" />
                  </div>
                )}
                {uploadingAvatar && (
                  <div className="absolute inset-0 bg-white/80 rounded-full flex items-center justify-center">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                  </div>
                )}
                <label className="absolute -bottom-2 -right-2 p-2 bg-blue-600 rounded-full cursor-pointer hover:bg-blue-700 shadow-md transition">
                  <Camera className="w-4 h-4 text-white" />
                  <input 
                    type="file" 
                    accept="image/*" 
                    className="hidden" 
                    onChange={handleAvatarUpload} 
                    disabled={uploadingAvatar} 
                  />
                </label>
              </div>
              <div>
                <p className="font-medium text-gray-900">Foto de Perfil</p>
                <p className="text-sm text-gray-500">PNG, JPG ou SVG • Até 2MB</p>
                <p className="text-xs text-gray-400 mt-1">Clique no ícone da câmera para alterar</p>
              </div>
            </div>
          </div>

          {/* Form Fields */}
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nome Completo</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input 
                  type="text" 
                  className="w-full pl-10 pr-3 py-2.5 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500" 
                  value={formData.nome_completo} 
                  onChange={(e) => setFormData({...formData, nome_completo: e.target.value})} 
                  required 
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input 
                  type="email" 
                  className="w-full pl-10 pr-3 py-2.5 border rounded-lg bg-gray-50" 
                  value={profile?.email || ''} 
                  disabled 
                />
              </div>
              <p className="text-xs text-gray-500 mt-1">O email não pode ser alterado</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Cargo</label>
              <div className="relative">
                <Award className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input 
                  type="text" 
                  className="w-full pl-10 pr-3 py-2.5 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500" 
                  placeholder="Ex: Diretor Financeiro" 
                  value={formData.cargo} 
                  onChange={(e) => setFormData({...formData, cargo: e.target.value})} 
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Telefone</label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input 
                  type="tel" 
                  className="w-full pl-10 pr-3 py-2.5 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500" 
                  placeholder="(00) 00000-0000" 
                  value={formData.telefone} 
                  onChange={(e) => setFormData({...formData, telefone: e.target.value})} 
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Biografia</label>
              <textarea 
                rows={3} 
                className="w-full px-3 py-2.5 border rounded-lg resize-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500" 
                placeholder="Conte um pouco sobre você..." 
                value={formData.bio} 
                onChange={(e) => setFormData({...formData, bio: e.target.value})} 
              />
            </div>
          </div>

          <div className="flex justify-end mt-8 pt-6 border-t">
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
// COMPONENTE: Usuarios Tab (ATUALIZADO)
// =============================================
const UsuariosTab = ({ tenant, setShowSuccess }) => {
  const [usuarios, setUsuarios] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editando, setEditando] = useState(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterRole, setFilterRole] = useState('todos')
  const [filterStatus, setFilterStatus] = useState('todos')
  const [formData, setFormData] = useState({
    email: '',
    nome_completo: '',
    cargo: '',
    telefone: '',
    role: 'usuario',
    status: 'ativo',
    avatar_url: ''
  })
  const [senha, setSenha] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [processingAvatar, setProcessingAvatar] = useState(false)

  const prepareAvatar = async (file) => {
    if (!file) return ''
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      throw new Error('Use uma foto JPG, PNG ou WebP.')
    }
    if (file.size > 2 * 1024 * 1024) {
      throw new Error('A foto deve ter no máximo 2 MB.')
    }

    const imageUrl = URL.createObjectURL(file)
    try {
      const image = await new Promise((resolve, reject) => {
        const img = new Image()
        img.onload = () => resolve(img)
        img.onerror = () => reject(new Error('Não foi possível processar a foto selecionada.'))
        img.src = imageUrl
      })

      const maxSize = 512
      const scale = Math.min(1, maxSize / Math.max(image.width, image.height))
      const width = Math.max(1, Math.round(image.width * scale))
      const height = Math.max(1, Math.round(image.height * scale))
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext('2d')
      context.drawImage(image, 0, 0, width, height)
      return canvas.toDataURL('image/jpeg', 0.84)
    } finally {
      URL.revokeObjectURL(imageUrl)
    }
  }

  const handleUserAvatarUpload = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    setProcessingAvatar(true)
    try {
      const avatarUrl = await prepareAvatar(file)
      setFormData((current) => ({ ...current, avatar_url: avatarUrl }))
    } catch (error) {
      void swalInfo('Aviso', error?.message || 'Erro ao processar a foto.')
    } finally {
      setProcessingAvatar(false)
      event.target.value = ''
    }
  }

  const invokeAdminUser = async (functionName, body) => {
    const { data, error } = await supabase.functions.invoke(functionName, { body })

    if (error) {
      let message = error?.message || `Falha ao executar ${functionName}.`
      const response = error?.context

      if (response && typeof response.clone === 'function') {
        try {
          const payload = await response.clone().json()
          message = payload?.error || payload?.message || message
        } catch {
          try {
            const responseText = await response.clone().text()
            if (responseText) message = responseText
          } catch {
            // Mantém a mensagem original quando o corpo da resposta não puder ser lido.
          }
        }
      }

      if (/already.*registered|already exists|user.*already/i.test(message)) {
        message = 'Já existe um usuário com este email.'
      }

      throw new Error(message)
    }

    if (!data?.success) throw new Error(data?.error || `Falha ao executar ${functionName}.`)
    return data
  }

  useEffect(() => {
    carregarUsuarios()
  }, [tenant])

  const carregarUsuarios = async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('tenant_id', tenant?.id)
        .order('created_at', { ascending: false })

      if (error) throw error
      setUsuarios(data || [])
    } catch (error) {
      console.error('Erro ao carregar usuários:', error)
      void swalInfo('Aviso', 'Erro ao carregar usuários')
    } finally {
      setLoading(false)
    }
  }

  const handleSalvar = async (e) => {
    e.preventDefault()
    setLoading(true)

    try {
      if (editando) {
        await invokeAdminUser('update-user', {
          user_id: editando,
          nome_completo: formData.nome_completo,
          cargo: formData.cargo,
          telefone: formData.telefone,
          avatar_url: formData.avatar_url,
          role: formData.role,
          status: formData.status
        })
        setShowSuccess('Usuário atualizado com segurança!')
      } else {
        const normalizedEmail = formData.email.trim().toLowerCase()
        const duplicateInTenant = usuarios.some(
          (usuario) => String(usuario.email || '').trim().toLowerCase() === normalizedEmail
        )

        if (duplicateInTenant) {
          throw new Error('Já existe um usuário com este email nesta organização.')
        }

        const resultado = await invokeAdminUser('create-user', {
          email: normalizedEmail,
          password: senha,
          nome_completo: formData.nome_completo,
          cargo: formData.cargo,
          telefone: formData.telefone,
          avatar_url: formData.avatar_url,
          role: formData.role
        })
        if (formData.status === 'inativo' && resultado?.user_id) {
          await invokeAdminUser('update-user', { user_id: resultado.user_id, status: 'inativo' })
        }
        setShowSuccess('Usuário criado com segurança!')
      }

      setShowModal(false)
      setEditando(null)
      resetForm()
      await carregarUsuarios()
    } catch (error) {
      console.error('Erro ao salvar usuário:', error)
      void swalInfo('Aviso', 'Erro ao salvar usuário: ' + (error?.message || 'Falha desconhecida'))
    } finally {
      setLoading(false)
    }
  }

  const resetForm = () => {
    setFormData({
      email: '',
      nome_completo: '',
      cargo: '',
      telefone: '',
      role: 'usuario',
      status: 'ativo',
      avatar_url: ''
    })
    setSenha('')
    setProcessingAvatar(false)
  }

  const handleEditar = (usuario) => {
    setEditando(usuario.id)
    setFormData({
      email: usuario.email,
      nome_completo: usuario.nome_completo || '',
      cargo: usuario.cargo || '',
      telefone: usuario.telefone || '',
      role: usuario.role || 'usuario',
      status: usuario.status || 'ativo',
      avatar_url: usuario.avatar_url || ''
    })
    setShowModal(true)
  }

  const handleExcluir = async (id) => {
    if (!await swalConfirmText('Tem certeza que deseja excluir este usuário?')) return
    try {
      await invokeAdminUser('delete-user', { user_id: id })
      setShowSuccess('Usuário excluído com segurança!')
      await carregarUsuarios()
    } catch (error) {
      console.error('Erro ao excluir usuário:', error)
      void swalInfo('Aviso', 'Erro ao excluir usuário: ' + (error?.message || 'Falha desconhecida'))
    }
  }

  const handleAlterarStatus = async (id, statusAtual) => {
    const novoStatus = statusAtual === 'ativo' ? 'inativo' : 'ativo'
    try {
      await invokeAdminUser('update-user', { user_id: id, status: novoStatus })
      setShowSuccess(`Usuário ${novoStatus === 'ativo' ? 'ativado' : 'inativado'} com segurança!`)
      await carregarUsuarios()
    } catch (error) {
      console.error('Erro ao alterar status:', error)
      void swalInfo('Aviso', 'Erro ao alterar status do usuário: ' + (error?.message || 'Falha desconhecida'))
    }
  }

  const usuariosFiltrados = usuarios.filter(usuario => {
    const matchSearch = searchTerm === '' || 
      usuario.nome_completo?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      usuario.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      usuario.cargo?.toLowerCase().includes(searchTerm.toLowerCase())
    
    const matchRole = filterRole === 'todos' || usuario.role === filterRole
    const matchStatus = filterStatus === 'todos' || usuario.status === filterStatus
    
    return matchSearch && matchRole && matchStatus
  })

  const stats = {
    total: usuarios.length,
    ativos: usuarios.filter(u => u.status === 'ativo').length,
    inativos: usuarios.filter(u => u.status === 'inativo').length,
    admins: usuarios.filter(u => u.role === 'admin_grupo').length,
    usuarios: usuarios.filter(u => u.role === 'usuario').length
  }

  const getRoleBadge = (role) => {
    if (role === 'admin_grupo') {
      return <span className="px-2 py-1 text-xs rounded-full bg-purple-100 text-purple-700">Administrador</span>
    }
    return <span className="px-2 py-1 text-xs rounded-full bg-gray-100 text-gray-700">Usuário</span>
  }

  return (
    <div className="p-6">
      <div className="max-w-6xl">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h2 className="text-xl font-semibold text-gray-900 mb-1 flex items-center gap-2">
              <Users className="w-5 h-5 text-blue-600" />
              Usuários
            </h2>
            <p className="text-gray-600">Gerencie os usuários com acesso ao sistema</p>
          </div>
          <button onClick={() => { setEditando(null); resetForm(); setShowModal(true) }} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
            <Plus className="w-4 h-4" />
            Novo Usuário
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-lg border p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500">Total</p>
                <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
              </div>
              <Users className="w-8 h-8 text-blue-400" />
            </div>
          </div>
          <div className="bg-white rounded-lg border p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500">Ativos</p>
                <p className="text-2xl font-bold text-green-600">{stats.ativos}</p>
              </div>
              <CheckCircle className="w-8 h-8 text-green-400" />
            </div>
          </div>
          <div className="bg-white rounded-lg border p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500">Administradores</p>
                <p className="text-2xl font-bold text-purple-600">{stats.admins}</p>
              </div>
              <Shield className="w-8 h-8 text-purple-400" />
            </div>
          </div>
          <div className="bg-white rounded-lg border p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500">Inativos</p>
                <p className="text-2xl font-bold text-red-600">{stats.inativos}</p>
              </div>
              <UserX className="w-8 h-8 text-red-400" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg border p-4 mb-6">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Buscar por nome, email ou cargo..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
              />
            </div>
            <select
              value={filterRole}
              onChange={(e) => setFilterRole(e.target.value)}
              className="px-3 py-2 border rounded-lg text-sm"
            >
              <option value="todos">Todas as funções</option>
              <option value="admin_grupo">Administradores</option>
              <option value="usuario">Usuários</option>
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-3 py-2 border rounded-lg text-sm"
            >
              <option value="todos">Todos os status</option>
              <option value="ativo">Ativos</option>
              <option value="inativo">Inativos</option>
            </select>
            <button onClick={carregarUsuarios} className="p-2 border rounded-lg hover:bg-gray-50" title="Atualizar">
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="bg-white rounded-lg border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Usuário</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Email</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Cargo</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Função</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Status</th>
                  <th className="text-center py-3 px-4 text-sm font-medium text-gray-500">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {loading ? (
                  <tr><td colSpan="6" className="py-12 text-center text-gray-500">Carregando...</td></tr>
                ) : usuariosFiltrados.length === 0 ? (
                  <tr><td colSpan="6" className="py-12 text-center text-gray-500">Nenhum usuário encontrado</td></tr>
                ) : (
                  usuariosFiltrados.map((usuario) => (
                    <tr key={usuario.id} className="hover:bg-gray-50">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="relative w-9 h-9 overflow-hidden bg-gradient-to-br from-blue-500 to-blue-600 rounded-full flex items-center justify-center ring-2 ring-white shadow-sm">
                            <User className="w-4 h-4 text-white" />
                            {usuario.avatar_url && (
                              <img
                                src={usuario.avatar_url}
                                alt={`Foto de ${usuario.nome_completo || usuario.email || 'usuário'}`}
                                className="absolute inset-0 h-full w-full object-cover"
                                loading="lazy"
                                onError={(event) => { event.currentTarget.style.display = 'none' }}
                              />
                            )}
                          </div>
                          <span className="font-medium">{usuario.nome_completo || '—'}</span>
                        </div>
                       </td>
                      <td className="py-3 px-4 text-sm">{usuario.email}</td>
                      <td className="py-3 px-4 text-sm">{usuario.cargo || '—'}</td>
                      <td className="py-3 px-4">{getRoleBadge(usuario.role)}</td>
                      <td className="py-3 px-4">
                        <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${
                          usuario.status === 'ativo' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                        }`}>
                          {usuario.status === 'ativo' ? <CheckCircle className="w-3 h-3" /> : <X className="w-3 h-3" />}
                          {usuario.status === 'ativo' ? 'Ativo' : 'Inativo'}
                        </span>
                       </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center gap-2">
                          <button onClick={() => handleEditar(usuario)} className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded" title="Editar">
                            <Edit className="w-4 h-4" />
                          </button>
                          <button onClick={() => handleAlterarStatus(usuario.id, usuario.status)} className="p-1.5 text-gray-500 hover:text-yellow-600 hover:bg-yellow-50 rounded" title={usuario.status === 'ativo' ? 'Inativar' : 'Ativar'}>
                            {usuario.status === 'ativo' ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                          </button>
                          <button onClick={() => handleExcluir(usuario.id)} className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded" title="Excluir">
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
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4">
          <div className="max-h-[calc(100dvh-1rem)] w-full overflow-y-auto rounded-xl bg-white shadow-2xl sm:max-w-md">
            <div className="flex items-center justify-between p-4 border-b">
              <h3 className="text-xl font-bold">{editando ? 'Editar Usuário' : 'Novo Usuário'}</h3>
              <button onClick={() => setShowModal(false)} className="p-1 hover:bg-gray-100 rounded">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSalvar} className="p-6 space-y-4">
              <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-gray-200 bg-gray-50 p-4">
                <div className="relative h-24 w-24 overflow-hidden rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 shadow-sm ring-4 ring-white">
                  <div className="flex h-full w-full items-center justify-center">
                    <User className="h-9 w-9 text-white" />
                  </div>
                  {formData.avatar_url && (
                    <img
                      src={formData.avatar_url}
                      alt="Foto do usuário"
                      className="absolute inset-0 h-full w-full object-cover"
                      onError={(event) => { event.currentTarget.style.display = 'none' }}
                    />
                  )}
                  {processingAvatar && (
                    <div className="absolute inset-0 flex items-center justify-center bg-white/75">
                      <RefreshCw className="h-6 w-6 animate-spin text-blue-600" />
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700">
                    <Camera className="h-4 w-4" />
                    {formData.avatar_url ? 'Trocar foto' : 'Adicionar foto'}
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleUserAvatarUpload} disabled={processingAvatar} />
                  </label>
                  {formData.avatar_url && (
                    <button type="button" onClick={() => setFormData((current) => ({ ...current, avatar_url: '' }))} className="rounded-lg border px-3 py-2 text-sm text-gray-600 hover:bg-white">
                      Remover
                    </button>
                  )}
                </div>
                <p className="text-center text-xs text-gray-500">JPG, PNG ou WebP • até 2 MB. A foto aparecerá na sidebar e na lista de usuários.</p>
              </div>
              {!editando && (
                <div>
                  <label className="block text-sm font-medium mb-1">Email *</label>
                  <input type="email" autoComplete="off" spellCheck={false} className="w-full px-3 py-2 border rounded-lg" value={formData.email} onChange={(e) => setFormData({...formData, email: e.target.value})} required />
                </div>
              )}
              <div>
                <label className="block text-sm font-medium mb-1">Nome Completo *</label>
                <input type="text" className="w-full px-3 py-2 border rounded-lg" value={formData.nome_completo} onChange={(e) => setFormData({...formData, nome_completo: e.target.value})} required />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Cargo</label>
                <input type="text" className="w-full px-3 py-2 border rounded-lg" value={formData.cargo} onChange={(e) => setFormData({...formData, cargo: e.target.value})} />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Telefone</label>
                <input type="tel" className="w-full px-3 py-2 border rounded-lg" value={formData.telefone} onChange={(e) => setFormData({...formData, telefone: e.target.value})} />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Função</label>
                <select className="w-full px-3 py-2 border rounded-lg" value={formData.role} onChange={(e) => setFormData({...formData, role: e.target.value})}>
                  <option value="usuario">Usuário</option>
                  <option value="admin_grupo">Administrador</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Status</label>
                <select className="w-full px-3 py-2 border rounded-lg" value={formData.status} onChange={(e) => setFormData({...formData, status: e.target.value})}>
                  <option value="ativo">Ativo</option>
                  <option value="inativo">Inativo</option>
                </select>
              </div>
              {!editando && (
                <div>
                  <label className="block text-sm font-medium mb-1">Senha *</label>
                  <div className="relative">
                    <input type={showPassword ? "text" : "password"} minLength={8} autoComplete="new-password" className="w-full px-3 py-2 border rounded-lg" value={senha} onChange={(e) => setSenha(e.target.value)} required />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 transform -translate-y-1/2">
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}
              <div className="flex gap-3">
                <button type="submit" className="flex-1 bg-blue-600 text-white py-2 rounded-lg">Salvar</button>
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 border py-2 rounded-lg">Cancelar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

// =============================================
// COMPONENTE: Seguranca Tab
// =============================================
const SegurancaTab = ({ setShowSuccess }) => {
  const [novaSenha, setNovaSenha] = useState('')
  const [confirmarSenha, setConfirmarSenha] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    
    if (novaSenha !== confirmarSenha) {
      setError('As senhas não coincidem')
      return
    }

    if (novaSenha.length < 8) {
      setError('A senha deve ter pelo menos 8 caracteres')
      return
    }

    setLoading(true)
    try {
      await supabase.auth.updateUser({ password: novaSenha })
      setShowSuccess('Senha alterada com sucesso!')
      setNovaSenha('')
      setConfirmarSenha('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="p-6">
      <div className="max-w-4xl">
        <h2 className="text-xl font-semibold text-gray-900 mb-1">Segurança</h2>
        <p className="text-gray-600 mb-6">Gerencie sua senha e autenticação</p>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-3 text-red-700">
            <AlertCircle className="w-5 h-5" />
            {error}
          </div>
        )}

        <div className="bg-white rounded-lg border p-6">
          <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Lock className="w-5 h-5" />
            Alterar Senha
          </h3>
          
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nova Senha</label>
              <div className="relative">
                <input type={showPassword ? "text" : "password"} className="w-full pl-10 pr-10 py-2.5 border rounded-lg" value={novaSenha} onChange={(e) => setNovaSenha(e.target.value)} required />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 transform -translate-y-1/2">
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Confirmar Nova Senha</label>
              <input type={showPassword ? "text" : "password"} className="w-full px-3 py-2.5 border rounded-lg" value={confirmarSenha} onChange={(e) => setConfirmarSenha(e.target.value)} required />
            </div>

            <div className="flex justify-end">
              <button type="submit" disabled={loading} className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">
                <Save className="w-4 h-4" />
                {loading ? 'Alterando...' : 'Alterar Senha'}
              </button>
            </div>
          </form>
        </div>

        <div className="bg-white rounded-lg border p-6 mt-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-gray-900 mb-1 flex items-center gap-2">
                <Shield className="w-5 h-5" />
                Autenticação de Dois Fatores (2FA)
              </h3>
              <p className="text-sm text-gray-600">Adicione uma camada extra de segurança à sua conta</p>
            </div>
            <div className="w-11 h-6 bg-gray-200 rounded-full"></div>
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
      glosa_identificada: true,
      relatorio_mensal: true,
      fatura_disponivel: true
    },
    push: {
      conciliacao_concluida: false,
      glosa_identificada: true
    }
  })

  const handleSave = () => setShowSuccess('Preferências salvas!')

  return (
    <div className="p-6">
      <div className="max-w-4xl">
        <h2 className="text-xl font-semibold text-gray-900 mb-1">Notificações</h2>
        <p className="text-gray-600 mb-6">Configure como deseja receber alertas</p>

        <div className="bg-white rounded-lg border p-6 mb-6">
          <div className="flex items-center gap-2 mb-4">
            <Mail className="w-5 h-5 text-blue-600" />
            <h3 className="font-semibold text-gray-900">Notificações por Email</h3>
          </div>
          <div className="space-y-3">
            {Object.entries(config.email).map(([key, value]) => (
              <label key={key} className="flex items-center justify-between py-2">
                <span className="text-gray-700">{key.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}</span>
                <input type="checkbox" checked={value} onChange={(e) => setConfig({...config, email: {...config.email, [key]: e.target.checked}})} className="w-4 h-4 text-blue-600 rounded" />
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
                <span className="text-gray-700">{key.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}</span>
                <input type="checkbox" checked={value} onChange={(e) => setConfig({...config, push: {...config.push, [key]: e.target.checked}})} className="w-4 h-4 text-blue-600 rounded" />
              </label>
            ))}
          </div>
        </div>

        <div className="flex justify-end">
          <button onClick={handleSave} className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
            <Save className="w-4 h-4" /> Salvar Preferências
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
    setShowSuccess('Aparência salva!')
  }

  return (
    <div className="p-6">
      <div className="max-w-4xl">
        <h2 className="text-xl font-semibold text-gray-900 mb-1">Aparência</h2>
        <p className="text-gray-600 mb-6">Personalize a interface do sistema</p>

        <div className="bg-white rounded-lg border p-6">
          <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Moon className="w-5 h-5" />
            Tema
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button onClick={() => setTheme('light')} className={`p-4 border-2 rounded-lg ${theme === 'light' ? 'border-blue-600 bg-blue-50' : 'border-gray-200'}`}>
              <div className="w-full h-24 bg-white border rounded-lg mb-3"></div>
              <p className="font-medium">Claro</p>
            </button>
            <button onClick={() => setTheme('dark')} className={`p-4 border-2 rounded-lg ${theme === 'dark' ? 'border-blue-600 bg-blue-50' : 'border-gray-200'}`}>
              <div className="w-full h-24 bg-gray-800 border rounded-lg mb-3"></div>
              <p className="font-medium">Escuro</p>
            </button>
            <button onClick={() => setTheme('system')} className={`p-4 border-2 rounded-lg ${theme === 'system' ? 'border-blue-600 bg-blue-50' : 'border-gray-200'}`}>
              <div className="w-full h-24 bg-gradient-to-r from-white to-gray-800 border rounded-lg mb-3"></div>
              <p className="font-medium">Sistema</p>
            </button>
            <button onClick={() => setTheme('ocean')} className={`p-4 border-2 rounded-lg ${theme === 'ocean' ? 'border-blue-600 bg-blue-50' : 'border-gray-200'}`}>
              <div className="w-full h-24 bg-gradient-to-r from-cyan-100 to-blue-300 border rounded-lg mb-3"></div>
              <p className="font-medium">Oceano</p>
            </button>
            <button onClick={() => setTheme('forest')} className={`p-4 border-2 rounded-lg ${theme === 'forest' ? 'border-blue-600 bg-blue-50' : 'border-gray-200'}`}>
              <div className="w-full h-24 bg-gradient-to-r from-green-100 to-emerald-300 border rounded-lg mb-3"></div>
              <p className="font-medium">Floresta</p>
            </button>
            <button onClick={() => setTheme('high_contrast')} className={`p-4 border-2 rounded-lg ${theme === 'high_contrast' ? 'border-blue-600 bg-blue-50' : 'border-gray-200'}`}>
              <div className="w-full h-24 bg-gradient-to-r from-black to-yellow-400 border rounded-lg mb-3"></div>
              <p className="font-medium">Alto contraste</p>
            </button>
          </div>
        </div>

        <div className="bg-white rounded-lg border p-6 mt-6">
          <h3 className="font-semibold text-gray-900 mb-4">Personalização</h3>
          <div className="space-y-5">
            <div>
              <p className="text-sm text-gray-600 mb-2">Tamanho da fonte</p>
              <div className="grid grid-cols-3 gap-2">
                {['small', 'medium', 'large'].map((size) => (
                  <button
                    key={size}
                    onClick={() => setFontSize(size)}
                    className={`py-2 px-3 rounded-lg border text-sm ${fontSize === size ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-gray-200'}`}
                  >
                    {size === 'small' ? 'Pequena' : size === 'medium' ? 'Média' : 'Grande'}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between">
              <span className="text-sm text-gray-700">Animações e transições</span>
              <input
                type="checkbox"
                checked={animations}
                onChange={(e) => setAnimations(e.target.checked)}
                className="w-4 h-4 text-blue-600 rounded"
              />
            </label>
          </div>
        </div>

        <div className="flex justify-end mt-6">
          <button onClick={handleSave} className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
            <Save className="w-4 h-4" /> Salvar Aparência
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: Integrações
// =============================================
const IntegracoesTab = ({ onNavigate }) => {
  const integrationLinks = [
    {
      title: 'Configuração de operadoras TISS',
      description: 'Credenciais, certificados, URLs dos serviços, versão TISS e escopo por unidade.',
      action: 'Abrir configuração TISS',
      path: '/configuracoes/integracao',
      icon: Globe2,
    },
    {
      title: 'Retornos TISS',
      description: 'Consultar retornos e protocolos recebidos das operadoras.',
      action: 'Consultar retornos',
      path: '/integracoes/tiss/retornos',
      icon: FileText,
    },
    {
      title: 'Automação TISS',
      description: 'Acompanhar e configurar os fluxos automatizados disponíveis para o produto.',
      action: 'Abrir automação',
      path: '/integracoes/tiss/automacao',
      icon: RefreshCw,
    },
  ]

  return (
    <div className="p-6">
      <div className="max-w-4xl">
        <h2 className="text-xl font-semibold text-gray-900 mb-1">Integrações</h2>
        <p className="text-gray-600 mb-6">
          Acesse as telas que administram as integrações reais. Não há interruptores locais simulando o estado de uma integração.
        </p>

        <div className="space-y-4">
          {integrationLinks.map(({ title, description, action, path, icon: Icon }) => (
            <section key={path} className="bg-white rounded-xl border p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="rounded-lg bg-blue-50 p-2 text-blue-700"><Icon className="w-5 h-5" /></div>
                <div>
                  <h3 className="font-semibold text-gray-900">{title}</h3>
                  <p className="mt-1 text-sm leading-5 text-gray-600">{description}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate(path)}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-blue-200 px-4 py-2.5 text-sm font-semibold text-blue-700 transition hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {action}
                <ExternalLink className="h-4 w-4" />
              </button>
            </section>
          ))}
        </div>

        <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          O acesso a cada tela continua sujeito às permissões e funcionalidades contratadas da organização.
        </p>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE PRINCIPAL
// =============================================
export default function ConfiguracoesSistema() {
  const { profile, refreshProfile } = useAuth()
  const { tenantAtual } = useTenant()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState(() => new URLSearchParams(window.location.search).get('aba') === 'usuarios' ? 'usuarios' : 'empresa')
  const [loading, _setLoading] = useState(false)
  const [showSuccess, setShowSuccess] = useState('')

  return (
    <div className="flex flex-1">
      <ConfigSidebar activeTab={activeTab} setActiveTab={setActiveTab} />
      
      <main data-manual-id="config-conteudo" className="flex-1 overflow-y-auto">
        {activeTab === 'empresa' && <EmpresaTab tenant={tenantAtual} loading={loading} setShowSuccess={setShowSuccess} />}
        {activeTab === 'unidades' && <UnidadesTab tenant={tenantAtual} setShowSuccess={setShowSuccess} />}
        {activeTab === 'convenios' && <ConveniosTab tenant={tenantAtual} setShowSuccess={setShowSuccess} />}
        {activeTab === 'perfil' && <PerfilTab profile={profile} refreshProfile={refreshProfile} setShowSuccess={setShowSuccess} />}
        {activeTab === 'usuarios' && <UsuariosTab tenant={tenantAtual} setShowSuccess={setShowSuccess} />}
        {activeTab === 'seguranca' && <SegurancaTab setShowSuccess={setShowSuccess} />}
        {activeTab === 'notificacoes' && <NotificacoesTab setShowSuccess={setShowSuccess} />}
        {activeTab === 'aparencia' && <AparenciaTab setShowSuccess={setShowSuccess} />}
        {activeTab === 'integracoes' && <IntegracoesTab onNavigate={navigate} />}
      </main>

      {showSuccess && <SuccessAlert message={showSuccess} onClose={() => setShowSuccess('')} />}
    </div>
  )
}
