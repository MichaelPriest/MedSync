import { swalConfirmText, swalInfo } from '../../lib/swal'
import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase/client'
import { abrirAnexoPrivado } from '../../services/anexosService'
import { Save, Paperclip, Eye, Trash2, Plus, ChevronDown, ChevronRight, Image, File, ArrowLeft, CheckCircle, X, Hash } from 'lucide-react'
import { FinanceiroClinicoIcon as DollarSign, AgendaClinicaIcon as Calendar, DocumentoClinicoIcon as FileText, UnidadeClinicaIcon as Building2, ImportarDemonstrativoIcon as Upload } from '../../components/layout/MedSyncCoreIcons'
import { GuiaFaturamentoIcon as FileCode, ConvenioCardIcon as CreditCard } from '../../components/layout/MedSyncTissIcons'

const parseValorMonetario = (valor) => {
  if (valor === null || valor === undefined || valor === '') return 0
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : 0
  let texto = String(valor).trim().replace(/R\$\s?/g, '').replace(/\s/g, '')
  if (texto.includes(',')) {
    texto = texto.replace(/\./g, '').replace(',', '.')
  } else {
    const partes = texto.split('.')
    if (partes.length > 2 || (partes.length === 2 && partes[1].length === 3)) texto = texto.replace(/\./g, '')
  }
  const numero = Number(texto)
  return Number.isFinite(numero) ? numero : 0
}

// Componentes de Anexo (mantidos iguais)
const UploadAnexo = ({ conciliacaoId, categoria, onUploaded, tenantId, readOnly = false }) => {
  const [uploading, setUploading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [descricao, setDescricao] = useState('')
  const handleFileSelect = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    setUploading(true)
    try {
      const fileName = `${tenantId}/${categoria}/${Date.now()}_${file.name}`
      const { error } = await supabase.storage.from('anexos').upload(fileName, file)
      if (error) throw error
      const { data: { publicUrl } } = supabase.storage.from('anexos').getPublicUrl(fileName)
      await supabase.from('anexos').insert({ tenant_id: tenantId, conciliacao_id: conciliacaoId, categoria, nome: file.name, descricao, url: publicUrl, tipo: file.type, tamanho: file.size })
      setDescricao(''); setShowForm(false); onUploaded()
    } catch (error) { void swalInfo('Aviso', 'Erro ao enviar arquivo') } finally { setUploading(false) }
  }
  return (
    <div>
      {readOnly ? (
        <p className="text-xs text-gray-400">Edição bloqueada. Clique em “Editar” para alterar.</p>
      ) : !showForm ? (
        <button onClick={() => setShowForm(true)} className="flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-700">
          <Plus className="w-3.5 h-3.5" /> Adicionar anexo
        </button>
      ) : (
        <div className="border rounded-lg p-3 bg-gray-50">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium">Novo Anexo</span>
            <button onClick={() => setShowForm(false)}><X className="w-3.5 h-3.5 text-gray-400" /></button>
          </div>
          <input type="text" placeholder="Descrição" value={descricao} onChange={(e) => setDescricao(e.target.value)} className="w-full px-2.5 py-1.5 border rounded-lg mb-2 text-xs" />
          <div className="flex items-center gap-2">
            <input type="file" onChange={handleFileSelect} className="hidden" id={`upload-pag-${Date.now()}`} />
            <label htmlFor={`upload-pag-${Date.now()}`} className="flex-1 px-3 py-1.5 border-2 border-dashed border-gray-300 rounded-lg text-center cursor-pointer text-xs">
              <Upload className="w-3.5 h-3.5 inline mr-1" /> {uploading ? 'Enviando...' : 'Selecionar'}
            </label>
          </div>
        </div>
      )}
    </div>
  )
}

