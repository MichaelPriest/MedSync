import { swalConfirmText } from '../../lib/swal'
import { useMemo, useState, useEffect } from 'react'
import { 
  CheckSquare, Square, FileText, Send, ChevronDown, ChevronRight, 
  AlertCircle, Loader, Download, Search, Hash, FileCheck, Edit3, 
  Clipboard, X, Save, CheckCircle, XCircle, Clock, ThumbsUp, ThumbsDown,
  RefreshCw
} from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'
import { integracaoTissService } from '../../services/integracaoTissService'
import { filtrarRecursosPendentesEnvioTiss } from '../../utils/recursoEnvioTiss'
import { resolverProtocoloGlosa } from '../../utils/protocoloGlosa'

const escapeXml = (value = '') => String(value || '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&apos;')

// MD5 usado no epílogo TISS. O hash é calculado sobre a concatenação dos
// valores das tags da mensagem (sem o próprio epílogo), e não sobre o XML
// formatado com tags e espaços.
const gerarHashMD5 = (valor) => {
  const bytes = Uint8Array.from(Array.from(String(valor ?? '')).map((char) => {
    const code = char.codePointAt(0) ?? 0
    if (code > 0xff) throw new Error('O XML TISS contém caractere fora do ISO-8859-1: ' + char)
    return code
  }))
  const tamanho = (((bytes.length + 8) >>> 6) + 1) * 16
  const palavras = new Uint32Array(tamanho)
  bytes.forEach((byte, index) => { palavras[index >> 2] |= byte << ((index % 4) * 8) })
  palavras[bytes.length >> 2] |= 0x80 << ((bytes.length % 4) * 8)
  palavras[tamanho - 2] = bytes.length * 8

  const rotacionar = (numero, casas) => (numero << casas) | (numero >>> (32 - casas))
  const somar = (a, b) => (a + b) | 0
  const shifts = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21]
  const constantes = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) | 0)
  let a0 = 0x67452301
  let b0 = 0xefcdab89 | 0
  let c0 = 0x98badcfe | 0
  let d0 = 0x10325476

  for (let bloco = 0; bloco < palavras.length; bloco += 16) {
    let a = a0; let b = b0; let c = c0; let d = d0
    for (let i = 0; i < 64; i++) {
      let f; let indice
      if (i < 16) { f = (b & c) | (~b & d); indice = i }
      else if (i < 32) { f = (d & b) | (~d & c); indice = (5 * i + 1) % 16 }
      else if (i < 48) { f = b ^ c ^ d; indice = (3 * i + 5) % 16 }
      else { f = c ^ (b | ~d); indice = (7 * i) % 16 }
      const anteriorD = d
      d = c
      c = b
      const shift = shifts[(Math.floor(i / 16) * 4) + (i % 4)]
      b = somar(b, rotacionar(somar(somar(a, f), somar(constantes[i], palavras[bloco + indice])), shift))
      a = anteriorD
    }
    a0 = somar(a0, a); b0 = somar(b0, b); c0 = somar(c0, c); d0 = somar(d0, d)
  }

  return [a0, b0, c0, d0]
    .map(numero => Array.from({ length: 4 }, (_, i) => ((numero >>> (i * 8)) & 0xff).toString(16).padStart(2, '0')).join(''))
    .join('')
}

const gerarHashTiss = (xmlSemEpilogo) => {
  const documento = new DOMParser().parseFromString(`${xmlSemEpilogo}</ans:mensagemTISS>`, 'application/xml')
  if (documento.querySelector('parsererror')) throw new Error('Não foi possível calcular o hash do XML TISS.')
  const conteudo = Array.from(documento.querySelectorAll('*'))
    .filter(elemento => elemento.children.length === 0)
    .map(elemento => elemento.textContent || '')
    .join('')
  return gerarHashMD5(conteudo)
}

const aplicarNamespaceAns = (xml) => xml.replace(/<(\/)?([A-Za-z][\w.-]*)(?=[\s>])/g, '<$1ans:$2')

