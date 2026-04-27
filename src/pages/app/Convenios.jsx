import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { 
  Building2, Plus, Search, Edit, Trash2, X, Save, 
  Phone, Mail, Globe, Hash, RefreshCw, CreditCard, Loader, MapPin,
  Link2, Unlink, Check, Filter, CheckCircle, Circle
} from 'lucide-react'

// =============================================
// COMPONENTE: StatusBadge (com modo escuro)
// =============================================
const StatusBadge = ({ status }) => {
  const styles = {
    ativo: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
    inativo: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400'
  }
  const labels = {
    ativo: 'Ativo',
    inativo: 'Inativo'
  }
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${styles[status] || 'bg-gray-100 dark:bg-gray-800'}`}>
      {labels[status] || status}
    </span>
  )
}

// =============================================
// COMPONENTE: ModalAssociarUnidades (com modo escuro)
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
      .select('unidade_id, codigo_prestador')
      .eq('convenio_id', convenio.id)
    
    const associacoesMap = {}
    ;(data || []).forEach(item => {
      associacoesMap[item.unidade_id] = {
        associada: true,
        codigoPrestador: item.codigo_prestador || ''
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
        codigoPrestador: prev[unidadeId]?.codigoPrestador || ''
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
            codigo_prestador: dados.codigoPrestador || null
          })
        }
      }

      if (insercoes.length > 0) {
        const { error } = await supabase
          .from('convenios_unidades')
          .insert(insercoes)
        if (error) throw error
      }

      onSave()
      onClose()
    } catch (error) {
      console.error('Erro ao salvar associações:', error)
      alert('Erro ao salvar associações')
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
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl max-w-4xl w-full max-h-[80vh] overflow-hidden mx-4">
        <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-purple-50 to-pink-50 dark:from-gray-800 dark:to-gray-800 dark:border-gray-700">
          <div>
            <h3 className="font-bold text-gray-900 dark:text-white">Associar Unidades</h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">{convenio?.nome}</p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/50 dark:hover:bg-gray-700 rounded">
            <X className="w-5 h-5 text-gray-600 dark:text-gray-400" />
          </button>
        </div>

        <div className="p-4">
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-gray-500" />
            <input
              type="text"
              placeholder="Buscar unidade..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm bg-white dark:bg-gray-700 dark:border-gray-600 dark:text-white"
            />
          </div>

          <div className="max-h-96 overflow-y-auto border rounded-lg dark:border-gray-700">
            {unidadesFiltradas.length === 0 ? (
              <p className="text-center py-8 text-gray-500 dark:text-gray-400">Nenhuma unidade encontrada</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-gray-50 dark:bg-gray-700 sticky top-0">
                  <tr>
                    <th className="text-left py-2 px-3 text-gray-600 dark:text-gray-300">Unidade</th>
                    <th className="text-left py-2 px-3 text-gray-600 dark:text-gray-300">Localização</th>
                    <th className="text-left py-2 px-3 text-gray-600 dark:text-gray-300">Código Prestador</th>
                    <th className="text-center py-2 px-3 text-gray-600 dark:text-gray-300">Associar</th>
                  </tr>
                </thead>
                <tbody className="divide-y dark:divide-gray-700">
                  {unidadesFiltradas.map((unidade) => {
                    const dados = associacoes[unidade.id] || { associada: false, codigoPrestador: '' }
                    return (
                      <tr key={unidade.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                        <td className="py-2 px-3 font-medium dark:text-white">{unidade.nome}</td>
                        <td className="py-2 px-3 text-gray-500 dark:text-gray-400">{unidade.cidade}/{unidade.uf}</td>
                        <td className="py-2 px-3">
                          <input
                            type="text"
                            value={dados.codigoPrestador}
                            onChange={(e) => handleCodigoChange(unidade.id, e.target.value)}
                            disabled={!dados.associada}
                            placeholder="Código do prestador"
                            className={`w-40 px-2 py-1 border rounded text-sm ${
                              !dados.associada 
                                ? 'bg-gray-100 dark:bg-gray-700 text-gray-400 dark:text-gray-500 border-gray-200 dark:border-gray-600' 
                                : 'border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 dark:text-white'
                            }`}
                          />
                        </td>
                        <td className="py-2 px-3 text-center">
                          <button
                            onClick={() => handleToggleUnidade(unidade.id)}
                            className={`p-1 rounded transition ${
                              dados.associada 
                                ? 'text-green-600 bg-green-100 dark:text-green-400 dark:bg-green-900/30' 
                                : 'text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300'
                            }`}
                          >
                            {dados.associada ? <CheckCircle className="w-5 h-5" /> : <Circle className="w-5 h-5" />}
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div className="p-4 border-t bg-gray-50 dark:bg-gray-700 dark:border-gray-600 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 border rounded-lg hover:bg-white dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-600 text-sm">
            Cancelar
          </button>
          <button
            onClick={salvarAssociacoes}
            disabled={loading}
            className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 text-sm flex items-center gap-2"
          >
            {loading ? <Loader className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Salvar
          </button>
        </div>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: ModalConvenio (com modo escuro)
// =============================================
const ModalConvenio = ({ isOpen, onClose, convenio, onSave }) => {
  const { tenantAtual } = useTenant()
  const [loading, setLoading] = useState(false)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [logoPreview, setLogoPreview] = useState(null)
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
    logo_url: ''
  })

  const tipos = [
    { value: 'operadora', label: 'Operadora de Saúde' },
    { value: 'cooperativa', label: 'Cooperativa Médica' },
    { value: 'seguradora', label: 'Seguradora' },
    { value: 'autogestao', label: 'Autogestão' },
    { value: 'outro', label: 'Outro' }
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
        logo_url: convenio.logo_url || ''
      })
      setLogoPreview(convenio.logo_url || null)
    } else {
      setFormData({
        nome: '', cnpj: '', codigo_ans: '', registro_ans: '',
        tipo: 'operadora', telefone: '', email: '', site: '', status: 'ativo', logo_url: ''
      })
      setLogoPreview(null)
    }
  }, [convenio])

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
      const fileName = `${tenantAtual.id}/convenios/${Date.now()}.${fileExt}`
      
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
        nome: formData.nome,
        cnpj: formData.cnpj || null,
        codigo_ans: formData.codigo_ans || null,
        registro_ans: formData.registro_ans || null,
        tipo: formData.tipo,
        status: formData.status,
        tenant_id: tenantAtual.id,
        updated_at: new Date()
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
      } else {
        data.created_at = new Date()
        const { error } = await supabase
          .from('convenios')
          .insert(data)
        if (error) throw error
      }
      
      onSave()
      onClose()
    } catch (error) {
      console.error('Erro ao salvar:', error)
      alert('Erro ao salvar convênio')
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl max-w-2xl w-full max-h-[85vh] overflow-hidden mx-4">
        <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-purple-50 to-pink-50 dark:from-gray-800 dark:to-gray-800 dark:border-gray-700">
          <h2 className="font-bold text-gray-900 dark:text-white">
            {convenio ? 'Editar Convênio' : 'Novo Convênio'}
          </h2>
          <button onClick={onClose} className="p-1.5 hover:bg-white/50 dark:hover:bg-gray-700 rounded">
            <X className="w-5 h-5 text-gray-600 dark:text-gray-400" />
          </button>
        </div>
        
        <form onSubmit={handleSubmit} className="p-4 overflow-y-auto max-h-[calc(85vh-120px)]">
          <div className="space-y-4">
            {/* Logo */}
            <div className="flex items-center gap-4 p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
              <div className="relative">
                {logoPreview ? (
                  <img 
                    src={logoPreview} 
                    alt="Logo" 
                    className="w-20 h-20 rounded-lg object-cover border dark:border-gray-600"
                  />
                ) : (
                  <div className="w-20 h-20 bg-gray-200 dark:bg-gray-600 rounded-lg flex items-center justify-center border dark:border-gray-500">
                    <CreditCard className="w-10 h-10 text-gray-400 dark:text-gray-500" />
                  </div>
                )}
                {uploadingLogo && (
                  <div className="absolute inset-0 bg-white/80 dark:bg-gray-800/80 rounded-lg flex items-center justify-center">
                    <Loader className="w-6 h-6 animate-spin text-purple-600 dark:text-purple-400" />
                  </div>
                )}
              </div>
              <div className="flex-1">
                <p className="font-medium text-sm mb-1 dark:text-white">Logo do Convênio</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">PNG, JPG ou SVG • Até 2MB</p>
                <div className="flex gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="hidden"
                    id="logo-upload-convenio"
                  />
                  <label
                    htmlFor="logo-upload-convenio"
                    className="px-3 py-1.5 bg-purple-600 text-white rounded-lg text-xs cursor-pointer hover:bg-purple-700"
                  >
                    {logoPreview ? 'Alterar Logo' : 'Upload Logo'}
                  </label>
                  {logoPreview && (
                    <button
                      type="button"
                      onClick={handleRemoverLogo}
                      className="px-3 py-1.5 border border-red-300 text-red-600 rounded-lg text-xs hover:bg-red-50 dark:border-red-700 dark:text-red-400 dark:hover:bg-red-900/30"
                    >
                      Remover
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-medium mb-1 dark:text-gray-300">Nome do Convênio *</label>
                <div className="relative">
                  <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-gray-500" />
                  <input
                    type="text"
                    value={formData.nome}
                    onChange={(e) => setFormData({...formData, nome: e.target.value})}
                    className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm bg-white dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                    required
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-xs font-medium mb-1 dark:text-gray-300">CNPJ</label>
                <div className="relative">
                  <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-gray-500" />
                  <input
                    type="text"
                    value={formData.cnpj}
                    onChange={(e) => setFormData({...formData, cnpj: e.target.value})}
                    className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm bg-white dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                    placeholder="00.000.000/0000-00"
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-xs font-medium mb-1 dark:text-gray-300">Tipo</label>
                <select
                  value={formData.tipo}
                  onChange={(e) => setFormData({...formData, tipo: e.target.value})}
                  className="w-full px-3 py-2 border rounded-lg text-sm bg-white dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                >
                  {tipos.map(t => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
              
              <div>
                <label className="block text-xs font-medium mb-1 dark:text-gray-300">Código ANS</label>
                <input
                  type="text"
                  value={formData.codigo_ans}
                  onChange={(e) => setFormData({...formData, codigo_ans: e.target.value})}
                  className="w-full px-3 py-2 border rounded-lg text-sm bg-white dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  maxLength={6}
                />
              </div>
              
              <div>
                <label className="block text-xs font-medium mb-1 dark:text-gray-300">Registro ANS</label>
                <input
                  type="text"
                  value={formData.registro_ans}
                  onChange={(e) => setFormData({...formData, registro_ans: e.target.value})}
                  className="w-full px-3 py-2 border rounded-lg text-sm bg-white dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                />
              </div>
            </div>

            <div className="border-t dark:border-gray-700 pt-4">
              <h3 className="font-medium text-sm mb-3 flex items-center gap-2 dark:text-white">
                <Phone className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                Contato
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1 dark:text-gray-300">Telefone</label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-gray-500" />
                    <input
                      type="text"
                      value={formData.telefone}
                      onChange={(e) => setFormData({...formData, telefone: e.target.value})}
                      className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm bg-white dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1 dark:text-gray-300">Email</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-gray-500" />
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({...formData, email: e.target.value})}
                      className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm bg-white dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                    />
                  </div>
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium mb-1 dark:text-gray-300">Site</label>
                  <div className="relative">
                    <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-gray-500" />
                    <input
                      type="url"
                      value={formData.site}
                      onChange={(e) => setFormData({...formData, site: e.target.value})}
                      className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm bg-white dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                      placeholder="https://"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="border-t dark:border-gray-700 pt-4">
              <label className="block text-xs font-medium mb-1 dark:text-gray-300">Status</label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({...formData, status: e.target.value})}
                className="w-full md:w-48 px-3 py-2 border rounded-lg text-sm bg-white dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              >
                <option value="ativo">Ativo</option>
                <option value="inativo">Inativo</option>
              </select>
            </div>
          </div>
        </form>
        
        <div className="p-4 border-t bg-gray-50 dark:bg-gray-700 dark:border-gray-600 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 border rounded-lg hover:bg-white dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-600 text-sm">
            Cancelar
          </button>
          <button 
            onClick={handleSubmit}
            disabled={loading}
            className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 text-sm flex items-center gap-2"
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
// COMPONENTE PRINCIPAL (com modo escuro)
// =============================================
export default function Convenios() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [loading, setLoading] = useState(true)
  const [convenios, setConvenios] = useState([])
  const [filteredConvenios, setFilteredConvenios] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('todas')
  const [modalOpen, setModalOpen] = useState(false)
  const [modalAssociarOpen, setModalAssociarOpen] = useState(false)
  const [convenioSelecionado, setConvenioSelecionado] = useState(null)
  const [stats, setStats] = useState({ total: 0, ativos: 0, inativos: 0 })
  const [associacoes, setAssociacoes] = useState({})

  useEffect(() => {
    if (tenantAtual?.id) carregarConvenios()
  }, [tenantAtual, unidadeAtual])

  useEffect(() => {
    filtrarConvenios()
  }, [searchTerm, statusFilter, convenios])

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
        c.codigo_ans?.includes(searchTerm)
      )
    }
    
    if (statusFilter !== 'todas') {
      filtered = filtered.filter(c => c.status === statusFilter)
    }
    
    setFilteredConvenios(filtered)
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
    if (!confirm('Tem certeza que deseja excluir este convênio?')) return
    
    try {
      await supabase.from('convenios_unidades').delete().eq('convenio_id', id)
      const { error } = await supabase.from('convenios').delete().eq('id', id)
      if (error) throw error
      carregarConvenios()
    } catch (error) {
      alert('Erro ao excluir convênio')
    }
  }

  const statusOptions = [
    { value: 'todas', label: 'Todos' },
    { value: 'ativo', label: 'Ativos' },
    { value: 'inativo', label: 'Inativos' }
  ]

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50 dark:bg-gray-900">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-purple-600"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <div className="bg-white dark:bg-gray-800 border-b dark:border-gray-700 px-4 py-3">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-purple-600 dark:text-purple-400" />
              Convênios
            </h1>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              {unidadeAtual ? `Filtrando por: ${unidadeAtual.nome}` : 'Todas as unidades'}
            </p>
          </div>
          <button
            onClick={() => { setConvenioSelecionado(null); setModalOpen(true) }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 text-white rounded-lg hover:bg-purple-700 text-sm"
          >
            <Plus className="w-4 h-4" /> Novo Convênio
          </button>
        </div>
      </div>

      <div className="p-4">
        {/* Stats */}
        <div className="grid grid-cols-3 gap-3 mb-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg border dark:border-gray-700 p-3">
            <p className="text-xs text-gray-500 dark:text-gray-400">Total de Convênios</p>
            <p className="text-xl font-bold dark:text-white">{stats.total}</p>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-lg border dark:border-gray-700 p-3">
            <p className="text-xs text-gray-500 dark:text-gray-400">Ativos</p>
            <p className="text-xl font-bold text-green-600 dark:text-green-400">{stats.ativos}</p>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-lg border dark:border-gray-700 p-3">
            <p className="text-xs text-gray-500 dark:text-gray-400">Inativos</p>
            <p className="text-xl font-bold text-gray-600 dark:text-gray-400">{stats.inativos}</p>
          </div>
        </div>

        {/* Filtros */}
        <div className="bg-white dark:bg-gray-800 rounded-lg border dark:border-gray-700 p-3 mb-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[250px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-gray-500" />
              <input
                type="text"
                placeholder="Buscar por nome, CNPJ ou código ANS..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 border rounded-lg text-sm bg-white dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 border rounded-lg text-sm bg-white dark:bg-gray-700 dark:border-gray-600 dark:text-white"
            >
              {statusOptions.map(o => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
            <button onClick={carregarConvenios} className="p-2 border rounded-lg hover:bg-gray-50 dark:border-gray-600 dark:hover:bg-gray-700">
              <RefreshCw className="w-4 h-4 dark:text-gray-400" />
            </button>
          </div>
        </div>

        {/* Grid de Convênios */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredConvenios.length === 0 ? (
            <div className="col-span-full bg-white dark:bg-gray-800 rounded-lg border dark:border-gray-700 p-8 text-center">
              <CreditCard className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
              <p className="text-gray-500 dark:text-gray-400">
                {unidadeAtual 
                  ? `Nenhum convênio associado à unidade ${unidadeAtual.nome}` 
                  : 'Nenhum convênio encontrado'}
              </p>
              <button
                onClick={() => { setConvenioSelecionado(null); setModalOpen(true) }}
                className="mt-3 text-purple-600 hover:text-purple-700 dark:text-purple-400 dark:hover:text-purple-300 text-sm"
              >
                + Adicionar novo convênio
              </button>
            </div>
          ) : (
            filteredConvenios.map((convenio) => (
              <div key={convenio.id} className="bg-white dark:bg-gray-800 rounded-lg border dark:border-gray-700 p-4 hover:shadow-md transition">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    {convenio.logo_url ? (
                      <img 
                        src={convenio.logo_url} 
                        alt={convenio.nome} 
                        className="w-10 h-10 rounded-lg object-cover"
                      />
                    ) : (
                      <div className="p-2 bg-purple-100 dark:bg-purple-900/30 rounded-lg">
                        <CreditCard className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                      </div>
                    )}
                    <div>
                      <h3 className="font-medium dark:text-white">{convenio.nome}</h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400">{convenio.tipo}</p>
                    </div>
                  </div>
                  <StatusBadge status={convenio.status} />
                </div>
                
                <div className="space-y-1.5 text-sm">
                  {convenio.cnpj && (
                    <p className="text-gray-600 dark:text-gray-400 flex items-center gap-1">
                      <Hash className="w-3.5 h-3.5" /> {convenio.cnpj}
                    </p>
                  )}
                  {convenio.codigo_ans && (
                    <p className="text-gray-600 dark:text-gray-400 flex items-center gap-1">
                      <CreditCard className="w-3.5 h-3.5" /> ANS: {convenio.codigo_ans}
                    </p>
                  )}
                  {convenio.telefone && (
                    <p className="text-gray-600 dark:text-gray-400 flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5" /> {convenio.telefone}
                    </p>
                  )}
                  
                  {/* CÓDIGO PRESTADOR */}
                  {unidadeAtual && associacoes[convenio.id]?.codigo_prestador && (
                    <p className="text-xs text-blue-600 dark:text-blue-400 flex items-center gap-1 mt-1">
                      <Hash className="w-3 h-3" /> 
                      Código Prestador: {associacoes[convenio.id].codigo_prestador}
                    </p>
                  )}
                </div>
                
                <div className="flex justify-end gap-1 mt-3 pt-3 border-t dark:border-gray-700">
                  <button
                    onClick={() => handleAssociar(convenio)}
                    className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 dark:text-gray-400 dark:hover:text-blue-400 dark:hover:bg-blue-900/30 rounded"
                    title="Associar Unidades"
                  >
                    <Link2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleEdit(convenio)}
                    className="p-1.5 text-gray-500 hover:text-purple-600 hover:bg-purple-50 dark:text-gray-400 dark:hover:text-purple-400 dark:hover:bg-purple-900/30 rounded"
                    title="Editar"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(convenio.id)}
                    className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 dark:text-gray-400 dark:hover:text-red-400 dark:hover:bg-red-900/30 rounded"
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
    </div>
  )
}
