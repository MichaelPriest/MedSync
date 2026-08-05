import { useMemo, useState, useEffect } from 'react'
import { 
  CheckSquare, Square, FileText, Send, ChevronDown, ChevronRight, 
  AlertCircle, Loader, Download, Search, Hash, FileCheck, Edit3, 
  Clipboard, X, Save, CheckCircle, XCircle, Clock, Filter, 
  Upload, ArrowRight, RefreshCw
} from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'

const escapeXml = (value = '') => String(value || '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&apos;')

const gerarHashMD5 = (texto) => {
  let hash = 0
  for (let i = 0; i < texto.length; i++) {
    const char = texto.charCodeAt(i)
    hash = ((hash << 5) - hash) + char
    hash = hash & hash
  }
  return Math.abs(hash).toString(16).toUpperCase()
}

// =============================================
// COMPONENTE: ModalInserirProtocolo
// =============================================
const ModalInserirProtocolo = ({ isOpen, onClose, onSave, guia, protocoloAtual, xmlEnviado }) => {
  const [protocolo, setProtocolo] = useState('')
  const [dataRecebimento, setDataRecebimento] = useState('')
  const [saving, setSaving] = useState(false)
  const [observacao, setObservacao] = useState('')

  useEffect(() => {
    if (isOpen) {
      setProtocolo(protocoloAtual || '')
      setDataRecebimento(new Date().toISOString().split('T')[0])
      setObservacao('')
    }
  }, [isOpen, protocoloAtual])

  if (!isOpen) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!protocolo.trim()) {
      notify.error('Informe o número do protocolo recebido da operadora')
      return
    }

    setSaving(true)
    try {
      await onSave(protocolo.trim(), dataRecebimento, observacao)
      onClose()
    } catch (error) {
      notify.error('Erro ao salvar protocolo: ' + error.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
        <div className="p-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50 flex justify-between items-center">
          <div>
            <h3 className="font-bold text-gray-900 flex items-center gap-2">
              <FileCheck className="w-5 h-5 text-blue-600" />
              Inserir Protocolo da Operadora
            </h3>
            <p className="text-sm text-gray-600">Guia: {guia || 'N/A'}</p>
            {xmlEnviado && (
              <span className="text-xs text-green-600 flex items-center gap-1 mt-1">
                <CheckCircle className="w-3 h-3" />
                XML já enviado para a operadora
              </span>
            )}
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/50 rounded">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          <div className="bg-blue-50 rounded-lg p-3 text-xs text-blue-700">
            <AlertCircle className="w-4 h-4 inline mr-1" />
            Insira o número de protocolo que você recebeu da operadora após o envio do XML.
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Número do Protocolo *
            </label>
            <input
              type="text"
              value={protocolo}
              onChange={(e) => setProtocolo(e.target.value.toUpperCase())}
              className="w-full px-3 py-2 border rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Ex: PROTO-2024-001 ou 48753312"
              autoFocus
              required
            />
            <p className="text-xs text-gray-400 mt-1">
              Protocolo gerado pela operadora após o envio do XML
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Data de Recebimento
            </label>
            <input
              type="date"
              value={dataRecebimento}
              onChange={(e) => setDataRecebimento(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <p className="text-xs text-gray-400 mt-1">
              Data em que o protocolo foi recebido da operadora
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Observação (opcional)
            </label>
            <textarea
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
              rows={2}
              placeholder="Ex: Protocolo recebido via e-mail em 15/01/2024..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t">
            <button type="button" onClick={onClose} className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm flex items-center gap-2">
              {saving ? <Loader className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Salvar Protocolo
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// =============================================
// COMPONENTE: ModalInserirProtocoloMassa
// =============================================
const ModalInserirProtocoloMassa = ({ isOpen, onClose, onSave, guiasSelecionadas, totalRecursos }) => {
  const [protocolo, setProtocolo] = useState('')
  const [dataRecebimento, setDataRecebimento] = useState('')
  const [saving, setSaving] = useState(false)
  const [observacao, setObservacao] = useState('')

  useEffect(() => {
    if (isOpen) {
      setProtocolo('')
      setDataRecebimento(new Date().toISOString().split('T')[0])
      setObservacao('')
    }
  }, [isOpen])

  if (!isOpen) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!protocolo.trim()) {
      notify.error('Informe o número do protocolo recebido da operadora')
      return
    }

    setSaving(true)
    try {
      await onSave(protocolo.trim(), dataRecebimento, observacao)
      onClose()
    } catch (error) {
      notify.error('Erro ao salvar protocolo em massa: ' + error.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
        <div className="p-4 border-b bg-gradient-to-r from-purple-50 to-indigo-50 flex justify-between items-center">
          <div>
            <h3 className="font-bold text-gray-900 flex items-center gap-2">
              <Hash className="w-5 h-5 text-purple-600" />
              Inserir Protocolo em Massa
            </h3>
            <p className="text-sm text-gray-600">
              {guiasSelecionadas.length} guia(s) selecionada(s) | {totalRecursos} recurso(s)
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/50 rounded">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          <div className="bg-purple-50 rounded-lg p-3 text-xs text-purple-700">
            <AlertCircle className="w-4 h-4 inline mr-1" />
            Este protocolo será aplicado a todos os recursos das guias selecionadas após o envio do XML.
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Número do Protocolo *
            </label>
            <input
              type="text"
              value={protocolo}
              onChange={(e) => setProtocolo(e.target.value.toUpperCase())}
              className="w-full px-3 py-2 border rounded-lg font-mono text-sm focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              placeholder="Ex: PROTO-2024-001 ou 48753312"
              autoFocus
              required
            />
            <p className="text-xs text-gray-400 mt-1">
              Protocolo gerado pela operadora após o envio do XML
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Data de Recebimento
            </label>
            <input
              type="date"
              value={dataRecebimento}
              onChange={(e) => setDataRecebimento(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-purple-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Observação (opcional)
            </label>
            <textarea
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-purple-500 focus:border-transparent resize-none"
              rows={2}
              placeholder="Observações sobre o envio do XML..."
            />
          </div>

          <div className="bg-gray-50 rounded-lg p-3 text-xs text-gray-600">
            <div className="flex justify-between">
              <span>Guias:</span>
              <span className="font-medium">{guiasSelecionadas.join(', ')}</span>
            </div>
            <div className="flex justify-between mt-1">
              <span>Total de recursos:</span>
              <span className="font-medium">{totalRecursos}</span>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t">
            <button type="button" onClick={onClose} className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 text-sm flex items-center gap-2">
              {saving ? <Loader className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
              Salvar Protocolo em Massa
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function BatchRecursoModule({ 
  glosas = [], 
  conciliacao = null, 
  onSubmit, 
  submitting = false, 
  recursosSalvos = [],
  onRefresh = null 
}) {
  const [selectedMap, setSelectedMap] = useState({})
  const [formById, setFormById] = useState({})
  const [massJustificativa, setMassJustificativa] = useState('')
  const [protocoloGeral, setProtocoloGeral] = useState('')
  const [expanded, setExpanded] = useState(true)
  const [guiasInfo, setGuiasInfo] = useState({})
  const [loadingGuias, setLoadingGuias] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterCodigoGlosa, setFilterCodigoGlosa] = useState('')
  const [guiasExpandidas, setGuiasExpandidas] = useState({})
  const [modoAplicacao, setModoAplicacao] = useState('selecionados')
  
  // Estados para modal de protocolo
  const [modalProtocoloOpen, setModalProtocoloOpen] = useState(false)
  const [modalProtocoloMassaOpen, setModalProtocoloMassaOpen] = useState(false)
  const [guiaProtocolo, setGuiaProtocolo] = useState(null)
  const [protocoloAtual, setProtocoloAtual] = useState('')
  const [xmlEnviado, setXmlEnviado] = useState(false)
  
  // Estado para aceite de glosa
  const [aceiteMap, setAceiteMap] = useState({})
  const [filtroStatusAceite, setFiltroStatusAceite] = useState('todos')

  // Buscar informações das guias
  useEffect(() => {
    const guiasIds = [...new Set(glosas.filter(g => g.guia_tiss_id).map(g => g.guia_tiss_id))]
    if (guiasIds.length === 0) {
      setLoadingGuias(false)
      return
    }

    const buscarGuias = async () => {
      setLoadingGuias(true)
      try {
        const { data, error } = await supabase
          .from('guias_tiss')
          .select('id, numero_guia_prestador, numero_guia_operadora, senha, itens, nome_beneficiario, data_inicio_fat, codigo_prestador_operadora')
          .in('id', guiasIds)
        
        if (error) throw error
        
        const guiasMap = {}
        data.forEach(guia => {
          let itensArray = []
          if (guia.itens) {
            if (typeof guia.itens === 'string') {
              try {
                itensArray = JSON.parse(guia.itens)
              } catch (e) {
                itensArray = []
              }
            } else if (Array.isArray(guia.itens)) {
              itensArray = guia.itens
            }
          }
          
          guiasMap[guia.id] = {
            numero: guia.numero_guia_prestador,
            numeroOperadora: guia.numero_guia_operadora,
            senha: guia.senha,
            beneficiario: guia.nome_beneficiario,
            dataInicio: guia.data_inicio_fat,
            itens: itensArray,
            codigoPrestador: guia.codigo_prestador_operadora
          }
        })
        setGuiasInfo(guiasMap)
        
        console.log('📊 Guias carregadas:', Object.keys(guiasMap).length)
        
      } catch (error) {
        console.error('Erro ao buscar guias:', error)
      } finally {
        setLoadingGuias(false)
      }
    }

    buscarGuias()
  }, [glosas])

  // Carregar status de aceite dos recursos salvos
  useEffect(() => {
    if (recursosSalvos.length > 0) {
      const aceiteMapTemp = {}
      recursosSalvos.forEach(r => {
        const chave = r.id || r.glosa_id
        if (chave) {
          aceiteMapTemp[chave] = {
            status: r.status_aceite || 'pendente',
            data_aceite: r.data_aceite || null,
            observacao: r.observacao_aceite || '',
            protocolo: r.numero_protocolo || null,
            data_protocolo: r.data_protocolo || null
          }
        }
      })
      setAceiteMap(aceiteMapTemp)
    }
  }, [recursosSalvos])

  const getNumeroGuia = (glosa) => {
    if (glosa?.metadata?.numero_guia) return glosa.metadata.numero_guia
    if (glosa?.numero_guia_prestador) return glosa.numero_guia_prestador
    if (glosa?.guia_tiss_id && guiasInfo[glosa.guia_tiss_id]?.numero) {
      return guiasInfo[glosa.guia_tiss_id].numero
    }
    return 'NÃO INFORMADA'
  }

  const getSenhaGuia = (glosa) => {
    if (glosa?.metadata?.senha) return glosa.metadata.senha
    if (glosa?.senha) return glosa.senha
    if (glosa?.guia_tiss_id && guiasInfo[glosa.guia_tiss_id]?.senha) {
      return guiasInfo[glosa.guia_tiss_id].senha
    }
    return ''
  }

  const getBeneficiario = (glosa) => {
    if (glosa?.metadata?.beneficiario) return glosa.metadata.beneficiario
    if (glosa?.guia_tiss_id && guiasInfo[glosa.guia_tiss_id]?.beneficiario) {
      return guiasInfo[glosa.guia_tiss_id].beneficiario
    }
    return ''
  }

  // LISTA DE ITENS INDIVIDUAIS
  const itensIndividuais = useMemo(() => {
    const itens = []
    const glosasComRecursoIds = new Set()
    recursosSalvos.forEach(r => {
      if (r.glosa_id) glosasComRecursoIds.add(r.glosa_id)
    })

    const glosasDisponiveis = glosas.filter(g => {
      const temRecurso = glosasComRecursoIds.has(g.id)
      const possuiRecursoFlag = g.possui_recurso === true
      return !temRecurso && !possuiRecursoFlag
    })

    console.log('📊 Glosas disponíveis:', glosasDisponiveis.length)

    for (const glosa of glosasDisponiveis) {
      const numeroGuia = getNumeroGuia(glosa)
      const guiaInfo = glosa?.guia_tiss_id ? guiasInfo[glosa.guia_tiss_id] : null
      const senha = getSenhaGuia(glosa)
      const beneficiario = getBeneficiario(glosa)
      
      let itensDoMetadata = []
      if (glosa.metadata && glosa.metadata.itens && Array.isArray(glosa.metadata.itens)) {
        itensDoMetadata = glosa.metadata.itens
      } else if (guiaInfo && guiaInfo.itens && guiaInfo.itens.length > 0) {
        itensDoMetadata = guiaInfo.itens
      }

      if (itensDoMetadata.length === 0) {
        const valorGlosa = glosa.valor || 0
        const seqItem = glosa.sequencial_item || '0'
        const idUnico = `${glosa.id}_${seqItem}`
        
        if (!itens.find(i => i.id === idUnico)) {
          itens.push({
            id: idUnico,
            glosaId: glosa.id,
            glosa: glosa,
            numeroGuia: numeroGuia,
            numeroGuiaOperadora: glosa?.metadata?.numero_guia_operadora || guiaInfo?.numeroOperadora || '',
            senha: senha,
            beneficiario: beneficiario,
            dataGuia: guiaInfo?.dataInicio || '',
            sequencial_item: seqItem,
            codigo_procedimento: glosa?.metadata?.codigo_procedimento || '',
            descricao_procedimento: glosa.descricao || '',
            data_realizacao: glosa.data_identificacao || '',
            codigo_tabela: glosa?.metadata?.codigo_tabela || '00',
            grau_participacao: glosa?.metadata?.grau_participacao || '00',
            valor: valorGlosa,
            valor_informado: glosa.valor_informado || valorGlosa,
            valor_processado: glosa.valor_processado || valorGlosa,
            codigo_glosa: glosa.codigo_glosa || '',
            descricao_glosa: glosa.descricao || '',
            valor_recursado: formById[idUnico]?.valor_recursado ?? valorGlosa,
            justificativa: formById[idUnico]?.justificativa || '',
            selected: selectedMap[idUnico] || false,
            codigo_prestador: glosa.metadata?.codigo_prestador || guiaInfo?.codigoPrestador || ''
          })
        }
        continue
      }

      for (const item of itensDoMetadata) {
        const valorGlosa = item.valor_glosa || glosa.valor || 0
        const seqItem = item.sequencial_item || '0'
        const idUnico = `${glosa.id}_${seqItem}`
        
        if (itens.find(i => i.id === idUnico)) continue
        
        const recursoExistente = recursosSalvos.find(r => 
          r.glosa_id === glosa.id && 
          r.metadata?.sequencial_item === String(seqItem)
        )
        if (recursoExistente) continue
        
        itens.push({
          id: idUnico,
          glosaId: glosa.id,
          glosa: glosa,
          numeroGuia: numeroGuia,
          numeroGuiaOperadora: glosa?.metadata?.numero_guia_operadora || guiaInfo?.numeroOperadora || '',
          senha: senha,
          beneficiario: beneficiario,
          dataGuia: guiaInfo?.dataInicio || '',
          sequencial_item: seqItem,
          codigo_procedimento: item.codigo_procedimento || glosa?.metadata?.codigo_procedimento || '',
          descricao_procedimento: item.descricao_procedimento || glosa.descricao || '',
          data_realizacao: item.data_realizacao || glosa.data_identificacao || '',
          codigo_tabela: item.codigo_tabela || glosa?.metadata?.codigo_tabela || '00',
          grau_participacao: item.grau_participacao || glosa?.metadata?.grau_participacao || '00',
          valor: valorGlosa,
          valor_informado: item.valor_informado || glosa.valor_informado || valorGlosa,
          valor_processado: item.valor_processado || glosa.valor_processado || valorGlosa,
          codigo_glosa: item.codigo_glosa || glosa.codigo_glosa || '',
          descricao_glosa: glosa.descricao || '',
          valor_recursado: formById[idUnico]?.valor_recursado ?? valorGlosa,
          justificativa: formById[idUnico]?.justificativa || '',
          selected: selectedMap[idUnico] || false,
          codigo_prestador: glosa.metadata?.codigo_prestador || guiaInfo?.codigoPrestador || ''
        })
      }
    }
    
    console.log('📊 Itens individuais montados:', itens.length)
    return itens
  }, [glosas, guiasInfo, formById, selectedMap, recursosSalvos])

  // ITENS FILTRADOS
  const itensFiltrados = useMemo(() => {
    return itensIndividuais.filter(item => {
      const matchSearch = !searchTerm || 
        item.numeroGuia?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.beneficiario?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.descricao_procedimento?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.codigo_procedimento?.includes(searchTerm) ||
        item.codigo_glosa?.includes(searchTerm)
      
      const matchCodigo = !filterCodigoGlosa || item.codigo_glosa === filterCodigoGlosa
      
      return matchSearch && matchCodigo
    })
  }, [itensIndividuais, searchTerm, filterCodigoGlosa])

  // Agrupar itens filtrados por guia
  const guiasAgrupadas = useMemo(() => {
    const grupos = {}
    itensFiltrados.forEach(item => {
      const chave = item.numeroGuia || 'SEM_GUIA'
      if (!grupos[chave]) {
        grupos[chave] = {
          numeroGuia: item.numeroGuia,
          numeroGuiaOperadora: item.numeroGuiaOperadora,
          senha: item.senha,
          beneficiario: item.beneficiario,
          dataGuia: item.dataGuia,
          itens: []
        }
      }
      grupos[chave].itens.push(item)
    })
    return grupos
  }, [itensFiltrados])

  // Totais
  const totalSelecionadas = useMemo(() => {
    return itensIndividuais.filter(item => selectedMap[item.id]).length
  }, [itensIndividuais, selectedMap])

  const totalRecursar = useMemo(() => {
    let total = 0
    for (const item of itensIndividuais) {
      if (selectedMap[item.id]) {
        const valor = Number(formById[item.id]?.valor_recursado ?? item.valor ?? 0)
        total += (Number.isFinite(valor) ? valor : 0)
      }
    }
    return total
  }, [itensIndividuais, selectedMap, formById])

  const totalGlosa = useMemo(() => {
    return itensIndividuais
      .filter(item => selectedMap[item.id])
      .reduce((sum, item) => sum + (item.valor || 0), 0)
  }, [itensIndividuais, selectedMap])

  const codigosGlosaUnicos = useMemo(() => {
    const codigos = new Set()
    itensIndividuais.forEach(item => {
      if (item.codigo_glosa) codigos.add(item.codigo_glosa)
    })
    return Array.from(codigos).sort()
  }, [itensIndividuais])

  // Guias com recursos salvos para inserção de protocolo
  const guiasComRecursos = useMemo(() => {
    const guiasSet = new Set()
    recursosSalvos.forEach(r => {
      const numGuia = r.metadata?.numero_guia_origem || r.numeroGuia
      if (numGuia) guiasSet.add(numGuia)
    })
    return Array.from(guiasSet)
  }, [recursosSalvos])

  // Recursos que já tem protocolo
  const recursosComProtocolo = useMemo(() => {
    return recursosSalvos.filter(r => r.numero_protocolo)
  }, [recursosSalvos])

  // Recursos sem protocolo
  const recursosSemProtocolo = useMemo(() => {
    return recursosSalvos.filter(r => !r.numero_protocolo)
  }, [recursosSalvos])

  // =============================================
  // HANDLERS DE PROTOCOLO (PÓS-ENVIO DO XML)
  // =============================================
  const handleAbrirModalProtocolo = (numeroGuia, protocoloExistente = '', xmlJaEnviado = false) => {
    setGuiaProtocolo(numeroGuia)
    setProtocoloAtual(protocoloExistente || '')
    setXmlEnviado(xmlJaEnviado)
    setModalProtocoloOpen(true)
  }

  const handleSalvarProtocoloGuia = async (protocolo, dataRecebimento, observacao) => {
    try {
      // Buscar todos os recursos da guia
      const recursosDaGuia = recursosSalvos.filter(r => 
        r.metadata?.numero_guia_origem === guiaProtocolo ||
        r.numeroGuia === guiaProtocolo
      )

      if (recursosDaGuia.length === 0) {
        notify.warning(`Nenhum recurso encontrado para a guia ${guiaProtocolo}`)
        return
      }

      // Atualizar todos os recursos da guia com o mesmo protocolo
      const updates = recursosDaGuia.map(recurso => 
        supabase
          .from('recursos')
          .update({
            numero_protocolo: protocolo,
            data_protocolo: dataRecebimento || new Date().toISOString().split('T')[0],
            observacao_protocolo: observacao || null,
            status: 'protocolado'
          })
          .eq('id', recurso.id)
      )

      await Promise.all(updates)

      // Atualizar também a conciliação com o protocolo
      await supabase
        .from('conciliacoes')
        .update({ 
          numero_protocolo: protocolo,
          data_protocolo: dataRecebimento || new Date().toISOString().split('T')[0]
        })
        .eq('id', conciliacao?.id)

      notify.success(`Protocolo ${protocolo} aplicado a ${recursosDaGuia.length} recurso(s) da guia ${guiaProtocolo}`)
      
      if (onRefresh) onRefresh()
    } catch (error) {
      console.error('Erro ao salvar protocolo:', error)
      throw error
    }
  }

  // =============================================
  // HANDLERS DE PROTOCOLO EM MASSA (PÓS-ENVIO DO XML)
  // =============================================
  const handleAbrirModalProtocoloMassa = () => {
    const guiasSemProtocolo = guiasComRecursos.filter(guia => {
      const recursosDaGuia = recursosSalvos.filter(r => 
        r.metadata?.numero_guia_origem === guia || r.numeroGuia === guia
      )
      return recursosDaGuia.some(r => !r.numero_protocolo)
    })

    if (guiasSemProtocolo.length === 0) {
      notify.success('Todas as guias já possuem protocolo!')
      return
    }

    setGuiasSelecionadas(guiasSemProtocolo)
    setModalProtocoloMassaOpen(true)
  }

  const [guiasSelecionadas, setGuiasSelecionadas] = useState([])

  const handleSalvarProtocoloMassa = async (protocolo, dataRecebimento, observacao) => {
    try {
      let totalAtualizados = 0
      const guiasAtualizadas = []

      for (const numeroGuia of guiasSelecionadas) {
        const recursosDaGuia = recursosSalvos.filter(r => 
          r.metadata?.numero_guia_origem === numeroGuia ||
          r.numeroGuia === numeroGuia
        )

        if (recursosDaGuia.length === 0) continue

        // Verificar se algum recurso da guia já tem protocolo
        const todosComProtocolo = recursosDaGuia.every(r => r.numero_protocolo)
        if (todosComProtocolo) continue

        const updates = recursosDaGuia.map(recurso => 
          supabase
            .from('recursos')
            .update({
              numero_protocolo: protocolo,
              data_protocolo: dataRecebimento || new Date().toISOString().split('T')[0],
              observacao_protocolo: observacao || null,
              status: 'protocolado'
            })
            .eq('id', recurso.id)
        )

        await Promise.all(updates)
        totalAtualizados += recursosDaGuia.length
        guiasAtualizadas.push(numeroGuia)
      }

      // Atualizar a conciliação com o protocolo
      await supabase
        .from('conciliacoes')
        .update({ 
          numero_protocolo: protocolo,
          data_protocolo: dataRecebimento || new Date().toISOString().split('T')[0]
        })
        .eq('id', conciliacao?.id)

      notify.success(`Protocolo ${protocolo} aplicado a ${totalAtualizados} recurso(s) em ${guiasAtualizadas.length} guia(s)`)
      
      setGuiasSelecionadas([])
      if (onRefresh) onRefresh()
    } catch (error) {
      console.error('Erro ao salvar protocolo em massa:', error)
      throw error
    }
  }

  // =============================================
  // HANDLERS DE ACEITE DE GLOSA
  // =============================================
  const handleAceitarGlosa = async (recursoId, glosaId, valor) => {
    try {
      const hoje = new Date().toISOString()
      
      // Atualizar o recurso
      const { error: recursoError } = await supabase
        .from('recursos')
        .update({
          status: 'deferido',
          valor_deferido: valor,
          data_aceite: hoje,
          status_aceite: 'aceito'
        })
        .eq('id', recursoId)

      if (recursoError) throw recursoError

      // Atualizar a glosa
      if (glosaId) {
        const { error: glosaError } = await supabase
          .from('glosas')
          .update({
            status: 'aceito',
            valor_aceito: valor
          })
          .eq('id', glosaId)

        if (glosaError) throw glosaError
      }

      // Atualizar a conciliação
      await supabase
        .from('conciliacoes')
        .update({
          valor_aceito: (conciliacao?.valor_aceito || 0) + valor
        })
        .eq('id', conciliacao?.id)

      // Atualizar estado local
      setAceiteMap(prev => ({
        ...prev,
        [recursoId]: {
          status: 'aceito',
          data_aceite: hoje,
          observacao: ''
        }
      }))

      notify.success(`Glosa aceita no valor de R$ ${valor.toFixed(2)}`)
      if (onRefresh) onRefresh()

    } catch (error) {
      console.error('Erro ao aceitar glosa:', error)
      notify.error('Erro ao aceitar glosa: ' + error.message)
    }
  }

  const handleRejeitarGlosa = async (recursoId, glosaId, valor) => {
    try {
      const hoje = new Date().toISOString()
      
      // Atualizar o recurso
      const { error: recursoError } = await supabase
        .from('recursos')
        .update({
          status: 'indeferido',
          valor_indeferido: valor,
          data_aceite: hoje,
          status_aceite: 'rejeitado'
        })
        .eq('id', recursoId)

      if (recursoError) throw recursoError

      // Atualizar a glosa
      if (glosaId) {
        const { error: glosaError } = await supabase
          .from('glosas')
          .update({
            status: 'rejeitado',
            valor_rejeitado: valor
          })
          .eq('id', glosaId)

        if (glosaError) throw glosaError
      }

      // Atualizar estado local
      setAceiteMap(prev => ({
        ...prev,
        [recursoId]: {
          status: 'rejeitado',
          data_aceite: hoje,
          observacao: ''
        }
      }))

      notify.warning(`Glosa rejeitada no valor de R$ ${valor.toFixed(2)}`)
      if (onRefresh) onRefresh()

    } catch (error) {
      console.error('Erro ao rejeitar glosa:', error)
      notify.error('Erro ao rejeitar glosa: ' + error.message)
    }
  }

  // =============================================
  // HANDLERS PADRÃO
  // =============================================
  const toggleSelecionarTodos = (checked) => {
    const next = { ...selectedMap }
    for (const item of itensFiltrados) {
      next[item.id] = checked
    }
    setSelectedMap(next)
  }

  const toggleSelecionarItem = (itemId, checked) => {
    setSelectedMap(prev => ({ ...prev, [itemId]: checked }))
  }

  const toggleExpandirGuia = (numeroGuia) => {
    setGuiasExpandidas(prev => ({ ...prev, [numeroGuia]: !prev[numeroGuia] }))
  }

  const expandirTodasGuias = () => {
    const todas = {}
    Object.keys(guiasAgrupadas).forEach(g => { todas[g] = true })
    setGuiasExpandidas(todas)
  }

  const recolherTodasGuias = () => {
    setGuiasExpandidas({})
  }

  const aplicarJustificativaEmMassa = () => {
    if (!massJustificativa.trim()) {
      notify.warning('Digite uma justificativa antes de aplicar')
      return
    }
    
    let itensAlvo = []
    if (modoAplicacao === 'filtrados') {
      itensAlvo = itensFiltrados
    } else {
      itensAlvo = itensIndividuais.filter(item => selectedMap[item.id])
    }
    
    if (itensAlvo.length === 0) {
      notify.warning('Nenhum item para aplicar a justificativa')
      return
    }
    
    const next = { ...formById }
    for (const item of itensAlvo) {
      next[item.id] = {
        ...next[item.id],
        justificativa: massJustificativa
      }
    }
    setFormById(next)
    notify.success(`Justificativa aplicada a ${itensAlvo.length} item(ns)`)
  }

  const itensSelecionados = () => {
    const selecionados = []
    for (const item of itensIndividuais) {
      if (selectedMap[item.id]) {
        const valorRecursado = Number(formById[item.id]?.valor_recursado ?? item.valor ?? 0)
        if (valorRecursado > 0) {
          selecionados.push({
            glosa: item.glosa,
            valor: valorRecursado,
            justificativa: (formById[item.id]?.justificativa || '').trim(),
            numeroGuia: item.numeroGuia,
            senha: item.senha,
            sequencial_item: item.sequencial_item,
            codigo_procedimento: item.codigo_procedimento,
            descricao_procedimento: item.descricao_procedimento,
            data_realizacao: item.data_realizacao,
            codigo_tabela: item.codigo_tabela,
            grau_participacao: item.grau_participacao,
            codigo_glosa: item.codigo_glosa,
            codigo_prestador: item.codigo_prestador
          })
        }
      }
    }
    return selecionados
  }

  const handleSalvarLote = async () => {
    const selecionadas = itensSelecionados()
    
    if (selecionadas.length === 0) {
      notify.error('Selecione ao menos um item para recursar e preencha um valor maior que zero.')
      return
    }

    if (!protocoloGeral.trim()) {
      notify.error('Informe o número do protocolo geral antes de registrar os recursos.')
      return
    }

    const semJustificativa = selecionadas.filter((item) => !item.justificativa)
    if (semJustificativa.length > 0) {
      const confirmar = window.confirm(`${semJustificativa.length} item(ns) sem justificativa. Deseja continuar assim mesmo?`)
      if (!confirmar) return
    }
    
    await onSubmit(selecionadas, null, protocoloGeral.trim())
    
    setSelectedMap({})
    setFormById({})
    if (onRefresh) onRefresh()
  }

  const handleBaixarXml = async () => {
    if (recursosSalvos.length === 0) {
      notify.error('Nenhum recurso registrado para gerar o XML.')
      return
    }
    
    const recursosData = recursosSalvos.map(recurso => ({
      numeroGuia: recurso.metadata?.numero_guia_origem || recurso.numeroGuia || '',
      senha: recurso.metadata?.senha || '',
      sequencial: recurso.metadata?.sequencial_item || '1',
      codigo_procedimento: recurso.metadata?.codigo_procedimento || '',
      descricao_procedimento: recurso.metadata?.descricao_procedimento || recurso.descricao || '',
      data_realizacao: recurso.metadata?.data_realizacao || new Date().toISOString().split('T')[0],
      codigo_glosa: recurso.codigo_glosa || recurso.metadata?.cod_glosa || '',
      valor_recursado: recurso.valor_solicitado || recurso.valor || 0,
      justificativa: recurso.justificativa || '',
      codigo_tabela: recurso.metadata?.codigo_tabela || '00',
      grau_participacao: recurso.metadata?.grau_participacao || '00',
      protocolo: recurso.numero_protocolo || protocoloGeral || ''
    }))
    
    if (recursosData.length === 0) {
      notify.error('Dados dos recursos não encontrados.')
      return
    }
    
    const agora = new Date()
    const data = agora.toISOString().slice(0, 10)
    const sequencial = String(Date.now()).slice(-8)
    
    const valorTotal = recursosData.reduce((sum, i) => sum + (i.valor_recursado || 0), 0).toFixed(2)
    const codigoPrestador = conciliacao?.unidades?.codigo_prestador || conciliacao?.convenios?.codigo_prestador || '0000000'
    const registroANS = conciliacao?.convenios?.registro_ans || '0000000'
    
    const recursoGuiasXml = recursosData.map(item => `
      <recursoGuia>
        <numeroGuiaOrigem>${escapeXml(item.numeroGuia)}</numeroGuiaOrigem>
        ${item.senha ? `<senha>${escapeXml(item.senha)}</senha>` : ''}
        <opcaoRecursoGuia>
          <itensGuia>
            <sequencialItem>${escapeXml(item.sequencial)}</sequencialItem>
            <dataInicio>${item.data_realizacao}</dataInicio>
            <procRecurso>
              <codigoTabela>${escapeXml(item.codigo_tabela || '00')}</codigoTabela>
              <codigoProcedimento>${escapeXml(item.codigo_procedimento || '00000000')}</codigoProcedimento>
              <descricaoProcedimento>${escapeXml(item.descricao_procedimento)}</descricaoProcedimento>
            </procRecurso>
            <grauParticipacao>${escapeXml(item.grau_participacao || '00')}</grauParticipacao>
            <codGlosaItem>${escapeXml(item.codigo_glosa)}</codGlosaItem>
            <valorRecursado>${item.valor_recursado.toFixed(2)}</valorRecursado>
            <justificativaItem>${escapeXml(item.justificativa)}</justificativaItem>
          </itensGuia>
        </opcaoRecursoGuia>
      </recursoGuia>`).join('')

    const protocoloXml = protocoloGeral || sequencial

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<mensagemTISS xmlns="http://www.ans.gov.br/padroes/tiss/schemas">
  <cabecalho>
    <identificacaoTransacao>
      <tipoTransacao>RECURSO_GLOSA</tipoTransacao>
      <sequencialTransacao>${sequencial}</sequencialTransacao>
      <dataRegistroTransacao>${data}</dataRegistroTransacao>
      <horaRegistroTransacao>${new Date().toTimeString().slice(0, 8)}</horaRegistroTransacao>
    </identificacaoTransacao>
    <origem>
      <identificacaoPrestador>
        <codigoPrestadorNaOperadora>${escapeXml(codigoPrestador)}</codigoPrestadorNaOperadora>
      </identificacaoPrestador>
    </origem>
    <destino>
      <registroANS>${escapeXml(registroANS)}</registroANS>
    </destino>
    <Padrao>4.02.00</Padrao>
  </cabecalho>
  <prestadorParaOperadora>
    <recursoGlosa>
      <guiaRecursoGlosa>
        <registroANS>${escapeXml(registroANS)}</registroANS>
        <numeroGuiaRecGlosaPrestador>${sequencial}</numeroGuiaRecGlosaPrestador>
        <nomeOperadora>${escapeXml(conciliacao?.convenios?.nome || '')}</nomeOperadora>
        <objetoRecurso>2</objetoRecurso>
        <dadosContratado>
          <codigoPrestadorNaOperadora>${escapeXml(codigoPrestador)}</codigoPrestadorNaOperadora>
        </dadosContratado>
        <numeroLote>${sequencial}</numeroLote>
        <numeroProtocolo>${escapeXml(protocoloXml)}</numeroProtocolo>
        <opcaoRecurso>${recursoGuiasXml}
        </opcaoRecurso>
        <valorTotalRecursado>${valorTotal}</valorTotalRecursado>
        <dataRecurso>${data}</dataRecurso>
      </guiaRecursoGlosa>
    </recursoGlosa>
  </prestadorParaOperadora>
  <epilogo>
    <hash>${gerarHashMD5(xml)}</hash>
  </epilogo>
</mensagemTISS>`

    const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `recurso_glosa_${recursosData.length}_itens_${data}.xml`
    link.click()
    URL.revokeObjectURL(url)
    
    notify.success(`XML gerado com ${recursosData.length} item(ns). Agora envie para a operadora e insira o protocolo recebido.`)
  }

  const formatarData = (data) => {
    if (!data) return '-'
    return new Date(data).toLocaleDateString('pt-BR')
  }

  // Renderizar status de aceite
  const renderStatusAceite = (recurso) => {
    const aceite = aceiteMap[recurso.id] || aceiteMap[recurso.glosa_id] || { status: 'pendente' }
    
    switch (aceite.status) {
      case 'aceito':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-100 text-green-700 rounded-full text-xs">
            <CheckCircle className="w-3 h-3" />
            Aceito
          </span>
        )
      case 'rejeitado':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-100 text-red-700 rounded-full text-xs">
            <XCircle className="w-3 h-3" />
            Rejeitado
          </span>
        )
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-yellow-100 text-yellow-700 rounded-full text-xs">
            <Clock className="w-3 h-3" />
            Pendente
          </span>
        )
    }
  }

  // Renderizar status do protocolo
  const renderStatusProtocolo = (recurso) => {
    if (recurso.numero_protocolo) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-100 text-green-700 rounded-full text-xs">
          <FileCheck className="w-3 h-3" />
          {recurso.numero_protocolo}
        </span>
      )
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-100 text-red-700 rounded-full text-xs">
        <AlertCircle className="w-3 h-3" />
        Aguardando protocolo
      </span>
    )
  }

  if (loadingGuias) {
    return (
      <div className="bg-white rounded-lg border mb-4 p-8 text-center">
        <Loader className="w-8 h-8 animate-spin text-indigo-600 mx-auto mb-2" />
        <p className="text-sm text-gray-500">Carregando dados das guias...</p>
      </div>
    )
  }

  const hasRecursosSalvos = recursosSalvos.length > 0
  const totalItens = itensIndividuais.length
  const totalGuias = Object.keys(guiasAgrupadas).length
  const totalSemProtocolo = recursosSemProtocolo.length

  if (totalItens === 0 && recursosSalvos.length === 0) {
    return (
      <div className="bg-white rounded-lg border mb-4 p-6 text-center">
        <div className="flex flex-col items-center gap-2">
          <FileText className="w-8 h-8 text-gray-300" />
          <p className="text-sm text-gray-500">Nenhuma glosa disponível para recurso.</p>
          <p className="text-xs text-gray-400">Todas as glosas já foram recursadas ou não há glosas pendentes.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-lg border mb-4 overflow-hidden shadow-sm">
      <button 
        type="button" 
        onClick={() => setExpanded((v) => !v)} 
        className="w-full px-5 py-3 bg-gradient-to-r from-indigo-50 to-purple-50 border-b flex items-center justify-between hover:bg-gradient-to-r hover:from-indigo-100 hover:to-purple-100 transition"
      >
        <div className="text-left">
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <FileText className="w-5 h-5 text-indigo-600" />
            Recursos em Lote
            <span className="ml-2 text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">
              {totalGuias} guia(s) | {totalItens} itens
            </span>
            {hasRecursosSalvos && (
              <span className="ml-2 text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full">
                {recursosSalvos.length} salvos
              </span>
            )}
            {totalSemProtocolo > 0 && (
              <span className="ml-2 text-xs bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded-full">
                {totalSemProtocolo} sem protocolo
              </span>
            )}
          </h3>
          <p className="text-xs text-gray-600 mt-0.5">
            Selecione os itens, preencha a justificativa e o protocolo (obrigatório), e registre em lote.
          </p>
        </div>
        {expanded ? <ChevronDown className="w-5 h-5 text-gray-500" /> : <ChevronRight className="w-5 h-5 text-gray-500" />}
      </button>

      {expanded && (
        <div className="p-4 space-y-4">
          {/* ============================================= */}
          {/* SEÇÃO DE RECURSOS SALVOS */}
          {/* ============================================= */}
          {hasRecursosSalvos && (
            <div className="bg-purple-50 border border-purple-200 rounded-lg p-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-purple-700">
                    📋 Recursos Salvos: {recursosSalvos.length}
                  </span>
                  <span className="text-xs text-purple-600">
                    Guias: {guiasComRecursos.length}
                  </span>
                  <span className="text-xs text-purple-600">
                    Total: R$ {recursosSalvos.reduce((s, r) => s + (r.valor_solicitado || 0), 0).toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {/* Botão para inserir protocolo em massa */}
                  {totalSemProtocolo > 0 && (
                    <button
                      onClick={handleAbrirModalProtocoloMassa}
                      className="px-3 py-1.5 text-xs bg-purple-600 text-white rounded-lg hover:bg-purple-700 flex items-center gap-1"
                    >
                      <Hash className="w-3.5 h-3.5" />
                      Inserir Protocolo em Massa ({totalSemProtocolo})
                    </button>
                  )}
                  {/* Botão para baixar XML */}
                  <button
                    onClick={handleBaixarXml}
                    className="px-3 py-1.5 text-xs bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Baixar XML
                  </button>
                  {/* Botão para recarregar */}
                  <button
                    onClick={onRefresh}
                    className="px-3 py-1.5 text-xs bg-gray-600 text-white rounded-lg hover:bg-gray-700 flex items-center gap-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Atualizar
                  </button>
                </div>
              </div>

              {/* Instrução sobre o fluxo */}
              <div className="mt-2 p-2 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>
                  <strong>Fluxo:</strong> 1. Baixe o XML → 2. Envie para a operadora → 3. Insira o protocolo recebido
                </span>
              </div>
              
              {/* Lista resumida dos recursos salvos */}
              <div className="mt-2 max-h-60 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-purple-100">
                    <tr>
                      <th className="px-2 py-1 text-left">Guia</th>
                      <th className="px-2 py-1 text-left">Procedimento</th>
                      <th className="px-2 py-1 text-right">Valor</th>
                      <th className="px-2 py-1 text-center">Protocolo</th>
                      <th className="px-2 py-1 text-center">Status Aceite</th>
                      <th className="px-2 py-1 text-center">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {recursosSalvos.map((recurso) => {
                      const aceite = aceiteMap[recurso.id] || aceiteMap[recurso.glosa_id] || { status: 'pendente' }
                      const isAceito = aceite.status === 'aceito'
                      const isRejeitado = aceite.status === 'rejeitado'
                      const isPendente = aceite.status === 'pendente'
                      const temProtocolo = recurso.numero_protocolo
                      const numeroGuia = recurso.metadata?.numero_guia_origem || recurso.numeroGuia || 'N/A'
                      
                      return (
                        <tr key={recurso.id} className="hover:bg-purple-50">
                          <td className="px-2 py-1 font-mono">
                            {numeroGuia}
                          </td>
                          <td className="px-2 py-1 max-w-[150px] truncate">
                            {recurso.metadata?.descricao_procedimento || recurso.descricao || '-'}
                          </td>
                          <td className="px-2 py-1 text-right font-medium">
                            R$ {recurso.valor_solicitado?.toFixed(2)}
                          </td>
                          <td className="px-2 py-1 text-center">
                            {temProtocolo ? (
                              <span className="font-mono text-green-600 text-[10px]">
                                {recurso.numero_protocolo}
                              </span>
                            ) : (
                              <span className="text-red-500 text-[10px] flex items-center justify-center gap-1">
                                <AlertCircle className="w-3 h-3" />
                                Pendente
                              </span>
                            )}
                          </td>
                          <td className="px-2 py-1 text-center">
                            {renderStatusAceite(recurso)}
                          </td>
                          <td className="px-2 py-1 text-center">
                            <div className="flex items-center justify-center gap-1 flex-wrap">
                              {/* Botão para inserir/editar protocolo */}
                              <button
                                onClick={() => handleAbrirModalProtocolo(
                                  numeroGuia, 
                                  recurso.numero_protocolo || '',
                                  temProtocolo
                                )}
                                className="px-2 py-0.5 text-[10px] bg-blue-600 text-white rounded hover:bg-blue-700 flex items-center gap-0.5"
                              >
                                <Clipboard className="w-3 h-3" />
                                {temProtocolo ? 'Editar' : 'Inserir Protocolo'}
                              </button>
                              
                              {/* Botões de aceite/rejeição */}
                              {isPendente && temProtocolo && (
                                <>
                                  <button
                                    onClick={() => handleAceitarGlosa(
                                      recurso.id, 
                                      recurso.glosa_id, 
                                      recurso.valor_solicitado || 0
                                    )}
                                    className="px-2 py-0.5 text-[10px] bg-green-600 text-white rounded hover:bg-green-700 flex items-center gap-0.5"
                                  >
                                    <CheckCircle className="w-3 h-3" />
                                    Aceitar
                                  </button>
                                  <button
                                    onClick={() => handleRejeitarGlosa(
                                      recurso.id, 
                                      recurso.glosa_id, 
                                      recurso.valor_solicitado || 0
                                    )}
                                    className="px-2 py-0.5 text-[10px] bg-red-600 text-white rounded hover:bg-red-700 flex items-center gap-0.5"
                                  >
                                    <XCircle className="w-3 h-3" />
                                    Rejeitar
                                  </button>
                                </>
                              )}
                              {isAceito && (
                                <span className="text-[10px] text-green-600 font-medium">
                                  Aceito em {formatarData(aceite.data_aceite)}
                                </span>
                              )}
                              {isRejeitado && (
                                <span className="text-[10px] text-red-600 font-medium">
                                  Rejeitado em {formatarData(aceite.data_aceite)}
                                </span>
                              )}
                              {isPendente && !temProtocolo && (
                                <span className="text-[10px] text-gray-400">
                                  Aguardando protocolo
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ============================================= */}
          {/* SEÇÃO DE NOVOS RECURSOS (GLOSAS DISPONÍVEIS) */}
          {/* ============================================= */}
          {totalItens > 0 && (
            <>
              {/* Barra de Ferramentas */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  <button 
                    type="button" 
                    onClick={() => toggleSelecionarTodos(true)} 
                    className="px-3 py-1.5 text-xs rounded-lg border border-gray-300 hover:bg-gray-50 flex items-center gap-1 transition"
                  >
                    <CheckSquare className="w-3.5 h-3.5 text-green-600" />
                    Selecionar Todos (filtrados)
                  </button>
                  <button 
                    type="button" 
                    onClick={() => toggleSelecionarTodos(false)} 
                    className="px-3 py-1.5 text-xs rounded-lg border border-gray-300 hover:bg-gray-50 flex items-center gap-1 transition"
                  >
                    <Square className="w-3.5 h-3.5 text-gray-500" />
                    Desmarcar Todos
                  </button>
                  <button 
                    type="button" 
                    onClick={expandirTodasGuias} 
                    className="px-3 py-1.5 text-xs rounded-lg border border-gray-300 hover:bg-gray-50 flex items-center gap-1 transition"
                  >
                    <ChevronDown className="w-3.5 h-3.5 text-indigo-600" />
                    Expandir Guias
                  </button>
                  <button 
                    type="button" 
                    onClick={recolherTodasGuias} 
                    className="px-3 py-1.5 text-xs rounded-lg border border-gray-300 hover:bg-gray-50 flex items-center gap-1 transition"
                  >
                    <ChevronRight className="w-3.5 h-3.5 text-gray-500" />
                    Recolher Guias
                  </button>
                </div>
                <div className="text-sm flex items-center gap-3">
                  <span className="text-gray-600">Selecionados: </span>
                  <strong className="text-indigo-600">{totalSelecionadas}</strong>
                  <span className="text-gray-600 ml-3">Valor Total: </span>
                  <strong className="text-green-600">
                    R$ {totalRecursar.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </strong>
                </div>
              </div>

              {/* Filtros */}
              <div className="flex flex-wrap items-center gap-3 bg-gray-50 p-3 rounded-lg">
                <div className="flex-1 min-w-[200px]">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Buscar por guia, beneficiário, procedimento, código..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    />
                  </div>
                </div>
                <select
                  value={filterCodigoGlosa}
                  onChange={(e) => setFilterCodigoGlosa(e.target.value)}
                  className="px-3 py-1.5 border rounded-lg text-sm bg-white focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">Todos os códigos de glosa</option>
                  {codigosGlosaUnicos.map(cod => (
                    <option key={cod} value={cod}>{cod}</option>
                  ))}
                </select>
                <span className="text-xs text-gray-400">
                  {totalGuias} guia(s) | {itensFiltrados.length} item(ns) visíveis
                </span>
              </div>

              {/* Bloco de Justificativa e Protocolo em Massa */}
              <div className="rounded-lg bg-amber-50 border border-amber-200 p-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-medium text-amber-800 mb-1 block">📝 Justificativa em massa</label>
                    <textarea 
                      value={massJustificativa} 
                      onChange={(e) => setMassJustificativa(e.target.value)} 
                      className="w-full border border-amber-300 rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:ring-amber-500 focus:border-transparent resize-none" 
                      rows={2} 
                      placeholder="Digite a justificativa para aplicar..."
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-amber-800 mb-1 block flex items-center gap-2">
                      <Hash className="w-3.5 h-3.5" /> Protocolo * (obrigatório)
                      <span className="text-[10px] text-gray-500 font-normal">(mesmo para todos os itens)</span>
                    </label>
                    <div className="flex items-start gap-2">
                      <input
                        type="text"
                        value={protocoloGeral}
                        onChange={(e) => setProtocoloGeral(e.target.value.toUpperCase())}
                        placeholder="Ex: PROTO-2024-001 ou REC12345678"
                        className="flex-1 border border-amber-300 rounded-lg px-3 py-1.5 text-sm font-mono focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                        required
                      />
                      <div className="flex flex-col gap-1 shrink-0">
                        <select
                          value={modoAplicacao}
                          onChange={(e) => setModoAplicacao(e.target.value)}
                          className="text-xs border rounded px-2 py-1 bg-white"
                        >
                          <option value="selecionados">Apenas selecionados ({totalSelecionadas})</option>
                          <option value="filtrados">Todos os filtrados ({itensFiltrados.length})</option>
                        </select>
                        <button 
                          type="button" 
                          onClick={aplicarJustificativaEmMassa} 
                          className="px-4 py-1 text-sm rounded-lg bg-amber-600 text-white hover:bg-amber-700 transition flex items-center gap-2 disabled:opacity-50"
                          disabled={
                            (modoAplicacao === 'selecionados' && totalSelecionadas === 0) ||
                            (modoAplicacao === 'filtrados' && itensFiltrados.length === 0)
                          }
                        >
                          <Send className="w-3.5 h-3.5" />
                          Aplicar Justificativa
                        </button>
                      </div>
                    </div>
                    <div className="mt-1 text-xs text-amber-700 flex items-center gap-2 flex-wrap">
                      <span>
                        {modoAplicacao === 'selecionados' 
                          ? `Aplicará a justificativa nos ${totalSelecionadas} item(ns) selecionados.` 
                          : `Aplicará a justificativa em todos os ${itensFiltrados.length} item(ns) visíveis.`}
                      </span>
                      {protocoloGeral && (
                        <span className="text-green-600 font-medium flex items-center gap-1">
                          <FileCheck className="w-3 h-3" />
                          Protocolo: {protocoloGeral}
                        </span>
                      )}
                      {!protocoloGeral && (
                        <span className="text-red-500 font-medium flex items-center gap-1">
                          <AlertCircle className="w-3 h-3" />
                          Protocolo obrigatório
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* GUIAS AGRUPADAS COM ITENS INDIVIDUAIS */}
              <div className="space-y-3">
                {Object.keys(guiasAgrupadas).length === 0 ? (
                  <div className="border rounded-lg p-8 text-center text-gray-500 bg-gray-50">
                    Nenhum item encontrado com os filtros aplicados.
                  </div>
                ) : (
                  Object.entries(guiasAgrupadas).map(([numeroGuia, guia]) => {
                    const isGuiaExpandida = guiasExpandidas[numeroGuia] !== false
                    const itensSelecionadosNaGuia = guia.itens.filter(i => selectedMap[i.id]).length
                    const totalValorGuia = guia.itens.reduce((sum, i) => sum + (i.valor || 0), 0)
                    const totalRecursarGuia = guia.itens
                      .filter(i => selectedMap[i.id])
                      .reduce((sum, i) => sum + Number(formById[i.id]?.valor_recursado ?? i.valor ?? 0), 0)
                    
                    // Verificar se há recursos salvos para esta guia
                    const recursosDaGuia = recursosSalvos.filter(r => 
                      r.metadata?.numero_guia_origem === numeroGuia ||
                      r.numeroGuia === numeroGuia
                    )
                    const temProtocolo = recursosDaGuia.some(r => r.numero_protocolo)
                    const protocoloExistente = recursosDaGuia.find(r => r.numero_protocolo)?.numero_protocolo || ''
                    
                    return (
                      <div key={numeroGuia} className="border rounded-lg overflow-hidden bg-white shadow-sm">
                        <button
                          type="button"
                          onClick={() => toggleExpandirGuia(numeroGuia)}
                          className="w-full px-4 py-3 bg-gray-50 hover:bg-gray-100 border-b flex items-center justify-between transition text-left"
                        >
                          <div className="flex items-center gap-3 flex-1">
                            {isGuiaExpandida ? (
                              <ChevronDown className="w-4 h-4 text-gray-500 flex-shrink-0" />
                            ) : (
                              <ChevronRight className="w-4 h-4 text-gray-500 flex-shrink-0" />
                            )}
                            <div className="flex items-center gap-2 flex-1">
                              <span className="font-mono text-sm font-bold text-indigo-700">
                                {numeroGuia}
                              </span>
                              {guia.numeroGuiaOperadora && (
                                <span className="text-xs text-gray-500">
                                  (Op: {guia.numeroGuiaOperadora})
                                </span>
                              )}
                              {guia.senha && (
                                <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">
                                  Senha: {guia.senha}
                                </span>
                              )}
                              {temProtocolo && (
                                <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full flex items-center gap-1">
                                  <FileCheck className="w-3 h-3" />
                                  Protocolo: {protocoloExistente}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-4 text-xs text-gray-600">
                              {guia.beneficiario && (
                                <span className="max-w-[150px] truncate" title={guia.beneficiario}>
                                  👤 {guia.beneficiario}
                                </span>
                              )}
                              {guia.dataGuia && (
                                <span>{formatarData(guia.dataGuia)}</span>
                              )}
                              <span className="bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">
                                {guia.itens.length} item(s)
                              </span>
                              {itensSelecionadosNaGuia > 0 && (
                                <span className="bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-medium">
                                  {itensSelecionadosNaGuia} selec.
                                </span>
                              )}
                              <span className="font-mono text-red-600">
                                R$ {totalValorGuia.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                              </span>
                              {recursosDaGuia.length > 0 && (
                                <span className="text-xs text-purple-600 bg-purple-50 px-2 py-0.5 rounded-full">
                                  {recursosDaGuia.length} recurso(s)
                                </span>
                              )}
                            </div>
                          </div>
                        </button>

                        {isGuiaExpandida && (
                          <>
                            <div className="px-4 py-2 bg-gray-50 border-b flex items-center justify-between flex-wrap gap-2">
                              <div className="flex items-center gap-2 text-xs text-gray-500">
                                <span>Total de itens: {guia.itens.length}</span>
                                <span className="text-green-600">Selecionados: {itensSelecionadosNaGuia}</span>
                                <span className="text-red-600">Valor: R$ {totalValorGuia.toFixed(2)}</span>
                              </div>
                              <div className="flex items-center gap-2">
                                {recursosDaGuia.length > 0 && (
                                  <button
                                    onClick={() => handleAbrirModalProtocolo(
                                      numeroGuia, 
                                      protocoloExistente,
                                      temProtocolo
                                    )}
                                    className="px-3 py-1 text-xs bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-1"
                                  >
                                    <Clipboard className="w-3.5 h-3.5" />
                                    {temProtocolo ? 'Editar Protocolo' : 'Inserir Protocolo'}
                                  </button>
                                )}
                                <button
                                  onClick={() => {
                                    const checked = guia.itens.every(item => selectedMap[item.id])
                                    const next = { ...selectedMap }
                                    for (const item of guia.itens) {
                                      next[item.id] = !checked
                                    }
                                    setSelectedMap(next)
                                  }}
                                  className="px-3 py-1 text-xs border rounded-lg hover:bg-gray-50 flex items-center gap-1"
                                >
                                  {guia.itens.every(item => selectedMap[item.id]) ? (
                                    <><Square className="w-3 h-3" /> Desmarcar todos</>
                                  ) : (
                                    <><CheckSquare className="w-3 h-3" /> Selecionar todos</>
                                  )}
                                </button>
                              </div>
                            </div>

                            <div className="overflow-x-auto">
                              <table className="w-full text-sm">
                                <thead className="bg-gray-50 border-b">
                                  <tr>
                                    <th className="px-3 py-2 text-left w-10">
                                      <input 
                                        type="checkbox" 
                                        checked={guia.itens.length > 0 && guia.itens.every(item => selectedMap[item.id])}
                                        onChange={(e) => {
                                          const checked = e.target.checked
                                          const next = { ...selectedMap }
                                          for (const item of guia.itens) {
                                            next[item.id] = checked
                                          }
                                          setSelectedMap(next)
                                        }}
                                        className="w-4 h-4 rounded border-gray-300"
                                      />
                                    </th>
                                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase w-12">Seq</th>
                                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Cód. Proc</th>
                                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Descrição</th>
                                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase w-24">Data</th>
                                    <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase w-24">Valor Glosa</th>
                                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase w-28">Cód. Glosa</th>
                                    <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase w-28">Valor Recursar</th>
                                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase min-w-[200px]">Justificativa</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y">
                                  {guia.itens.map((item) => {
                                    const isSelected = !!selectedMap[item.id]
                                    const valorRecursado = formById[item.id]?.valor_recursado ?? item.valor ?? 0
                                    const justificativa = formById[item.id]?.justificativa ?? ''
                                    
                                    return (
                                      <tr 
                                        key={item.id} 
                                        className={`${isSelected ? 'bg-green-50/60' : 'hover:bg-gray-50'} transition`}
                                      >
                                        <td className="px-3 py-2">
                                          <input 
                                            type="checkbox" 
                                            checked={isSelected}
                                            onChange={(e) => toggleSelecionarItem(item.id, e.target.checked)}
                                            className="w-4 h-4 rounded border-gray-300"
                                          />
                                        </td>
                                        <td className="px-3 py-2 text-center text-xs text-gray-500">
                                          {item.sequencial_item}
                                        </td>
                                        <td className="px-3 py-2 text-xs font-mono text-gray-600">
                                          {item.codigo_procedimento || '-'}
                                        </td>
                                        <td className="px-3 py-2 text-xs text-gray-700 max-w-[200px] truncate" title={item.descricao_procedimento}>
                                          {item.descricao_procedimento || '-'}
                                          <div className="text-[10px] text-gray-400">
                                            Tab: {item.codigo_tabela} | Grau: {item.grau_participacao}
                                          </div>
                                        </td>
                                        <td className="px-3 py-2 text-xs text-gray-500">
                                          {formatarData(item.data_realizacao)}
                                        </td>
                                        <td className="px-3 py-2 text-right text-xs font-medium text-red-600">
                                          R$ {item.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                        </td>
                                        <td className="px-3 py-2">
                                          {item.codigo_glosa && (
                                            <span 
                                              className="inline-flex items-center gap-1 text-xs text-red-600 bg-red-50 px-2 py-0.5 rounded-full cursor-help"
                                              title={item.descricao_glosa || `Código ${item.codigo_glosa}`}
                                            >
                                              <AlertCircle className="w-3 h-3" />
                                              {item.codigo_glosa}
                                            </span>
                                          )}
                                        </td>
                                        <td className="px-3 py-2">
                                          <input 
                                            type="number" 
                                            step="0.01" 
                                            min="0" 
                                            max={item.valor}
                                            value={valorRecursado}
                                            onChange={(e) => setFormById((prev) => ({ 
                                              ...prev, 
                                              [item.id]: { 
                                                ...prev[item.id], 
                                                valor_recursado: parseFloat(e.target.value) || 0 
                                              } 
                                            }))}
                                            disabled={!isSelected}
                                            className={`w-24 px-2 py-1 border rounded text-right text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:border-transparent ${
                                              !isSelected ? 'bg-gray-100 text-gray-400' : ''
                                            }`}
                                          />
                                        </td>
                                        <td className="px-3 py-2">
                                          <textarea 
                                            value={justificativa}
                                            onChange={(e) => setFormById((prev) => ({ 
                                              ...prev, 
                                              [item.id]: { 
                                                ...prev[item.id], 
                                                justificativa: e.target.value 
                                              } 
                                            }))}
                                            disabled={!isSelected}
                                            rows={2} 
                                            className={`w-full px-2 py-1 border rounded text-xs resize-y focus:ring-2 focus:ring-indigo-500 focus:border-transparent ${
                                              !isSelected ? 'bg-gray-100 text-gray-400' : ''
                                            }`}
                                            placeholder="Justificativa do recurso..."
                                          />
                                        </td>
                                      </tr>
                                    )
                                  })}
                                </tbody>
                                <tfoot className="bg-gray-50 border-t">
                                  <tr>
                                    <td colSpan={5} className="px-3 py-2 text-right text-xs text-gray-500">
                                      Total da guia:
                                    </td>
                                    <td className="px-3 py-2 text-right text-xs font-bold text-red-600">
                                      R$ {totalValorGuia.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                    </td>
                                    <td colSpan={2} className="px-3 py-2 text-right text-xs font-bold text-green-600">
                                      R$ {totalRecursarGuia.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                    </td>
                                    <td></td>
                                  </tr>
                                </tfoot>
                              </table>
                            </div>
                          </>
                        )}
                      </div>
                    )
                  })
                )}
              </div>

              {/* Totais Gerais */}
              <div className="bg-gray-50 border rounded-lg p-3 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-gray-600 space-y-1">
                  <div><strong>{totalSelecionadas}</strong> item(ns) selecionado(s) de <strong>{totalItens}</strong> disponíveis</div>
                  {itensSelecionados().filter(i => !i.justificativa).length > 0 && (
                    <div className="text-amber-600">
                      ⚠️ {itensSelecionados().filter(i => !i.justificativa).length} item(ns) sem justificativa
                    </div>
                  )}
                  {protocoloGeral && (
                    <div className="text-green-600 font-medium">
                      <FileCheck className="w-3 h-3 inline mr-1" />
                      Protocolo: <strong>{protocoloGeral}</strong>
                    </div>
                  )}
                  {!protocoloGeral && (
                    <div className="text-red-500 font-medium">
                      <AlertCircle className="w-3 h-3 inline mr-1" />
                      Protocolo obrigatório - preencha o campo acima
                    </div>
                  )}
                </div>
                <div className="flex gap-4 text-sm">
                  <div className="text-right">
                    <div className="text-xs text-gray-500">Valor Total Glosa</div>
                    <div className="font-mono font-bold text-red-600">R$ {totalGlosa.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-gray-500">Total a Recursar</div>
                    <div className="font-mono font-bold text-green-600 text-lg">R$ {totalRecursar.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
                  </div>
                </div>
              </div>

              {/* Botões de Ação */}
              <div className="flex items-center justify-between gap-3 pt-2 border-t">
                <div>
                  {hasRecursosSalvos && (
                    <button 
                      type="button" 
                      onClick={handleBaixarXml} 
                      className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition text-sm flex items-center gap-2"
                    >
                      <Download className="w-4 h-4" />
                      Baixar XML (Recursos Salvos)
                    </button>
                  )}
                </div>
                <div className="flex gap-2">
                  <button 
                    type="button" 
                    disabled={submitting || totalSelecionadas === 0 || !protocoloGeral.trim()} 
                    onClick={handleSalvarLote} 
                    className="px-5 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition text-sm flex items-center gap-2"
                  >
                    <Send className="w-4 h-4" />
                    {submitting ? 'Salvando...' : `Registrar ${totalSelecionadas} recurso(s)`}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Modal de Inserção de Protocolo Individual */}
      <ModalInserirProtocolo
        isOpen={modalProtocoloOpen}
        onClose={() => {
          setModalProtocoloOpen(false)
          setGuiaProtocolo(null)
          setProtocoloAtual('')
          setXmlEnviado(false)
        }}
        onSave={handleSalvarProtocoloGuia}
        guia={guiaProtocolo}
        protocoloAtual={protocoloAtual}
        xmlEnviado={xmlEnviado}
      />

      {/* Modal de Inserção de Protocolo em Massa */}
      <ModalInserirProtocoloMassa
        isOpen={modalProtocoloMassaOpen}
        onClose={() => {
          setModalProtocoloMassaOpen(false)
          setGuiasSelecionadas([])
        }}
        onSave={handleSalvarProtocoloMassa}
        guiasSelecionadas={guiasSelecionadas}
        totalRecursos={recursosSemProtocolo.length}
      />
    </div>
  )
}