// =============================================
// COMPONENTE: ModalEditarProtocolo
// =============================================
const ModalEditarProtocolo = ({ isOpen, onClose, onSave, guia, protocoloAtual }) => {
  const [protocolo, setProtocolo] = useState('')
  const [dataEnvio, setDataEnvio] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (isOpen) {
      setProtocolo(protocoloAtual || '')
      setDataEnvio(new Date().toISOString().split('T')[0])
    }
  }, [isOpen, protocoloAtual])

  if (!isOpen) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!protocolo.trim()) {
      notify.error('Informe o número do protocolo')
      return
    }

    setSaving(true)
    try {
      await onSave(protocolo.trim(), dataEnvio)
      onClose()
    } catch (error) {
      notify.error('Erro ao salvar protocolo: ' + error.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4">
      <div className="max-h-[calc(100dvh-1rem)] w-full overflow-y-auto rounded-xl bg-white shadow-2xl sm:max-h-[90vh] sm:max-w-md">
        <div className="p-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50 flex justify-between items-center">
          <div>
            <h3 className="font-bold text-gray-900 flex items-center gap-2">
              <FileCheck className="w-5 h-5 text-blue-600" />
              Editar Protocolo
            </h3>
            <p className="text-sm text-gray-600">Guia: {guia || 'N/A'}</p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/50 rounded">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Protocolo do recurso recebido da operadora *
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
              Informe o protocolo recebido da operadora após o envio do XML
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Data de Envio
            </label>
            <input
              type="date"
              value={dataEnvio}
              onChange={(e) => setDataEnvio(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <div className="flex flex-col-reverse gap-2 border-t pt-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} className="w-full rounded-lg border px-4 py-2 text-sm hover:bg-gray-50 sm:w-auto">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 sm:w-auto">
              {saving ? <Loader className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Salvar Protocolo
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
  const [guiaProtocolo, setGuiaProtocolo] = useState(null)
  const [protocoloAtual, setProtocoloAtual] = useState('')

  // Estados para aceite de glosa
  const [aceiteMap, setAceiteMap] = useState({})
  const [processandoAceite, setProcessandoAceite] = useState(false)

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

  // Carregar status de aceite das glosas
  useEffect(() => {
    if (glosas.length > 0) {
      const aceiteMapTemp = {}
      glosas.forEach(g => {
        if (g.status === 'aceito' || g.status === 'rejeitado') {
          aceiteMapTemp[g.id] = {
            status: g.status,
            observacao: g.observacao_aceite || ''
          }
        }
      })
      setAceiteMap(aceiteMapTemp)
    }
  }, [glosas])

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

  const getGuiaVinculadaAoRecurso = (recurso) => {
    const guiaRelacionada = Array.isArray(recurso?.glosas?.guias_tiss)
      ? recurso.glosas.guias_tiss[0]
      : recurso?.glosas?.guias_tiss

    return {
      numeroPrestador: guiaRelacionada?.numero_guia_prestador
        || recurso?.metadata?.numero_guia_origem
        || recurso?.glosas?.metadata?.numero_guia
        || recurso?.numeroGuia
        || '',
      numeroOperadora: guiaRelacionada?.numero_guia_operadora
        || recurso?.metadata?.numero_guia_operadora
        || recurso?.glosas?.metadata?.numero_guia_operadora
        || ''
    }
  }

  // LISTA DE ITENS INDIVIDUAIS
  const itensIndividuais = useMemo(() => {
    const itens = []
    const glosasComRecursoIds = new Set()
    const glosasAceitasIds = new Set()
    
    recursosSalvos.forEach(r => {
      if (r.glosa_id) glosasComRecursoIds.add(r.glosa_id)
    })

    Object.entries(aceiteMap).forEach(([id, data]) => {
      if (data.status === 'aceito' || data.status === 'rejeitado') {
        glosasAceitasIds.add(id)
      }
    })

    const glosasDisponiveis = glosas.filter(g => {
      const temRecurso = glosasComRecursoIds.has(g.id)
      const foiAceita = glosasAceitasIds.has(g.id)
      const possuiRecursoFlag = g.possui_recurso === true
      return !temRecurso && !foiAceita && !possuiRecursoFlag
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
  }, [glosas, guiasInfo, formById, selectedMap, recursosSalvos, aceiteMap])

  // LISTA DE GLOSAS PARA ACEITE
  const glosasParaAceite = useMemo(() => {
    const glosasComRecursoIds = new Set()
    const glosasAceitasIds = new Set()
    
    recursosSalvos.forEach(r => {
      if (r.glosa_id) glosasComRecursoIds.add(r.glosa_id)
    })

    Object.entries(aceiteMap).forEach(([id, data]) => {
      if (data.status === 'aceito' || data.status === 'rejeitado') {
        glosasAceitasIds.add(id)
      }
    })

    return glosas.filter(g => {
      const temRecurso = glosasComRecursoIds.has(g.id)
      const foiAceita = glosasAceitasIds.has(g.id)
      const possuiRecursoFlag = g.possui_recurso === true
      return !temRecurso && !foiAceita && !possuiRecursoFlag
    })
  }, [glosas, recursosSalvos, aceiteMap])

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

  const recursosPendentesEnvio = useMemo(
    () => filtrarRecursosPendentesEnvioTiss(recursosSalvos),
    [recursosSalvos]
  )

  // =============================================
  // HANDLERS DE ACEITE
  // =============================================
  const handleAceitarGlosa = async (glosaId, valor, descricao) => {
    if (processandoAceite) return
    
    setProcessandoAceite(true)
    try {
      const { error: glosaError } = await supabase
        .from('glosas')
        .update({
          status: 'aceito',
          valor_aceito: valor,
          data_aceite: new Date().toISOString().split('T')[0],
          observacao_aceite: `Glosa aceita sem recurso em ${new Date().toLocaleDateString('pt-BR')}`
        })
        .eq('id', glosaId)

      if (glosaError) throw glosaError

      setAceiteMap(prev => ({
        ...prev,
        [glosaId]: {
          status: 'aceito',
          observacao: `Glosa aceita sem recurso em ${new Date().toLocaleDateString('pt-BR')}`
        }
      }))

      notify.success(`Glosa aceita no valor de R$ ${valor.toFixed(2)}`)
      if (onRefresh) onRefresh()

    } catch (error) {
      console.error('Erro ao aceitar glosa:', error)
      notify.error('Erro ao aceitar glosa: ' + error.message)
    } finally {
      setProcessandoAceite(false)
    }
  }

  const handleRejeitarGlosa = async (glosaId, valor, descricao) => {
    if (processandoAceite) return
    
    setProcessandoAceite(true)
    try {
      const { error: glosaError } = await supabase
        .from('glosas')
        .update({
          status: 'rejeitado',
          valor_aceito: null,
          data_aceite: null,
          observacao_aceite: `Glosa rejeitada sem recurso em ${new Date().toLocaleDateString('pt-BR')}`
        })
        .eq('id', glosaId)

      if (glosaError) throw glosaError

      setAceiteMap(prev => ({
        ...prev,
        [glosaId]: {
          status: 'rejeitado',
          observacao: `Glosa rejeitada sem recurso em ${new Date().toLocaleDateString('pt-BR')}`
        }
      }))

      notify.warning(`Glosa rejeitada no valor de R$ ${valor.toFixed(2)}`)
      if (onRefresh) onRefresh()

    } catch (error) {
      console.error('Erro ao rejeitar glosa:', error)
      notify.error('Erro ao rejeitar glosa: ' + error.message)
    } finally {
      setProcessandoAceite(false)
    }
  }

  // =============================================
  // HANDLERS DE PROTOCOLO
  // =============================================
  const handleAbrirModalProtocolo = (numeroGuia, protocoloExistente = '') => {
    setGuiaProtocolo(numeroGuia)
    setProtocoloAtual(protocoloExistente || '')
    setModalProtocoloOpen(true)
  }

  const handleAbrirProtocoloTodos = () => {
    setGuiaProtocolo('__TODOS_RECURSOS__')
    setProtocoloAtual('')
    setModalProtocoloOpen(true)
  }

  const handleSalvarProtocoloGuia = async (protocolo, dataEnvio) => {
    try {
      const atualizarTodos = guiaProtocolo === '__TODOS_RECURSOS__'
      const recursosDaGuia = atualizarTodos
        ? recursosSalvos
        : recursosSalvos.filter(r => getGuiaVinculadaAoRecurso(r).numeroPrestador === guiaProtocolo)

      if (recursosDaGuia.length === 0) {
        notify.warning(`Nenhum recurso encontrado para a guia ${guiaProtocolo}`)
        return
      }

      const { error: protocoloError } = await supabase
        .from('recursos')
        .update({
          numero_protocolo: protocolo,
          data_envio: dataEnvio || new Date().toISOString().split('T')[0]
        })
        .in('id', recursosDaGuia.map(recurso => recurso.id))

      if (protocoloError) throw protocoloError

      notify.success(atualizarTodos
        ? `Protocolo de recurso ${protocolo} aplicado a ${recursosDaGuia.length} recurso(s).`
        : `Protocolo de recurso ${protocolo} aplicado a ${recursosDaGuia.length} recurso(s) da guia ${guiaProtocolo}.`)
      
      if (onRefresh) onRefresh()
    } catch (error) {
      console.error('Erro ao salvar protocolo:', error)
      throw error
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
      notify.error('Informe o número do protocolo do faturamento/conta original antes de registrar os recursos.')
      return
    }

    const semJustificativa = selecionadas.filter((item) => !item.justificativa)
    if (semJustificativa.length > 0) {
      const confirmar = await swalConfirmText(`${semJustificativa.length} item(ns) sem justificativa. Deseja continuar assim mesmo?`)
      if (!confirmar) return
    }
    
    await onSubmit(selecionadas, null, protocoloGeral.trim())
    
    setSelectedMap({})
    setFormById({})
    if (onRefresh) onRefresh()
  }

// =============================================
// GERADOR DE XML - VERSÃO MAIS SIMPLES E ESTÁVEL
// =============================================
const handleBaixarXml = async (enviarWebservice = false) => {
  if (recursosSalvos.length === 0) {
    notify.error('Nenhum recurso registrado para gerar o XML.')
    return
  }

  if (enviarWebservice) {
    if (recursosPendentesEnvio.length === 0) {
      notify.warning('Não há recurso pendente de envio. Recursos protocolados ou finalizados não são reenviados automaticamente.')
      return
    }
    try {
      const envio = await integracaoTissService.enviarRecursoGlosa(
        conciliacao?.id,
        conciliacao?.convenio_id,
        recursosPendentesEnvio.map(recurso => recurso.id)
      )
      notify.success(envio?.protocolo
        ? 'Recurso enviado. Protocolo: ' + envio.protocolo
        : 'Lote TISS enviado com ' + recursosPendentesEnvio.length + ' recurso(s).')
      if (onRefresh) onRefresh()
    } catch (error) {
      console.error('Erro ao enviar recurso TISS:', error)
      notify.error('Erro ao enviar recurso TISS: ' + (error.message || 'Erro desconhecido'))
    }
    return
  }
  
  try {
    const protocolosResolvidos = recursosSalvos.map(recurso =>
      resolverProtocoloGlosa(recurso, conciliacao)
    )
    if (protocolosResolvidos.some(resultado => resultado.conflito)) {
      throw new Error('O lote contém mais de um protocolo de glosa possível. Confira os protocolos cadastrados antes de gerar o XML.')
    }
    if (protocolosResolvidos.some(resultado => !resultado.protocolo)) {
      throw new Error('O protocolo da glosa não foi encontrado. Confira o protocolo cadastrado no lote ou na glosa.')
    }

    // Preparar dados para download manual
    const recursosData = recursosSalvos.map(recurso => ({
      numeroGuia: getGuiaVinculadaAoRecurso(recurso).numeroPrestador,
      numeroGuiaOperadora: getGuiaVinculadaAoRecurso(recurso).numeroOperadora,
      senha: recurso.metadata?.senha || '',
      sequencial: recurso.metadata?.sequencial_item ?? '',
      codigo_procedimento: recurso.metadata?.codigo_procedimento || '',
      descricao_procedimento: recurso.metadata?.descricao_procedimento || recurso.descricao || '',
      data_realizacao: recurso.metadata?.data_realizacao || new Date().toISOString().split('T')[0],
      codigo_glosa: recurso.codigo_glosa || recurso.metadata?.cod_glosa || '',
      valor_recursado: recurso.valor_solicitado || recurso.valor || 0,
      justificativa: recurso.justificativa || '',
      codigo_tabela: recurso.metadata?.codigo_tabela || '00',
      grau_participacao: recurso.metadata?.grau_participacao || '00',
      protocoloGlosa: resolverProtocoloGlosa(recurso, conciliacao).protocolo,
      codigoPrestadorOperadora: recurso.glosas?.metadata?.codigo_prestador_operadora
        || recurso.glosas?.codigo_prestador_operadora
        || recurso.codigo_prestador_operadora
        || ''
    }))
    
    if (recursosData.length === 0) {
      notify.error('Dados dos recursos não encontrados.')
      return
    }

    const semGuiaPrestador = recursosData.filter(item => !item.numeroGuia)
    if (semGuiaPrestador.length > 0) {
      throw new Error(`${semGuiaPrestador.length} recurso(s) sem o número da guia do prestador.`)
    }

    const semGuiaOperadora = recursosData.filter(item => !item.numeroGuiaOperadora)
    if (semGuiaOperadora.length > 0) {
      throw new Error(`${semGuiaOperadora.length} recurso(s) sem o número da guia da operadora no cadastro da guia.`)
    }

    const protocolosGlosa = [...new Set(recursosData.map(item => item.protocoloGlosa).filter(Boolean))]
    if (protocolosGlosa.length !== 1) {
      throw new Error(protocolosGlosa.length === 0
        ? 'O protocolo da glosa não foi encontrado.'
        : 'Os recursos selecionados pertencem a protocolos de glosa diferentes.')
    }
    
    // A versão do recurso segue a configuração TISS do convênio.
    const parametrosTiss = await integracaoTissService.obterParametros(conciliacao?.convenio_id)
    const versaoTiss = parametrosTiss?.versao_padrao || '4.03.00'

    // Dados do XML
    const agora = new Date()
    const dois = (valor) => String(valor).padStart(2, '0')
    const data = `${agora.getFullYear()}-${dois(agora.getMonth() + 1)}-${dois(agora.getDate())}`
    const hora = `${dois(agora.getHours())}:${dois(agora.getMinutes())}:${dois(agora.getSeconds())}`
    const dataCompacta = `${agora.getFullYear()}${dois(agora.getMonth() + 1)}${dois(agora.getDate())}`
    const horaCompacta = `${dois(agora.getHours())}${dois(agora.getMinutes())}${dois(agora.getSeconds())}`
    const sufixo = () => String(Math.floor(Math.random() * 1000)).padStart(3, '0')
    const sequencial = String(Math.floor(1000000 + Math.random() * 9000000))
    const numeroGuiaRecurso = `${dataCompacta}${horaCompacta}${sufixo()}`
    const numeroLoteRecurso = `${dataCompacta}${sufixo()}`
    
    const valorTotal = recursosData.reduce((sum, i) => sum + (i.valor_recursado || 0), 0).toFixed(2)
    let codigoPrestadorCadastro = ''
    if (recursosData.some(item => !item.codigoPrestadorOperadora.trim())) {
      const { data: associacao, error: associacaoError } = await supabase
        .from('convenios_unidades')
        .select('codigo_prestador')
        .eq('convenio_id', conciliacao?.convenio_id)
        .eq('unidade_id', conciliacao?.unidade_id)
        .maybeSingle()

      if (associacaoError) throw associacaoError
      codigoPrestadorCadastro = associacao?.codigo_prestador?.trim() || ''
    }

    const codigosPrestador = [...new Set(
      recursosData
        .map(item => item.codigoPrestadorOperadora.trim() || codigoPrestadorCadastro)
        .filter(Boolean)
    )]
    if (codigosPrestador.length !== 1) {
      throw new Error(codigosPrestador.length === 0
        ? 'O código do prestador na operadora não foi encontrado nos metadados da glosa nem no cadastro da operadora para esta unidade.'
        : 'As glosas selecionadas possuem códigos de prestador na operadora diferentes.')
    }
    const codigoPrestador = codigosPrestador[0]
    const registroANS = conciliacao?.convenios?.registro_ans || '0000000'
    const nomeOperadora = conciliacao?.convenios?.nome || ''
    // O XML referencia o protocolo original do faturamento/conta glosada.
    // O protocolo atribuído pela operadora ao recurso é registrado separadamente
    // em recursos.numero_protocolo após o envio/retorno.
    const protocoloGlosa = String(protocolosGlosa[0])
    
    // Construir XML manualmente para evitar problemas
    let xml = '<?xml version="1.0" encoding="ISO-8859-1"?>\n'
    xml += '<mensagemTISS xmlns:ans="http://www.ans.gov.br/padroes/tiss/schemas" xmlns:ns2="http://www.w3.org/2000/09/xmldsig#">\n'
    xml += '  <cabecalho>\n'
    xml += '    <identificacaoTransacao>\n'
    xml += '      <tipoTransacao>RECURSO_GLOSA</tipoTransacao>\n'
    xml += '      <sequencialTransacao>' + escapeXml(sequencial) + '</sequencialTransacao>\n'
    xml += '      <dataRegistroTransacao>' + data + '</dataRegistroTransacao>\n'
    xml += '      <horaRegistroTransacao>' + hora + '</horaRegistroTransacao>\n'
    xml += '    </identificacaoTransacao>\n'
    xml += '    <origem>\n'
    xml += '      <identificacaoPrestador>\n'
    xml += '        <codigoPrestadorNaOperadora>' + escapeXml(codigoPrestador) + '</codigoPrestadorNaOperadora>\n'
    xml += '      </identificacaoPrestador>\n'
    xml += '    </origem>\n'
    xml += '    <destino>\n'
    xml += '      <registroANS>' + escapeXml(registroANS) + '</registroANS>\n'
    xml += '    </destino>\n'
    xml += '    <Padrao>' + escapeXml(versaoTiss) + '</Padrao>\n'
    xml += '  </cabecalho>\n'
    xml += '  <prestadorParaOperadora>\n'
    xml += '    <recursoGlosa>\n'
    xml += '      <guiaRecursoGlosa>\n'
    xml += '        <registroANS>' + escapeXml(registroANS) + '</registroANS>\n'
    xml += '        <numeroGuiaRecGlosaPrestador>' + escapeXml(numeroGuiaRecurso) + '</numeroGuiaRecGlosaPrestador>\n'
    xml += '        <nomeOperadora>' + escapeXml(nomeOperadora) + '</nomeOperadora>\n'
    xml += '        <objetoRecurso>2</objetoRecurso>\n'
    xml += '        <dadosContratado>\n'
    xml += '          <codigoPrestadorNaOperadora>' + escapeXml(codigoPrestador) + '</codigoPrestadorNaOperadora>\n'
    xml += '        </dadosContratado>\n'
    xml += '        <numeroLote>' + escapeXml(numeroLoteRecurso) + '</numeroLote>\n'
    xml += '        <numeroProtocolo>' + escapeXml(protocoloGlosa) + '</numeroProtocolo>\n'
    xml += '        <opcaoRecurso>\n'
    
    // Agrupar itens da mesma guia: uma guia deve aparecer apenas uma vez no XML.
    // A chave usa os dois identificadores da guia para não misturar guias distintas.
    const guiasRecurso = new Map()
    for (const item of recursosData) {
      const chaveGuia = JSON.stringify([String(item.numeroGuia), String(item.numeroGuiaOperadora)])
      if (!guiasRecurso.has(chaveGuia)) {
        guiasRecurso.set(chaveGuia, { ...item, itens: [] })
      }
      guiasRecurso.get(chaveGuia).itens.push(item)
    }

    for (const guia of guiasRecurso.values()) {
      xml += '          <recursoGuia>\n'
      xml += '            <numeroGuiaOrigem>' + escapeXml(guia.numeroGuia) + '</numeroGuiaOrigem>\n'
      xml += '            <numeroGuiaOperadora>' + escapeXml(guia.numeroGuiaOperadora) + '</numeroGuiaOperadora>\n'
      if (guia.senha) {
        xml += '            <senha>' + escapeXml(guia.senha) + '</senha>\n'
      }
      xml += '            <opcaoRecursoGuia>\n'

      for (const item of guia.itens) {
        xml += '              <itensGuia>\n'
        xml += item.sequencial !== '' && item.sequencial != null
          ? '                <sequencialItem>' + escapeXml(item.sequencial) + '</sequencialItem>\n'
          : '                <sequencialItem/>\n'
        xml += '                <dataInicio>' + item.data_realizacao + '</dataInicio>\n'
        xml += '                <procRecurso>\n'
        xml += '                  <codigoTabela>' + escapeXml(item.codigo_tabela || '00') + '</codigoTabela>\n'
        xml += '                  <codigoProcedimento>' + escapeXml(item.codigo_procedimento || '00000000') + '</codigoProcedimento>\n'
        xml += '                  <descricaoProcedimento>' + escapeXml(item.descricao_procedimento) + '</descricaoProcedimento>\n'
        xml += '                </procRecurso>\n'
        xml += '                <grauParticipacao>' + escapeXml(item.grau_participacao || '00') + '</grauParticipacao>\n'
        xml += '                <codGlosaItem>' + escapeXml(item.codigo_glosa) + '</codGlosaItem>\n'
        xml += '                <valorRecursado>' + Number(item.valor_recursado).toFixed(2) + '</valorRecursado>\n'
        xml += '                <justificativaItem>' + escapeXml(item.justificativa) + '</justificativaItem>\n'
        xml += '              </itensGuia>\n'
      }

      xml += '            </opcaoRecursoGuia>\n'
      xml += '          </recursoGuia>\n'
    }

    xml += '        </opcaoRecurso>\n'
    xml += '        <valorTotalRecursado>' + valorTotal + '</valorTotalRecursado>\n'
    xml += '        <dataRecurso>' + data + '</dataRecurso>\n'
    xml += '      </guiaRecursoGlosa>\n'
    xml += '    </recursoGlosa>\n'
    xml += '  </prestadorParaOperadora>\n'
    xml = aplicarNamespaceAns(xml)
    const hashTiss = gerarHashTiss(xml)
    xml += '  <ans:epilogo>\n'
    xml += '    <ans:hash>' + hashTiss + '</ans:hash>\n'
    xml += '  </ans:epilogo>\n'
    xml += '</ans:mensagemTISS>'

    // Baixar exatamente em ISO-8859-1, como declarado no XML e usado no hash TISS.
    const xmlBytes = Uint8Array.from(Array.from(xml).map((char) => {
      const code = char.codePointAt(0) ?? 0
      if (code > 0xff) throw new Error('O XML TISS contém caractere fora do ISO-8859-1: ' + char)
      return code
    }))
    var blob = new Blob([xmlBytes], { type: 'application/xml;charset=iso-8859-1' })
    var url = URL.createObjectURL(blob)
    var link = document.createElement('a')
    link.href = url
    link.download = 'recurso_glosa_' + recursosData.length + '_itens_' + data + '.xml'
    document.body.appendChild(link)
    link.click()
    
    setTimeout(function() {
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
    }, 200)
    
    notify.success('XML gerado com ' + recursosData.length + ' item(ns)')
    
  } catch (error) {
    console.error('Erro ao gerar XML:', error)
    notify.error('Erro ao gerar XML: ' + (error.message || 'Erro desconhecido'))
  }
}

  const formatarData = (data) => {
    if (!data) return '-'
    return new Date(data).toLocaleDateString('pt-BR')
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
  const totalGlosasParaAceite = glosasParaAceite.length

  if (totalItens === 0 && recursosSalvos.length === 0 && totalGlosasParaAceite === 0) {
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
            {totalGlosasParaAceite > 0 && (
              <span className="ml-1 text-xs bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded-full">
                {totalGlosasParaAceite} para aceite
              </span>
            )}
            {hasRecursosSalvos && (
              <span className="ml-1 text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full">
                {recursosSalvos.length} salvos
              </span>
            )}
          </h3>
          <p className="text-xs text-gray-600 mt-0.5">
            Selecione as glosas para recursar (com justificativa) ou aceitar (sem justificativa)
          </p>
        </div>
        {expanded ? <ChevronDown className="w-5 h-5 text-gray-500" /> : <ChevronRight className="w-5 h-5 text-gray-500" />}
      </button>

      {expanded && (
        <div className="p-4 space-y-4">
          {/* ============================================= */}
          {/* SEÇÃO: GLOSAS PARA ACEITE */}
          {/* ============================================= */}
          {totalGlosasParaAceite > 0 && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-yellow-700">
                    ⚖️ Glosas para Aceite: {totalGlosasParaAceite}
                  </span>
                  <span className="text-xs text-yellow-600">
                    Total: R$ {glosasParaAceite.reduce((s, g) => s + (g.valor || 0), 0).toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={async () => {
                      if (!await swalConfirmText(`Deseja aceitar todas as ${totalGlosasParaAceite} glosas?`)) return
                      glosasParaAceite.forEach(g => {
                        handleAceitarGlosa(g.id, g.valor || 0, g.descricao || '')
                      })
                    }}
                    className="px-3 py-1.5 text-xs bg-green-600 text-white rounded-lg hover:bg-green-700 flex items-center gap-1"
                    disabled={processandoAceite}
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                    Aceitar Todas
                  </button>
                  <button
                    onClick={async () => {
                      if (!await swalConfirmText(`Deseja rejeitar todas as ${totalGlosasParaAceite} glosas?`)) return
                      glosasParaAceite.forEach(g => {
                        handleRejeitarGlosa(g.id, g.valor || 0, g.descricao || '')
                      })
                    }}
                    className="px-3 py-1.5 text-xs bg-red-600 text-white rounded-lg hover:bg-red-700 flex items-center gap-1"
                    disabled={processandoAceite}
                  >
                    <ThumbsDown className="w-3.5 h-3.5" />
                    Rejeitar Todas
                  </button>
                </div>
              </div>

              <div className="mt-2 max-h-48 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-yellow-100">
                    <tr>
                      <th className="px-2 py-1 text-left">Guia</th>
                      <th className="px-2 py-1 text-left">Cód. Glosa</th>
                      <th className="px-2 py-1 text-left">Descrição</th>
                      <th className="px-2 py-1 text-right">Valor</th>
                      <th className="px-2 py-1 text-center">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {glosasParaAceite.map((glosa) => {
                      const numeroGuia = getNumeroGuia(glosa)
                      return (
                        <tr key={glosa.id} className="hover:bg-yellow-50">
                          <td className="px-2 py-1 font-mono text-[10px]">
                            {numeroGuia}
                          </td>
                          <td className="px-2 py-1 font-mono text-red-600">
                            {glosa.codigo_glosa || '-'}
                          </td>
                          <td className="px-2 py-1 max-w-[200px] truncate">
                            {glosa.descricao || '-'}
                          </td>
                          <td className="px-2 py-1 text-right font-medium">
                            R$ {glosa.valor?.toFixed(2)}
                          </td>
                          <td className="px-2 py-1 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                onClick={() => handleAceitarGlosa(glosa.id, glosa.valor || 0, glosa.descricao || '')}
                                className="px-2 py-0.5 text-[10px] bg-green-600 text-white rounded hover:bg-green-700 flex items-center gap-0.5"
                                disabled={processandoAceite}
                              >
                                <CheckCircle className="w-3 h-3" />
                                Aceitar
                              </button>
                              <button
                                onClick={() => handleRejeitarGlosa(glosa.id, glosa.valor || 0, glosa.descricao || '')}
                                className="px-2 py-0.5 text-[10px] bg-red-600 text-white rounded hover:bg-red-700 flex items-center gap-0.5"
                                disabled={processandoAceite}
                              >
                                <XCircle className="w-3 h-3" />
                                Rejeitar
                              </button>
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
          {/* SEÇÃO: RECURSOS SALVOS - COM BOTÃO BAIXAR XML */}
          {/* ============================================= */}
          {hasRecursosSalvos && (
            <div className="bg-purple-50 border border-purple-200 rounded-lg p-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-purple-700">
                    📋 Recursos Registrados: {recursosSalvos.length}
                  </span>
                  <span className="text-xs text-purple-600">
                    Total: R$ {recursosSalvos.reduce((s, r) => s + (r.valor_solicitado || 0), 0).toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleBaixarXml(true)}
                    disabled={recursosPendentesEnvio.length === 0}
                    title={recursosPendentesEnvio.length === 0 ? 'Todos os recursos já possuem protocolo ou estão finalizados.' : 'Enviar somente recursos ainda não protocolados.'}
                    className="px-3 py-1.5 text-xs bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 flex items-center gap-1 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Enviar TISS ({recursosPendentesEnvio.length})
                  </button>
                  <button
                    onClick={() => handleBaixarXml(false)}
                    className="px-3 py-1.5 text-xs bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Baixar XML
                  </button>
                  <button
                    onClick={handleAbrirProtocoloTodos}
                    className="px-3 py-1.5 text-xs bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-1"
                  >
                    <Clipboard className="w-3.5 h-3.5" />
                    Informar protocolo de recurso
                  </button>
                  <button
                    onClick={onRefresh}
                    className="px-3 py-1.5 text-xs bg-gray-600 text-white rounded-lg hover:bg-gray-700 flex items-center gap-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Atualizar
                  </button>
                </div>
              </div>

              <div className="mt-2 p-2 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>
                  <strong>Fluxo:</strong> o envio direto usa geração e validação no servidor e inclui somente recursos ainda não protocolados. O download manual continua disponível separadamente.
                </span>
              </div>
              
              <div className="mt-2 max-h-48 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-purple-100">
                    <tr>
                      <th className="px-2 py-1 text-left">Guia</th>
                      <th className="px-2 py-1 text-left">Procedimento</th>
                      <th className="px-2 py-1 text-right">Valor</th>
                      <th className="px-2 py-1 text-center">Protocolo</th>
                      <th className="px-2 py-1 text-center">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {recursosSalvos.map((recurso) => {
                      const temProtocolo = recurso.numero_protocolo
                      const guiaVinculada = getGuiaVinculadaAoRecurso(recurso)
                      const numeroGuia = guiaVinculada.numeroPrestador || 'N/A'
                      
                      return (
                        <tr key={recurso.id} className="hover:bg-purple-50">
                          <td className="px-2 py-1 font-mono text-[10px]">
                            <div>{numeroGuia}</div>
                            {guiaVinculada.numeroOperadora && (
                              <div className="text-gray-500">Op: {guiaVinculada.numeroOperadora}</div>
                            )}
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
                            <button
                              onClick={() => handleAbrirModalProtocolo(numeroGuia, recurso.numero_protocolo || '')}
                              className="px-2 py-0.5 text-[10px] bg-blue-600 text-white rounded hover:bg-blue-700 flex items-center gap-0.5"
                            >
                              <Clipboard className="w-3 h-3" />
                              {temProtocolo ? 'Editar Protocolo' : 'Inserir Protocolo'}
                            </button>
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
          {/* SEÇÃO PRINCIPAL: GLOSAS PARA RECURSO */}
          {/* ============================================= */}
          {totalItens > 0 && (
            <>
              {/* Barra de Ferramentas - MANTIDA IGUAL */}
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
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
                <div className="flex flex-wrap items-center gap-2 text-sm sm:gap-3">
                  <span className="text-gray-600">Selecionados: </span>
                  <strong className="text-indigo-600">{totalSelecionadas}</strong>
                  <span className="text-gray-600 ml-3">Valor Total: </span>
                  <strong className="text-green-600">
                    R$ {totalRecursar.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </strong>
                </div>
              </div>

              {/* Filtros - MANTIDO IGUAL */}
              <div className="flex flex-col gap-2 rounded-lg bg-gray-50 p-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
                <div className="w-full min-w-0 sm:flex-1 sm:min-w-[200px]">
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
                  className="w-full rounded-lg border bg-white px-3 py-1.5 text-sm focus:ring-2 focus:ring-indigo-500 sm:w-auto"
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

              {/* Bloco de Justificativa e Protocolo - MANTIDO IGUAL */}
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
                      <Hash className="w-3.5 h-3.5" /> Protocolo do faturamento/conta original * (obrigatório)
                      <span className="text-[10px] text-gray-500 font-normal">(mesmo para todos os itens)</span>
                    </label>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
                      <input
                        type="text"
                        value={protocoloGeral}
                        onChange={(e) => setProtocoloGeral(e.target.value.toUpperCase())}
                        placeholder="Protocolo original informado no faturamento"
                        className="flex-1 border border-amber-300 rounded-lg px-3 py-1.5 text-sm font-mono focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                        required
                      />
                      <div className="flex w-full flex-col gap-1 sm:w-auto sm:shrink-0">
                        <select
                          value={modoAplicacao}
                          onChange={(e) => setModoAplicacao(e.target.value)}
                          className="w-full rounded border bg-white px-2 py-1 text-xs"
                        >
                          <option value="selecionados">Apenas selecionados ({totalSelecionadas})</option>
                          <option value="filtrados">Todos os filtrados ({itensFiltrados.length})</option>
                        </select>
                        <button 
                          type="button" 
                          onClick={aplicarJustificativaEmMassa} 
                          className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm text-white transition hover:bg-amber-700 disabled:opacity-50 sm:py-1"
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
                          Protocolo da conta original: {protocoloGeral}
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

              {/* GUIAS AGRUPADAS - MANTIDO IGUAL */}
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
                          className="w-full border-b bg-gray-50 px-3 py-3 text-left transition hover:bg-gray-100 sm:px-4"
                        >
                          <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                            {isGuiaExpandida ? (
                              <ChevronDown className="w-4 h-4 text-gray-500 flex-shrink-0" />
                            ) : (
                              <ChevronRight className="w-4 h-4 text-gray-500 flex-shrink-0" />
                            )}
                            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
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
                            <div className="flex flex-wrap items-center gap-2 text-xs text-gray-600 sm:gap-4">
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
                                    onClick={() => handleAbrirModalProtocolo(numeroGuia, protocoloExistente)}
                                    className="px-3 py-1 text-xs bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-1"
                                  >
                                    <Clipboard className="w-3.5 h-3.5" />
                                    {temProtocolo ? 'Editar Protocolo' : 'Adicionar Protocolo'}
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

                            <div className="overflow-x-auto overscroll-x-contain">
                              <table className="w-full min-w-[1120px] text-sm">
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

              {/* Totais Gerais - MANTIDO IGUAL */}
              <div className="flex flex-col gap-3 rounded-lg border bg-gray-50 p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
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
                  {recursosSalvos.length > 0 && (
                    <div className="text-purple-600">
                      📋 {recursosSalvos.length} recurso(s) salvos
                    </div>
                  )}
                </div>
                <div className="grid w-full grid-cols-2 gap-3 text-sm sm:flex sm:w-auto sm:gap-4">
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

              {/* Botões de Ação - MANTIDO IGUAL */}
              <div className="flex flex-col gap-3 border-t pt-2 sm:flex-row sm:items-center sm:justify-between">
                <div></div>
                <div className="flex w-full gap-2 sm:w-auto">
                  <button 
                    type="button" 
                    disabled={submitting || totalSelecionadas === 0 || !protocoloGeral.trim()} 
                    onClick={handleSalvarLote} 
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 px-5 py-2 text-sm text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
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

      {/* Modal de Edição de Protocolo */}
      <ModalEditarProtocolo
        isOpen={modalProtocoloOpen}
        onClose={() => {
          setModalProtocoloOpen(false)
          setGuiaProtocolo(null)
          setProtocoloAtual('')
        }}
        onSave={handleSalvarProtocoloGuia}
        guia={guiaProtocolo === '__TODOS_RECURSOS__' ? 'Todas as guias recursadas' : guiaProtocolo}
        protocoloAtual={protocoloAtual}
      />
    </div>
  )
}