const SecaoAnexos = ({ titulo, categoria, anexos, conciliacaoId, tenantId, onRefresh, readOnly = false }) => {
  const [expanded, setExpanded] = useState(true)
  const anexosFiltrados = anexos.filter(a => a.categoria === categoria)
  return (
    <div className="border rounded-lg overflow-hidden bg-white">
      <button onClick={() => setExpanded(!expanded)} className="w-full flex items-center justify-between px-4 py-2.5 bg-gray-50 hover:bg-gray-100">
        <div className="flex items-center gap-2"><Paperclip className="w-4 h-4 text-gray-500" /><span className="font-medium text-sm">{titulo}</span>{anexosFiltrados.length > 0 && <span className="px-1.5 py-0.5 bg-blue-100 text-blue-700 text-xs rounded-full">{anexosFiltrados.length}</span>}</div>
        {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
      </button>
      {expanded && (
        <div className="p-4">
          {anexosFiltrados.length === 0 ? (
            <div className="text-center py-6"><Paperclip className="w-8 h-8 text-gray-300 mx-auto mb-2" /><p className="text-sm text-gray-500">Nenhum anexo</p></div>
          ) : (
            <div className="space-y-2 mb-4 max-h-64 overflow-y-auto">
              {anexosFiltrados.map((anexo) => (
                <div key={anexo.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="p-2 bg-gray-100 rounded flex-shrink-0">
                      {anexo.tipo?.includes('image') ? <Image className="w-4 h-4 text-blue-600" /> : anexo.tipo?.includes('pdf') ? <File className="w-4 h-4 text-red-600" /> : anexo.tipo?.includes('xml') ? <FileCode className="w-4 h-4 text-purple-600" /> : <FileText className="w-4 h-4 text-gray-600" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{anexo.nome}</p>
                      <p className="text-xs text-gray-400">{new Date(anexo.created_at).toLocaleDateString('pt-BR')}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => abrirAnexoPrivado(anexo).catch((error) => { console.error('Erro ao abrir anexo:', error); void swalInfo('Aviso', 'Não foi possível abrir o anexo.') })} className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded"><Eye className="w-4 h-4" /></button>
                    {!readOnly && <button onClick={async () => { if (await swalConfirmText('Excluir?')) { await supabase.from('anexos').delete().eq('id', anexo.id); onRefresh() } }} className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded"><Trash2 className="w-4 h-4" /></button>}
                  </div>
                </div>
              ))}
            </div>
          )}
          <UploadAnexo conciliacaoId={conciliacaoId} categoria={categoria} tenantId={tenantId} onUploaded={onRefresh} readOnly={readOnly} />
        </div>
      )}
    </div>
  )
}

export default function Recebimento() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [editando, setEditando] = useState(false)
  const [conciliacao, setConciliacao] = useState(null)
  const [anexos, setAnexos] = useState([])
  const dataHoje = new Date().toISOString().split('T')[0]
  const [formData, setFormData] = useState({ valor_pago: '', valor_tributos: '', data_pagamento_realizada: dataHoje, observacoes: '' })

  useEffect(() => { carregarDados() }, [id])

  const carregarDados = async () => {
    setLoading(true)
    try {
      const { data: conc } = await supabase.from('conciliacoes').select('*, unidades(nome), convenios(nome)').eq('id', id).single()
      setConciliacao(conc)
      setFormData({
        valor_pago: (conc.valor_pago ?? conc.valor_cobrado ?? '').toString(),
        valor_tributos: (conc.valor_tributos ?? '').toString(),
        data_pagamento_realizada: conc.data_pagamento_realizada || dataHoje,
        observacoes: conc.observacoes || ''
      })
      const { data: anex } = await supabase.from('anexos').select('*').eq('conciliacao_id', id).order('created_at', { ascending: false })
      setAnexos(anex || [])
    } catch (error) { console.error('Erro:', error) } finally { setLoading(false) }
  }

  const registroJaExiste = Boolean(conciliacao?.data_pagamento_realizada) || Number(conciliacao?.valor_pago || 0) > 0 || Number(conciliacao?.valor_tributos || 0) > 0
  const somenteVisualizacao = registroJaExiste && !editando

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (somenteVisualizacao) {
      setEditando(true)
      return
    }
    setSaving(true)
    try {
      const valorPago = parseValorMonetario(formData.valor_pago)
      const valorTributos = parseValorMonetario(formData.valor_tributos)
      const observacaoAlterada = (formData.observacoes || '') !== (conciliacao.observacoes || '')
      const observacoes = editando
        ? formData.observacoes
        : (observacaoAlterada && formData.observacoes ? `${conciliacao.observacoes || ''}\nRecebimento: ${formData.observacoes}` : conciliacao.observacoes)
      const { error } = await supabase.from('conciliacoes').update({
        valor_pago: valorPago,
        valor_tributos: valorTributos,
        data_pagamento_realizada: formData.data_pagamento_realizada,
        status: valorPago >= (conciliacao.valor_cobrado || 0) ? 'conciliada' : 'processada',
        observacoes
      }).eq('id', id)
      if (error) throw error
      void swalInfo('Aviso', editando ? 'Recebimento atualizado!' : 'Recebimento registrado!')
      navigate('/conciliacao')
    } catch (error) {
      console.error('Erro ao salvar recebimento:', error)
      void swalInfo('Aviso', 'Erro ao registrar')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <div className="flex items-center justify-center h-screen bg-gray-50"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div></div>
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header - SEM PADDING LATERAL */}
      <div className="bg-white border-b px-4 py-3 flex items-center gap-3">
        <Link to="/conciliacao" className="p-1.5 hover:bg-gray-100 rounded-lg"><ArrowLeft className="w-5 h-5 text-gray-600" /></Link>
        <div>
          <h1 className="text-lg font-bold text-gray-900 flex items-center gap-2"><DollarSign className="w-5 h-5 text-green-600" /> Registrar Recebimento</h1>
          <p className="text-sm text-gray-600">Conciliação: {conciliacao?.numero_lote}</p>
        </div>
      </div>

      {/* Conteúdo - SEM PADDING LATERAL */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-0">
        {/* Coluna Esquerda - Formulário */}
        <div className="lg:col-span-2 border-r">
          <div className="p-4">
            <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg p-4 mb-4 border border-green-200">
              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-center gap-2"><Building2 className="w-4 h-4 text-green-600" /><div><p className="text-xs text-gray-600">Unidade</p><p className="font-medium">{conciliacao?.unidades?.nome}</p></div></div>
                <div className="flex items-center gap-2"><CreditCard className="w-4 h-4 text-green-600" /><div><p className="text-xs text-gray-600">Convênio</p><p className="font-medium">{conciliacao?.convenios?.nome}</p></div></div>
              </div>
              <div className="mt-3 pt-3 border-t border-green-200 grid grid-cols-2 gap-3"><div><p className="text-xs text-gray-600">Valor Cobrado</p><p className="text-xl font-bold">R$ {conciliacao?.valor_cobrado?.toLocaleString('pt-BR')}</p></div><div><p className="text-xs text-gray-600">Tributos/Retenções</p><p className="text-xl font-bold text-amber-600">R$ {(conciliacao?.valor_tributos || 0).toLocaleString('pt-BR')}</p></div></div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1"><DollarSign className="w-3.5 h-3.5 inline mr-1" />Valor Pago *</label>
                  <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">R$</span><input disabled={somenteVisualizacao} type="number" step="0.01" min="0" value={formData.valor_pago} onChange={(e) => setFormData({...formData, valor_pago: e.target.value})} className="w-full pl-10 pr-3 py-2 border rounded-lg disabled:bg-gray-100" required /></div>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1"><Calendar className="w-3.5 h-3.5 inline mr-1" />Data Pagamento *</label>
                  <input disabled={somenteVisualizacao} type="date" value={formData.data_pagamento_realizada} onChange={(e) => setFormData({...formData, data_pagamento_realizada: e.target.value})} className="w-full px-3 py-2 border rounded-lg disabled:bg-gray-100" required />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1"><Hash className="w-3.5 h-3.5 inline mr-1" />Tributos/Retenções</label>
                  <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">R$</span><input disabled={somenteVisualizacao} type="number" step="0.01" min="0" value={formData.valor_tributos} onChange={(e) => setFormData({...formData, valor_tributos: e.target.value})} className="w-full pl-10 pr-3 py-2 border rounded-lg disabled:bg-gray-100" /></div>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1"><FileText className="w-3.5 h-3.5 inline mr-1" />Observações</label>
                <textarea disabled={somenteVisualizacao} rows={2} value={formData.observacoes} onChange={(e) => setFormData({...formData, observacoes: e.target.value})} className="w-full px-3 py-2 border rounded-lg resize-none disabled:bg-gray-100" />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <Link to="/conciliacao" className="px-4 py-2 border rounded-lg hover:bg-gray-50 flex items-center gap-1.5"><X className="w-4 h-4" /> Cancelar</Link>
                {registroJaExiste && !editando ? (
                  <button type="button" onClick={() => setEditando(true)} className="px-5 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-1.5">Editar</button>
                ) : (
                  <button type="submit" disabled={saving} className="px-5 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 flex items-center gap-1.5"><CheckCircle className="w-4 h-4" /> {saving ? 'Salvando...' : (editando ? 'Atualizar' : 'Registrar')}</button>
                )}
              </div>
            </form>
          </div>
        </div>

        {/* Coluna Direita - Anexos */}
        <div className="lg:col-span-1 bg-gray-50">
          <div className="p-4">
            <SecaoAnexos titulo="Comprovantes de Pagamento" categoria="pagamento" anexos={anexos} conciliacaoId={id} tenantId={conciliacao?.tenant_id} onRefresh={carregarDados} readOnly={somenteVisualizacao} />
          </div>
        </div>
      </div>
    </div>
  )
}
